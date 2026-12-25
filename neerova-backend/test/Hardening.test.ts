import { test } from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfig } from "../src/shared/config";
import { parseAutonomy } from "../src/ai/AutonomyMode";
import { buildContainer } from "../src/composition/container";
import { ReadingValidator } from "../src/monitoring/ReadingValidator";
import { InMemoryReadingRepository } from "../src/monitoring/InMemoryReadingRepository";
import { WaterReading } from "../src/monitoring/WaterReading";
import { SensorHealthRule } from "../src/planning/rules";
import { OtpService } from "../src/accounts/OtpService";
import { InMemoryAccountRepository } from "../src/accounts/AccountRepository";
import { JwtService } from "../src/security/JwtService";
import { RateLimiter } from "../src/security/RateLimiter";
import { HttpJwksSource } from "../src/identity/GoogleIdTokenVerifier";
import { FetchLike } from "../src/ai/OpenAiCompatibleLlm";
import { AlertChannel } from "../src/alerts/AlertChannel";
// Regression tests for the review fixes (bugfix/review-hardening). One test per finding.

test("a blank setting means 'use the default', never 0", () => {
  const c = loadConfig({ NEEROVA_RATE_LIMIT_PER_MIN: "", NEEROVA_MIN_SAFE_DO: "  ", NEEROVA_AUTONOMY: "", NEEROVA_CURRENCY: "" });
  assert.equal(c.rateLimitPerMin, 120);
  assert.equal(c.minSafeDoMgL, 3.0);
  assert.equal(c.currency, "BDT");
  assert.equal(c.autonomyMode, "SUPERVISED");
});

test("autonomy defaults to SUPERVISED; only the exact word AUTONOMOUS switches the human check off", () => {
  assert.equal(loadConfig({}).autonomyMode, "SUPERVISED");
  assert.equal(parseAutonomy(undefined), "SUPERVISED");
  assert.equal(parseAutonomy("SUPERVISD"), "SUPERVISED");           // a typo is no longer AUTONOMOUS
  assert.equal(parseAutonomy("autonomous"), "AUTONOMOUS");
  assert.equal(parseAutonomy("shadow"), "SHADOW");
});

test("security mode refuses to start with no secret or the example secret", () => {
  const env = { NEEROVA_LOG: "off", NEEROVA_SECURITY: "on" };
  assert.throws(() => buildContainer(env), /needs a real NEEROVA_JWT_SECRET/);
  assert.throws(() => buildContainer({ ...env, NEEROVA_JWT_SECRET: "change-me-to-a-long-random-string-at-least-32-chars" }), /needs a real/);
  assert.doesNotThrow(() => buildContainer({ ...env, NEEROVA_JWT_SECRET: "a-real-random-secret-9f3a7c1e" }));
});

const reading = (doMgL: number, at: string) => new WaterReading("pond_01", "s1", doMgL, 29, 7.5, new Date(at));

test("a reading stamped more than 5 minutes in the future is refused", () => {
  const v = new ReadingValidator({ now: () => new Date("2026-12-25T00:00:00Z") });
  assert.match(v.problems(reading(6, "2030-01-01T00:00:00Z")).join(), /in the future/);
  assert.deepEqual(v.problems(reading(6, "2026-12-25T00:04:00Z")), []);   // small clock drift is fine
});

test("'latest' is the newest measurement, not the last one to arrive", () => {
  const repo = new InMemoryReadingRepository();
  repo.append(reading(6.0, "2026-12-25T02:00:00Z"));
  repo.append(reading(7.5, "2026-12-25T01:00:00Z"));                      // a late backlog reading
  assert.equal(repo.latest("pond_01")?.dissolvedOxygenMgL, 6.0);
  assert.deepEqual(repo.history("pond_01", 5).map((r) => r.dissolvedOxygenMgL), [7.5, 6.0]);
});

test("the sensor-health rule does not trust a reading from the future (fail-safe: all aerators on)", () => {
  const rule = new SensorHealthRule(30);
  const ctx = { now: new Date("2026-12-25T00:00:00Z"), reading: reading(6, "2030-01-01T00:00:00Z"), pond: { aerators: [{}, {}, {}] } };
  const r = rule.evaluate([{ hour: 18, aeratorsOn: 0 }] as never, ctx as never);
  assert.equal(r.ok, false);
  assert.equal(r.repaired?.[0].aeratorsOn, 3);
});

test("a manual override that cuts aeration while oxygen is low is allowed but warned and flagged", async () => {
  const c = buildContainer({ NEEROVA_LOG: "off" });
  await c.override.switch("pond_01", 2);
  c.waterQuality.record(new WaterReading("pond_01", "s1", 1.8, 31, 7.2, c.clock.now()));
  const r = await c.override.switch("pond_01", 0);
  assert.equal(r.running, 0);
  assert.match(r.warning ?? "", /below the safe/);
  assert.equal(c.ledger.entries("pond_01").at(-1)?.kind, "override.unsafe");
  assert.equal((await c.override.switch("pond_01", 3)).warning, undefined);   // more aeration is never risky
});

test("undo and audit can be scoped to one pond", async () => {
  const c = buildContainer({ NEEROVA_LOG: "off" });
  await c.override.switch("pond_01", 2); await c.override.switch("pond_02", 1);
  assert.match((await c.override.undoLast("pond_01")).undone ?? "", /pond_01/);
  assert.equal(c.override.status("pond_02").running, 1);                  // the other pond is untouched
  assert.ok(c.override.audit("pond_02").every((e) => e.pondId === "pond_02"));
});

function otpRig() {
  let t = Date.parse("2026-12-25T00:00:00Z");
  const sent: string[] = [];
  const sms: AlertChannel = { kind: "sms", send: async (to) => { sent.push(to); } };
  const accounts = new InMemoryAccountRepository();
  accounts.save({ userId: "user_01", phone: "+8801700000001", name: "Rahim", role: "farmer", farmId: "farm_01" });
  const clock = { now: () => new Date(t) };
  const otp = new OtpService(accounts, sms, new JwtService("test-secret-0123456789", clock), clock, () => "123456");
  return { otp, sent, advance: (ms: number) => { t += ms; } };
}

test("OTP: an unknown number gets the same answer and no SMS (no account enumeration)", async () => {
  const { otp, sent } = otpRig();
  assert.deepEqual(await otp.request("+8801799999999"), { sent: true });
  assert.equal(sent.length, 0);
});

test("OTP: asking for a new code does not reset the guess limit; 5 wrong guesses lock the phone for 15 minutes", async () => {
  const { otp, advance } = otpRig();
  const phone = "+8801700000001";
  for (let i = 0; i < 5; i++) {
    if (i % 3 === 0) await otp.request(phone);
    assert.throws(() => otp.verify(phone, "000000"), (e: Error & { httpStatus?: number }) => e.httpStatus === 401);
  }
  await assert.rejects(otp.request(phone), /too many wrong codes/);
  advance(15 * 60_000);
  await otp.request(phone);
  assert.ok(otp.verify(phone, "123456").token);
});

test("OTP: at most 5 codes (paid SMS) per phone per 15 minutes", async () => {
  const { otp, sent } = otpRig();
  for (let i = 0; i < 5; i++) await otp.request("+8801700000001");
  await assert.rejects(otp.request("+8801700000001"), /too many codes/);
  assert.equal(sent.length, 5);
});

test("the rate limiter forgets callers whose bucket has refilled (memory stays bounded)", () => {
  let t = 0;
  const rl = new RateLimiter(10, 10, { now: () => new Date(t) });
  for (let i = 0; i < 999; i++) rl.tryConsume(`ip-${i}`);
  t += 5_000; rl.tryConsume("one-more");                                 // call 1000 triggers a prune
  assert.ok(rl.size() <= 1);
});

test("a made-up Google key id cannot force a key download on every request", async () => {
  let downloads = 0, t = 0;
  const fetch: FetchLike = async () => { downloads++; return { ok: true, status: 200, json: async () => ({ keys: [{ kid: "k1" }] }), text: async () => "" }; };
  const source = new HttpJwksSource("https://keys.example", { now: () => new Date(t) }, 6 * 3600_000, fetch);
  await source.keys();
  for (let i = 0; i < 20; i++) await source.keys(true);
  assert.equal(downloads, 1);
  t += 61_000; await source.keys(true);
  assert.equal(downloads, 2);
});

test("docker compose keeps the database, Redis and MQTT on this machine only, and turns security on", () => {
  const compose = readFileSync(resolve(process.cwd(), "..", "docker-compose.yml"), "utf8");
  for (const port of ["5432", "6379", "1883"]) assert.match(compose, new RegExp(`"127\\.0\\.0\\.1:${port}:${port}"`), `port ${port}`);
  assert.match(compose, /NEEROVA_SECURITY: \$\{NEEROVA_SECURITY:-on\}/);
  assert.match(compose, /NEEROVA_JWT_SECRET: \$\{NEEROVA_JWT_SECRET:\?/);
});
