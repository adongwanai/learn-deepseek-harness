export * from '../s02-agent-loop/code.js'

import { runLoop, type Message, type Response } from '../s02-agent-loop/code.js'

export interface Tool {
  description: string
  execute(input: unknown): Promise<string>
}

export type DeepSeekChunk =
  | { type: 'text-delta'; text: string }
  | { type: 'tool-call'; name: string; input: unknown }
  | { type: 'finish'; reason: 'stop' | 'tool-calls' }

export async function adaptDeepSeek(chunks: AsyncIterable<DeepSeekChunk>): Promise<Response> {
  let text = ''
  let tool: Response['tool']
  let finished = false
  for await (const chunk of chunks) {
    if (chunk.type === 'text-delta') text += chunk.text
    if (chunk.type === 'tool-call') tool = { name: chunk.name, input: chunk.input }
    if (chunk.type === 'finish') finished = true
  }
  if (!finished) throw new Error('provider stream ended without a finish event')
  return tool ? { tool } : { text }
}

export async function runWithRegistry(prompt: string, model: (messages: readonly Message[]) => Promise<Response>) {
  const tools = new Tools()
  tools.add('echo', { description: 'Echo input', async execute(input) { return String(input) } })
  return runLoop(prompt, async (_step, messages) => model(messages), (name, input) => tools.call(name, input))
}

export class Tools {
  private readonly registry = new Map<string, Tool>()

  add(name: string, tool: Tool): void {
    if (this.registry.has(name)) throw new Error(`duplicate tool: ${name}`)
    this.registry.set(name, tool)
  }

  catalog(): Array<{ name: string; description: string }> {
    return [...this.registry].map(([name, tool]) => ({ name, description: tool.description }))
  }

  async call(name: string, input: unknown): Promise<string> {
    const tool = this.registry.get(name)
    if (!tool) throw new Error(`unknown tool: ${name}`)
    return tool.execute(input)
  }
}
