import { describe, expect, it, vi } from 'vitest'
import { Agent, HarnessContext, resolveModelOutput, ScriptedAdapter, SessionLog, ToolRegistry, TurnInbox } from '../src/index.js'
import type { ModelRequest, ModelResponse, ModelStreamEvent } from '../src/index.js'

function stream(...events: ModelStreamEvent[]): AsyncIterable<ModelStreamEvent> {
  return (async function* () { yield* events })()
}

describe('Agent', () => {
  it('runs a tool continuation and preserves reconstructable session order', async () => {
    const tools = new ToolRegistry()
    const execute = vi.fn(async (input: unknown) => String((input as { value: number }).value * 2))
    tools.register({
      name: 'double',
      description: 'Double a number',
      inputSchema: { type: 'object' },
      execute,
    })
    const adapter = new ScriptedAdapter([
      {
        finishReason: 'tool-calls',
        content: [{ type: 'tool-call', id: 'c1', name: 'double', arguments: '{"value":21}' }],
      },
      { finishReason: 'stop', content: [{ type: 'text', text: 'The answer is 42.' }] },
    ])

    const agent = new Agent({ adapter, tools })
    const final = await agent.run('Calculate the answer')

    expect(execute).toHaveBeenCalledWith({ value: 21 }, expect.objectContaining({ cwd: expect.any(String) }))
    expect(final.content).toEqual([{ type: 'text', text: 'The answer is 42.' }])
    expect(agent.session.deriveMessages().map((message) => message.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'assistant',
    ])
    expect(agent.session.events.map((event) => event.seq)).toEqual(
      agent.session.events.map((_, index) => index + 1),
    )
  })

  it('normalizes streaming text and tool events inside the integrated agent', async () => {
    const tools = new ToolRegistry()
    tools.register({
      name: 'echo', description: 'echo', inputSchema: { type: 'object' },
      async execute(input) { return String((input as { value: string }).value) },
    })
    let turn = 0
    const adapter = { async generate() {
      turn += 1
      return (async function* () {
        if (turn === 1) {
          yield { type: 'tool-call' as const, call: { type: 'tool-call' as const, id: 'stream-1', name: 'echo', arguments: '{"value":"observed"}' } }
          yield { type: 'finish' as const, reason: 'tool-calls' as const }
        } else {
          yield { type: 'text-delta' as const, text: 'Deep' }
          yield { type: 'text-delta' as const, text: 'Seek' }
          yield { type: 'finish' as const, reason: 'stop' as const }
        }
      })()
    } }
    const agent = new Agent({ adapter, tools })
    await expect(agent.run('stream')).resolves.toMatchObject({ content: [{ type: 'text', text: 'DeepSeek' }] })
    expect(agent.session.query('tool/result')[0]?.data.content).toEqual([{ type: 'text', text: 'observed' }])
  })

  it('fails loud when a provider stream ends without finish', async () => {
    const adapter = { async generate() { return (async function* () { yield { type: 'text-delta' as const, text: 'partial' } })() } }
    const agent = new Agent({ adapter })
    await expect(agent.run('incomplete stream')).rejects.toThrow('without a finish event')
    expect(agent.session.query('turn/end')[0]?.data.reason).toBe('provider-error')
  })

  it('rejects provider events emitted after finish', async () => {
    await expect(resolveModelOutput(stream(
      { type: 'finish', reason: 'stop' },
      { type: 'text-delta', text: 'late' },
    ))).rejects.toThrow('text-delta after the finish event')
  })

  it('rejects duplicate provider finish events', async () => {
    await expect(resolveModelOutput(stream(
      { type: 'finish', reason: 'stop' },
      { type: 'finish', reason: 'tool-calls' },
    ))).rejects.toThrow('more than one finish event')
  })

  it('rejects a tool call paired with a non-tool finish reason', async () => {
    await expect(resolveModelOutput(stream(
      { type: 'tool-call', call: { type: 'tool-call', id: 'bad-finish', name: 'echo', arguments: '{}' } },
      { type: 'finish', reason: 'stop' },
    ))).rejects.toThrow('tool call but finished with stop')
  })

  it('returns an error result for malformed tool arguments without crashing the turn', async () => {
    const tools = new ToolRegistry()
    tools.register({
      name: 'noop',
      description: 'No-op',
      inputSchema: { type: 'object' },
      async execute() { return 'ok' },
    })
    const adapter = new ScriptedAdapter([
      {
        finishReason: 'tool-calls',
        content: [{ type: 'tool-call', id: 'bad', name: 'noop', arguments: '{' }],
      },
      { finishReason: 'stop', content: [{ type: 'text', text: 'Recovered.' }] },
    ])

    const agent = new Agent({ adapter, tools })
    await agent.run('Recover')
    const result = agent.session.events.find((event) => event.type === 'tool/result')
    expect(result?.type === 'tool/result' && result.data.isError).toBe(true)
  })

  it('allows request interception without coupling the loop to the plugin', async () => {
    const context = new HarnessContext()
    const seen: number[] = []
    const scope = await context.use({
      name: 'request-audit',
      apply(ctx, pluginScope) {
        pluginScope.effect(ctx.onWaterfall('agent/request', async (request, next) => {
          seen.push((request as { messages: unknown[] }).messages.length)
          return next()
        }))
      },
    })
    const adapter = new ScriptedAdapter([
      { finishReason: 'stop', content: [{ type: 'text', text: 'Done.' }] },
      { finishReason: 'stop', content: [{ type: 'text', text: 'Done again.' }] },
    ])
    const agent = new Agent({ adapter, context })

    await agent.run('First')
    await scope.dispose()
    await agent.run('Second')
    expect(seen).toEqual([1])
  })

  it('treats exclusive calls as barriers between parallel-safe segments', async () => {
    const tools = new ToolRegistry()
    const order: string[] = []
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    for (const name of ['read-a', 'read-b']) {
      tools.register({
        name, description: name, inputSchema: { type: 'object' }, mode: 'parallel',
        async execute() { order.push(`${name}:start`); await gate; order.push(`${name}:end`); return name },
      })
    }
    tools.register({
      name: 'write', description: 'write', inputSchema: { type: 'object' }, mode: 'exclusive',
      async execute() { order.push('write:start'); order.push('write:end'); return 'write' },
    })
    const adapter = new ScriptedAdapter([
      { finishReason: 'tool-calls', content: [
        { type: 'tool-call', id: 'a', name: 'read-a', arguments: '{}' },
        { type: 'tool-call', id: 'b', name: 'read-b', arguments: '{}' },
        { type: 'tool-call', id: 'w', name: 'write', arguments: '{}' },
      ] },
      { finishReason: 'stop', content: [{ type: 'text', text: 'Done.' }] },
    ])
    const run = new Agent({ adapter, tools }).run('read then write')
    await vi.waitFor(() => expect(order).toEqual(['read-a:start', 'read-b:start']))
    release()
    await run
    expect(order).toEqual(['read-a:start', 'read-b:start', 'read-a:end', 'read-b:end', 'write:start', 'write:end'])
  })

  it('continues turn numbering when an existing session is resumed', async () => {
    const session = new SessionLog()
    session.append({ type: 'turn/start', data: { turn: 1 } })
    session.append({ type: 'turn/end', data: { turn: 1, reason: 'stop' } })
    const agent = new Agent({
      session,
      adapter: new ScriptedAdapter([{ finishReason: 'stop', content: [{ type: 'text', text: 'resumed' }] }]),
    })
    await agent.run('continue')
    expect(session.query('turn/start').map((event) => event.data.turn)).toEqual([1, 2])
  })

  it('does not open a turn when cancellation is already requested', async () => {
    const controller = new AbortController()
    controller.abort(new Error('cancelled before run'))
    const agent = new Agent({
      adapter: new ScriptedAdapter([{ finishReason: 'stop', content: [{ type: 'text', text: 'unused' }] }]),
    })
    await expect(agent.run('never starts', controller.signal)).rejects.toThrow('cancelled before run')
    expect(agent.session.events).toHaveLength(0)
  })

  it('closes an active step and turn when cancellation interrupts the provider', async () => {
    const controller = new AbortController()
    const adapter = { async generate(): Promise<ModelResponse> {
      controller.abort(new Error('stop now'))
      throw controller.signal.reason
    } }
    const agent = new Agent({ adapter })
    await expect(agent.run('start then stop', controller.signal)).rejects.toThrow('stop now')
    expect(agent.session.events.map((event) => event.type)).toEqual([
      'turn/start', 'message', 'step/start', 'error', 'step/end', 'turn/end',
    ])
    expect(agent.session.query('turn/end')[0]?.data.reason).toBe('cancelled')
  })

  it('injects steering at a step boundary and compacts only the model request surface', async () => {
    const session = new SessionLog()
    for (let turn = 1; turn <= 3; turn += 1) {
      session.append({ type: 'turn/start', data: { turn } })
      session.append({ type: 'message', data: { message: { id: `old-${turn}`, role: 'user', content: [{ type: 'text', text: `old ${turn}` }] } } })
      session.append({ type: 'turn/end', data: { turn, reason: 'stop' } })
    }
    const inbox = new TurnInbox(session)
    inbox.enqueue('steer', 'inspect tests first')
    inbox.enqueue('follow-up', 'write a summary later')
    const requests: ModelRequest[] = []
    const adapter = { async generate(request: ModelRequest): Promise<ModelResponse> {
      requests.push(request)
      return { finishReason: 'stop', content: [{ type: 'text', text: 'done' }] }
    } }
    const agent = new Agent({ adapter, session, inbox, compactAfterMessages: 4, keepRecentMessages: 2 })
    await agent.run('continue work')
    expect(requests[0]?.messages[0]?.role).toBe('system')
    expect(requests[0]?.messages.some((message) => message.content.some((block) => block.type === 'text' && block.text.includes('inspect tests first')))).toBe(true)
    expect(session.query('context/compact')).toHaveLength(1)
    expect(session.deriveMessages().some((message) => message.id === 'old-1')).toBe(true)
    expect(inbox.pending().map((item) => item.kind)).toEqual(['follow-up'])
  })
})
