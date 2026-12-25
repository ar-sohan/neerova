import { createHmac, timingSafeEqual } from "crypto";
import { Clock } from "../shared/types";
import { Principal } from "./Principal";
// SECURITY (Week 9). Minimal HS256 JWT: stateless, signed, short-lived (15 min). A production build
// would use a vetted library (jose) and keep the secret in AWS Secrets Manager; the shape is the same.
export class InvalidTokenError extends Error { constructor(m: string) { super(m); this.name = "InvalidTokenError"; } }
const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");
export class JwtService {
  constructor(private readonly secret: string, private readonly clock: Clock, private readonly ttlSeconds = 15 * 60) {
    if (secret.length < 16) throw new Error("JWT secret must be at least 16 characters");
  }
  sign(p: Principal): string {
    const now = Math.floor(this.clock.now().getTime() / 1000);
    const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = b64(JSON.stringify({ ...p, iat: now, exp: now + this.ttlSeconds }));
    return `${head}.${body}.${this.mac(`${head}.${body}`)}`;
  }
  verify(token: string): Principal {
    const [head, body, sig] = token.split(".");
    if (!head || !body || !sig) throw new InvalidTokenError("malformed token");
    const expected = Buffer.from(this.mac(`${head}.${body}`)), given = Buffer.from(sig);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw new InvalidTokenError("bad signature");
    let claims: Principal & { exp?: unknown };
    try { claims = JSON.parse(Buffer.from(body, "base64url").toString()); } catch { throw new InvalidTokenError("unreadable token"); }
    if (typeof claims.exp !== "number" || claims.exp * 1000 <= this.clock.now().getTime()) throw new InvalidTokenError("token expired");
    return { sub: claims.sub, role: claims.role, farmId: claims.farmId };
  }
  private mac(data: string): string { return createHmac("sha256", this.secret).update(data).digest("base64url"); }
}
