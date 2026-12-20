import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign, KeyObject } from "crypto";
import { GoogleIdTokenVerifier, HttpJwksSource, Jwk, JwksSource } from "../src/identity/GoogleIdTokenVerifier";
import { GoogleSignInService } from "../src/accounts/GoogleSignInService";
import { InMemoryAccountRepository } from "../src/accounts/AccountRepository";
import { JwtService } from "../src/security/JwtService";
import { FetchLike } from "../src/ai/OpenAiCompatibleLlm";

// We play Google: make an RSA key pair, publish the public half as a JWK, sign ID tokens with the private half.
const CLIENT_ID = "1234-neerova.apps.googleusercontent.com";
const now = new Date("2026-12-01T10:00:00Z");
const clock = { now: () => now };
function keyPair(kid: string): { jwk: Jwk; privateKey: KeyObject } {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  return { jwk: { ...publicKey.export({ format: "jwk" }), kid, alg: "RS256", use: "sig" }, privateKey };
}
const google = keyPair("key-1");
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
function idToken(claims: Record<string, unknown> = {}, opts: { key?: KeyObject; kid?: string; alg?: string } = {}): string {
  const t = Math.floor(now.getTime() / 1000);
  const head = b64({ alg: opts.alg ?? "RS256", kid: opts.kid ?? "key-1", typ: "JWT" });
  const body = b64({ iss: "https://accounts.google.com", aud: CLIENT_ID, sub: "google-sub-777", email: "Officer@DoF.gov.bd",
    email_verified: true, name: "Extension Officer", iat: t, exp: t + 3600, ...claims });
  const sig = sign("RSA-SHA256", Buffer.from(`${head}.${body}`), opts.key ?? google.privateKey).toString("base64url");
  return `${head}.${body}.${sig}`;
}
const jwks = (keys: Jwk[]): JwksSource => ({ keys: async () => keys });
const verifier = new GoogleIdTokenVerifier(jwks([google.jwk]), CLIENT_ID, clock);

test("a genuine Google ID token is accepted and the email is normalised", async () => {
  assert.deepEqual(await verifier.verify(idToken()), { sub: "google-sub-777", email: "officer@dof.gov.bd", name: "Extension Officer", hostedDomain: undefined });
});

test("forged, foreign, stale or unverified tokens are refused", async () => {
  const stranger = keyPair("key-1");
  await assert.rejects(verifier.verify(idToken({}, { key: stranger.privateKey })), /bad signature/);
  await assert.rejects(verifier.verify(idToken({ aud: "someone-elses-app" })), /different app/);
  await assert.rejects(verifier.verify(idToken({ iss: "https://evil.example" })), /not issued by Google/);
  await assert.rejects(verifier.verify(idToken({ exp: Math.floor(now.getTime() / 1000) - 120 })), /expired/);
  await assert.rejects(verifier.verify(idToken({ email_verified: false })), /not verified/);
  await assert.rejects(verifier.verify(idToken({}, { alg: "none" })), /unexpected algorithm/);
  await assert.rejects(verifier.verify("not.a.token.at.all"), /malformed/);
  const orgOnly = new GoogleIdTokenVerifier(jwks([google.jwk]), CLIENT_ID, clock, { allowedHostedDomain: "dof.gov.bd" });
  await assert.rejects(orgOnly.verify(idToken()), /allowed organisation/);
  assert.equal((await orgOnly.verify(idToken({ hd: "dof.gov.bd" }))).hostedDomain, "dof.gov.bd");
});

test("an unknown key id triggers one refresh of Google's keys (key rotation)", async () => {
  const rotated = keyPair("key-2");
  let refreshes = 0;
  const source: JwksSource = { keys: async (force) => { if (force) refreshes++; return force ? [google.jwk, rotated.jwk] : [google.jwk]; } };
  const v = new GoogleIdTokenVerifier(source, CLIENT_ID, clock);
  assert.equal((await v.verify(idToken({}, { key: rotated.privateKey, kid: "key-2" }))).sub, "google-sub-777");
  assert.equal(refreshes, 1);
  await assert.rejects(v.verify(idToken({}, { kid: "key-9" })), /unknown signing key/);
});

test("the HTTP key source caches Google's keys until the TTL passes", async () => {
  let downloads = 0;
  let t = now.getTime();
  const fetch: FetchLike = async () => { downloads++; return { ok: true, status: 200, json: async () => ({ keys: [google.jwk] }), text: async () => "" }; };
  const source = new HttpJwksSource("https://keys.example", { now: () => new Date(t) }, 1000, fetch);
  await source.keys(); await source.keys();
  t += 1000; await source.keys();
  assert.equal(downloads, 2);
});

test("officer sign-in links the Google account on first use, then matches by Google id", async () => {
  const accounts = new InMemoryAccountRepository();
  accounts.save({ userId: "officer_g1", phone: "", name: "DoF officer", role: "officer", email: "officer@dof.gov.bd" });
  accounts.save({ userId: "user_01", phone: "+8801700000001", name: "Rahim", role: "farmer", farmId: "farm_01", email: "rahim@example.com" });
  const jwt = new JwtService("test-secret-at-least-16", clock);
  const service = new GoogleSignInService(verifier, accounts, jwt);
  const first = await service.signIn(idToken());
  assert.equal(first.linked, true);
  assert.deepEqual(jwt.verify(first.token), { sub: "officer_g1", role: "officer", farmId: undefined });
  assert.equal(accounts.findByGoogleSub("google-sub-777")?.userId, "officer_g1");
  const second = await service.signIn(idToken({ email: "new-address@dof.gov.bd" }));   // email changed at Google
  assert.equal(second.linked, false);
  await assert.rejects(service.signIn(idToken({ sub: "other", email: "rahim@example.com" })), /farmers sign in with their phone/);
  await assert.rejects(service.signIn(idToken({ sub: "x", email: "stranger@gmail.com" })), /not registered as a Neerova officer/);
  await assert.rejects(service.signIn(idToken({ aud: "wrong" })), (e: Error & { httpStatus?: number }) => e.httpStatus === 401);
});
