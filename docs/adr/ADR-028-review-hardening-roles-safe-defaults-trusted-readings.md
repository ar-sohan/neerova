# ADR-028 — Review hardening: role checks, safe defaults, trusted readings

- **Status:** Accepted
- **Week:** after 16 (bug-fix branch `bugfix/review-hardening`)
- **Source:** code review of `v0.16.0-week16`; every finding has a regression test in `test/Hardening.test.ts` or `test/httpHardening.test.ts`

## Context
A review of the finished system ran it with security on and found that the per-farm guards only covered routes with `:farmId`, `:pondId` or `:planId` in the path. Farmer B could undo farmer A's aerator switch (`POST /actuation/undo`), read every farm's override log, and move the canary to 100 % of ponds. It also found unsafe defaults:
- a blank setting was read as 0 (a rate limit of 0 locks everyone out);
- autonomy defaulted to AUTONOMOUS, and a misspelt mode also became AUTONOMOUS;
- security mode started with a published placeholder secret;
- a reading stamped in the future counted as "fresh", and became "latest" again after a restart;
- manual overrides that cut aeration at low oxygen passed silently;
- phone login could be used to spam paid SMS and to test which numbers have accounts;
- docker compose exposed PostgreSQL, Redis and an anonymous MQTT broker to the network;
- rate-limit and login records grew without limit;
- a made-up Google key id forced a key download on every request.

## Decision
- **Roles.** Routes that span all farms need the officer role (`requireRole`): the global undo and audit log, both canary routes, the agent trace and the ledger check. `/metrics` and `/metrics/prometheus` need an officer or the optional `NEEROVA_METRICS_TOKEN`, which is accepted on those two routes only. Farmers get `POST /ponds/:pondId/aerators/undo` and `GET /ponds/:pondId/aerators/audit`, which the pond guard checks. Commands now carry their `pondId`.
- **Safe defaults.**
  - A blank setting means "use the default".
  - Autonomy defaults to SUPERVISED, and only the exact word AUTONOMOUS turns the human check off.
  - Security mode refuses to start with the placeholder or example secret.
  - A JWT without a numeric `exp` is refused.
  - Docker compose turns security on, requires `NEEROVA_JWT_SECRET`, and binds PostgreSQL, Redis and MQTT to 127.0.0.1.
- **Trusted readings.**
  - Readings more than `NEEROVA_MAX_CLOCK_SKEW_MIN` (5) minutes in the future are rejected.
  - The sensor-health rule also distrusts them and falls back to all aerators on.
  - The in-memory history is kept in time order, so "latest" means the newest measurement, the same as after a restart.
- **Overrides stay with the human, but are visible.** A switch to fewer aerators while the latest DO is below the species' safe minimum succeeds with a `warning` and is recorded as `override.unsafe` in the decision ledger.
- **Login abuse.** Per phone and per 15 minutes there are at most 5 codes and at most 5 wrong guesses in total, and asking for a new code does not reset the count. Unknown numbers get the same 202 with no SMS. Codes are compared in constant time.
- **Bounded memory.** The rate limiter drops buckets that have refilled. OTP windows are swept.
- **Key refresh.** A forced Google key refresh happens at most once a minute.

## Alternatives
*Make every farm-wide route farm-scoped by filtering results*: right for the override log (done, as the per-pond route), wrong for the canary switch and the ledger check, which are operator actions. *Refuse overrides at low oxygen*: rejected; the farmer at the pond may know something the sensor does not (a probe in the wrong place), and blocking a human in an emergency is worse than warning them. *Refuse to start whenever security is off*: rejected for now because the local demo and the free-hosting playbook run without it; the app logs `security.disabled` instead.

## Consequences
+ The cross-farm attack and every finding above are covered by regression tests (196 tests).
+ A typo or a blank line in `.env` can no longer switch off the human check, the rate limit or the safety floor.
− A deployment that relied on the old AUTONOMOUS default must now set `NEEROVA_AUTONOMY=AUTONOMOUS` explicitly.
− `docker compose up` needs a `.env` with a real secret.
− Clients that called `/actuation/undo` as a farmer must switch to `/ponds/:pondId/aerators/undo`.
− Still open: reads come from memory, so a second API instance would not see the first one's new plans (async repository ports, proposed).
