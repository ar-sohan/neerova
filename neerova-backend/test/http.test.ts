import { test, before, after } from "node:test"; import assert from "node:assert/strict";
import type { Server } from "node:http";
import { buildContainer, VERSION } from "../src/composition/container";
let server: Server; let base: string;
const post = (path: string, body: unknown) => fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
before(async () => {
  const { app } = buildContainer({ ...process.env, NEEROVA_LOG: "off", NEEROVA_AUTONOMY: "AUTONOMOUS" });
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => { const a = server.address(); base = `http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}`; resolve(); });
  });
});
after(async () => { await new Promise<void>((resolve) => server.close(() => resolve())); });
test("GET /health returns ok + version", async () => {
  const r = await fetch(`${base}/health`); assert.equal(r.status, 200);
  const b = await r.json(); assert.equal(b.status, "ok"); assert.equal(b.version, VERSION);
});
test("GET /farms/:id/ponds lists the seeded ponds", async () => {
  const b = await (await fetch(`${base}/farms/farm_01/ponds`)).json(); assert.equal(b.count, 2);
});
test("POST reading (201) then POST plan (201) returns an approved, priced plan", async () => {
  const r = await post("/ponds/pond_01/readings", { sensorId: "node_01", dissolvedOxygenMgL: 7, temperatureC: 30, ph: 7.5 });
  assert.equal(r.status, 201); assert.equal((await r.json()).status, "OK");
  const p = await post("/ponds/pond_01/plans", {});
  assert.equal(p.status, 201); const plan = await p.json();
  assert.equal(plan.status, "APPROVED"); assert.ok(plan.cost.amount > 0); assert.equal(plan.slots.length, 12);
  const g = await fetch(`${base}/plans/${plan.planId}`); assert.equal(g.status, 200);
});
test("invalid reading -> 400 VALIDATION", async () => {
  const r = await post("/ponds/pond_01/readings", { dissolvedOxygenMgL: "low" });
  assert.equal(r.status, 400); assert.equal((await r.json()).error.code, "VALIDATION");
});
test("unknown pond -> 404; pond with no readings -> 409 on plan", async () => {
  assert.equal((await fetch(`${base}/ponds/nope`)).status, 404);
  const r = await post("/ponds/pond_02/plans", {});
  assert.equal(r.status, 409); assert.equal((await r.json()).error.code, "UNAVAILABLE");
});
test("POST plan with freshReading uses the probe; GET cost-breakdown returns a Composite tree", async () => {
  const p = await post("/ponds/pond_02/plans", { freshReading: true });
  assert.equal(p.status, 201); const plan = await p.json();
  const b = await (await fetch(`${base}/plans/${plan.planId}/cost-breakdown`)).json();
  assert.equal(b.total.amount, plan.cost.amount); assert.match(b.breakdown[0], /Night plan/);
});
test("manual override is an undoable Command: switch, undo, audit", async () => {
  const s = await post("/ponds/pond_01/aerators", { running: 3 });
  assert.equal((await s.json()).running, 3);
  const u = await (await post("/actuation/undo", {})).json(); assert.match(u.undone, /switch-aerators pond_01 -> 3/);
  assert.equal((await (await fetch(`${base}/ponds/pond_01/aerators`)).json()).running, 0);
  assert.equal((await (await fetch(`${base}/actuation/audit`)).json()).entries.length, 2);
  assert.equal((await post("/ponds/pond_01/aerators", { running: 99 })).status, 400);
});
test("POST /plans/:id/activate runs the saga (200 ACTIVE)", async () => {
  await post("/ponds/pond_01/readings", { dissolvedOxygenMgL: 7, temperatureC: 30, ph: 7.5 });
  const plan = await (await post("/ponds/pond_01/plans", {})).json();
  const a = await post(`/plans/${plan.planId}/activate`, {});
  assert.equal(a.status, 200); assert.equal((await a.json()).status, "ACTIVE");
  const again = await post(`/plans/${plan.planId}/activate`, {});
  assert.equal(again.status, 409); assert.equal((await again.json()).error.code, "ILLEGAL_TRANSITION");
});
test("GET /ledger/verify and /ponds/:id/decisions expose the hash-chained log", async () => {
  const v = await (await fetch(`${base}/ledger/verify`)).json();
  assert.equal(v.valid, true); assert.ok(v.height > 1);
  assert.ok((await (await fetch(`${base}/ponds/pond_01/decisions`)).json()).count >= 1);
});
test("POST /advisor answers through the guarded supervisor; GET /agent/trace shows the ReAct steps", async () => {
  const a = await (await post("/advisor", { question: "My fish are gasping, oxygen is low" })).json();
  assert.equal(a.agent, "guarded(supervisor)"); assert.match(a.answer, /aerator/);
  assert.equal((await post("/advisor", {})).status, 400);
  const t = await (await fetch(`${base}/agent/trace`)).json();
  assert.ok(t.steps >= 3); assert.ok(t.toolCalls.includes("forecast_do"));
});
test("GET/POST /deploy/canary reports and promotes the canary share", async () => {
  assert.equal((await (await fetch(`${base}/deploy/canary`)).json()).percent, 0);
  assert.equal((await (await post("/deploy/canary", { percent: 10 })).json()).percent, 10);
});
