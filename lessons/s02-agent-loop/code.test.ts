import { expect, it } from 'vitest'
import { run, runLoop } from './code.js'

it('runs the minimal model-tool-model loop', async () => {
  expect((await run('hello')).map((message) => message.role)).toEqual([
    'user', 'assistant', 'tool', 'assistant',
  ])
})

it('stops a runaway turn at the configured step limit', async () => {
  await expect(runLoop('loop', async () => ({ tool: { name: 'echo', input: 'again' } }), async () => 'again', 2))
    .rejects.toThrow('step limit exceeded')
})
