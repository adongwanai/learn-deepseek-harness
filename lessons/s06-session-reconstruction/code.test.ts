import { expect, it } from 'vitest'
import { demo, Log } from './code.js'

it('assigns stable sequence numbers and reconstructs visible messages', () => {
  const log = new Log()
  log.append('turn/start', { turn: 1 })
  log.append('message', { role: 'user', content: 'hello' })
  log.append('message', { role: 'assistant', content: 'hi' })
  log.append('message', { role: 'system', content: 'UI only', visibleToModel: false })
  expect(log.events.map((event) => event.seq)).toEqual([1, 2, 3, 4])
  expect(log.messages()).toHaveLength(3)
  expect(log.request()).toEqual([{ role: 'user', content: 'hello' }, { role: 'assistant', content: 'hi' }])
})

it('records a real cumulative loop and reconstructs its request', async () => {
  const result = await demo()
  expect(result.eventTypes.at(0)).toBe('turn/start')
  expect(result.eventTypes.at(-1)).toBe('turn/end')
  expect(result.requestRoles).toEqual(['user', 'assistant', 'tool', 'assistant'])
})
