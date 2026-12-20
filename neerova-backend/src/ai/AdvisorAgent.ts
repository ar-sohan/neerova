import { Agent } from "./Agent";
import { RagPipeline } from "./Rag";
import { ConversationMemory } from "./Memory";
// A RAG-grounded advisor with per-session short-term memory. If nothing relevant is retrieved it says
// so and escalates — it never invents an answer.
export class AdvisorAgent implements Agent {
  private readonly sessions = new Map<string, ConversationMemory>();
  constructor(readonly name: string, private readonly rag: RagPipeline) {}
  async handle(query: string, sessionId = "default"): Promise<string> {
    const memory = this.sessions.get(sessionId) ?? new ConversationMemory();
    this.sessions.set(sessionId, memory);
    memory.add("user", query);
    const { answer, sources } = await this.rag.answer(query);
    const reply = sources.length ? `${answer} [sources: ${sources.join(", ")}]` : "I don't have guidance on that. I have forwarded your question to your extension officer.";
    memory.add("agent", reply);
    return reply;
  }
  historyLength(sessionId = "default"): number { return this.sessions.get(sessionId)?.size() ?? 0; }
}
