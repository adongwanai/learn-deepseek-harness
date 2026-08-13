export * from '../s07-steering-resume-fork/code.js'

import { pathToFileURL } from 'node:url'
import { runLogged } from '../s07-steering-resume-fork/code.js'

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

export async function compactLoggedRequest(prompt: string, keepRecent = 2) {
  const log = await runLogged(prompt)
  const request = log.request().map((message, index) => ({
    id: `m${index + 1}`,
    role: message.role === 'tool' ? 'user' as const : message.role as 'user' | 'assistant',
    content: message.content,
  }))
  return compactMessages(request, keepRecent)
}

export async function demo() {
  const result = await compactLoggedRequest('压缩前先保留事实')
  return { replaced: result.replaced, summary: result.summary, visible: result.messages.map((message) => message.content) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await demo(), null, 2))
