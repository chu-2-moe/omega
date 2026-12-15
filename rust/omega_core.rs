//! OMEGA / 虚空骑迹 — Rust core (track + bike physics) for wasm32-unknown-unknown.
//!
//! Pure Rust, no external crates, no wasm-bindgen, no imports. Single-threaded wasm only.
//!
//! Build (the extra size flags matter: plain `-O` links ~1.3 MB of un-stripped std;
//! with LTO + strip + panic=abort the same code is ~15 KB):
//!
//!   rustc --target wasm32-unknown-unknown -O --crate-type cdylib \
//!     -C lto=fat -C codegen-units=1 -C strip=symbols -C panic=abort \
//!     -o rust/omega_core.wasm rust/omega_core.rs
//!
//! Exports (all `extern "C"`):
//!   track_x(s: f32) -> f32               track centre X at distance s (metres)
//!   track_y(s: f32) -> f32               track centre Y offset (metres, within ±1.2)
//!   bike_state_ptr() -> *mut f32         pointer to the 16-float bike state in wasm memory
//!   state_ptr() -> *mut f32              alias of bike_state_ptr
//!   bike_state_len() -> u32              number of f32 slots (16)
//!   bike_reset(s, lat, speed)            reset bike state (boost = 1, wheels = 0)
//!   bike_step(dt, steer, throttle, brake, boost) -> f32
//!                                        1.0 = stepped, 0.0 = ignored (dt <= 0 / non-finite)
//!
//! Bike state layout (`Float32Array(memory.buffer, bike_state_ptr(), 16)`):
//!   [ 0] s           distance along track (m)
//!   [ 1] lat         lateral offset from track centre (m, + = right, clamped ±3.5)
//!   [ 2] speed       forward speed (m/s, 0..56)
//!   [ 3] latVel      lateral velocity (m/s)
//!   [ 4] lean        roll angle (rad, + = lean right, ±0.42)
//!   [ 5] steer       smoothed steering (-1..1)
//!   [ 6] boost       boost energy (0..1)
//!   [ 7] boosting    1 while boost is firing this step, else 0
//!   [ 8] wheel       wheel angle (rad)
//!   [ 9] crank       crank angle (rad, fixie: wheel / 4.14)
//!   [10] wall        boundary-hit pulse (0..1, decays every step)
//!   [11] boostActive 1 while the boost input is held, else 0
//!   [12] reserved    0
//!   [13] reserved    0
//!   [14] reserved    0
//!   [15] reserved    0
//!
//! Notes / deliberate refinements over ARCH.md:
//!  * Boost speed target is `23 + throttle*18 + 15` capped at 56 (ARCH's "add 14 only
//!    while speed < 54" switches the target from 55 to 41 at 54 m/s and would chatter;
//!    this keeps the same ~56 m/s ceiling without the discontinuity).
//!  * Braking targets `min(speed, 7)` so a bike below 7 m/s (or at rest) never
//!    accelerates while braking; from cruise it settles at 7 m/s as specified.
//!  * `crank` uses the physical fixie relation `wheel_angle / 4.14`
//!    (= speed / (0.34 * 4.14) rad/s); ARCH's `speed / 2.136 * 4.14` would spin the
//!    cranks 2.7x too fast and in the wrong gear direction (see report).
//!  * Boost does not regen while the boost input is held empty; release it to recharge
//!    (0.035/s). This prevents on/off chatter at 0 energy and lets external code
//!    refill `boost` (e.g. gate rewards) at any time.
//!  * Track is periodic over 2400 m (the course length): X and all derivatives match
//!    across the 2400 -> 0 lap wrap. `s` itself is not clamped.
//!
//! JS fallback in src/core.js mirrors this file formula-for-formula (f64 internal
//! math, f32 state storage at each step boundary) so the two paths agree to ~1e-4.

#![allow(dead_code)]

use std::f64::consts::TAU;

// ---------------------------------------------------------------------------
// Track: smooth, periodic over 2400 m, trackY within ±1.2 m.
// World: track centre at s = (trackX(s), baseY + trackY(s), s); +X is right.
// ---------------------------------------------------------------------------

const TX_A: [f64; 3] = [11.0, 4.6, 1.25];
const TX_W: [f64; 3] = [800.0, 300.0, 150.0];
const TX_P: [f64; 3] = [0.35, 1.25, 2.4];

const TY_A: [f64; 2] = [0.72, 0.48];
const TY_W: [f64; 2] = [300.0, 150.0];
const TY_P: [f64; 2] = [0.60, 1.90];

fn track_x_raw(s: f64) -> f64 {
    let mut x = 0.0f64;
    let mut i = 0;
    while i < 3 {
        x += TX_A[i] * (TAU * s / TX_W[i] + TX_P[i]).sin();
        i += 1;
    }
    x
}

fn track_y_raw(s: f64) -> f64 {
    let mut y = 0.0f64;
    let mut i = 0;
    while i < 2 {
        y += TY_A[i] * (TAU * s / TY_W[i] + TY_P[i]).sin();
        i += 1;
    }
    y
}

/// Signed track curvature at s (1/m, + = turning right), analytic:
/// x'' / (1 + x'^2)^(3/2). The lean controller uses this so the rider banks
/// into track curves even without steering input.
fn track_curvature(s: f64) -> f64 {
    let mut d1 = 0.0f64;
    let mut d2 = 0.0f64;
    let mut i = 0;
    while i < 3 {
        let k = TAU / TX_W[i];
        let phase = TAU * s / TX_W[i] + TX_P[i];
        let sn = phase.sin();
        let cs = phase.cos();
        d1 += TX_A[i] * k * cs;
        d2 += -TX_A[i] * k * k * sn;
        i += 1;
    }
    let q = 1.0 + d1 * d1;
    d2 / (q * q.sqrt())
}

#[no_mangle]
pub extern "C" fn track_x(s: f32) -> f32 {
    let s = s as f64;
    if !s.is_finite() {
        return 0.0;
    }
    track_x_raw(s) as f32
}

#[no_mangle]
pub extern "C" fn track_y(s: f32) -> f32 {
    let s = s as f64;
    if !s.is_finite() {
        return 0.0;
    }
    track_y_raw(s) as f32
}

// ---------------------------------------------------------------------------
// Bike physics constants. Keep in sync with src/core.js (same names/values).
// ---------------------------------------------------------------------------

const STATE_LEN: usize = 16;

const ST_S: usize = 0;
const ST_LAT: usize = 1;
const ST_SPEED: usize = 2;
const ST_LATVEL: usize = 3;
const ST_LEAN: usize = 4;
const ST_STEER: usize = 5;
const ST_BOOST: usize = 6;
const ST_BOOSTING: usize = 7;
const ST_WHEEL: usize = 8;
const ST_CRANK: usize = 9;
const ST_WALL: usize = 10;
const ST_BOOST_ACTIVE: usize = 11;

const WHEEL_R: f64 = 0.34; // wheel radius (m)
const GEAR_RATIO: f64 = 4.14; // fixie: wheel turns 4.14x per crank turn
const LAT_MAX: f64 = 3.5; // playable lateral range ±m
const LAT_SPEED_MAX: f64 = 8.5; // max lateral control speed (m/s)
const SPEED_CRUISE: f64 = 23.0; // auto-cruise (m/s)
const THROTTLE_GAIN: f64 = 18.0; // throttle 0..1 -> 23..41 m/s
const BOOST_BONUS: f64 = 15.0; // boost adds up to 56 m/s at full throttle
const SPEED_MAX: f64 = 56.0;
const BRAKE_SPEED: f64 = 7.0;
const ACCEL_RESPONSE: f64 = 2.8; // 1/s, accel = clamp(dv * 2.8, ±16)
const ACCEL_MAX: f64 = 16.0;
const STEER_RATE: f64 = 14.0; // 1/s smoothing
const LAT_RATE: f64 = 13.0; // 1/s lateral velocity smoothing
const LEAN_RATE: f64 = 8.0; // 1/s roll smoothing
const LEAN_MAX: f64 = 0.42; // rad
const LEAN_STEER_GAIN: f64 = 0.18;
const LEAN_LATVEL_GAIN: f64 = 0.20;
const LEAN_CURV_MAX: f64 = 0.38;
const GRAVITY: f64 = 9.81;
const BOOST_DRAIN: f64 = 0.26; // /s while firing
const BOOST_REGEN: f64 = 0.035; // /s passive (when boost is not held)
const BOOST_ENGAGE: f64 = 0.02; // need > this to fire
const WALL_BOUNCE: f64 = 0.35; // restitution on boundary hit
const WALL_DECAY: f64 = 7.0; // 1/s pulse decay
const MAX_DT: f64 = 0.1; // clamp long frames
const RESET_S_DEFAULT: f64 = 60.0;
const RESET_SPEED_DEFAULT: f64 = 23.0;

// ---------------------------------------------------------------------------
// State storage (wasm linear memory, single-threaded).
// ---------------------------------------------------------------------------

static mut STATE: [f32; STATE_LEN] = [0.0; STATE_LEN];

#[inline]
fn state_mut() -> &'static mut [f32; STATE_LEN] {
    unsafe { &mut *std::ptr::addr_of_mut!(STATE) }
}

#[inline]
fn finite_or(v: f64, fallback: f64) -> f64 {
    if v.is_finite() {
        v
    } else {
        fallback
    }
}

#[no_mangle]
pub extern "C" fn bike_state_ptr() -> *mut f32 {
    std::ptr::addr_of_mut!(STATE) as *mut f32
}

#[no_mangle]
pub extern "C" fn state_ptr() -> *mut f32 {
    bike_state_ptr()
}

#[no_mangle]
pub extern "C" fn bike_state_len() -> u32 {
    STATE_LEN as u32
}

#[no_mangle]
pub extern "C" fn bike_reset(s: f32, lat: f32, speed: f32) {
    let st = state_mut();
    let s = finite_or(s as f64, RESET_S_DEFAULT);
    let lat = finite_or(lat as f64, 0.0).clamp(-LAT_MAX, LAT_MAX);
    let speed = finite_or(speed as f64, RESET_SPEED_DEFAULT).clamp(0.0, SPEED_MAX);
    let mut i = 0;
    while i < STATE_LEN {
        st[i] = 0.0;
        i += 1;
    }
    st[ST_S] = s as f32;
    st[ST_LAT] = lat as f32;
    st[ST_SPEED] = speed as f32;
    st[ST_BOOST] = 1.0;
}

/// Advance the bike by dt seconds.
/// `steer` -1..1 (+ = right), `throttle` 0..1, `brake` 0..1, `boost` 0/1 (>0.5 fires).
/// Returns 1.0 when applied, 0.0 when dt is non-finite or <= 0 (state untouched).
#[no_mangle]
pub extern "C" fn bike_step(dt: f32, steer_in: f32, throttle_in: f32, brake_in: f32, boost_in: f32) -> f32 {
    let dt_raw = dt as f64;
    if !dt_raw.is_finite() || dt_raw <= 0.0 {
        return 0.0;
    }
    let dt = dt_raw.min(MAX_DT);

    // Inputs (wasm passes f32; sanitized here defensively too).
    let steer_goal = finite_or(steer_in as f64, 0.0).clamp(-1.0, 1.0);
    let throttle = finite_or(throttle_in as f64, 0.0).clamp(0.0, 1.0);
    let brake = finite_or(brake_in as f64, 0.0).clamp(0.0, 1.0);
    let hold_boost = finite_or(boost_in as f64, 0.0) > 0.5;

    // Read state (f32 -> f64), sanitizing against external corruption.
    let st = state_mut();
    let mut s = finite_or(st[ST_S] as f64, RESET_S_DEFAULT);
    let mut lat = finite_or(st[ST_LAT] as f64, 0.0).clamp(-LAT_MAX, LAT_MAX);
    let mut speed = finite_or(st[ST_SPEED] as f64, RESET_SPEED_DEFAULT).clamp(0.0, SPEED_MAX);
    let mut lat_vel = finite_or(st[ST_LATVEL] as f64, 0.0).clamp(-LAT_SPEED_MAX * 2.0, LAT_SPEED_MAX * 2.0);
    let mut lean = finite_or(st[ST_LEAN] as f64, 0.0).clamp(-LEAN_MAX, LEAN_MAX);
    let mut steer = finite_or(st[ST_STEER] as f64, 0.0).clamp(-1.0, 1.0);
    let mut boost = finite_or(st[ST_BOOST] as f64, 0.0).clamp(0.0, 1.0);
    let mut wheel = finite_or(st[ST_WHEEL] as f64, 0.0);
    let mut crank = finite_or(st[ST_CRANK] as f64, 0.0);
    let mut wall = finite_or(st[ST_WALL] as f64, 0.0).clamp(0.0, 1.0);

    // --- track curvature at current s (analytic, matches track_x) ---
    let curv = track_curvature(s);

    // --- steering smoothing ---
    steer += (steer_goal - steer) * (1.0 - (-STEER_RATE * dt).exp());

    // --- boost energy: fire while held (and not braking), drain or regen ---
    let want_boost = hold_boost && brake <= 0.0;
    let mut boosting = want_boost && boost > BOOST_ENGAGE;
    if boosting {
        boost -= BOOST_DRAIN * dt;
        if boost <= BOOST_ENGAGE {
            boost = 0.0;
            boosting = false;
        }
    } else if !hold_boost {
        boost += BOOST_REGEN * dt;
        if boost > 1.0 {
            boost = 1.0;
        }
    }

    // --- forward speed ---
    let target;
    if brake > 0.0 {
        target = speed.min(BRAKE_SPEED);
    } else {
        let mut t = SPEED_CRUISE + throttle * THROTTLE_GAIN;
        if boosting {
            t += BOOST_BONUS;
        }
        target = t.min(SPEED_MAX);
    }
    let dv = target - speed;
    let accel = (dv * ACCEL_RESPONSE).clamp(-ACCEL_MAX, ACCEL_MAX);
    speed += accel * dt;
    speed = speed.clamp(0.0, SPEED_MAX);

    // --- lateral control: latVel -> lat, clamp ±3.5 with edge bounce + wall pulse ---
    let target_lat_vel = steer * LAT_SPEED_MAX;
    lat_vel += (target_lat_vel - lat_vel) * (1.0 - (-LAT_RATE * dt).exp());

    // Decay the previous wall pulse before this step's collision check.
    wall *= (-WALL_DECAY * dt).exp();

    lat += lat_vel * dt;
    if lat > LAT_MAX {
        let impact = lat_vel.max(0.0);
        lat = LAT_MAX;
        lat_vel = -impact * WALL_BOUNCE;
        if impact > 0.05 {
            let pulse = 0.35 + 0.65 * (impact / LAT_SPEED_MAX).min(1.0);
            if pulse > wall {
                wall = pulse;
            }
        }
    } else if lat < -LAT_MAX {
        let impact = (-lat_vel).max(0.0);
        lat = -LAT_MAX;
        lat_vel = impact * WALL_BOUNCE;
        if impact > 0.05 {
            let pulse = 0.35 + 0.65 * (impact / LAT_SPEED_MAX).min(1.0);
            if pulse > wall {
                wall = pulse;
            }
        }
    }
    lat_vel = lat_vel.clamp(-LAT_SPEED_MAX * 2.0, LAT_SPEED_MAX * 2.0);
    wall = wall.clamp(0.0, 1.0);

    // --- lean: steer + lateral velocity + track curvature, positive = right ---
    let curv_lean = (curv * speed * speed / GRAVITY).clamp(-LEAN_CURV_MAX, LEAN_CURV_MAX);
    let lean_target =
        (LEAN_STEER_GAIN * steer + LEAN_LATVEL_GAIN * (lat_vel / LAT_SPEED_MAX) + curv_lean)
            .clamp(-LEAN_MAX, LEAN_MAX);
    lean += (lean_target - lean) * (1.0 - (-LEAN_RATE * dt).exp());

    // --- wheels / cranks / distance ---
    wheel += (speed / WHEEL_R) * dt;
    crank += (speed / (WHEEL_R * GEAR_RATIO)) * dt;
    s += speed * dt;

    // --- write back (f32 storage) ---
    st[ST_S] = s as f32;
    st[ST_LAT] = lat as f32;
    st[ST_SPEED] = speed as f32;
    st[ST_LATVEL] = lat_vel as f32;
    st[ST_LEAN] = lean as f32;
    st[ST_STEER] = steer as f32;
    st[ST_BOOST] = boost as f32;
    st[ST_BOOSTING] = if boosting { 1.0 } else { 0.0 };
    st[ST_WHEEL] = wheel as f32;
    st[ST_CRANK] = crank as f32;
    st[ST_WALL] = wall as f32;
    st[ST_BOOST_ACTIVE] = if hold_boost { 1.0 } else { 0.0 };
    let mut i = 12;
    while i < STATE_LEN {
        st[i] = 0.0;
        i += 1;
    }

    1.0
}
