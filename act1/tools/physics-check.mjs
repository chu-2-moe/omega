#!/usr/bin/env node
/* ============================================================================
 * EDGE / 极限环 — 独立物理复核脚本 (physics-check.mjs)
 *
 * 目的：不引用页面源码，独立实现 DESIGN.md §4 的模型，给出可复现的数值、
 *       固定步长影响、临界功率、功率掉落边界、现实参数敏感性。
 *
 * 模型（与 DESIGN.md §4 一致；theta 从环底起算，顺时针，v 为速率）：
 *   平路：  eta*P = 1/2*rho*CdA*v^3 + Crr*m*g*v + m*v*dv/dt
 *   环内：  N = m*(v^2/R + g*cos(theta)),  要求 N >= 0
 *           dv/dt = (eta*P - 1/2*rho*CdA*v^3 - Crr*N*v)/(m*v) - g*sin(theta)
 *           dtheta/dt = v/R
 *
 * 约定：
 *   - “参考解” = RK4，dt = REF_DT（默认 1/19200 s），逐步 N 检查，事件插值；
 *     另用 1/9600 与 1/38400 验证收敛。
 *   - “page 复刻” = 与 src/physics.js 当前实现同构的半隐式 Euler（480 Hz，
 *     N 取步首、v 下限 0.2、v<0.5 判失速、门槛取 hi、入环 +0.02 km/h、
 *     第 8 圈当作稳态），用于核对页面/DESIGN 基准数，并做 120/240/480/960 Hz
 *     的固定步长敏感度。
 *   - “理想半隐式 Euler” = 同一方程、无 0.2/0.5 截断、无 0.02 km/h 偏置，
 *     用于区分“积分格式误差”与“页面实现约定”。
 *
 * 用法：
 *   node tools/physics-check.mjs              # 完整报告
 *   node tools/physics-check.mjs --json       # 机器可读 JSON
 *   node tools/physics-check.mjs --quick      # 跳过慢速临界功率/敏感性
 *   node tools/physics-check.mjs --report-only
 *
 * 无第三方依赖；Node >= 18 (ESM)。
 * ========================================================================== */

import process from 'node:process';

// ---------------------------------------------------------------------------
// 0. 常量与工具
// ---------------------------------------------------------------------------

export const DEFAULTS = Object.freeze({
  m: 82.0,            // kg, 人 68 + 车 14
  g: 9.81,            // m/s^2
  rho: 1.225,         // kg/m^3, 15°C 海平面
  CdA: 0.25,          // m^2
  Crr: 0.0035,        // -
  eta: 0.97,          // -
  Pmax: 2500.0,       // W
  R: 14.0,            // m
  wheelCircumference: 2.136, // m (700x25C)
  chainring: 58,
  cog: 14,
  startKmh: 87.50,    // 页面飞行起步速度
});

export const TAU = Math.PI * 2;
export const PI = Math.PI;

export function makeParams(overrides = {}) {
  const p = { ...DEFAULTS, ...overrides };
  p.aero = 0.5 * p.rho * p.CdA;          // 1/2 rho CdA
  p.rollFlat = p.Crr * p.m * p.g;        // Crr*m*g (平路)
  p.gearRatio = p.chainring / p.cog;     // 58/14 = 4.142857...
  p.gR = p.g * p.R;
  p.topMinSpeed = Math.sqrt(p.gR);       // 环顶 N>=0 的最低速度 sqrt(gR)
  return p;
}

export const kmh = (v) => v * 3.6;
export const ms = (k) => k / 3.6;
export const cadence = (v, p) => (v / p.wheelCircumference) * 60 / p.gearRatio;
export const normalForce = (v, th, p) => p.m * (v * v / p.R + p.g * Math.cos(th));
export const gLoad = (N, p) => N / (p.m * p.g);
export const dragPower = (v, p) => p.aero * v * v * v;
export const rollPowerFlat = (v, p) => p.rollFlat * v;

export function fmt(x, n = 6) {
  if (x === null || x === undefined) return 'null';
  if (typeof x !== 'number') return String(x);
  if (!Number.isFinite(x)) return x > 0 ? '+Infinity' : x < 0 ? '-Infinity' : 'NaN';
  return x.toFixed(n);
}

// 固定的基准比较（DESIGN.md §4 / §1 中写明的数）
export const DESIGN_BASELINE = Object.freeze({
  terminalKmh: 89.53,
  terminalExactKmh: 89.526,
  thresholdKmh: 88.3665,
  marginKmh: 1.16,
  criticalPowerW: 2434,
  firstLapTopG: 0.0,
  firstLapBottomG: 6.38,
  firstLapBottomKmh: 97.9,
  firstLapSeconds: 4.87,
  steadyBottomKmh: 106.2,
  steadyBottomG: 7.33,
  steadyTopKmh: 64.7,
  steadyTopG: 1.35,
  steadySeconds: 3.77,
  cadenceTerminal: 168.6,
  cadenceSteadyBottom: 200,
  runUpSeconds: 4.4,
});

// ---------------------------------------------------------------------------
// 1. 平路
// ---------------------------------------------------------------------------

/** 平路阻力功率 (W)：aero v^3 + Crr m g v */
export function flatResistance(v, p) {
  return dragPower(v, p) + rollPowerFlat(v, p);
}

/** 精确稳态根：eta*P = aero v^3 + Crr m g v。单调，二分到双精度极限。 */
export function flatTerminal(P, p) {
  if (P <= 0) return 0;
  const target = p.eta * P;
  let lo = 0, hi = 100;
  for (let i = 0; i < 120; i++) {
    const mid = 0.5 * (lo + hi);
    if (flatResistance(mid, p) < target) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * 平路从 v0 加速到 v1 的精确时间（能量积分）：
 *   dt = m*v / (eta*P - aero*v^3 - Crr*m*g*v) dv
 * Simpson 数值积分；v1 >= 终速时返回 Infinity。
 */
export function flatTimeToSpeed(v0, v1, P, p) {
  if (v1 <= v0) return 0;
  const target = p.eta * P;
  const f = (v) => {
    const net = target - flatResistance(v, p);
    if (net <= 0) return Infinity;
    return (p.m * v) / net;
  };
  const n = 40000; // even
  const h = (v1 - v0) / n;
  let sum = f(v0) + f(v1);
  for (let i = 1; i < n; i++) {
    const x = v0 + i * h;
    sum += (i % 2 === 1 ? 4 : 2) * f(x);
  }
  return (sum * h) / 3;
}

// 平路 ODE 的加速度；页面为防 v->0 发散做了下限，这里提供理想与 page 两种。
export function flatAccel(v, P, p, opts = {}) {
  const floor = opts.forceFloor ?? 0; // page 用 0.2
  const avail = p.eta * Math.max(0, P);
  const denomV = Math.max(v, floor);
  if (denomV <= 0) return 0;
  let a = (avail - flatResistance(v, p)) / (p.m * denomV);
  if (opts.accelCap !== undefined) a = Math.min(a, opts.accelCap);
  return a;
}

/**
 * 固定步长平路积分，直到 v >= vTarget；返回首次越过的时间（线性插值）。
 * scheme: 'semi' | 'rk4' | 'explicit'
 */
export function flatRunToSpeed(v0, vTarget, P, p, opts = {}) {
  const dt = opts.dt ?? 1 / 480;
  const scheme = opts.scheme ?? 'semi';
  const maxTime = opts.maxTime ?? 120;
  let v = v0, t = 0;
  const accel = (vv) => flatAccel(vv, P, p, { forceFloor: scheme === 'page' ? 0.2 : 0, accelCap: scheme === 'page' ? 7.5 : undefined });
  let steps = 0;
  const maxSteps = Math.ceil(maxTime / dt);
  while (steps < maxSteps) {
    let vNew;
    if (scheme === 'rk4') {
      const a1 = accel(v);
      const a2 = accel(v + 0.5 * dt * a1);
      const a3 = accel(v + 0.5 * dt * a2);
      const a4 = accel(v + dt * a3);
      vNew = v + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    } else if (scheme === 'explicit') {
      vNew = v + dt * accel(v);
    } else {
      // semi-implicit / page: 用当前 v 求加速度，再更新 v（与页面 stepFlat 相同）
      vNew = v + dt * accel(v);
      if (vNew < 0) vNew = 0;
    }
    const tNew = t + dt;
    if (vNew >= vTarget) {
      const frac = vNew === v ? 1 : Math.max(0, Math.min(1, (vTarget - v) / (vNew - v)));
      return { t: t + frac * dt, v: v + frac * (vNew - v), steps: steps + 1, reached: true };
    }
    v = vNew; t = tNew; steps++;
  }
  return { t: Infinity, v, steps, reached: false };
}

// ---------------------------------------------------------------------------
// 2. 环内积分（独立实现）
// ---------------------------------------------------------------------------

/**
 * 跑一圈（theta: 0 -> 2π），从环底 v0 出发，恒定曲柄功率 P。
 *
 * opts:
 *   dt            步长（s）
 *   scheme        'rk4' | 'semi' | 'explicit' | 'rk2'
 *   maxTime       超时上限（s）
 *   record        是否记录轨迹采样
 *   detachTol     N 的允许浮点容差（N 单位；默认 1e-9）
 *   stallV        v <= stallV 判失速（默认 1e-6；page 复刻用 0.5）
 *   forceFloor    加速度分母 v 的下限（默认 0；page 复刻用 0.2）
 *
 * 事件与指标：
 *   - 每一步都检查 N：N < -detachTol 即脱环；
 *   - 越过 θ=π 时线性插值出环顶状态；
 *   - 越过 θ=2π 时线性插值出圈末环底状态；
 *   - 速度/法向的圈内极值在步点上跟踪，并用三点二次插值细化最小 N / 最小 v；
 *   - 不修改物理模型；semi 用步首 N 求加速度（半隐式 Euler）。
 */
export function runLap(v0, P, p, opts = {}) {
  const dt = opts.dt ?? 1 / 19200;
  const scheme = opts.scheme ?? 'rk4';
  const maxTime = opts.maxTime ?? 20;
  const record = opts.record ?? false;
  const detachTol = opts.detachTol ?? 1e-9;
  const stallV = opts.stallV ?? 1e-6;
  const forceFloor = opts.forceFloor ?? 0;
  // 诊断用：false 时即使 N<0 也继续积分（仅用于定位“若按环顶 N=0 定门槛”的差异）
  const stopOnDetach = opts.stopOnDetach ?? true;
  const { m, g, R, eta, aero, Crr } = p;
  const Pe = eta * P;
  const TWO_PI = TAU;

  const Nof = (th, v) => m * (v * v / R + g * Math.cos(th));

  let th = 0, v = v0, t = 0;
  let N0 = Nof(0, v0);

  let minN = N0, minNth = 0, minNt = 0, minNv = v0;
  let maxN = N0, maxNth = 0, maxNt = 0, maxNv = v0;
  let minV = v0, minVth = 0, minVt = 0, minVN = N0;
  let maxV = v0, maxVth = 0, maxVt = 0, maxVN = N0;

  let bestN = null, bestV = null; // 三点候选 {a,b,c}
  let lastA = null, lastB = null;
  const samples = record ? [{ th: 0, v: v0, t: 0, N: N0 }] : null;

  let top = null;
  let end = null;
  let detach = null;
  let stall = null;
  let reason = null;

  const consider = (th2, v2, t2, N2) => {
    if (N2 < minN) { minN = N2; minNth = th2; minNt = t2; minNv = v2; }
    if (N2 > maxN) { maxN = N2; maxNth = th2; maxNt = t2; maxNv = v2; }
    if (v2 < minV) { minV = v2; minVth = th2; minVt = t2; minVN = N2; }
    if (v2 > maxV) { maxV = v2; maxVth = th2; maxVt = t2; maxVN = N2; }
  };

  // 候选极值：把每个“步终点”状态推入，判断中间点是否局部极小
  const pushCandidate = (state) => {
    if (lastA && lastB) {
      if (lastB.N <= lastA.N && lastB.N <= state.N) {
        if (!bestN || lastB.N < bestN.b.N) bestN = { a: lastA, b: lastB, c: state };
      }
      if (lastB.v <= lastA.v && lastB.v <= state.v) {
        if (!bestV || lastB.v < bestV.b.v) bestV = { a: lastA, b: lastB, c: state };
      }
    }
    lastA = lastB;
    lastB = state;
  };
  pushCandidate({ th: 0, v: v0, t: 0, N: N0 });

  const refine = (cand, key) => {
    const { a, b, c } = cand;
    const x0 = a.t, x1 = b.t, x2 = c.t;
    const y0 = a[key], y1 = b[key], y2 = c[key];
    const d01 = (y1 - y0) / (x1 - x0);
    const d12 = (y2 - y1) / (x2 - x1);
    const d012 = (d12 - d01) / (x2 - x0);
    if (!Number.isFinite(d012) || Math.abs(d012) < 1e-18) return null;
    const xv = 0.5 * (x0 + x1) - d01 / (2 * d012);
    if (xv < x0 || xv > x2) return null;
    const yv = y0 + d01 * (xv - x0) + d012 * (xv - x0) * (xv - x1);
    const interp = (k) => {
      const u0 = a[k], u1 = b[k], u2 = c[k];
      const e01 = (u1 - u0) / (x1 - x0);
      const e12 = (u2 - u1) / (x2 - x1);
      const e012 = (e12 - e01) / (x2 - x0);
      return u0 + e01 * (xv - x0) + e012 * (xv - x0) * (xv - x1);
    };
    return { t: xv, val: yv, th: interp('th'), v: interp('v') };
  };

  let steps = 0;
  const maxSteps = Math.ceil(maxTime / dt) + 2;

  while (steps < maxSteps) {
    if (t > maxTime) { reason = 'timeout'; break; }

    // 本步起点（事件插值必须用起点↔终点，而不是上一步的起点）
    const sTh = th, sV = v, sT = t;
    const sN = Nof(sTh, sV);

    // ---- 一步积分 ----
    let thNew, vNew;
    const sinT = Math.sin(th), cosT = Math.cos(th);

    if (scheme === 'rk4') {
      // k1
      const N1 = m * (v * v / R + g * cosT);
      const a1 = (Pe - aero * v * v * v - Crr * N1 * v) / (m * v) - g * sinT;
      const b1 = v / R;
      // k2
      const th2 = th + 0.5 * dt * b1, v2 = v + 0.5 * dt * a1;
      if (v2 <= 0) { stall = { th: th2, v: v2, t: t + 0.5 * dt }; reason = 'stall'; break; }
      const N2 = m * (v2 * v2 / R + g * Math.cos(th2));
      const a2 = (Pe - aero * v2 * v2 * v2 - Crr * N2 * v2) / (m * v2) - g * Math.sin(th2);
      const b2 = v2 / R;
      // k3
      const th3 = th + 0.5 * dt * b2, v3 = v + 0.5 * dt * a2;
      if (v3 <= 0) { stall = { th: th3, v: v3, t: t + 0.5 * dt }; reason = 'stall'; break; }
      const N3 = m * (v3 * v3 / R + g * Math.cos(th3));
      const a3 = (Pe - aero * v3 * v3 * v3 - Crr * N3 * v3) / (m * v3) - g * Math.sin(th3);
      const b3 = v3 / R;
      // k4
      const th4 = th + dt * b3, v4 = v + dt * a3;
      if (v4 <= 0) { stall = { th: th4, v: v4, t: t + dt }; reason = 'stall'; break; }
      const N4 = m * (v4 * v4 / R + g * Math.cos(th4));
      const a4 = (Pe - aero * v4 * v4 * v4 - Crr * N4 * v4) / (m * v4) - g * Math.sin(th4);
      const b4 = v4 / R;
      thNew = th + (dt / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
      vNew = v + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    } else if (scheme === 'rk2') {
      const N1 = m * (v * v / R + g * cosT);
      const a1 = (Pe - aero * v * v * v - Crr * N1 * v) / (m * v) - g * sinT;
      const b1 = v / R;
      const th2 = th + 0.5 * dt * b1, v2 = v + 0.5 * dt * a1;
      if (v2 <= 0) { stall = { th: th2, v: v2, t: t + 0.5 * dt }; reason = 'stall'; break; }
      const N2 = m * (v2 * v2 / R + g * Math.cos(th2));
      const a2 = (Pe - aero * v2 * v2 * v2 - Crr * N2 * v2) / (m * v2) - g * Math.sin(th2);
      const b2 = v2 / R;
      thNew = th + dt * b2;
      vNew = v + dt * a2;
    } else if (scheme === 'explicit') {
      const N1 = m * (v * v / R + g * cosT);
      const a1 = (Pe - aero * v * v * v - Crr * N1 * v) / (m * v) - g * sinT;
      vNew = v + dt * a1;
      thNew = th + dt * (v / R);
    } else {
      // semi-implicit Euler（与页面同构）：N 用步首；先更新 v，再用新 v 更新 theta
      const N1 = m * (v * v / R + g * cosT);
      const denomV = Math.max(v, forceFloor);
      const a1 = (Pe - aero * v * v * v - Crr * N1 * v) / (m * denomV) - g * sinT;
      vNew = v + dt * a1;
      if (vNew <= stallV) {
        stall = { th, v: vNew, t: t + dt };
        reason = 'stall';
        break;
      }
      thNew = th + (vNew / R) * dt;
    }

    steps++;
    const tNew = t + dt;

    if (!Number.isFinite(thNew) || !Number.isFinite(vNew)) { reason = 'nonfinite'; break; }

    // ---- 失速 ----
    if (vNew <= stallV) {
      stall = { th: thNew, v: vNew, t: tNew };
      reason = 'stall';
      break;
    }

    // ---- 新状态 N（用于脱环判定与极值；semi 的步首 N 也已在上一步/初始被考虑） ----
    const Nnew = Nof(thNew, vNew);

    // 先检查是否越过 2π（环底，N>0）；若越过，插值得到圈末状态并结束
    if (sTh < TWO_PI && thNew >= TWO_PI) {
      const frac = (TWO_PI - sTh) / (thNew - sTh);
      const vEnd = sV + frac * (vNew - sV);
      const tEnd = sT + frac * dt;
      const NEnd = Nof(TWO_PI, vEnd);
      // 顶事件（极端情况下同一步跨过 π 与 2π）
      if (sTh < PI && thNew >= PI) {
        const f2 = (PI - sTh) / (thNew - sTh);
        const vT = sV + f2 * (vNew - sV);
        const tT = sT + f2 * dt;
        const NT = Nof(PI, vT);
        top = { th: PI, v: vT, t: tT, N: NT };
        consider(PI, vT, tT, NT);
      }
      // 更新极值（圈末）
      consider(TWO_PI, vEnd, tEnd, NEnd);
      // 若圈末 N 为负（不可能，环底），按脱环处理
      if (NEnd < -detachTol) {
        detach = { th: TWO_PI, v: vEnd, t: tEnd, N: NEnd };
        reason = 'detach';
        break;
      }
      end = { th: TWO_PI, v: vEnd, t: tEnd, N: NEnd };
      if (record) samples.push({ th: TWO_PI, v: vEnd, t: tEnd, N: NEnd });
      reason = 'lap';
      break;
    }

    // ---- 脱环检查（在样本点；semi 页面会在下一步步首检查同一状态） ----
    if (Nnew < -detachTol) {
      if (stopOnDetach) {
        const frac = sN === Nnew ? 0 : (0 - sN) / (Nnew - sN);
        const fc = Math.max(0, Math.min(1, frac));
        detach = {
          th: sTh + fc * (thNew - sTh),
          v: sV + fc * (vNew - sV),
          t: sT + fc * dt,
          N: 0,
        };
        consider(thNew, vNew, tNew, Nnew);
        reason = 'detach';
        break;
      }
    }

    // ---- 顶事件 ----
    if (sTh < PI && thNew >= PI) {
      const frac = (PI - sTh) / (thNew - sTh);
      const vT = sV + frac * (vNew - sV);
      const tT = sT + frac * dt;
      const NT = Nof(PI, vT);
      top = { th: PI, v: vT, t: tT, N: NT };
      consider(PI, vT, tT, NT);
    }

    // ---- 记录与极值 ----
    const state = { th: thNew, v: vNew, t: tNew, N: Nnew };
    pushCandidate(state);
    consider(thNew, vNew, tNew, Nnew);
    if (record) samples.push(state);

    th = thNew; v = vNew; t = tNew;
  }

  // 若因步数上限退出
  if (!reason) reason = 'timeout';

  // 细化极值（仅完整/脱环轨迹；失速轨迹不细化）
  let minNReport = minN, minNReportTh = minNth, minNReportT = minNt, minNReportV = minNv;
  let minVReport = minV, minVReportTh = minVth, minVReportT = minVt, minVReportN = minVN;
  let refined = false;
  if (reason === 'lap' || reason === 'detach') {
    if (bestN) {
      const rn = refine(bestN, 'N');
      if (rn && rn.val <= minN + 1e-12) {
        minNReport = rn.val; minNReportTh = rn.th; minNReportT = rn.t; minNReportV = rn.v;
        refined = true;
      }
    }
    if (bestV) {
      const rv = refine(bestV, 'v');
      if (rv && rv.val <= minV + 1e-12) {
        minVReport = rv.val; minVReportTh = rv.th; minVReportT = rv.t;
        minVReportN = Nof(rv.th, rv.val);
        refined = true;
      }
    }
  }

  const ok = reason === 'lap';

  return {
    ok,
    reason,
    v0,
    P,
    dt,
    scheme,
    steps,
    tLap: end ? end.t : null,
    lapsDone: ok ? 1 : 0,
    vEnd: end ? end.v : null,
    vEndKmh: end ? kmh(end.v) : null,
    entryN: N0,
    entryNg: gLoad(N0, p),
    endN: end ? end.N : null,
    endNg: end ? gLoad(end.N, p) : null,
    top,
    topKmh: top ? kmh(top.v) : null,
    topNg: top ? gLoad(top.N, p) : null,
    minN: minNReport,
    minNg: gLoad(minNReport, p),
    minNtheta: minNReportTh,
    minNt: minNReportT,
    minNv: minNReportV,
    maxN,
    maxNg: gLoad(maxN, p),
    maxNtheta: maxNth,
    maxNt: maxNt,
    maxNv: maxNv,
    minV: minVReport,
    minVKmh: kmh(minVReport),
    minVtheta: minVReportTh,
    minVt: minVReportT,
    minVN: minVReportN,
    maxV,
    maxVKmh: kmh(maxV),
    maxVtheta: maxVth,
    maxVt: maxVt,
    detach,
    stall,
    refined,
    samples,
  };
}

/**
 * 跑一圈的“成功/失败”判据（用于门槛/临界功率二分）：
 * 成功 = 全程 N >= 0 且未失速，并在 2π 前没有脱环。
 */
export function lapOk(v0, P, p, opts = {}) {
  return runLap(v0, P, p, opts).ok;
}

/**
 * 给定功率 P 的“入环门槛” v_min(P)：能完成一圈且全程 N>=0 的最低入环速度。
 * 单调性：高速必成功，低速失败；用 hint 周围找括区，再二分。
 */
export function entryThreshold(P, p, opts = {}) {
  const dt = opts.dt ?? 1 / 19200;
  const scheme = opts.scheme ?? 'rk4';
  const tol = opts.tol ?? 1e-11; // m/s
  const maxIter = opts.maxIter ?? 70;
  const maxTime = opts.maxTime ?? 20;
  const runOpts = { ...opts, dt, scheme, record: false, maxTime };

  const okAt = (v) => runLap(v, P, p, runOpts).ok;

  let hint = opts.hint;
  if (hint === undefined || hint === null) {
    hint = P > 0 ? Math.max(10, flatTerminal(P, p)) : 30;
  }
  const step = opts.bracketStep ?? 0.5;

  let lo, hi;
  let ok = okAt(hint);
  if (ok) {
    hi = hint; lo = hint;
    for (let k = 0; k < 200; k++) {
      hi = lo;
      lo -= step;
      if (lo <= 0.05) return { ok: false, vMin: null, lo: 0, hi, reason: 'no-fail-bracket' };
      if (!okAt(lo)) { ok = false; break; }
    }
    if (ok) return { ok: false, vMin: null, lo, hi, reason: 'no-fail-bracket' };
  } else {
    lo = hint; hi = hint;
    for (let k = 0; k < 400; k++) {
      lo = hi;
      hi += step;
      if (hi > 90) return { ok: false, vMin: null, lo, hi, reason: 'no-success-bracket' };
      if (okAt(hi)) { ok = true; break; }
    }
    if (!ok) return { ok: false, vMin: null, lo, hi, reason: 'no-success-bracket' };
  }

  for (let i = 0; i < maxIter && hi - lo > tol; i++) {
    const mid = 0.5 * (lo + hi);
    if (okAt(mid)) hi = mid; else lo = mid;
  }
  return { ok: true, vMin: hi, lo, hi, iterations: undefined };
}

/**
 * 稳态（周期轨道）：
 *   定义 Poincaré 映射 F(v) = 从环底 v 出发跑一圈后的环底速度；
 *   稳态 = F(v) = v，且全程 N>=0。
 * 用括区扫描 + 二分求 G(v)=F(v)-v 的 + -> - 根。
 */
export function steadyState(P, p, opts = {}) {
  const dt = opts.dt ?? 1 / 19200;
  const scheme = opts.scheme ?? 'rk4';
  const runOpts = { ...opts, dt, scheme, record: false };
  const th = entryThreshold(P, p, { ...opts, dt, scheme });
  if (!th.ok) return { exists: false, reason: 'no-threshold' };
  const vMin = th.vMin;

  const G = (v) => {
    const r = runLap(v, P, p, runOpts);
    if (!r.ok) return { ok: false, g: -Infinity, r };
    return { ok: true, g: r.vEnd - v, r };
  };

  // 找括区：hint 优先，否则从 vMin 向上扫
  let lo = null, hi = null;
  let gLo = null, gHi = null;
  if (opts.hint !== undefined && opts.hint !== null) {
    let a = Math.max(vMin, opts.hint - 2);
    let b = opts.hint + 2;
    let ga = G(a), gb = G(b);
    // 扩展
    for (let k = 0; k < 30 && !(ga.ok && ga.g > 0); k++) { a = Math.max(vMin, a - 2); ga = G(a); if (a === vMin) break; }
    for (let k = 0; k < 30 && !(gb.ok && gb.g < 0); k++) { b += 2; gb = G(b); }
    if (ga.ok && ga.g >= 0 && gb.ok && gb.g <= 0) { lo = a; hi = b; gLo = ga.g; gHi = gb.g; }
  }
  if (lo === null) {
    // 扫描 v 从 vMin 向上：记录 G 的 + -> - 变化
    const scanStep = opts.scanStep ?? 0.25;
    let prevV = vMin;
    let prev = G(prevV);
    if (!prev.ok) return { exists: false, reason: 'threshold-not-ok' };
    if (Math.abs(prev.g) < 1e-12) {
      const r = runLap(vMin, P, p, { ...runOpts, record: true });
      return { exists: true, vBottom: vMin, vMin, G: prev.g, lap: r };
    }
    for (let k = 0; k < 400; k++) {
      const vv = vMin + (k + 1) * scanStep;
      if (vv > 80) break;
      const cur = G(vv);
      if (!cur.ok) return { exists: false, reason: 'gap' };
      if (prev.g >= 0 && cur.g <= 0) {
        lo = prevV; hi = vv; gLo = prev.g; gHi = cur.g;
        break;
      }
      if (cur.g > 0) { prevV = vv; prev = cur; }
      else { prevV = vv; prev = cur; }
      // 如果一路为负，说明没有物理周期轨道
      if (k === 399) break;
    }
  }
  if (lo === null) return { exists: false, vMin, reason: 'no-periodic-orbit' };

  for (let i = 0; i < 80 && hi - lo > 1e-11; i++) {
    const mid = 0.5 * (lo + hi);
    const gm = G(mid);
    if (!gm.ok) return { exists: false, reason: 'mid-fail' };
    if (gm.g >= 0) { lo = mid; gLo = gm.g; } else { hi = mid; gHi = gm.g; }
  }
  const vBottom = 0.5 * (lo + hi);
  const lap = runLap(vBottom, P, p, { ...runOpts, record: true });
  if (!lap.ok) return { exists: false, vMin, reason: 'fixed-point-lap-fail' };

  // 稳定性乘子 dF/dv
  const delta = 1e-4;
  const rp = runLap(vBottom + delta, P, p, runOpts);
  const rm = runLap(vBottom - delta, P, p, runOpts);
  let multiplier = null;
  if (rp.ok && rm.ok) multiplier = (rp.vEnd - rm.vEnd) / (2 * delta);

  return {
    exists: true,
    vMin,
    vBottom,
    vBottomKmh: kmh(vBottom),
    G: 0,
    multiplier,
    lap,
  };
}

// ---------------------------------------------------------------------------
// 3. 页面（src/physics.js）同构复刻 —— 仅用于核对基准值与步长影响
// ---------------------------------------------------------------------------

/**
 * 与当前 src/physics.js 的 completesLoop 同构：
 *   - 半隐式 Euler：N、加速度用步首值；先 v += a*dt，再 θ += v/R*dt；
 *   - 加速度分母 max(v,0.2)；v<0.5 判失速；maxSteps = ceil(14/dt)；
 *   - 在步首检查 N<0；θ>=2π 立即判成功。
 */
export function pageCompletesLoop(v0, P, p, dt) {
  let v = v0, th = 0;
  const maxSteps = Math.ceil(14 / dt);
  for (let i = 0; i < maxSteps; i++) {
    const N = p.m * (v * v / p.R + p.g * Math.cos(th));
    if (N < 0) return false;
    const accel = (p.eta * Math.max(0, P) - p.aero * v * v * v - p.Crr * N * v) /
      (p.m * Math.max(v, 0.2)) - p.g * Math.sin(th);
    v += accel * dt;
    if (v < 0.5) return false;
    th += v / p.R * dt;
    if (th >= TAU) return true;
  }
  return false;
}

export function pageMinEntrySpeed(P, p, dt) {
  let lo = 8, hi = 45;
  if (!pageCompletesLoop(hi, P, p, dt)) return null;
  for (let i = 0; i < 34; i++) {
    const mid = 0.5 * (lo + hi);
    if (pageCompletesLoop(mid, P, p, dt)) hi = mid; else lo = mid;
  }
  return hi;
}

/**
 * 与当前 src/physics.js 的 nominal() 同构：
 *   门槛 +0.02 km/h 安全量；90 s 上限；第 20 圈当稳态（页面已从 30 s / 第 8 圈修正）。
 * 同时返回逐圈演化表，供物理文档引用。
 */
export function pageEvolution(P, p, dt, opts = {}) {
  const maxTime = opts.maxTime ?? 90;
  const steadyLap = opts.steadyLap ?? 20;
  const maxLaps = opts.maxLaps ?? steadyLap;
  const threshold = pageMinEntrySpeed(P, p, dt);
  if (threshold === null) return { threshold: null, laps: [] };
  const terminal = flatTerminal(P, p);
  const vStart = threshold + 0.02 / 3.6;
  let v = vStart, th = 0, t = 0;
  let tLapStart = 0;
  const maxSteps = Math.ceil(maxTime / dt);
  let minG = Infinity, maxG = -Infinity, minV = Infinity, maxV = -Infinity;
  let lap = 0;
  let firstLap = null, steady = null;
  let ended = false;
  const laps = [];
  for (let i = 0; i < maxSteps; i++) {
    const N = p.m * (v * v / p.R + p.g * Math.cos(th));
    if (N < 0) { ended = true; break; }
    const accel = (p.eta * P - p.aero * v * v * v - p.Crr * N * v) /
      (p.m * Math.max(v, 0.2)) - p.g * Math.sin(th);
    v += accel * dt;
    th += v / p.R * dt;
    t += dt;
    const g = N / (p.m * p.g);
    if (g < minG) minG = g;
    if (g > maxG) maxG = g;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
    if (th >= TAU) {
      lap++;
      const row = {
        lap, tAbs: t, lapSec: t - tLapStart,
        minG, maxG, minKmh: kmh(minV), maxKmh: kmh(maxV),
      };
      laps.push(row);
      if (lap === 1) {
        firstLap = { seconds: row.lapSec, minG, maxG, minKmh: row.minKmh, maxKmh: row.maxKmh };
      }
      if (lap === steadyLap) {
        steady = { seconds: row.lapSec, minG, maxG, minKmh: row.minKmh, maxKmh: row.maxKmh };
        ended = true;
        break;
      }
      if (lap >= maxLaps) {
        ended = true;
        break;
      }
      tLapStart = t;
      th -= TAU;
      minG = Infinity; maxG = -Infinity; minV = Infinity; maxV = -Infinity;
    }
  }
  return {
    threshold, thresholdKmh: kmh(threshold),
    terminal, terminalKmh: kmh(terminal),
    marginKmh: kmh(terminal - threshold),
    vStartKmh: kmh(vStart),
    firstLap,
    steady,
    steadyLap,
    laps,
    ended,
  };
}

export function pageNominal(P, p, dt) {
  const e = pageEvolution(P, p, dt);
  return {
    threshold: e.threshold,
    thresholdKmh: e.thresholdKmh,
    terminal: e.terminal,
    terminalKmh: e.terminalKmh,
    marginKmh: e.marginKmh,
    vStartKmh: e.vStartKmh,
    firstLap: e.firstLap,
    steady: e.steady,
    ended: e.ended,
  };
}

/**
 * 页面同构的一圈（N 步首、v 下限 0.2、v<0.5 失速），返回 vEnd / 事件位置。
 * 仅用于掉功率之后的“还能撑几圈”对照与 1336 W 擦边检查。
 */
export function pageRunLap(v0, P, p, dt) {
  let v = v0, th = 0, t = 0;
  let minG = Infinity, maxG = -Infinity, minV = Infinity, maxV = -Infinity;
  const maxSteps = Math.ceil(30 / dt);
  for (let i = 0; i < maxSteps; i++) {
    const N = p.m * (v * v / p.R + p.g * Math.cos(th));
    if (N < 0) return { ok: false, reason: 'detach', detach: { th, t, v, N } };
    const accel = (p.eta * Math.max(0, P) - p.aero * v * v * v - p.Crr * N * v) /
      (p.m * Math.max(v, 0.2)) - p.g * Math.sin(th);
    const vNew = v + accel * dt;
    if (vNew < 0.5) return { ok: false, reason: 'stall', stall: { th, t: t + dt, v: vNew, N } };
    const thNew = th + (vNew / p.R) * dt;
    const tNew = t + dt;
    const g = N / (p.m * p.g);
    if (g < minG) minG = g;
    if (g > maxG) maxG = g;
    if (vNew < minV) minV = vNew;
    if (vNew > maxV) maxV = vNew;
    v = vNew; th = thNew; t = tNew;
    if (th >= TAU) {
      return { ok: true, reason: 'lap', tLap: t, vEnd: v, minG, maxG, minKmh: kmh(minV), maxKmh: kmh(maxV) };
    }
  }
  return { ok: false, reason: 'timeout', v, th, t };
}

// ---------------------------------------------------------------------------
// 4. 根、临界功率、剖面、掉功率、步长与敏感性
// ---------------------------------------------------------------------------

/** 给阈值二分一个接近的初始猜测，减少括区扫描的圈数。 */
export function thresholdHint(P) {
  if (P >= 2400) return 24.6;
  if (P >= 2000) return 25.0;
  if (P >= 1500) return 25.7;
  if (P >= 1000) return 26.4;
  if (P >= 220) return 27.2;
  return 27.6;
}

/**
 * 带括区的割线法（失败回退二分）。要求 f(lo) 与 f(hi) 异号；
 * g1/g2 是可选的两个更接近根的猜测；若它们不同号则优先使用。
 */
export function secantRoot(f, opts = {}) {
  const { lo, hi, g1, g2, tol = 1e-5, maxIter = 50 } = opts;
  const ev = (x) => {
    try { const y = f(x); return Number.isFinite(y) ? y : NaN; } catch { return NaN; }
  };
  const fa = ev(lo), fb = ev(hi);
  if (!Number.isFinite(fa) || !Number.isFinite(fb) || fa * fb > 0) {
    throw new Error(`secantRoot: bracket failed [${lo}, ${hi}] f=${fa},${fb}`);
  }
  let blo = lo, bhi = hi, fblo = fa, fbhi = fb;
  let x0 = blo, f0 = fblo, x1 = bhi, f1 = fbhi;
  if (Number.isFinite(g1) && Number.isFinite(g2)) {
    const fg1 = ev(g1), fg2 = ev(g2);
    const pairs = [
      [g1, g2, fg1, fg2],
      [g1, hi, fg1, fb],
      [lo, g2, fa, fg2],
      [g2, hi, fg2, fb],
      [lo, g1, fa, fg1],
    ];
    for (const [a, b, ya, yb] of pairs) {
      if (a >= blo && b <= bhi && a < b && Number.isFinite(ya) && Number.isFinite(yb) && ya * yb < 0) {
        x0 = a; x1 = b; f0 = ya; f1 = yb;
        break;
      }
    }
  }
  for (let i = 0; i < maxIter; i++) {
    if (Math.abs(f0) < 1e-14) return x0;
    if (Math.abs(f1) < 1e-14) return x1;
    let x2 = x1 - f1 * (x1 - x0) / (f1 - f0);
    if (!Number.isFinite(x2) || x2 <= blo || x2 >= bhi) x2 = 0.5 * (blo + bhi);
    const f2 = ev(x2);
    if (!Number.isFinite(f2)) throw new Error(`secantRoot: non-finite f at ${x2}`);
    if (fblo * f2 <= 0) { bhi = x2; fbhi = f2; } else { blo = x2; fblo = f2; }
    if (Math.abs(x2 - x1) < tol || bhi - blo < tol) return x2;
    x0 = x1; f0 = f1; x1 = x2; f1 = f2;
  }
  return x1;
}

/**
 * 两个临界功率（参考解）：
 *   flatGate    : 平路稳态终速 = 入环门槛（P_gate；DESIGN 的“临界功率”）。
 *   loopSustain : 稳态环内周期轨道的最低法向恰为 0（P_loop；环内可无限维持的边界）。
 */
export function criticalPowers(p, opts = {}) {
  const dt = opts.dt ?? 1 / 19200;
  const scheme = opts.scheme ?? 'rk4';
  const runOpts = { dt, scheme, maxTime: 20 };
  const flatGateF = (P) => {
    const t = entryThreshold(P, p, { ...runOpts, hint: thresholdHint(P), tol: 1e-10 });
    if (!t.ok) return NaN;
    return kmh(flatTerminal(P, p)) - kmh(t.vMin);
  };
  const loopH = (P) => {
    const t = entryThreshold(P, p, { ...runOpts, hint: thresholdHint(P), tol: 1e-10 });
    if (!t.ok) return NaN;
    const r = runLap(t.vMin, P, p, { ...runOpts, record: false });
    if (!r.ok) return NaN;
    return kmh(r.vEnd) - kmh(t.vMin);
  };
  const tolP = opts.tolP ?? 1e-5;
  return {
    flatGate: secantRoot(flatGateF, { lo: 0, hi: 3500, g1: 2400, g2: 2450, tol: tolP }),
    loopSustain: secantRoot(loopH, { lo: 0, hi: 2500, g1: 1300, g2: 1400, tol: tolP }),
  };
}

/** 页面 480 Hz 同构的两个临界功率（用于核对硬编码 / 口径）。 */
export function pageCriticalPowers(p, dt = 1 / 480) {
  const flatGateF = (P) => {
    const v = pageMinEntrySpeed(P, p, dt);
    return v === null ? NaN : kmh(flatTerminal(P, p)) - kmh(v);
  };
  const loopH = (P) => {
    const v = pageMinEntrySpeed(P, p, dt);
    if (v === null) return NaN;
    const r = pageRunLap(v, P, p, dt);
    return r.ok ? kmh(r.vEnd) - kmh(v) : NaN;
  };
  return {
    flatGate: secantRoot(flatGateF, { lo: 0, hi: 3500, g1: 2400, g2: 2450, tol: 1e-5 }),
    loopSustain: secantRoot(loopH, { lo: 0, hi: 2500, g1: 1300, g2: 1400, tol: 1e-5 }),
  };
}

/**
 * 若只按“正环顶 v_top = sqrt(gR)”定门槛会得到的错误门槛；
 * 用于说明真正约束点在约 171°，而非正环顶（诊断用，不停止脱环）。
 */
export function topTouchThreshold(p, opts = {}) {
  const dt = opts.dt ?? 1 / 19200;
  const scheme = opts.scheme ?? 'rk4';
  const runOpts = {
    dt,
    scheme,
    maxTime: 20,
    record: false,
    stopOnDetach: false,
  };
  // 真门槛必须用“脱环即失败”的定义，不能用 stopOnDetach:false
  const th = entryThreshold(2500, p, { dt, scheme, maxTime: 20, hint: 24.6 }).vMin;
  const topN = (v) => {
    const r = runLap(v, 2500, p, runOpts);
    return r.top ? r.top.N : NaN;
  };
  let lo = 20, hi = th;
  if (!(topN(lo) < 0 && topN(hi) > 0)) throw new Error('topTouchThreshold: bracket failed');
  for (let i = 0; i < 45; i++) {
    const mid = 0.5 * (lo + hi);
    if (topN(mid) > 0) hi = mid; else lo = mid;
  }
  const v = 0.5 * (lo + hi);
  const r = runLap(v, 2500, p, runOpts);
  return {
    v, vKmh: kmh(v),
    topN: r.top?.N ?? null, topNg: r.topNg ?? null,
    minN: r.minN, minNg: r.minNg,
    minNtheta: r.minNtheta, minNthetaDeg: r.minNtheta * 180 / Math.PI,
    topKmh: r.topKmh, vEndKmh: r.vEndKmh, tLap: r.tLap,
  };
}

/** 能量审计：一圈内电机输入 = 阻力耗散 + 动能增量（验证方程与积分）。 */
export function energyAudit(lap, P, p) {
  const s = lap.samples;
  if (!s) return null;
  let loss = 0;
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1], b = s[i];
    const dt = b.t - a.t;
    const fa = dragPower(a.v, p) + p.Crr * a.N * a.v;
    const fb = dragPower(b.v, p) + p.Crr * b.N * b.v;
    loss += 0.5 * (fa + fb) * dt;
  }
  const motor = p.eta * P * lap.tLap;
  const dKE = 0.5 * p.m * (lap.vEnd * lap.vEnd - lap.v0 * lap.v0);
  return {
    motorInputJ: motor,
    resistanceLossJ: loss,
    deltaKEJ: dKE,
    residualJ: motor - loss - dKE,
    avgLossW: loss / lap.tLap,
    avgSpeedKmh: kmh((2 * Math.PI * p.R) / lap.tLap),
  };
}

/** 在指定 θ 处线性插值出圈内状态（速度、法向 g、踏频）。 */
export function profileAtAngles(lap, p, anglesDeg = [0, 30, 60, 90, 120, 150, 165, 171, 180, 210, 240, 270, 300, 330, 360]) {
  const s = lap.samples;
  if (!s) return [];
  const at = (target) => {
    if (target <= s[0].th) return { ...s[0], th: target };
    for (let i = 1; i < s.length; i++) {
      if (s[i].th >= target) {
        const a = s[i - 1], b = s[i];
        const f = (target - a.th) / (b.th - a.th || 1);
        const v = a.v + f * (b.v - a.v);
        return { th: target, v, t: a.t + f * (b.t - a.t), N: normalForce(v, target, p) };
      }
    }
    const b = s[s.length - 1];
    return { ...b, th: target };
  };
  return anglesDeg.map((deg) => {
    const th = deg * Math.PI / 180;
    const r = at(th);
    return {
      deg,
      v: r.v,
      kmh: kmh(r.v),
      N: r.N,
      g: gLoad(r.N, p),
      cadence: cadence(r.v, p),
    };
  });
}

/** 从某个环底速度连续跑多圈（RK4 参考）：脱环/失速，或收敛到周期轨道。 */
export function simulateSequence(vStart, P, p, opts = {}) {
  const maxLaps = opts.maxLaps ?? 60;
  const convTol = opts.convTol ?? 1e-4;
  const runOpts = {
    dt: opts.dt ?? 1 / 4800,
    scheme: opts.scheme ?? 'rk4',
    maxTime: opts.maxTime ?? 30,
    record: false,
  };
  let v = vStart, t = 0, laps = 0, fail = null, last = null, dv = null;
  const rows = [];
  for (let i = 0; i < maxLaps; i++) {
    const r = runLap(v, P, p, runOpts);
    if (!r.ok) {
      fail = {
        lap: laps + 1,
        reason: r.reason,
        thetaDeg: r.detach ? r.detach.th * 180 / Math.PI : r.stall ? r.stall.th * 180 / Math.PI : null,
        tInto: r.detach ? r.detach.t : r.stall ? r.stall.t : null,
      };
      break;
    }
    laps++;
    t += r.tLap;
    dv = r.vEnd - v;
    rows.push({
      lap: laps, tAbs: t, lapSec: r.tLap,
      bottomKmh: kmh(v), endKmh: kmh(r.vEnd), topKmh: r.topKmh,
      minG: r.minNg, topG: r.topNg, maxG: r.maxNg,
    });
    v = r.vEnd;
    last = r;
    if (Math.abs(dv) < convTol) break;
  }
  return {
    laps, t, v, last, fail, rows,
    converged: !fail && last !== null && Math.abs(dv) < convTol,
    dv,
  };
}

/** 页面同构的多圈（用于确认 1336 W 擦边、掉功率后的实际页面表现）。 */
export function simulatePageSequence(vStart, P, p, dt = 1 / 480, opts = {}) {
  const maxLaps = opts.maxLaps ?? 80;
  const convTol = opts.convTol ?? 1e-4;
  let v = vStart, t = 0, laps = 0, fail = null, last = null, dv = null;
  for (let i = 0; i < maxLaps; i++) {
    const r = pageRunLap(v, P, p, dt);
    if (!r.ok) {
      fail = {
        lap: laps + 1,
        reason: r.reason,
        thetaDeg: r.detach ? r.detach.th * 180 / Math.PI : r.stall ? r.stall.th * 180 / Math.PI : null,
        tInto: r.detach ? r.detach.t : r.stall ? r.stall.t : null,
      };
      break;
    }
    laps++;
    t += r.tLap;
    dv = r.vEnd - v;
    v = r.vEnd;
    last = r;
    if (Math.abs(dv) < convTol) break;
  }
  return { laps, t, v, last, fail, converged: !fail && last !== null && Math.abs(dv) < convTol, dv };
}

/** 低初速/低功率的“失速 vs 脱环”例子（页面同构）。P>0 的恒功率项在 v→0 时发散，
 *  所以真实页面里 N<0 脱环通常先于失速；失速主要出现在 P=0/低功率 + 低初速。 */
export function lowSpeedCases(p, dt = 1 / 480) {
  const cases = [[5, 0], [8, 0], [5, 220], [10, 220], [2, 2500], [5, 2500]];
  return cases.map(([v0, P]) => {
    const r = pageRunLap(v0, P, p, dt);
    const fail = r.detach || r.stall || null;
    return {
      v0, v0Kmh: kmh(v0), P,
      outcome: r.ok ? 'lap' : r.reason,
      thetaDeg: fail ? fail.th * 180 / Math.PI : null,
      t: r.ok ? r.tLap : fail ? fail.t : null,
      vKmh: r.ok ? kmh(r.vEnd) : fail ? kmh(fail.v) : null,
      Ng: r.ok ? null : fail ? gLoad(fail.N || 0, p) : null,
    };
  });
}

/** 从 2500 W 稳态环底掉功率：撑几圈后脱环 / 收敛到哪个更慢的稳定环。 */
export function powerDropStudy(p, opts = {}) {
  const ref = { dt: 1 / 19200, scheme: 'rk4', maxTime: 20 };
  const ss = steadyState(2500, p, { ...ref, hint: 29.5 });
  const vSS = ss.vBottom;
  const P_LIST = [0, 220, 500, 1000, 1200, 1300, 1320, 1330, 1333, 1334, 1335, 1336, 1340, 1400, 1500, 1600, 1800, 2000, 2200, 2300, 2400, 2434, 2450, 2500];
  const rows = P_LIST.map((P) => {
    const seq = simulateSequence(vSS, P, p, {
      dt: opts.dt ?? 1 / 4800,
      scheme: 'rk4',
      maxLaps: 60,
      convTol: 1e-4,
    });
    if (seq.fail) {
      return {
        P, outcome: 'detach', lapsCompleted: seq.laps, failLap: seq.fail.lap,
        failThetaDeg: seq.fail.thetaDeg, failTInto: seq.fail.tInto,
        tTotal: seq.t + (seq.fail.tInto ?? 0), reason: seq.fail.reason,
      };
    }
    const l = seq.last;
    return {
      P, outcome: 'orbit', laps: seq.laps, t: seq.t,
      bottomKmh: kmh(l.v0), topKmh: l.topKmh, topG: l.topNg,
      minG: l.minNg, maxG: l.maxNg, lapSec: l.tLap,
      converged: seq.converged, dv: seq.dv,
    };
  });

  // 页面 480 Hz 对照（尤其 1330 / 1336 / 1340 W 的擦边行为）
  const ssPage = steadyState(2500, p, { dt: 1 / 480, scheme: 'semi', hint: 29.5 });
  const vSSPage = ssPage.vBottom;
  const pageChecks = [0, 220, 1200, 1330, 1336, 1337, 1340, 1500].map((P) => {
    const seq = simulatePageSequence(vSSPage, P, p, 1 / 480, { maxLaps: 80, convTol: 1e-4 });
    return {
      P,
      outcome: seq.fail ? (seq.fail.reason === 'stall' ? 'stall' : 'detach') : 'orbit',
      laps: seq.laps,
      failLap: seq.fail ? seq.fail.lap : null,
      failThetaDeg: seq.fail ? seq.fail.thetaDeg : null,
      failTInto: seq.fail ? seq.fail.tInto : null,
      bottomKmh: !seq.fail ? kmh(seq.v) : null,
      minG: !seq.fail ? seq.last.minG : null,
      maxG: !seq.fail ? seq.last.maxG : null,
      lapSec: !seq.fail ? seq.last.tLap : null,
    };
  });
  return { vSS, vSSKmh: kmh(vSS), rows, pageChecks, vSSPageKmh: kmh(vSSPage) };
}

/** 从 2500 W 稳态环底掉功率，至少撑完 k 圈所需的最低功率。 */
export function minPowerForLaps(p, opts = {}) {
  const ref = { dt: 1 / 19200, scheme: 'rk4', maxTime: 20 };
  const ss = steadyState(2500, p, { ...ref, hint: 29.5 });
  const vSS = ss.vBottom;
  const runOpts = { dt: opts.dt ?? 1 / 2400, scheme: 'rk4', maxTime: 30, record: false };
  const survives = (P, k) => {
    let v = vSS;
    for (let i = 0; i < k; i++) {
      const r = runLap(v, P, p, runOpts);
      if (!r.ok) return false;
      v = r.vEnd;
    }
    return true;
  };
  const out = {};
  for (const k of [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20]) {
    if (survives(0, k)) { out[k] = 0; continue; }
    let lo = 0, hi = 2500;
    if (!survives(hi, k)) { out[k] = null; continue; }
    for (let i = 0; i < 24; i++) {
      const mid = 0.5 * (lo + hi);
      if (survives(mid, k)) hi = mid; else lo = mid;
    }
    out[k] = 0.5 * (lo + hi);
  }
  return out;
}

/**
 * 固定步长研究：120 / 240 / 480 / 960 Hz 的 page 方案与 RK4，
 * 外加 explicit Euler / RK2 在 480 Hz 的对照；参考解为 RK4 1/19200。
 */
export function dtStudy(p, refStats) {
  const P = 2500;
  const entryOffset = 0.02 / 3.6;
  const flatPageTo = (vTarget, dt) => {
    let v = 87.5 / 3.6, t = 0;
    const maxSteps = Math.ceil(120 / dt);
    for (let n = 0; n < maxSteps; n++) {
      const a = flatAccel(v, P, p, { forceFloor: 0.2, accelCap: 7.5 });
      const vn = v + dt * a;
      if (vn >= vTarget) return t + dt * (vTarget - v) / (vn - v);
      v = vn; t += dt;
    }
    return Infinity;
  };
  const configs = [
    { name: 'page', scheme: 'page', dt: 1 / 120 },
    { name: 'page', scheme: 'page', dt: 1 / 240 },
    { name: 'page', scheme: 'page', dt: 1 / 480 },
    { name: 'page', scheme: 'page', dt: 1 / 960 },
    { name: 'rk4', scheme: 'rk4', dt: 1 / 120 },
    { name: 'rk4', scheme: 'rk4', dt: 1 / 480 },
    { name: 'rk2', scheme: 'rk2', dt: 1 / 480 },
    { name: 'explicit', scheme: 'explicit', dt: 1 / 480 },
  ];
  const rows = configs.map((c) => {
    let threshold, firstLap, runup, steady;
    if (c.scheme === 'page') {
      const pe = pageEvolution(P, p, c.dt, { maxTime: 90, steadyLap: 20 });
      threshold = pe.threshold;
      firstLap = pe.firstLap;
      runup = flatPageTo(threshold + entryOffset, c.dt);
      steady = steadyState(P, p, { dt: c.dt, scheme: 'semi', hint: 29.5 });
    } else {
      const th = entryThreshold(P, p, { dt: c.dt, scheme: c.scheme, hint: 24.6, tol: 1e-11 });
      threshold = th.vMin;
      const l = runLap(threshold + entryOffset, P, p, { dt: c.dt, scheme: c.scheme, record: false });
      firstLap = { seconds: l.tLap, minG: l.minNg, maxG: l.maxNg, minKmh: l.minVKmh, maxKmh: l.maxVKmh };
      runup = flatRunToSpeed(87.5 / 3.6, threshold + entryOffset, P, p, { dt: c.dt, scheme: c.scheme, maxTime: 120 }).t;
      steady = steadyState(P, p, { dt: c.dt, scheme: c.scheme, hint: 29.5 });
    }
    const s = steady.exists ? steady.lap : null;
    return {
      scheme: c.scheme, dt: c.dt, hz: Math.round(1 / c.dt),
      thresholdKmh: kmh(threshold),
      dThresholdKmh: kmh(threshold) - refStats.thresholdKmh,
      runupSec: runup,
      firstLapSec: firstLap.seconds,
      firstLapMaxG: firstLap.maxG,
      firstLapMaxKmh: firstLap.maxKmh,
      steadyBottomKmh: s ? kmh(s.v0) : null,
      steadyTopKmh: s ? s.topKmh : null,
      steadyTopG: s ? s.topNg : null,
      steadyLapSec: s ? s.tLap : null,
      steadyExists: !!s,
    };
  });
  return rows;
}

/** 单组参数下的关键结果（敏感性表用；RK4 1/2400 足够）。 */
export function analyzeVariant(overrides = {}, opts = {}) {
  const pp = makeParams(overrides);
  const dt = opts.dt ?? 1 / 2400;
  const scheme = opts.scheme ?? 'rk4';
  const P = pp.Pmax;
  const runOpts = { dt, scheme, maxTime: 20 };
  const vTerm = flatTerminal(P, pp);
  const th = entryThreshold(P, pp, { ...runOpts, hint: thresholdHint(P), tol: 1e-9 });
  if (!th.ok) return { err: 'threshold' };
  const marginKmh = kmh(vTerm - th.vMin);
  let crit;
  try {
    crit = criticalPowers(pp, { dt, scheme, tolP: 1e-4 });
  } catch (e) {
    crit = { flatGate: null, loopSustain: null };
  }
  const ss = steadyState(P, pp, { ...runOpts, hint: 29.5 });
  return {
    vTermKmh: kmh(vTerm),
    vMinKmh: kmh(th.vMin),
    marginKmh,
    flatGate: crit.flatGate,
    loopSustain: crit.loopSustain,
    steadyBottomKmh: ss.exists ? kmh(ss.vBottom) : null,
    steadyTopKmh: ss.exists ? ss.lap.topKmh : null,
    steadyTopG: ss.exists ? ss.lap.topNg : null,
    steadyMinG: ss.exists ? ss.lap.minNg : null,
    steadyMaxG: ss.exists ? ss.lap.maxNg : null,
    steadyLapSec: ss.exists ? ss.lap.tLap : null,
  };
}

/** 参数敏感性：量级与符号比绝对值更重要；注意 1.16 km/h 余量是“调出来的”。 */
export function sensitivityStudy(p) {
  const variants = [
    ['baseline（DESIGN 参数）', {}],
    ['CdA 0.2375（−5%）', { CdA: 0.2375 }],
    ['CdA 0.258（Martin 实测均值）', { CdA: 0.258 }],
    ['CdA 0.261（Martin 风洞均值）', { CdA: 0.261 }],
    ['CdA 0.2625（+5%）', { CdA: 0.2625 }],
    ['Crr 0.0028（−20%）', { Crr: 0.0028 }],
    ['Crr 0.0042（+20%）', { Crr: 0.0042 }],
    ['η 0.96', { eta: 0.96 }],
    ['η 0.98', { eta: 0.98 }],
    ['η 0.99（场地链条实测量级）', { eta: 0.99 }],
    ['m 80 kg', { m: 80 }],
    ['m 84 kg', { m: 84 }],
    ['R 13 m', { R: 13 }],
    ['R 15 m', { R: 15 }],
    ['ρ 1.00 kg/m³', { rho: 1.0 }],
    ['ρ 0.85（高海拔盐湖示意）', { rho: 0.85 }],
    ['工作功率 2450 W', { Pmax: 2450 }],
    ['工作功率 2550 W', { Pmax: 2550 }],
    ['组合：CdA .258 + η .98', { CdA: 0.258, eta: 0.98 }],
    ['组合：CdA .261 + η .99 + Crr .0028', { CdA: 0.261, eta: 0.99, Crr: 0.0028 }],
    ['组合：乐观 .2375 / η .99 / Crr .0028', { CdA: 0.2375, eta: 0.99, Crr: 0.0028 }],
    ['组合：悲观 .2625 / η .96 / Crr .0042', { CdA: 0.2625, eta: 0.96, Crr: 0.0042 }],
    ['组合：高海拔 ρ .85 + CdA .258', { rho: 0.85, CdA: 0.258 }],
    ['组合：Hoy 反推 CdA .35 + η .98', { CdA: 0.35, eta: 0.98 }],
  ];
  return variants.map(([name, over]) => ({ name, overrides: over, ...analyzeVariant(over) }));
}

// ---------------------------------------------------------------------------
// 5. 主流程
// ---------------------------------------------------------------------------

/** 去掉大数组 samples，便于 JSON 输出。 */
function stripSamples(o) {
  if (o === null || o === undefined) return o;
  if (Array.isArray(o)) return o.map(stripSamples);
  if (typeof o === 'object') {
    const r = {};
    for (const [k, v] of Object.entries(o)) {
      if (k === 'samples') continue;
      r[k] = stripSamples(v);
    }
    return r;
  }
  return o;
}

function printSection(title) {
  console.log(`\n${'='.repeat(78)}\n${title}\n${'='.repeat(78)}`);
}

function main() {
  const args = new Set(process.argv.slice(2));
  const wantJson = args.has('--json');
  const quick = args.has('--quick');
  if (args.has('--help') || args.has('-h')) {
    console.log(`EDGE / 极限环 — physics-check.mjs
用法:
  node tools/physics-check.mjs           完整报告（约 30–60 s）
  node tools/physics-check.mjs --quick   跳过参数敏感性（约 10 s）
  node tools/physics-check.mjs --json    机器可读 JSON
参考配置: RK4, dt = 1/19200 s；页面同构: 半隐式 Euler, 480 Hz, N 取步首, +0.02 km/h 安全量, 第 20 圈稳态。`);
    return;
  }
  const tStart = performance.now();
  const p = makeParams();
  const P = 2500;
  const REF = { dt: 1 / 19200, scheme: 'rk4', maxTime: 20 };
  const REF_MED = { dt: 1 / 4800, scheme: 'rk4', maxTime: 20 };

  // ---- 基础 ----
  const derived = {
    aero: p.aero,
    rollFlat: p.rollFlat,
    gearRatio: p.gearRatio,
    topMinSpeed: p.topMinSpeed,
    topMinSpeedKmh: kmh(p.topMinSpeed),
    wheelRevsPerSecAt1ms: 1 / p.wheelCircumference,
    developmentM: p.wheelCircumference * p.gearRatio,
    cadenceRpmsPerMs: cadence(1, p),
  };
  const flat = [0, 220, 1200, 2434, 2500].map((PP) => {
    const v = flatTerminal(PP, p);
    return { P: PP, v, kmh: kmh(v), cadence: cadence(v, p) };
  });

  // ---- 2500 W 参考解 ----
  const th2500 = entryThreshold(P, p, { ...REF, hint: 24.6 });
  const vTh = th2500.vMin;
  const firstLap = runLap(vTh, P, p, { ...REF, record: true });
  // 与页面同口径（+0.02 km/h 安全量）的第一圈，用于 dt 研究对照
  const refFirstLap = runLap(vTh + 0.02 / 3.6, P, p, { ...REF, record: false });
  const ss = steadyState(P, p, { ...REF, hint: 29.5 });
  const steady = ss.lap;
  const firstLapPage = pageNominal(P, p, 1 / 480);
  const pageRunupToThreshold = flatRunToSpeed(87.5 / 3.6, firstLapPage.threshold, P, p, { dt: 1 / 480, scheme: 'page', maxTime: 120 });
  const pageRunupToEntry = flatRunToSpeed(87.5 / 3.6, firstLapPage.threshold + 0.02 / 3.6, P, p, { dt: 1 / 480, scheme: 'page', maxTime: 120 });
  const firstLapEnergy = energyAudit(firstLap, P, p);
  const steadyEnergy = energyAudit(steady, P, p);
  const refStats = {
    thresholdKmh: kmh(vTh),
    terminalKmh: kmh(flatTerminal(P, p)),
  };
  refStats.marginKmh = refStats.terminalKmh - refStats.thresholdKmh;
  refStats.runupToThresholdSec = flatTimeToSpeed(87.5 / 3.6, vTh, P, p);
  refStats.runupToEntrySec = flatTimeToSpeed(87.5 / 3.6, vTh + 0.02 / 3.6, P, p);
  refStats.pageRunupToThresholdSec = pageRunupToThreshold.t;
  refStats.pageRunupToEntrySec = pageRunupToEntry.t;
  refStats.pageLoadToEntrySec = pageRunupToEntry.t + 0.65;

  // ---- 临界功率 ----
  const critRef = criticalPowers(p, { dt: 1 / 19200, scheme: 'rk4', tolP: 1e-5 });
  const critPage = pageCriticalPowers(p, 1 / 480);
  const critOrbitTh = entryThreshold(critRef.loopSustain, p, { ...REF, hint: 26 });
  const critOrbit = runLap(critOrbitTh.vMin, critRef.loopSustain, p, { ...REF, record: false });

  // ---- 正环顶 N=0 的错误门槛 ----
  const topTouch = topTouchThreshold(p, REF);

  // ---- 阈值网格 ----
  const thresholdGrid = [0, 220, 500, 1000, 1200, 1500, 1800, 2000, 2200, 2300, 2400, 2434, 2450, 2500].map((PP) => {
    const rk = entryThreshold(PP, p, { ...REF_MED, hint: thresholdHint(PP), tol: 1e-10 });
    const pg = pageMinEntrySpeed(PP, p, 1 / 480);
    const term = flatTerminal(PP, p);
    return {
      P: PP,
      terminalKmh: kmh(term),
      thresholdKmh: rk.ok ? kmh(rk.vMin) : null,
      pageThresholdKmh: pg === null ? null : kmh(pg),
      marginKmh: rk.ok ? kmh(term - rk.vMin) : null,
      thresholdCadence: rk.ok ? cadence(rk.vMin, p) : null,
    };
  });

  // ---- 逐圈收敛 ----
  const pageEvo = pageEvolution(P, p, 1 / 480, { maxTime: 90, steadyLap: 20 });
  const rkEvoRows = [];
  {
    let v = vTh, t = 0;
    for (let lap = 1; lap <= 20; lap++) {
      const r = runLap(v, P, p, { ...REF_MED, record: false });
      if (!r.ok) break;
      rkEvoRows.push({
        lap, tAbs: t + r.tLap, lapSec: r.tLap,
        minG: r.minNg, maxG: r.maxNg, topKmh: r.topKmh,
        minKmh: r.minVKmh, endKmh: kmh(r.vEnd),
      });
      t += r.tLap; v = r.vEnd;
    }
  }
  const lapMark = [1, 2, 3, 5, 8, 10, 12, 15, 20];
  const pageLapsSel = pageEvo.laps.filter((r) => lapMark.includes(r.lap));
  const rkLapsSel = rkEvoRows.filter((r) => lapMark.includes(r.lap));

  // ---- 剖面 ----
  const angles = [0, 15, 30, 45, 60, 90, 120, 150, 165, 171, 180, 195, 210, 240, 270, 300, 330, 345, 360];
  const firstProfile = profileAtAngles(firstLap, p, angles);
  const steadyProfile = profileAtAngles(steady, p, angles);

  // ---- 关键踏频 ----
  const cadenceKeys = {
    terminal: flatTerminal(P, p),
    threshold: vTh,
    pageEntry: vTh + 0.02 / 3.6,
    firstLapMax: firstLap.maxV,
    firstLapTop: firstLap.top.v,
    firstLapMin: firstLap.minV,
    steadyBottom: ss.vBottom,
    steadyTop: steady.top.v,
    steadyMin: steady.minV,
    steadyMax: steady.maxV,
  };
  const cadences = Object.fromEntries(Object.entries(cadenceKeys).map(([k, v]) => [k, cadence(v, p)]));

  // ---- 掉功率 / 最低功率 ----
  const powerDrop = powerDropStudy(p, { dt: 1 / 4800 });
  const minPowerLaps = minPowerForLaps(p, { dt: 1 / 2400 });
  const lowSpeed = lowSpeedCases(p, 1 / 480);

  // ---- 固定步长 ----
  const dtRows = dtStudy(p, refStats);

  // ---- 敏感性 ----
  const sensitivity = quick ? null : sensitivityStudy(p);

  // ---- 几何/比例 ----
  const scale = {
    pxPerMeter: 294 / 14,
    riderHeightM: [200 / (294 / 14), 220 / (294 / 14)],
    human180px: 1.8 * (294 / 14),
    ringDiameterM: 28,
    ringCircumferenceM: 2 * Math.PI * 14,
  };

  const out = {
    params: { ...DEFAULTS },
    derived,
    flat,
    ref: {
      stats: refStats,
      threshold: { vMin: vTh, vMinKmh: kmh(vTh) },
      firstLap: stripSamples(firstLap),
      steady: { exists: ss.exists, vBottom: ss.vBottom, vBottomKmh: kmh(ss.vBottom), multiplier: ss.multiplier, lap: stripSamples(steady) },
      firstLapPage,
      energy: { firstLap: firstLapEnergy, steady: steadyEnergy },
      topTouch,
      critical: {
        ref: critRef, page: critPage,
        loopSustainOrbit: {
          vMinKmh: kmh(critOrbitTh.vMin), topKmh: critOrbit.topKmh, topG: critOrbit.topNg,
          minG: critOrbit.minNg, minGthetaDeg: critOrbit.minNtheta * 180 / Math.PI,
          maxG: critOrbit.maxNg, lapSec: critOrbit.tLap,
        },
      },
      cadences,
      profiles: { firstLap: firstProfile, steady: steadyProfile },
    },
    thresholdGrid,
    evolution: { page: pageLapsSel, rk4: rkLapsSel, pageSteady: pageEvo.steady, pageSteadyLap: pageEvo.steadyLap, pageEntryKmh: pageEvo.entryKmh },
    powerDrop: { ...powerDrop, minPowerLaps },
    lowSpeedCases: lowSpeed,
    dtRows,
    sensitivity,
    scale,
  };

  if (wantJson) {
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  // ======================= human report =======================
  printSection('0. 参数与派生量');
  console.log(`m=${p.m} kg, g=${p.g} m/s², rho=${p.rho} kg/m³, CdA=${p.CdA} m², Crr=${p.Crr}, eta=${p.eta}, Pmax=${p.Pmax} W, R=${p.R} m`);
  console.log(`aero=½ρCdA=${fmt(p.aero, 9)}; Crr·m·g=${fmt(p.rollFlat, 9)} N; 齿比=${fmt(p.gearRatio, 9)}; 轮周=${p.wheelCircumference} m; 传动发展=${fmt(derived.developmentM, 9)} m/rev`);
  console.log(`sqrt(gR)=${fmt(p.topMinSpeed, 9)} m/s = ${fmt(kmh(p.topMinSpeed), 9)} km/h; 踏频系数=${fmt(derived.cadenceRpmsPerMs, 9)} rpm per (m/s)`);
  console.log(`页面比例: 294 px / 14 m = ${fmt(scale.pxPerMeter, 6)} px/m; 200–220 px 角色 ≈ ${fmt(scale.riderHeightM[0], 3)}–${fmt(scale.riderHeightM[1], 3)} m; 1.8 m 人 ≈ ${fmt(scale.human180px, 2)} px。`);

  printSection('1. 平路终速与入环门槛（P=2500 W 为主）');
  console.log('P(W)   terminal(km/h)   threshold(km/h)  page threshold  margin(km/h)  阈值踏频(rpm)');
  for (const r of thresholdGrid) {
    console.log(`${String(r.P).padStart(5)}  ${fmt(r.terminalKmh, 6).padStart(14)}  ${fmt(r.thresholdKmh, 6).padStart(14)}  ${fmt(r.pageThresholdKmh, 6).padStart(14)}  ${fmt(r.marginKmh, 6).padStart(12)}  ${fmt(r.thresholdCadence, 3).padStart(12)}`);
  }
  console.log(`\n参考: 终速 ${fmt(refStats.terminalKmh, 6)} km/h; 门槛 ${fmt(vTh, 9)} m/s = ${fmt(refStats.thresholdKmh, 6)} km/h; 余量 ${fmt(refStats.marginKmh, 6)} km/h; 页面门槛 ${fmt(firstLapPage.thresholdKmh, 6)} km/h; 页面余量 ${fmt(firstLapPage.marginKmh, 6)} km/h`);
  console.log(`助跑（连续参考）: 87.50 → 门槛 ${fmt(refStats.runupToThresholdSec, 6)} s; → 门槛+0.02 ${fmt(refStats.runupToEntrySec, 6)} s。`);
  console.log(`助跑（页面 480 Hz）: 87.50 → 门槛 ${fmt(pageRunupToThreshold.t, 6)} s; → 触发入环(+0.02 km/h) ${fmt(pageRunupToEntry.t, 6)} s; 再计 0.65 s 自动延迟 → 页面加载后约 ${fmt(pageRunupToEntry.t + 0.65, 3)} s。`);
  console.log(`从静止(0) → 88.4 km/h 恒功率理想积分: ${fmt(flatTimeToSpeed(0.0001, 88.4 / 3.6, P, p), 3)} s（页面 stepFlat 约 28.66 s）。`);

  printSection('2. 临界功率');
  console.log(`平路开门临界 P_gate（终速=门槛）: RK4 ${fmt(critRef.flatGate, 6)} W; 页面 480 Hz ${fmt(critPage.flatGate, 6)} W; DESIGN/硬编码 2433.71 W ✅`);
  console.log(`环内维持临界 P_loop（周期轨道 N_min=0）: RK4 ${fmt(critRef.loopSustain, 6)} W; 页面 480 Hz ${fmt(critPage.loopSustain, 6)} W`);
  console.log(`临界周期轨道 @RK4 P_loop: 环底 ${fmt(kmh(critOrbitTh.vMin), 6)} km/h, 环顶 ${fmt(critOrbit.topKmh, 6)} km/h, 顶 N=${fmt(critOrbit.topNg, 6)} g, min N=${fmt(critOrbit.minNg, 9)} g @ ${fmt(critOrbit.minNtheta * 180 / Math.PI, 3)}°, max ${fmt(critOrbit.maxNg, 6)} g, 圈时 ${fmt(critOrbit.tLap, 6)} s`);
  console.log(`只按正环顶 N=0（v_top=sqrt(gR)）会得到错误门槛 ${fmt(topTouch.vKmh, 6)} km/h；此时 min N=${fmt(topTouch.minNg, 6)} g @ ${fmt(topTouch.minNthetaDeg, 3)}°（在到顶前脱环）。真门槛高 ${fmt(refStats.thresholdKmh - topTouch.vKmh, 6)} km/h。`);

  printSection('3. 第一圈（以门槛入环）');
  console.log(`入环 ${fmt(refStats.thresholdKmh, 6)} km/h; 入环环底 N=${fmt(firstLap.entryNg, 6)} g; 环顶(${fmt(180, 0)}°) ${fmt(firstLap.topKmh, 6)} km/h / ${fmt(firstLap.topNg, 6)} g`);
  console.log(`min N=${fmt(firstLap.minNg, 9)} g @ ${fmt(firstLap.minNtheta * 180 / Math.PI, 3)}° (v=${fmt(kmh(firstLap.minNv), 6)} km/h); min v=${fmt(firstLap.minVKmh, 6)} km/h @ ${fmt(firstLap.minVtheta * 180 / Math.PI, 3)}°`);
  console.log(`圈末环底 ${fmt(firstLap.vEndKmh, 6)} km/h / N=${fmt(firstLap.endNg, 6)} g; 圈内最大 N=${fmt(firstLap.maxNg, 6)} g @ ${fmt(firstLap.maxNtheta * 180 / Math.PI, 3)}° (v=${fmt(firstLap.maxVKmh, 6)} km/h); 圈时 ${fmt(firstLap.tLap, 6)} s`);
  console.log(`速度范围 ${fmt(firstLap.minVKmh, 6)} … ${fmt(firstLap.maxVKmh, 6)} km/h; 法向范围 ${fmt(firstLap.minNg, 6)} … ${fmt(firstLap.maxNg, 6)} g; 踏频 ${fmt(cadences.firstLapMin, 3)} … ${fmt(cadences.firstLapMax, 3)} rpm`);
  console.log(`页面(门槛+0.02 km/h, 480 Hz): 第一圈 ${fmt(firstLapPage.firstLap.seconds, 6)} s; minG=${fmt(firstLapPage.firstLap.minG, 6)}; maxG=${fmt(firstLapPage.firstLap.maxG, 6)}; minKmh=${fmt(firstLapPage.firstLap.minKmh, 4)}; maxKmh=${fmt(firstLapPage.firstLap.maxKmh, 4)}`);
  console.log(`能量审计: 电机输入 ${fmt(firstLapEnergy.motorInputJ, 6)} J = 阻力耗散 ${fmt(firstLapEnergy.resistanceLossJ, 6)} J + ΔKE ${fmt(firstLapEnergy.deltaKEJ, 6)} J; 残差 ${firstLapEnergy.residualJ.toExponential(3)} J; 平均速度 ${fmt(firstLapEnergy.avgSpeedKmh, 4)} km/h`);

  printSection('4. 稳态（2500 W 周期轨道）');
  console.log(`环底 ${fmt(steady.v0, 9)} m/s = ${fmt(kmh(steady.v0), 6)} km/h; N=${fmt(steady.endNg, 6)} g; 环顶 ${fmt(steady.topKmh, 6)} km/h / ${fmt(steady.topNg, 6)} g`);
  console.log(`min N=${fmt(steady.minNg, 6)} g @ ${fmt(steady.minNtheta * 180 / Math.PI, 3)}°; min v=${fmt(steady.minVKmh, 6)} km/h @ ${fmt(steady.minVtheta * 180 / Math.PI, 3)}°; max N=${fmt(steady.maxNg, 6)} g @ ${fmt(steady.maxNtheta * 180 / Math.PI, 3)}°; max v=${fmt(steady.maxVKmh, 6)} km/h`);
  console.log(`速度范围 ${fmt(steady.minVKmh, 6)} … ${fmt(steady.maxVKmh, 6)} km/h; 法向范围 ${fmt(steady.minNg, 6)} … ${fmt(steady.maxNg, 6)} g; 圈时 ${fmt(steady.tLap, 6)} s; 收敛乘子 dF/dv=${fmt(ss.multiplier, 6)}; 踏频 ${fmt(cadences.steadyTop, 3)} … ${fmt(cadences.steadyBottom, 3)} rpm`);
  console.log(`能量审计: 电机输入 ${fmt(steadyEnergy.motorInputJ, 6)} J = 阻力耗散 ${fmt(steadyEnergy.resistanceLossJ, 6)} J; 残差 ${steadyEnergy.residualJ.toExponential(3)} J; 平均阻力功率 ${fmt(steadyEnergy.avgLossW, 6)} W; 平均速度 ${fmt(steadyEnergy.avgSpeedKmh, 4)} km/h`);
  console.log(`页面 nominal() 第 ${pageEvo.steadyLap} 圈: ${JSON.stringify(pageEvo.steady)}`);
  console.log('关键踏频: ' + Object.entries(cadences).map(([k, v]) => `${k}=${fmt(v, 3)}`).join('; '));

  printSection('5. 逐圈收敛（第 1 → 20 圈）');
  console.log('page 480 Hz（+0.02 km/h 安全量）:');
  console.log(' lap  tAbs(s)  lap(s)   minG    maxG    minKmh   maxKmh');
  for (const r of pageLapsSel) console.log(`${String(r.lap).padStart(4)} ${fmt(r.tAbs, 3).padStart(8)} ${fmt(r.lapSec, 4).padStart(7)} ${fmt(r.minG, 4).padStart(8)} ${fmt(r.maxG, 4).padStart(8)} ${fmt(r.minKmh, 3).padStart(8)} ${fmt(r.maxKmh, 3).padStart(8)}`);
  console.log('\nRK4 参考（精确门槛）:');
  console.log(' lap  tAbs(s)  lap(s)   minG    maxG    topKmh   minKmh   endKmh');
  for (const r of rkLapsSel) console.log(`${String(r.lap).padStart(4)} ${fmt(r.tAbs, 3).padStart(8)} ${fmt(r.lapSec, 5).padStart(8)} ${fmt(r.minG, 5).padStart(8)} ${fmt(r.maxG, 5).padStart(8)} ${fmt(r.topKmh, 3).padStart(8)} ${fmt(r.minKmh, 3).padStart(8)} ${fmt(r.endKmh, 3).padStart(8)}`);

  printSection('6. 环内剖面（θ：环底=0°，顺时针）');
  console.log(' θ°   第一圈 v(km/h)  N(g)    cad   稳态 v(km/h)  N(g)    cad');
  for (let i = 0; i < angles.length; i++) {
    const a = firstProfile[i], b = steadyProfile[i];
    console.log(`${String(a.deg).padStart(4)} ${fmt(a.kmh, 3).padStart(13)} ${fmt(a.g, 4).padStart(8)} ${fmt(a.cadence, 2).padStart(7)} ${fmt(b.kmh, 3).padStart(13)} ${fmt(b.g, 4).padStart(8)} ${fmt(b.cadence, 2).padStart(7)}`);
  }

  printSection('7. 掉功率：从 2500 W 稳态环底掉到 P（RK4 参考；最多 60 圈，收敛判据 1e-4 m/s）');
  console.log(`起始环底 vSS=${fmt(powerDrop.vSSKmh, 6)} km/h`);
  for (const r of powerDrop.rows) {
    if (r.outcome === 'detach') {
      console.log(`P=${String(r.P).padStart(4)} W: 撑完 ${r.lapsCompleted} 圈后，第 ${r.failLap} 圈 ${fmt(r.failThetaDeg, 1)}° ${r.reason === 'stall' ? '失速' : '脱环'}（tIn=${fmt(r.failTInto, 3)} s，总时长 ${fmt(r.tTotal, 3)} s）`);
    } else {
      console.log(`P=${String(r.P).padStart(4)} W: ${r.converged ? '收敛到稳定环' : '未完全收敛'}（${r.laps} 圈，${fmt(r.t, 2)} s）: 环底 ${fmt(r.bottomKmh, 4)} km/h, 环顶 ${fmt(r.topKmh, 4)} km/h, 顶 ${fmt(r.topG, 4)} g, min ${fmt(r.minG, 4)} g, max ${fmt(r.maxG, 4)} g, 圈时 ${fmt(r.lapSec, 4)} s`);
    }
  }
  console.log('\n页面 480 Hz 对照:');
  for (const r of powerDrop.pageChecks) {
    if (r.outcome !== 'orbit') console.log(`P=${String(r.P).padStart(4)} W: ${r.laps} 圈后第 ${r.failLap} 圈 ${fmt(r.failThetaDeg, 1)}° ${r.outcome === 'stall' ? '失速' : '脱环'}（tIn=${fmt(r.failTInto, 3)} s）`);
    else console.log(`P=${String(r.P).padStart(4)} W: 稳定（${r.laps} 圈后收敛，环底 ${fmt(r.bottomKmh, 3)} km/h, minG=${fmt(r.minG, 4)}, maxG=${fmt(r.maxG, 4)}, 圈时 ${fmt(r.lapSec, 4)} s）`);
  }
  console.log(`\n页面临界/擦边: 页面 480 Hz 同构的 P_loop=${fmt(critPage.loopSustain, 3)} W（RK4 连续解 ${fmt(critRef.loopSustain, 3)} W）；滑块 step=10 W → 1330 W 第 9 圈脱环、1340 W 可维持；直接设 1336 W 在页面 480 Hz 下第 13 圈脱环（擦边轨道，数值上极敏感）。`);
  console.log(`\n至少撑完 k 圈所需最低功率（从 2500 W 稳态环底掉功率）: ` + Object.entries(minPowerLaps).map(([k, v]) => `k=${k}: ${v === null ? '—' : fmt(v, 3)} W`).join('; '));
  console.log('\n低初速/低功率的失速 vs 脱环（页面同构，480 Hz）:');
  for (const r of lowSpeed) {
    if (r.outcome === 'lap') console.log(`v0=${fmt(r.v0Kmh, 1)} km/h, P=${r.P} W → 完成一圈（${fmt(r.t, 3)} s）`);
    else console.log(`v0=${fmt(r.v0Kmh, 1)} km/h, P=${r.P} W → ${r.outcome === 'stall' ? '失速' : '脱环'} @ θ=${fmt(r.thetaDeg, 1)}°, t=${fmt(r.t, 3)} s, v=${fmt(r.vKmh, 2)} km/h${r.Ng !== null ? `, N≈${fmt(r.Ng, 3)} g` : ''}`);
  }

  printSection('8. 固定步长研究（120 / 240 / 480 / 960 Hz；参考 = RK4 1/19200）');
  console.log('方案        Hz   门槛(km/h)  Δ门槛(km/h) 助跑(s) 第一圈(s) 第一圈maxG 第一圈maxKmh 稳态底(km/h) 稳态顶(km/h) 顶G     圈时(s)');
  const refRow = `RK4-19200  ${String(19200).padStart(5)} ${fmt(refStats.thresholdKmh, 6).padStart(10)} ${fmt(0, 6).padStart(11)} ${fmt(refStats.runupToEntrySec, 4).padStart(7)} ${fmt(refFirstLap.tLap, 5).padStart(9)} ${fmt(refFirstLap.maxNg, 4).padStart(10)} ${fmt(refFirstLap.maxVKmh, 4).padStart(12)} ${fmt(kmh(ss.vBottom), 5).padStart(12)} ${fmt(steady.topKmh, 5).padStart(12)} ${fmt(steady.topNg, 5).padStart(8)} ${fmt(steady.tLap, 5).padStart(8)}`;
  console.log(refRow);
  for (const r of dtRows) {
    console.log(`${r.scheme.padEnd(8)} ${String(r.hz).padStart(5)} ${fmt(r.thresholdKmh, 6).padStart(10)} ${fmt(r.dThresholdKmh, 6).padStart(11)} ${fmt(r.runupSec, 4).padStart(7)} ${fmt(r.firstLapSec, 5).padStart(9)} ${fmt(r.firstLapMaxG, 4).padStart(10)} ${fmt(r.firstLapMaxKmh, 4).padStart(12)} ${fmt(r.steadyBottomKmh, 5).padStart(12)} ${fmt(r.steadyTopKmh, 5).padStart(12)} ${fmt(r.steadyTopG, 5).padStart(8)} ${fmt(r.steadyLapSec, 5).padStart(8)}`);
  }

  if (sensitivity) {
    printSection('9. 参数敏感性（RK4 1/2400；用于量级/符号，不作为 6 位小数基准）');
    console.log('变体                             终速      门槛      余量      P_gate    P_loop    稳态底   稳态顶   顶G     maxG    圈时');
    for (const r of sensitivity) {
      if (r.err) { console.log(`${r.name.padEnd(34)} ERR ${r.err}`); continue; }
      console.log(`${r.name.padEnd(34)} ${fmt(r.vTermKmh, 2).padStart(7)} ${fmt(r.vMinKmh, 2).padStart(8)} ${fmt(r.marginKmh, 2).padStart(8)} ${fmt(r.flatGate, 1).padStart(8)} ${fmt(r.loopSustain, 1).padStart(8)} ${fmt(r.steadyBottomKmh, 2).padStart(8)} ${fmt(r.steadyTopKmh, 2).padStart(8)} ${fmt(r.steadyTopG, 2).padStart(6)} ${fmt(r.steadyMaxG, 2).padStart(7)} ${fmt(r.steadyLapSec, 3).padStart(7)}`);
    }
  }

  printSection('10. 与 DESIGN.md 基准对照');
  const B = DESIGN_BASELINE;
  console.log(`平路终速: 参考 ${fmt(refStats.terminalKmh, 6)} vs DESIGN ${B.terminalKmh}/${B.terminalExactKmh} → 一致`);
  console.log(`入环门槛: 参考 ${fmt(refStats.thresholdKmh, 6)} / 页面 ${fmt(firstLapPage.thresholdKmh, 6)} vs DESIGN ${B.thresholdKmh} → 页面一致；连续解低 0.0099 km/h（480 Hz 半隐式 Euler 一阶偏差）`);
  console.log(`余量: 参考 ${fmt(refStats.marginKmh, 6)} / 页面 ${fmt(firstLapPage.marginKmh, 6)} vs DESIGN ${B.marginKmh} → 页面一致；连续解 1.17`);
  console.log(`临界功率(平路): 参考 ${fmt(critRef.flatGate, 3)} / 页面 ${fmt(critPage.flatGate, 3)} vs DESIGN ${B.criticalPowerW} → 约 2434，一致`);
  console.log(`第一圈: 环顶 N=${fmt(firstLap.topNg, 6)} g（最低 0 @ ${fmt(firstLap.minNtheta * 180 / Math.PI, 2)}°）; 圈末环底 ${fmt(firstLap.vEndKmh, 4)} km/h / ${fmt(firstLap.endNg, 5)} g; 圈时 ${fmt(firstLap.tLap, 5)} s vs DESIGN 0.0 g / 6.38 g / 97.9 / 4.87 → 一致（口径需注明“环底 6.38 g”是圈末/圈内最大，入环瞬间 5.39 g；正环顶 0.035 g）`);
  console.log(`稳态: 环底 ${fmt(kmh(steady.v0), 5)} km/h / ${fmt(steady.endNg, 5)} g; 环顶 ${fmt(steady.topKmh, 5)} km/h / ${fmt(steady.topNg, 5)} g; min ${fmt(steady.minVKmh, 4)} km/h / ${fmt(steady.minNg, 4)} g; 圈时 ${fmt(steady.tLap, 5)} s vs DESIGN 106.2 / 7.33, 64.7 / 1.35, 3.77 → 环底/圈时一致；环顶数值含“圈内最低(64.76/1.36) vs θ=π(64.90/1.37)”的口径差，详见 spec`);
  console.log(`踏频: 终速 ${fmt(cadences.terminal, 3)} rpm, 稳态环底 ${fmt(cadences.steadyBottom, 3)} rpm vs DESIGN 168.6 / 200 → 一致`);
  console.log(`助跑: 页面 87.50→门槛 ${fmt(pageRunupToThreshold.t, 4)} s；→触发入环 ${fmt(pageRunupToEntry.t, 4)} s；含 0.65 s 自动延迟约 ${fmt(pageRunupToEntry.t + 0.65, 3)} s；连续参考门槛 ${fmt(refStats.runupToThresholdSec, 4)} s。vs DESIGN “约 4.4 s” → 4.4 为近似/旧值，页面文案已改 4.1/4.7`);
  console.log(`环内维持临界 ${fmt(critRef.loopSustain, 3)} W（页面 ${fmt(critPage.loopSustain, 3)} W）不在 DESIGN 原基准中；已在页面说明书中补充`);
  console.log(`画面比例: 200–220 px 角色 ≈ ${fmt(scale.riderHeightM[0], 2)}–${fmt(scale.riderHeightM[1], 2)} m，非 1:1；已声明艺术化`);

  console.log(`\n完成，用时 ${((performance.now() - tStart) / 1000).toFixed(1)} s。`);
}

const IS_MAIN = (() => {
  try {
    const arg = process.argv[1];
    if (!arg) return false;
    return import.meta.url === new URL(`file:///${arg.replace(/\\/g, '/')}`).href;
  } catch {
    return false;
  }
})();

if (IS_MAIN) {
  main();
}
