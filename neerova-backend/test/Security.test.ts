import { test } from "node:test"; import assert from "node:assert/strict";
import { JwtService } from "../src/security/JwtService";
import { ApiKeyGuard } from "../src/security/ApiKeyGuard";
import { RateLimiter } from "../src/security/RateLimiter";
import { canAccessFarm } from "../src/security/Principal";
function clock() { let t = Date.parse("2026-12-01T18:00:00Z"); return { clock: { now: () => new Date(t) }, advance: (ms: number) => { t += ms; } }; }
test("JWT: round-trips claims, rejects tampering and expires after 15 minutes", () => {
  const { clock: c, advance } = clock(); const jwt = new JwtService("a-very-long-test-secret", c);
  const token = jwt.sign({ sub: "user_01", role: "farmer", farmId: "farm_01" });
  assert.deepEqual(jwt.verify(token), { sub: "user_01", role: "farmer", farmId: "farm_01" });
  const [h, , s] = token.split("."); const forged = Buffer.from(JSON.stringify({ sub: "x", role: "officer", exp: 9e9 })).toString("base64url");
  assert.throws(() => jwt.verify(`${h}.${forged}.${s}`), /bad signature/);
  advance(15 * 60_000); assert.throws(() => jwt.verify(token), /expired/);
  assert.throws(() => new JwtService("short", c));
});
test("edge API keys map to exactly one farm", () => {
  const g = new ApiKeyGuard(["k-edge-01:farm_01"]);
  assert.deepEqual(g.principalFor("k-edge-01"), { sub: "edge:farm_01", role: "edge", farmId: "farm_01" });
  assert.equal(g.principalFor("nope"), null); assert.equal(g.principalFor(undefined), null);
});
test("token bucket: burst up to capacity, then refill over time", () => {
  const { clock: c, advance } = clock(); const rl = new RateLimiter(2, 1, c);
  assert.equal(rl.tryConsume("a"), true); assert.equal(rl.tryConsume("a"), true); assert.equal(rl.tryConsume("a"), false);
  assert.equal(rl.tryConsume("b"), true); advance(1000); assert.equal(rl.tryConsume("a"), true);
});
test("officers see every farm; farmers only their own", () => {
  assert.equal(canAccessFarm({ sub: "o", role: "officer" }, "farm_09"), true);
  assert.equal(canAccessFarm({ sub: "f", role: "farmer", farmId: "farm_01" }, "farm_02"), false);
});
