import { Request, Response, NextFunction } from "express";
import { OtpService } from "../../accounts/OtpService";
import { ValidationError, AppError } from "../../shared/errors";
import { GoogleSignInService } from "../../accounts/GoogleSignInService";
class NotConfiguredError extends AppError { constructor(m: string) { super(m, 501, "NOT_CONFIGURED"); } }
export class AuthController {
  constructor(private readonly otp: OtpService, private readonly googleSignIn?: GoogleSignInService) {}
  /** Week 16: officers exchange a Google ID token for a Neerova JWT. */
  google = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!this.googleSignIn) throw new NotConfiguredError("Google sign-in is not configured (set NEEROVA_GOOGLE_CLIENT_ID)");
      const idToken = req.body?.idToken;
      if (typeof idToken !== "string" || idToken.length < 20) throw new ValidationError("idToken is required");
      res.json(await this.googleSignIn.signIn(idToken));
    } catch (err) { next(err); }
  };
  request = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try { res.status(202).json(await this.otp.request(phone(req.body?.phone))); } catch (err) { next(err); }
  };
  verify = (req: Request, res: Response, next: NextFunction): void => {
    try { res.json(this.otp.verify(phone(req.body?.phone), String(req.body?.code ?? ""))); } catch (err) { next(err); }
  };
}
function phone(v: unknown): string {
  if (typeof v !== "string" || !/^\+8801\d{9}$/.test(v)) throw new ValidationError("phone must look like +8801XXXXXXXXX");
  return v;
}
