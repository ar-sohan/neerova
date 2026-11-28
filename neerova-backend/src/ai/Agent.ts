// AGENTIC AI (Week 11). Common contract for conversational agents (the farmer advisor and its workers).
export interface Agent { readonly name: string; handle(query: string, sessionId?: string): Promise<string>; }
