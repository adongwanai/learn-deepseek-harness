import { expect, it } from 'vitest'
import { compactLoggedRequest, compactTranscript } from './code.js'

it('makes information loss explicit and preserves recent messages verbatim', () => {
  const result = compactTranscript(['goal', 'plan', 'tool call', 'tool result'], 2)
  expect(result.replaced).toBe(2)
  expect(result.summary).toContain('goal')
  expect(result.messages.slice(1).map((message) => message.content)).toEqual(['tool call', 'tool result'])
})

it('compacts the request reconstructed from the cumulative session', async () => {
  const result = await compactLoggedRequest('goal', 2)
  expect(result.replaced).toBe(2)
  expect(result.messages).toHaveLength(3)
  expect(result.messages[0]?.content).toContain('Earlier session summary')
})
