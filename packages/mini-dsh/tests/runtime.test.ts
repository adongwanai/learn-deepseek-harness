import { mkdtemp, mkdir, readFile, realpath, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  compactMessages,
  ControlState,
  JsonRpcRouter,
  PolicyDeniedError,
  resolveExistingInside,
  resolveInside,
  RiskPolicy,
  SessionLog,
  settleSubagents,
  ToolRegistry,
  TurnInbox,
  runWorkflow,
} from '../src/index.js'
import type { Message } from '../src/index.js'

describe('session lifecycle', () => {
  it('persists, restores, queries, and forks append-only events', async () => {
    const session = new SessionLog()
    session.append({ type: 'turn/start', data: { turn: 1 } })
    session.append({
      type: 'message',
      data: { message: { id: 'm1', role: 'user', content: [{ type: 'text', text: 'hello' }] } },
    })
    session.append({ type: 'turn/end', data: { turn: 1, reason: 'stop' } })
    const directory = await mkdtemp(join(tmpdir(), 'mini-dsh-'))
    const path = join(directory, 'session.json')
    await session.save(path)

    const restored = await SessionLog.load(path)
    expect(restored.deriveMessages()).toHaveLength(1)
    expect(restored.query('turn/start')[0]?.data.turn).toBe(1)
    expect(() => restored.fork(1)).toThrow('stable turn boundary')
    expect(restored.fork(3).events).toHaveLength(3)
    expect(JSON.parse(await readFile(path, 'utf8')).version).toBe(1)
    await expect(restored.save(join(directory, 'missing', 'session.json'))).rejects.toThrow()
  })

  it('records steering and follow-up consumption independently', () => {
    const session = new SessionLog()
    const inbox = new TurnInbox(session)
    inbox.enqueue('steer', 'change approach')
    inbox.enqueue('follow-up', 'also add tests')
    expect(inbox.consume('steer').map((item) => item.text)).toEqual(['change approach'])
    expect(inbox.pending().map((item) => item.kind)).toEqual(['follow-up'])
    expect(session.query('inbox/consume')).toHaveLength(1)
  })
})

describe('context and execution boundaries', () => {
  it('compacts old messages while retaining recent structured messages', () => {
    const messages: Message[] = Array.from({ length: 6 }, (_, index) => ({
      id: `m${index}`,
      role: index % 2 ? 'assistant' : 'user',
      content: [{ type: 'text', text: `message ${index}` }],
    }))
    const compacted = compactMessages(messages, 2)
    expect(compacted.replaced).toBe(4)
    expect(compacted.messages).toHaveLength(3)
    expect(compacted.messages[0]?.role).toBe('system')
    expect(compacted.messages.at(-1)?.id).toBe('m5')
  })

  it('denies unauthorized tools, malformed arguments, and root escapes', async () => {
    const tools = new ToolRegistry(new RiskPolicy(new Set(['read'])))
    tools.register({
      name: 'write', description: 'write', inputSchema: { type: 'object' }, risk: 'write',
      async execute() { return 'unsafe' },
    })
    const result = await tools.execute({ id: 'c1', name: 'write', arguments: '{}' }, {
      cwd: '/tmp', signal: new AbortController().signal,
    })
    expect(result.isError).toBe(true)
    expect(result.content[0]).toMatchObject({ type: 'text', text: 'policy denied write tool: write' })
    expect(() => resolveInside('/workspace', '../secret')).toThrow(PolicyDeniedError)
    expect(resolveInside('/workspace', 'src/index.ts')).toBe('/workspace/src/index.ts')
  })

  it('canonicalizes existing paths so a symlink cannot escape the execution root', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mini-dsh-root-'))
    const outside = await mkdtemp(join(tmpdir(), 'mini-dsh-outside-'))
    await mkdir(join(root, 'src'))
    await symlink(outside, join(root, 'src', 'escape'))
    await expect(resolveExistingInside(root, 'src/escape')).rejects.toThrow(PolicyDeniedError)
    await expect(resolveExistingInside(root, 'src')).resolves.toBe(await realpath(join(root, 'src')))
  })
})

describe('control, subagents, workflows, and protocols', () => {
  it('enforces job transitions and settles every subagent', async () => {
    const control = new ControlState()
    control.transitionJob('build', 'queued')
    control.transitionJob('build', 'running')
    control.transitionJob('build', 'succeeded')
    expect(() => control.transitionJob('build', 'running')).toThrow('invalid job transition')

    const results = await settleSubagents([
      { id: 'one', async run() { return 1 } },
      { id: 'two', async run() { throw new Error('failed safely') } },
    ])
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected'])
  })

  it('runs deterministic workflows and JSON-RPC error semantics', async () => {
    const workflow = await runWorkflow(2, [
      { id: 'double', run: (value) => value * 2 },
      { id: 'increment', run: (value) => value + 1 },
    ])
    expect(workflow).toEqual({ value: 5, completed: ['double', 'increment'] })

    const router = new JsonRpcRouter()
    router.register('sum', (params) => (params as number[]).reduce((total, value) => total + value, 0))
    await expect(router.handle({ jsonrpc: '2.0', id: 1, method: 'sum', params: [2, 3] }))
      .resolves.toEqual({ jsonrpc: '2.0', id: 1, result: 5 })
    await expect(router.handle({ jsonrpc: '2.0', id: 2, method: 'missing' }))
      .resolves.toMatchObject({ error: { code: -32601 } })
  })
})
