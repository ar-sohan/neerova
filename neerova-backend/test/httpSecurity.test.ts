import { test, before, after } from "node:test"; import assert from "node:assert/strict";
import type { Server } from "node:http";
import { buildContainer, Container } from "../src/composition/container";
let server: Server; let base: string; let c: Container;
const req = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}${path}`, { method, headers: { "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
before(async () => {
  c = buildContainer({ NEEROVA_LOG: "off", NEEROVA_SECURITY: "on", NEEROVA_JWT_SECRET: "test-secret-0123456789", NEEROVA_EDGE_API_KEYS: "edge-key-01:farm_01", NEEROVA_RATE_LIMIT_PER_MIN: "30" },
    undefined, { otpGenerator: () => "123456" });
  await new Promise<void>((resolve) => { server = c.app.listen(0, () => { const a = server.address(); base = `http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}`; resolve(); }); });
});
after(async () => { await new Promise<void>((r) => server.close(() => r())); });
async function login(phone: string): Promise<string> {
  assert.equal((await req("POST", "/auth/otp/request", { phone })).status, 202);
  return (await (await req("POST", "/auth/otp/verify", { phone, code: "123456" })).json()).token;
}
test("401 without credentials; /health stays public; every response has a trace id", async () => {
  const r = await req("GET", "/farms/farm_01/ponds"); assert.equal(r.status, 401);
  const h = await req("GET", "/health"); assert.equal(h.status, 200); assert.ok(h.headers.get("x-trace-id"));
});
test("OTP is sent by SMS; the verified JWT lets a farmer use their own farm only (403 otherwise)", async () => {
  const token = await login("+8801700000001");
  assert.match(c.sms.outbox[c.sms.outbox.length - 1].message, /login code is 123456/);
  const auth = { authorization: `Bearer ${token}` };
  assert.equal((await req("GET", "/farms/farm_01/ponds", undefined, auth)).status, 200);
  const other = await login("+8801700000002");
  const r = await req("GET", "/ponds/pond_01", undefined, { authorization: `Bearer ${other}` });
  assert.equal(r.status, 403); assert.equal((await r.json()).error.code, "FORBIDDEN");
  assert.equal((await req("POST", "/auth/otp/verify", { phone: "+8801700000001", code: "000000" })).status, 401);
});
test("edge API key: may post readings for its farm, nothing else", async () => {
  const key = { "x-api-key": "edge-key-01" };
  assert.equal((await req("POST", "/ponds/pond_01/readings", { dissolvedOxygenMgL: 6.5, temperatureC: 29, ph: 7.4 }, key)).status, 201);
  assert.equal((await req("POST", "/ponds/pond_01/plans", {}, key)).status, 403);
  assert.equal((await req("GET", "/ponds/pond_01", undefined, { "x-api-key": "stolen" })).status, 401);
});
test("rate limit returns 429 once the bucket is empty", async () => {
  const auth = { authorization: `Bearer ${await login("+8801900000009")}` };
  let limited = 0;
  for (let i = 0; i < 40; i++) if ((await req("GET", "/farms/farm_01/ponds", undefined, auth)).status === 429) limited++;
  assert.ok(limited > 0);
  const m = await (await req("GET", "/metrics", undefined, { authorization: `Bearer ${c.jwt.sign({ sub: "ops", role: "officer" })}` })).json();
  assert.ok(m.counters["http.requests"] > 40);
});
