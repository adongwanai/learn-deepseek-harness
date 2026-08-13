import { expect, it } from 'vitest'
import { adaptDeepSeek, Tools } from './code.js'

it('registers and dispatches a tool without loop changes', async () => {
  const tools = new Tools()
  tools.add('upper', { description: 'Uppercase text', async execute(input) { return String(input).toUpperCase() } })
  expect(await tools.call('upper', 'harness')).toBe('HARNESS')
  expect(tools.catalog()).toEqual([{ name: 'upper', description: 'Uppercase text' }])
})

it('normalizes DeepSeek stream events behind the adapter boundary', async () => {
  const response = await adaptDeepSeek((async function* () {
    yield { type: 'text-delta' as const, text: 'Deep' }
    yield { type: 'text-delta' as const, text: 'Seek' }
    yield { type: 'finish' as const, reason: 'stop' as const }
  })())
  expect(response).toEqual({ text: 'DeepSeek' })
})
