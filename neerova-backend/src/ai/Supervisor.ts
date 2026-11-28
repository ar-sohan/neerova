import { Agent } from "./Agent";
// MULTI-AGENT ORCHESTRATION (Week 11): Orchestrator–Worker. The supervisor scores each specialist on
// the question and delegates to the best one; unclear questions go to a general fallback.
export interface Specialist { agent: Agent; keywords: string[]; }
export class Supervisor implements Agent {
  readonly name = "supervisor";
  constructor(private readonly specialists: Specialist[], private readonly fallback: Agent) {}
  route(query: string): Agent {
    const q = query.toLowerCase();
    const ranked = this.specialists.map((s) => ({ s, score: s.keywords.filter((k) => q.includes(k)).length })).sort((a, b) => b.score - a.score)[0];
    return ranked && ranked.score > 0 ? ranked.s.agent : this.fallback;
  }
  async handle(query: string, sessionId?: string): Promise<string> { return this.route(query).handle(query, sessionId); }
}
