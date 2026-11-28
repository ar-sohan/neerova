import { HashChain } from "./HashChain";
// Neerova's hash-chained DECISION LOG: every plan verdict, activation and manual override is appended.
// After a fish kill, anyone (farmer, insurer, extension officer) can check that the record of what the
// system decided — and what a human overrode — has not been edited afterwards.
export interface Decision { kind: string; pondId: string; ref: string; detail: string; }
export class DecisionLedger {
  constructor(private readonly chain: HashChain = new HashChain()) {}
  record(d: Decision): string { return this.chain.append(JSON.stringify(d)).hash; }
  verify(): { valid: boolean; height: number; firstInvalid: number; head: string } {
    return { valid: this.chain.isValid(), height: this.chain.height(), firstInvalid: this.chain.firstInvalid(), head: this.chain.head().hash };
  }
  entries(pondId?: string): Decision[] {
    return this.chain.all().slice(1).map((b) => JSON.parse(b.data) as Decision).filter((d) => !pondId || d.pondId === pondId);
  }
}
