import { test } from "node:test"; import assert from "node:assert/strict";
import { AeratorController } from "../src/actuation/AeratorController";
import { CommandInvoker } from "../src/actuation/Command";
import { SwitchAeratorsCommand } from "../src/actuation/SwitchAeratorsCommand";
test("Command: execute, undo restores the previous state, and everything is audited", async () => {
  const ctl = new AeratorController(() => 4); const inv = new CommandInvoker();
  await inv.run(new SwitchAeratorsCommand(ctl, "pond_01", 2));
  await inv.run(new SwitchAeratorsCommand(ctl, "pond_01", 4));
  assert.equal(ctl.runningIn("pond_01"), 4);
  await inv.undoLast(); assert.equal(ctl.runningIn("pond_01"), 2);
  await inv.undoLast(); assert.equal(ctl.runningIn("pond_01"), 0);
  assert.equal(await inv.undoLast(), undefined);
  assert.deepEqual(inv.auditLog().map((a) => a.action), ["execute", "execute", "undo", "undo"]);
});
test("the receiver refuses impossible counts (and the command is not recorded)", async () => {
  const inv = new CommandInvoker();
  await assert.rejects(inv.run(new SwitchAeratorsCommand(new AeratorController(() => 2), "p", 5)), /running must be/);
  assert.equal(inv.size(), 0);
});
