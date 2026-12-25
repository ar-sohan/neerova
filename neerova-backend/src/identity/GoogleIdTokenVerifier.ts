import { createPublicKey, verify as verifySignature, JsonWebKey } from "crypto";
import { Clock } from "../shared/types";
import { FetchLike } from "../ai/OpenAiCompatibleLlm";
// "SIGN IN WITH GOOGLE" FOR EXTENSION OFFICERS (Week 16, ADR-026). OpenID Connect in one paragraph:
// the officer's browser signs in with Google (Google Identity Services) and receives an ID TOKEN, a JWT
// signed by Google with RS256 (a private key only Google has). The app sends that token to POST
// /auth/google. We check it with Google's PUBLIC keys (the JWKS document), then confirm it was issued
// BY Google, FOR our app (aud = our client id), is not expired, and the email is verified.
// Only then do we trust "this is officer@…" and issue Neerova's own short-lived JWT (Week 9).
// Farmers keep phone OTP: many have no Google account, and SMS works on basic phones.
export interface Jwk extends JsonWebKey { kid?: string; }
export interface JwksSource { keys(forceRefresh?: boolean): Promise<Jwk[]>; }

export const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const MIN_FORCED_REFRESH_MS = 60_000;
const GOOGLE_ISSUERS = ["accounts.google.com", "https://accounts.google.com"];

/** Downloads Google's public keys and caches them (Google rotates them every few days). */
export class HttpJwksSource implements JwksSource {
  private cached: Jwk[] = [];
  private fetchedAt = 0;
  constructor(private readonly url = GOOGLE_JWKS_URL, private readonly clock: Clock = { now: () => new Date() },
    private readonly ttlMs = 6 * 60 * 60_000, private readonly fetchImpl?: FetchLike) {}
  // Bugfix: a token with a made-up key id forced a fresh download on every request, so anyone could make
  // the server hammer Google. A forced refresh now happens at most once a minute.
  async keys(forceRefresh = false): Promise<Jwk[]> {
    const age = this.clock.now().getTime() - this.fetchedAt;
    if (this.cached.length && (forceRefresh ? age < MIN_FORCED_REFRESH_MS : age < this.ttlMs)) return this.cached;
    const f = this.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
    const res = await f(this.url, { method: "GET", headers: {} });
    if (!res.ok) throw new Error(`could not download signing keys (HTTP ${res.status})`);
    this.cached = ((await res.json()) as { keys: Jwk[] }).keys;
    this.fetchedAt = this.clock.now().getTime();
    return this.cached;
  }
}

export interface GoogleIdentity { sub: string; email: string; name?: string; hostedDomain?: string; }
export class InvalidIdTokenError extends Error { constructor(m: string) { super(m); this.name = "InvalidIdTokenError"; } }

export class GoogleIdTokenVerifier {
  constructor(private readonly jwks: JwksSource, private readonly clientId: string, private readonly clock: Clock = { now: () => new Date() },
    private readonly opts: { allowedHostedDomain?: string; clockSkewSeconds?: number } = {}) {
    if (!clientId) throw new Error("a Google OAuth client id is required (NEEROVA_GOOGLE_CLIENT_ID)");
  }

  async verify(idToken: string): Promise<GoogleIdentity> {
    const parts = idToken.split(".");
    if (parts.length !== 3) throw new InvalidIdTokenError("malformed token");
    const [h, p, s] = parts;
    const header = decode<{ alg?: string; kid?: string }>(h, "header");
    if (header.alg !== "RS256") throw new InvalidIdTokenError(`unexpected algorithm ${header.alg}`); // never accept "none" or HS256 here
    const key = await this.findKey(header.kid);
    const ok = verifySignature("RSA-SHA256", Buffer.from(`${h}.${p}`), createPublicKey({ key, format: "jwk" }), Buffer.from(s, "base64url"));
    if (!ok) throw new InvalidIdTokenError("bad signature");

    const c = decode<Record<string, unknown>>(p, "payload");
    const now = Math.floor(this.clock.now().getTime() / 1000), skew = this.opts.clockSkewSeconds ?? 60;
    if (!GOOGLE_ISSUERS.includes(String(c.iss))) throw new InvalidIdTokenError("not issued by Google");
    const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
    if (!aud.includes(this.clientId)) throw new InvalidIdTokenError("token was issued for a different app");
    if (typeof c.exp !== "number" || c.exp + skew <= now) throw new InvalidIdTokenError("token expired");
    if (typeof c.iat === "number" && c.iat - skew > now) throw new InvalidIdTokenError("token issued in the future");
    if (typeof c.sub !== "string" || typeof c.email !== "string") throw new InvalidIdTokenError("token has no subject or email");
    if (c.email_verified !== true && c.email_verified !== "true") throw new InvalidIdTokenError("email address is not verified");
    if (this.opts.allowedHostedDomain && c.hd !== this.opts.allowedHostedDomain) throw new InvalidIdTokenError("account is not in the allowed organisation");
    return { sub: c.sub, email: c.email.toLowerCase(), name: typeof c.name === "string" ? c.name : undefined, hostedDomain: typeof c.hd === "string" ? c.hd : undefined };
  }

  private async findKey(kid: string | undefined): Promise<Jwk> {
    let key = (await this.jwks.keys()).find((k) => k.kid === kid);
    if (!key) key = (await this.jwks.keys(true)).find((k) => k.kid === kid);   // Google may have rotated its keys
    if (!key) throw new InvalidIdTokenError("unknown signing key");
    return key;
  }
}

function decode<T>(part: string, what: string): T {
  try { return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as T; }
  catch { throw new InvalidIdTokenError(`unreadable ${what}`); }
}
