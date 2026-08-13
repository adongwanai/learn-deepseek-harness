import { randomUUID } from 'node:crypto'
import type { Message } from './types.js'

export interface CompactionResult {
  messages: Message[]
  replaced: number
  summary: string
}

export function compactMessages(messages: Message[], keepRecent = 4): CompactionResult {
  if (!Number.isInteger(keepRecent) || keepRecent < 1) throw new Error('keepRecent must be a positive integer')
  if (messages.length <= keepRecent) return { messages: [...messages], replaced: 0, summary: '' }
  const replaced = messages.length - keepRecent
  const older = messages.slice(0, replaced)
  const summary = older.map((message) => {
    const text = message.content.filter((block) => block.type === 'text').map((block) => block.text).join(' ')
    return `${message.role}: ${text || `[${message.content.map((block) => block.type).join(', ')}]`}`
  }).join('\n')
  const summaryMessage: Message = {
    id: randomUUID(),
    role: 'system',
    content: [{ type: 'text', text: `Earlier session summary:\n${summary}` }],
  }
  return { messages: [summaryMessage, ...messages.slice(replaced)], replaced, summary }
}
