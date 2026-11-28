// AGENT MEMORY (Week 11).
//  * Short-term: a bounded conversation window for the advisor chat.
//  * Episodic: what happened on previous nights per pond, so the planner learns that, e.g., the
//    safety layer had to repair its plan three nights in a row.
export interface Turn { role: "user" | "agent"; text: string; }
export class ConversationMemory {
  private turns: Turn[] = [];
  constructor(private readonly max = 20) {}
  add(role: Turn["role"], text: string): void { this.turns.push({ role, text }); if (this.turns.length > this.max) this.turns.shift(); }
  recent(n = 6): Turn[] { return this.turns.slice(-n); }
  size(): number { return this.turns.length; }
}
export interface Episode { pondId: string; at: string; verdict: string; aeratorHours: number; }
export class EpisodicMemory {
  private readonly byPond = new Map<string, Episode[]>();
  constructor(private readonly keep = 14) {}
  record(e: Episode): void { const l = this.byPond.get(e.pondId) ?? []; l.push(e); if (l.length > this.keep) l.shift(); this.byPond.set(e.pondId, l); }
  recall(pondId: string, n = 3): Episode[] { return (this.byPond.get(pondId) ?? []).slice(-n); }
}
