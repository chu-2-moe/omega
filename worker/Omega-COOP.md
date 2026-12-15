# OMEGA / 虚空骑迹 — 匿名协同联机（v1）

> Homepage: `https://play.linyucion.com/` (OMEGA single file).
> SALTLINE is offline and archived separately; it is **not** part of this public repository. `/download` + `/download/omega` now serve OMEGA.
> This document is the contract shared by the Worker (`OmegaRoom`) and the OMEGA frontend.
>
> 公开版说明：本文档不包含任何账号、密钥或部署凭据；`wrangler.toml` 中的自定义域名已改为注释示例，请绑定到自己的域名。旧的 `AnonymousRoom` + `/api/room/*` 为 SALTLINE 时代遗留代码，仍在源码中保留但首页不再调用。

## Endpoint

`GET /api/omega/room/:code/ws` (WebSocket upgrade only)

- `code`: 4–8 letters/digits, normalized uppercase.
- Origin: same host / localhost / private LAN (reuse `isAllowedWebSocketOrigin`). Missing Upgrade → 426. Bad code → 400. Room full (8) → 409. Third-party Origin → 403.
- Durable Object: `OmegaRoom`, binding `OMEGA_ROOMS`, storage SQLite, migration tag `v2`. (Legacy `AnonymousRoom` + `/api/room/*` stay dormant during the SALTLINE sunset.)
- Ephemeral anonymous rooms: no login, no persistent identity, no free-text chat. Max 8 riders. Each rider gets a random id + anonymous star name + one of 8 palette colors.
- Optional `char`: a character id (e.g. `tihu`, `deepseek`, `minimax-m4`, `gemini`, `chatgpt`). Cleaned to `[a-z0-9-]{1,16}`, default `tihu`; passed through on `Player` (`welcome` / `join`). Does not affect room logic.
- A room is keyed by `code`; stats persist while ≥1 rider is present; when the last rider leaves, stats reset.

## Client → Server (JSON text, ≤ 8 KB; ≤ 30 msgs/s)

| Message | Fields | Notes |
| --- | --- | --- |
| `hello` | `{t:'hello', name?:string, char?:string}` | First message (mandatory). Name trimmed, control chars/zero-width stripped, ≤ 12 code points; default `星旅-XX`; de-duplicated (case-insensitive, suffix 2/3/…) in room. `char` cleaned to `[a-z0-9-]{1,16}`, default `tihu`. Until `hello`, no broadcasts and `ride`/`event`/`emote` only gets `{t:'error', code:'BAD_HELLO', message:'Send hello first'}`. Duplicate `hello` ignored. |
| `ride` | `{t:'ride', s, lat, speed, lean, boosting, score, combo, lap, sector}` | Sent ~10 Hz while riding. `s` & `lat` must be finite numbers, otherwise the whole message is ignored; other fields fall back to defaults if missing/malformed; server clamps: s 0..3200, lat -4..4, speed 0..60, lean -0.5..0.5, score 0..9,999,999, combo 1..8, lap 1..999, sector 0..3; `boosting` only strictly `true`. Unknown fields (incl. spurious id/name) dropped. Broadcast to **others** only. |
| `event` | `{t:'event', kind:'gate'\|'orb', q?:2\|1\|0}` | Local ride events. `gate`: gates+1, resonance += q===2?8:q===1?4:0; `orb`: orbs+1, resonance += 1. When resonance ≥ 100 → `level += 1`, `resonance -= 100`, set `evt.resonance = true`. Broadcast `stats` to **all** (including sender). |
| `emote` | `{t:'emote', id:'go'\|'nice'\|'wait'\|'boost'\|'love'\|'help'}` | Preset only; max 1 per 1.2 s per rider. Broadcast to all with sender info. Unknown ids silently ignored. |

Unknown fields are ignored; any malformed message is ignored (no crash). Excessive rate → ignored (optionally close after severe abuse).

## Server → Client

| Message | Fields |
| --- | --- |
| `welcome` | `{t:'welcome', code, max:8, you:{id,name,color,slot}, players:[Player], stats:{gates,orbs,resonance,level}}` |
| `join` | `{t:'join', player:Player}` broadcast to others |
| `leave` | `{t:'leave', id}` broadcast to others |
| `ride` | `{t:'ride', id, s, lat, speed, lean, boosting, score, combo, lap, sector}` broadcast to others |
| `stats` | `{t:'stats', stats:{gates,orbs,resonance,level}, evt:{kind:'gate'\|'orb', q:0\|1\|2, by:string, resonance:boolean, level:number}}` broadcast to all |
| `emote` | `{t:'emote', id, from:{id,name,color}}` broadcast to all (including sender) |
| `error` | `{t:'error', code:'ROOM_FULL'\|'BAD_HELLO'\|'RATE_LIMIT'\|..., message}` (best effort; close after fatal) |

`Player` = `{id, name, color, slot, char, s?, lat?, speed?, lean?, boosting?, score?, combo?, lap?, sector?}`. Colors palette:
`['#8fffe0','#ffd58a','#ff8b6b','#b79bff','#ff8fc4','#7ad4ff','#ffe9b0','#d6c2ff']`.

## Invariants / server behaviour (implemented & tested)

- Initial stats = `{gates:0, orbs:0, resonance:0, level:1}`. `level` is always ≥ 1. `evt.level` = level after the event; `stats.level` matches. `resonance >= 100` → `level += 1`, `resonance -= 100`, `evt.resonance = true`.
- `event.by` = sender player id; `evt.q` = 0/1/2 for gate (orb always 0); `emote.from = {id, name, color}` (sent to sender too); welcome/join `Player` includes `char`.
- Room capacity 8 **including connected-but-not-yet-hello sockets** (slot = lowest free 0..7; color = palette[slot]). 9th connection → HTTP 409 `{error:'Room full', code:'ROOM_FULL', maxPlayers:8}`. Invalid code → 400; missing Upgrade → 426; cross-site Origin → 403 (none of these wake the DO).
- Anti-abuse: single UTF-8 message ≤ 8192 bytes; ≤ 30 msg/s per connection (malformed/oversized messages also count; excess silently dropped, no close); bad JSON/unknown types silently ignored; emote cooldown 1.2 s per rider. These limits reset on hibernation (idle threshold 10 s > cooldown).
- Hibernation: attachment only `{id,name,color,slot,char,joined}` (<256 B); ride state in memory only (omitted after hibernation/wake; new riders may see players without ride until next ride packet); stats persisted in `ctx.storage` key `stats`. Empty room = no hello'd riders: stats reset and `storage.deleteAll()`.
- Legacy `/api/room/*` + `AnonymousRoom` are intentionally untouched in this round; they are not used by the OMEGA frontend.

## Frontend expectations (lead)

- Connect only over http(s); offline `file://` shows “联机需在 play.linyucion.com 打开”.
- Anonymous name persisted in `sessionStorage`; reroll button. Invite link: `origin + '/?room=' + CODE`; `?room=CODE` auto-joins and fast-starts the ride.
- Lobby entry from HUD / pause / Act I; quick emotes; room log; players; resonance bar; totals; copy invite; leave.
- Remote riders rendered as lightweight star-ghost 3D riders (≤ 7), interpolated from `ride`, with name tags; local gate/orb events feed `event`; resonance event gives every rider a local boost/bonus cue.
- Existing SALTLINE `/api/room/*` legacy routes and AnonymousRoom remain untouched for this round.
