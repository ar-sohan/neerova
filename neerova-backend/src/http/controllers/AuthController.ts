import { Request, Response, NextFunction } from "express";
import { OtpService } from "../../accounts/OtpService";
import { ValidationError } from "../../shared/errors";
export class AuthController {
  constructor(private readonly otp: OtpService) {}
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
