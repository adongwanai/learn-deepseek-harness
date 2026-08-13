import { expect, it } from 'vitest'
import { compactTranscript } from './code.js'

it('makes information loss explicit and preserves recent messages verbatim', () => {
  const result = compactTranscript(['goal', 'plan', 'tool call', 'tool result'], 2)
  expect(result.replaced).toBe(2)
  expect(result.summary).toContain('goal')
  expect(result.messages.slice(1).map((message) => message.content)).toEqual(['tool call', 'tool result'])
})
