import { test } from "node:test"; import assert from "node:assert/strict";
import { compareStrategies } from "../src/experiments/compareStrategies";
test("experiment: after the safety layer no planner ends up rejected, and every row covers the same nights", async () => {
  const rows = await compareStrategies();
  assert.equal(rows.length, 4);
  assert.ok(rows.every((r) => r.nights === rows[0].nights && r.rejected === 0));
  const agent = rows.find((r) => r.planner === "react-agent")!;
  assert.equal(agent.unsafeProposals, 0); // the agent checks its own plan with the what-if tool
});
