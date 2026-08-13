export * from '../s08-context-compaction/code.js'

export type Risk = 'read' | 'write' | 'execute' | 'network'
export interface ToolDefinition {
  name: string
  description: string
  mode?: 'parallel' | 'exclusive'
  risk?: Risk
  execute(input: unknown, signal: AbortSignal): Promise<string>
}

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>()

  register(tool: ToolDefinition): void {
    if (this.tools.has(tool.name)) throw new Error(`duplicate tool: ${tool.name}`)
    this.tools.set(tool.name, tool)
  }

  get(name: string): ToolDefinition | undefined { return this.tools.get(name) }

  async execute(call: { id: string; name: string; arguments: string }, signal: AbortSignal) {
    const tool = this.tools.get(call.name)
    if (!tool) return { id: call.id, isError: true, content: `unknown tool: ${call.name}` }
    let input: unknown
    try { input = JSON.parse(call.arguments) } catch { return { id: call.id, isError: true, content: 'invalid JSON arguments' } }
    signal.throwIfAborted()
    try { return { id: call.id, isError: false, content: await tool.execute(input, signal) } }
    catch (error) {
      if (signal.aborted) throw signal.reason
      return { id: call.id, isError: true, content: error instanceof Error ? error.message : String(error) }
    }
  }
}

export async function executeBatch(
  registry: ToolRegistry,
  calls: Array<{ id: string; name: string; arguments: string }>,
  signal = new AbortController().signal,
) {
  const results = []
  for (let index = 0; index < calls.length;) {
    if (registry.get(calls[index].name)?.mode !== 'parallel') {
      results.push(await registry.execute(calls[index], signal))
      index += 1
      continue
    }
    const segment = []
    while (index < calls.length && registry.get(calls[index].name)?.mode === 'parallel') {
      segment.push(calls[index])
      index += 1
    }
    results.push(...await Promise.all(segment.map((call) => registry.execute(call, signal))))
  }
  return results
}

export async function runParallelReads(): Promise<string[]> {
  const completed: string[] = []
  const tools = new ToolRegistry()
  for (const name of ['read-a', 'read-b']) {
    tools.register({
      name, description: name, mode: 'parallel', risk: 'read',
      async execute() { completed.push(name); return name },
    })
  }
  await executeBatch(tools, [
    { id: 'a', name: 'read-a', arguments: '{}' },
    { id: 'b', name: 'read-b', arguments: '{}' },
  ])
  return completed
}
