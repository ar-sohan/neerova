import { test, before, after } from "node:test"; import assert from "node:assert/strict";
import type { Server } from "node:http";
import { createHmac } from "node:crypto";
import { buildContainer, Container } from "../src/composition/container";
// The cross-farm attack found in the review, replayed over HTTP with security on. Before the fix,
// farmer Karim (farm_02) could undo Rahim's (farm_01) aerator switch, read every farm's audit log and
// push the new planner to 100% of ponds.
let server: Server; let base: string; let c: Container;
const req = (method: string, path: string, token: string, body?: unknown) =>
  fetch(`${base}${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
let rahim = "", karim = "", officer = "";
before(async () => {
  c = buildContainer({ NEEROVA_LOG: "off", NEEROVA_SECURITY: "on", NEEROVA_JWT_SECRET: "test-secret-0123456789", NEEROVA_METRICS_TOKEN: "scrape-token-42" });
  rahim = c.jwt.sign({ sub: "user_01", role: "farmer", farmId: "farm_01" });
  karim = c.jwt.sign({ sub: "user_02", role: "farmer", farmId: "farm_02" });
  officer = c.jwt.sign({ sub: "user_09", role: "officer" });
  await new Promise<void>((resolve) => { server = c.app.listen(0, () => { const a = server.address(); base = `http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}`; resolve(); }); });
});
after(async () => { await new Promise<void>((r) => server.close(() => r())); });

test("a farmer cannot use the routes that span every farm (403); an officer can", async () => {
  assert.equal((await req("POST", "/ponds/pond_01/aerators", rahim, { running: 2 })).status, 200);
  for (const [method, path, body] of [["POST", "/actuation/undo"], ["GET", "/actuation/audit"], ["POST", "/deploy/canary", { percent: 100 }],
    ["GET", "/deploy/canary"], ["GET", "/agent/trace"], ["GET", "/ledger/verify"], ["GET", "/metrics"], ["GET", "/metrics/prometheus"]] as const) {
    assert.equal((await req(method, path, karim, body)).status, 403, `${method} ${path}`);
  }
  assert.equal(c.override.status("pond_01").running, 2);                       // Rahim's switch survived
  assert.equal(c.canary.canaryPercent, 0);
  assert.equal((await req("GET", "/actuation/audit", officer)).status, 200);
  assert.equal((await req("GET", "/ledger/verify", officer)).status, 200);
});

test("a farmer undoes and audits only their own pond", async () => {
  assert.equal((await req("POST", "/ponds/pond_01/aerators/undo", karim)).status, 403);   // not Karim's pond
  assert.equal((await req("GET", "/ponds/pond_01/aerators/audit", karim)).status, 403);
  const audit = await (await req("GET", "/ponds/pond_01/aerators/audit", rahim)).json();
  assert.ok(audit.entries.length > 0 && audit.entries.every((e: { pondId: string }) => e.pondId === "pond_01"));
  const u = await (await req("POST", "/ponds/pond_01/aerators/undo", rahim)).json();
  assert.match(u.undone, /pond_01/);
});

test("the metrics token opens /metrics only", async () => {
  assert.equal((await req("GET", "/metrics/prometheus", "scrape-token-42")).status, 200);
  assert.equal((await req("GET", "/farms/farm_01/ponds", "scrape-token-42")).status, 401);
  assert.equal((await req("GET", "/metrics", "wrong-token")).status, 401);
});

test("a correctly signed token without an expiry is refused", async () => {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "user_09", role: "officer" })}`;
  const sig = createHmac("sha256", "test-secret-0123456789").update(unsigned).digest("base64url");
  assert.equal((await req("GET", "/actuation/audit", `${unsigned}.${sig}`)).status, 401);
});
