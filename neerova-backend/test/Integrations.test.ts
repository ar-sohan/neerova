import { test } from "node:test";
import assert from "node:assert/strict";
import { OpenWeatherMapApi, parseFarmLocations } from "../src/integrations/OpenWeatherMapApi";
import { TwilioSmsChannel } from "../src/integrations/TwilioSmsChannel";
import { MetricsRegistry } from "../src/observability/MetricsRegistry";
import { buildContainer } from "../src/composition/container";
import { FetchLike } from "../src/ai/OpenAiCompatibleLlm";

const ok = (json: unknown): ReturnType<FetchLike> => Promise.resolve({ ok: true, status: 200, json: async () => json, text: async () => "" });

test("OpenWeatherMap: averages the next 12 hours and flags overcast nights", async () => {
  const urls: string[] = [];
  const entry = (temp: number, clouds: number) => ({ dt: 0, main: { temp }, clouds: { all: clouds } });
  const fetch: FetchLike = (url) => { urls.push(url); return ok({ list: [entry(27, 90), entry(26, 80), entry(25, 75), entry(24, 60), entry(10, 0)] }); };
  const api = new OpenWeatherMapApi("owm-key", (id) => (id === "farm_01" ? { lat: 24.75, lon: 90.41 } : undefined), fetch);
  assert.deepEqual(await api.tonight("farm_01"), { farmId: "farm_01", nightAirTempC: 25.5, overcast: true, source: "openweathermap" });
  assert.match(urls[0], /\/forecast\?lat=24\.75&lon=90\.41&units=metric&cnt=4&appid=owm-key$/);
  await assert.rejects(api.tonight("farm_99"), /no coordinates/);
  const down = new OpenWeatherMapApi("k", () => ({ lat: 0, lon: 0 }), async () => ({ ok: false, status: 401, json: async () => ({}), text: async () => "" }));
  await assert.rejects(down.tonight("farm_01"), /HTTP 401/);
});

test("farm locations are parsed and validated", () => {
  const m = parseFarmLocations("farm_01:24.75:90.41, farm_02:24.10:90.20");
  assert.deepEqual(m.get("farm_02"), { lat: 24.1, lon: 90.2 });
  assert.throws(() => parseFarmLocations("farm_01:200:90"), /bad farm location/);
  assert.equal(parseFarmLocations(undefined).size, 0);
});

test("Twilio: form-encoded message with basic auth; HTTP errors throw so the retry decorator can act", async () => {
  const calls: { url: string; init: Parameters<FetchLike>[1] }[] = [];
  const fetch: FetchLike = (url, init) => { calls.push({ url, init }); return ok({ sid: "SM1" }); };
  const sms = new TwilioSmsChannel({ accountSid: "AC123", authToken: "secret", from: "+15005550006" }, fetch);
  await sms.send("+8801700000001", "Oxygen low in Pond 1");
  assert.equal(calls[0].url, "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json");
  assert.equal(calls[0].init.headers.authorization, `Basic ${Buffer.from("AC123:secret").toString("base64")}`);
  assert.deepEqual(Object.fromEntries(new URLSearchParams(calls[0].init.body!)), { To: "+8801700000001", Body: "Oxygen low in Pond 1", From: "+15005550006" });
  const failing = new TwilioSmsChannel({ accountSid: "AC1", authToken: "t", messagingServiceSid: "MG1" },
    async () => ({ ok: false, status: 400, json: async () => ({}), text: async () => "invalid To number" }));
  await assert.rejects(failing.send("x", "y"), /HTTP 400: invalid To number/);
  assert.throws(() => new TwilioSmsChannel({ accountSid: "AC1", authToken: "t" }), /TWILIO_FROM/);
});

test("Prometheus exposition: counters as _total, latencies as a summary", () => {
  const m = new MetricsRegistry();
  m.increment("plan.approved", 3);
  for (const ms of [10, 20, 30, 40]) m.observe("http.latency", ms);
  const text = m.toPrometheus();
  assert.match(text, /# TYPE neerova_plan_approved_total counter\nneerova_plan_approved_total 3\n/);
  assert.match(text, /neerova_http_latency_ms\{quantile="0.5"\} 30\n/);
  assert.match(text, /neerova_http_latency_ms_count 4\nneerova_http_latency_ms_sum 100\n/);
});

test("GET /metrics/prometheus is served; POST /auth/google answers 501 until it is configured", async () => {
  const { app } = buildContainer({ ...process.env, NEEROVA_LOG: "off" });
  const server = app.listen(0);
  try {
    const a = server.address(); const base = `http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}`;
    await fetch(`${base}/health`);
    const p = await fetch(`${base}/metrics/prometheus`);
    assert.equal(p.status, 200);
    assert.match(p.headers.get("content-type") ?? "", /text\/plain/);
    assert.match(await p.text(), /_total/);
    const g = await fetch(`${base}/auth/google`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: "x".repeat(30) }) });
    assert.equal(g.status, 501);
    assert.equal((await g.json()).error.code, "NOT_CONFIGURED");
  } finally { await new Promise<void>((r) => server.close(() => r())); }
});
