import { expect, it } from 'vitest'
import { buildSteeredSession, demo, Log } from './code.js'

it('separates steering, follow-up, resume snapshot, and fork boundaries', () => {
  const { session, fork, pending } = buildSteeredSession()
  const resumed = new Log()
  for (const event of session.events) resumed.append(event.type, event.data)
  expect(resumed.events.filter((event) => event.type === 'inbox/consume')).toHaveLength(1)
  expect(pending).toEqual(['summarize the evidence'])
  expect(fork.events.at(-1)?.type).toBe('turn/end')
  expect(() => session.fork(1)).toThrow('stable turn boundary')
})

it('shows consumed steering and pending follow-up in the direct demo', () => {
  expect(demo()).toMatchObject({ pending: ['summarize the evidence'] })
  expect(demo().sessionEvents).toContain('inbox/consume')
})
