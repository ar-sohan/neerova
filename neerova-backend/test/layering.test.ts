import { test } from "node:test"; import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs"; import { join } from "node:path";
// FITNESS FUNCTION (ADR-001): inner layers must never import the presentation layer or Express.
const inwardLayers = ["src/shared","src/monitoring","src/ponds","src/aeration","src/planning","src/energy","src/feeding","src/alerts","src/payments","src/app","src/species","src/infrastructure","src/sensors","src/actuation","src/messaging","src/resilience","src/edge","src/scaling","src/performance","src/weather","src/security","src/accounts","src/observability","src/iot","src/ledger","src/ai","src/serverless","src/deploy","src/experiments","src/persistence","src/identity","src/integrations"];
function tsFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of readdirSync(dir)) { const f = join(dir, e);
    if (statSync(f).isDirectory()) out.push(...tsFiles(f)); else if (f.endsWith(".ts")) out.push(f); }
  return out;
}
test("golden rule: inner layers never import presentation (http) or express", () => {
  let checked = 0;
  for (const layer of inwardLayers) for (const file of tsFiles(layer)) {
    const code = readFileSync(file, "utf8"); checked++;
    assert.doesNotMatch(code, /from\s+["'][^"']*\/http\//, `${file} must not import http`);
    assert.doesNotMatch(code, /from\s+["']express["']/, `${file} must not import express`);
  }
  assert.ok(checked > 20);
});
test("only the composition root names concrete gateways", () => {
  for (const file of tsFiles("src/app")) assert.doesNotMatch(readFileSync(file, "utf8"), /BkashGateway|PushChannel|SmsChannel/, file);
});
