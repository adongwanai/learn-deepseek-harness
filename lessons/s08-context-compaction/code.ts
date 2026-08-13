export * from '../s07-steering-resume-fork/code.js'

export interface ContextMessage { id: string; role: 'system' | 'user' | 'assistant'; content: string }

export function compactMessages(messages: ContextMessage[], keepRecent = 4) {
  if (!Number.isInteger(keepRecent) || keepRecent < 1) throw new Error('keepRecent must be positive')
  if (messages.length <= keepRecent) return { messages: [...messages], replaced: 0, summary: '' }
  const replaced = messages.length - keepRecent
  const summary = messages.slice(0, replaced).map((message) => `${message.role}: ${message.content}`).join('\n')
  return {
    messages: [{ id: 'compaction', role: 'system' as const, content: `Earlier session summary:\n${summary}` }, ...messages.slice(replaced)],
    replaced,
    summary,
  }
}

export function compactTranscript(lines: string[], keepRecent = 2) {
  const messages: ContextMessage[] = lines.map((content, index) => ({
    id: `m${index + 1}`,
    role: index % 2 === 0 ? 'user' : 'assistant',
    content,
  }))
  return compactMessages(messages, keepRecent)
}
