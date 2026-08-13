import { expect, it } from 'vitest'
import { Log } from './code.js'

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
