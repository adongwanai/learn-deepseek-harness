import { expect, it, vi } from 'vitest'
import { demo, executeBatch, runParallelReads, ToolRegistry } from './code.js'

it('runs explicitly parallel read tools and keeps malformed input inside tool errors', async () => {
  await expect(runParallelReads()).resolves.toEqual(expect.arrayContaining(['read-a', 'read-b']))
  const tools = new ToolRegistry()
  tools.register({ name: 'noop', description: 'noop', async execute() { return 'ok' } })
  await expect(tools.execute({ id: 'bad', name: 'noop', arguments: '{' }, new AbortController().signal))
    .resolves.toMatchObject({ isError: true })
})

it('routes the cumulative agent loop through the structured tool pipeline', async () => {
  await expect(demo()).resolves.toMatchObject({ calls: ['upper'], toolResult: 'HARNESS' })
})

it('uses exclusive tools as barriers without serializing the preceding parallel segment', async () => {
  const order: string[] = []
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const tools = new ToolRegistry()
  for (const name of ['a', 'b']) tools.register({ name, description: name, mode: 'parallel', async execute() {
    order.push(`${name}:start`); await gate; order.push(`${name}:end`); return name
  } })
  tools.register({ name: 'write', description: 'write', async execute() { order.push('write'); return 'write' } })
  const run = executeBatch(tools, [
    { id: 'a', name: 'a', arguments: '{}' },
    { id: 'b', name: 'b', arguments: '{}' },
    { id: 'w', name: 'write', arguments: '{}' },
  ])
  await vi.waitFor(() => expect(order).toEqual(['a:start', 'b:start']))
  release()
  await run
  expect(order).toEqual(['a:start', 'b:start', 'a:end', 'b:end', 'write'])
})
