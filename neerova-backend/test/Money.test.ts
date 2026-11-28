import { test } from "node:test"; import assert from "node:assert/strict";
import { Money } from "../src/shared/Money";
test("Money rounds to poisha and adds safely", () => {
  assert.equal(Money.of(10.005).add(Money.of(0.1)).toString(), "10.11 BDT");
});
test("Money rejects negatives and currency mismatch", () => {
  assert.throws(() => Money.of(-1));
  assert.throws(() => Money.of(1, "BDT").add(Money.of(1, "USD")));
});
