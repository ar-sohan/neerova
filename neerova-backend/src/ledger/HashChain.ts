import { createHash } from "crypto";
import { Clock } from "../shared/types";
// DECENTRALISED IDEAS, CENTRALISED SYSTEM (Week 10). A hash chain: each entry stores the previous
// entry's hash, so editing any past entry breaks every link after it. This gives the TAMPER-EVIDENCE
// property of a blockchain without consensus, mining or a token — see ADR-013 for why that is enough.
export interface Block { index: number; timestamp: number; data: string; prevHash: string; hash: string; }
export type BlockListener = (block: Block) => void;
export class HashChain {
  private readonly blocks: Block[] = [];
  private readonly listeners: BlockListener[] = [];
  /** Week 15: pass blocks loaded from storage to continue an existing chain; otherwise a genesis block is made. */
  constructor(private readonly clock: Clock = { now: () => new Date() }, existing: readonly Block[] = []) {
    if (existing.length === 0) this.blocks.push(this.make(0, "genesis", "0"));
    else {
      existing.forEach((b, i) => { if (b.index !== i) throw new Error(`stored chain has a gap at block ${i}`); });
      this.blocks.push(...existing.map((b) => ({ ...b })));
    }
  }
  /** Week 15: called for every new block, so a store can persist it (the chain stays storage-agnostic). */
  onAppend(listener: BlockListener): void { this.listeners.push(listener); }
  private digest(i: number, ts: number, data: string, prev: string): string {
    return createHash("sha256").update(`${i}|${ts}|${data}|${prev}`).digest("hex");
  }
  private make(index: number, data: string, prevHash: string): Block {
    const timestamp = this.clock.now().getTime();
    return { index, timestamp, data, prevHash, hash: this.digest(index, timestamp, data, prevHash) };
  }
  append(data: string): Block {
    const prev = this.blocks[this.blocks.length - 1];
    const b = this.make(prev.index + 1, data, prev.hash); this.blocks.push(b);
    for (const l of this.listeners) l(b);
    return b;
  }
  /** Returns the index of the first broken block, or -1 if the chain is intact. */
  firstInvalid(): number {
    for (let i = 1; i < this.blocks.length; i++) {
      const b = this.blocks[i], prev = this.blocks[i - 1];
      if (b.prevHash !== prev.hash || b.hash !== this.digest(b.index, b.timestamp, b.data, b.prevHash)) return i;
    }
    return -1;
  }
  isValid(): boolean { return this.firstInvalid() === -1; }
  height(): number { return this.blocks.length; }
  head(): Block { return this.blocks[this.blocks.length - 1]; }
  all(): readonly Block[] { return this.blocks; }
  /** Demo/test only: change a block's data WITHOUT re-hashing, as an attacker editing the DB would. */
  tamperForDemo(index: number, data: string): void { if (this.blocks[index]) this.blocks[index] = { ...this.blocks[index], data }; }
}
