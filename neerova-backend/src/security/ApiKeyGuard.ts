import { createHash } from "crypto";
import { Principal } from "./Principal";
// Machine-to-machine auth for edge boxes (Week 9). Each key is bound to ONE farm; only a hash of the
// key is kept in memory. Format of the config entry: "<key>:<farmId>".
export class ApiKeyGuard {
  private readonly keys = new Map<string, string>();
  constructor(entries: string[]) {
    for (const e of entries) { const [key, farmId] = e.split(":"); if (key && farmId) this.keys.set(hash(key), farmId); }
  }
  principalFor(key: string | undefined | null): Principal | null {
    if (typeof key !== "string") return null;
    const farmId = this.keys.get(hash(key));
    return farmId ? { sub: `edge:${farmId}`, role: "edge", farmId } : null;
  }
}
function hash(k: string): string { return createHash("sha256").update(k).digest("hex"); }
