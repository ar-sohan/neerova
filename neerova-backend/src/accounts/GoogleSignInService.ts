import { AppError } from "../shared/errors";
import { JwtService } from "../security/JwtService";
import { AccountRepository } from "./AccountRepository";
import { UnauthorizedError } from "./OtpService";
import { GoogleIdTokenVerifier, InvalidIdTokenError } from "../identity/GoogleIdTokenVerifier";
// Officer sign-in with Google (Week 16, ADR-026). ACCOUNT LINKING: an administrator first registers the
// officer's work email (NEEROVA_OFFICER_GOOGLE_EMAILS). The first Google sign-in with that verified
// email links the Google account id ("sub") to the officer account; later sign-ins match on "sub",
// which stays the same even if the person changes their email address at Google.
// A valid Google account that is not a registered officer is refused (403): signing in proves who
// you are, not what you are allowed to do.
export class ForbiddenError extends AppError { constructor(m: string) { super(m, 403, "FORBIDDEN"); } }

export class GoogleSignInService {
  constructor(private readonly verifier: GoogleIdTokenVerifier, private readonly accounts: AccountRepository, private readonly jwt: JwtService) {}

  async signIn(idToken: string): Promise<{ token: string; role: string; name: string; linked: boolean }> {
    let identity;
    try { identity = await this.verifier.verify(idToken); }
    catch (err) { if (err instanceof InvalidIdTokenError) throw new UnauthorizedError(`Google sign-in failed: ${err.message}`); throw err; }

    let account = this.accounts.findByGoogleSub(identity.sub);
    let linked = false;
    if (!account) {
      account = this.accounts.findByEmail(identity.email);
      if (account && account.googleSub && account.googleSub !== identity.sub) throw new ForbiddenError("this officer account is linked to a different Google account");
      if (account) { account = { ...account, googleSub: identity.sub }; this.accounts.save(account); linked = true; }
    }
    if (!account) throw new ForbiddenError("this Google account is not registered as a Neerova officer");
    if (account.role !== "officer") throw new ForbiddenError("Google sign-in is for extension officers; farmers sign in with their phone");
    return { token: this.jwt.sign({ sub: account.userId, role: account.role }), role: account.role, name: account.name, linked };
  }
}
