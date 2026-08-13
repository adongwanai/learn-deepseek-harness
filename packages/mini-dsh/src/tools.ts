import type { ExecutionPolicy, ToolContext, ToolDefinition, ToolResultBlock, ToolSchema } from './types.js'

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>()

  constructor(private readonly policy?: ExecutionPolicy) {}

  register(tool: ToolDefinition): () => void {
    if (this.tools.has(tool.name)) throw new Error(`tool already registered: ${tool.name}`)
    this.tools.set(tool.name, tool)
    return () => this.tools.delete(tool.name)
  }

  schemas(): ToolSchema[] {
    return [...this.tools.values()].map(({ name, description, inputSchema }) => ({
      name,
      description,
      inputSchema,
    }))
  }

  async execute(
    call: { id: string; name: string; arguments: string },
    context: ToolContext,
  ): Promise<ToolResultBlock> {
    const tool = this.tools.get(call.name)
    if (!tool) return this.error(call.id, `unknown tool: ${call.name}`)

    let input: unknown
    try {
      input = JSON.parse(call.arguments)
    } catch {
      return this.error(call.id, `invalid JSON arguments for ${call.name}`)
    }

    try {
      await this.policy?.authorize(tool, input, context)
      const text = await tool.execute(input, context)
      return { type: 'tool-result', toolCallId: call.id, content: [{ type: 'text', text }] }
    } catch (error) {
      if (context.signal.aborted) throw context.signal.reason
      const text = error instanceof Error ? error.message : String(error)
      return this.error(call.id, text)
    }
  }

  mode(name: string): 'parallel' | 'exclusive' {
    return this.tools.get(name)?.mode ?? 'exclusive'
  }

  async executeBatch(
    calls: Array<{ id: string; name: string; arguments: string }>,
    context: ToolContext,
    executor: (call: { id: string; name: string; arguments: string }) => Promise<ToolResultBlock> = (call) => this.execute(call, context),
  ): Promise<ToolResultBlock[]> {
    const results: ToolResultBlock[] = []
    let parallelSegment: Array<{ id: string; name: string; arguments: string }> = []
    const flushParallel = async () => {
      if (!parallelSegment.length) return
      results.push(...await Promise.all(parallelSegment.map(executor)))
      parallelSegment = []
    }
    for (const call of calls) {
      if (this.mode(call.name) === 'parallel') {
        parallelSegment.push(call)
        continue
      }
      await flushParallel()
      results.push(await executor(call))
    }
    await flushParallel()
    return results
  }

  private error(toolCallId: string, text: string): ToolResultBlock {
    return { type: 'tool-result', toolCallId, content: [{ type: 'text', text }], isError: true }
  }
}
