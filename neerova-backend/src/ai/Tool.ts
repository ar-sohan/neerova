// TOOL USE (Week 11). An agent reasons in language but ACTS only through typed, testable tools.
// LEAST PRIVILEGE: the planning agent's registry holds read-only and "what-if" tools. There is no tool
// that switches an aerator or deletes data — actuation stays behind the safety layer and the saga.
export interface Tool { readonly name: string; readonly description: string; run(input: string): Promise<string> | string; }
export class UnknownToolError extends Error { constructor(name: string) { super(`Unknown tool: ${name}`); this.name = "UnknownToolError"; } }
export class ToolRegistry {
  private readonly tools = new Map<string, Tool>();
  readonly calls: { tool: string; input: string }[] = [];
  register(tool: Tool): this { this.tools.set(tool.name, tool); return this; }
  list(): Tool[] { return [...this.tools.values()]; }
  describe(): string { return this.list().map((t) => `- ${t.name}: ${t.description}`).join("\n"); }
  async call(name: string, input: string): Promise<string> {
    const tool = this.tools.get(name);
    if (!tool) throw new UnknownToolError(name);
    this.calls.push({ tool: name, input });
    return tool.run(input);
  }
}
