export * from '../s06-session-reconstruction/code.js'

import { pathToFileURL } from 'node:url'
import { Log } from '../s06-session-reconstruction/code.js'

export interface InboxItem { kind: 'steer' | 'follow-up'; text: string }

export class Inbox {
  private readonly items: InboxItem[] = []
  constructor(private readonly log: Log) {}

  enqueue(kind: InboxItem['kind'], text: string): void {
    this.items.push({ kind, text })
    this.log.append('inbox/enqueue', { kind, text })
  }

  consume(kind: InboxItem['kind']): InboxItem[] {
    const selected = this.items.filter((item) => item.kind === kind)
    for (const item of selected) {
      this.items.splice(this.items.indexOf(item), 1)
      this.log.append('inbox/consume', item)
    }
    return selected
  }

  pending(): readonly InboxItem[] { return this.items }
}

export function buildSteeredSession(): { session: Log; fork: Log; pending: string[] } {
  const session = new Log()
  session.append('turn/start', { turn: 1 })
  const inbox = new Inbox(session)
  inbox.enqueue('steer', 'inspect tests before editing')
  inbox.enqueue('follow-up', 'summarize the evidence')
  inbox.consume('steer')
  session.append('turn/end', { turn: 1, reason: 'steered' })
  return { session, fork: session.fork(), pending: inbox.pending().map((item) => item.text) }
}

export function demo() {
  const { session, fork, pending } = buildSteeredSession()
  return {
    sessionEvents: session.events.map((event) => event.type),
    forkEvents: fork.events.map((event) => event.type),
    pending,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(demo(), null, 2))
