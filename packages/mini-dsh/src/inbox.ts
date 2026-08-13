import { randomUUID } from 'node:crypto'
import type { SessionLog } from './session.js'

export interface InboxItem {
  id: string
  kind: 'steer' | 'follow-up'
  text: string
}

export class TurnInbox {
  private readonly queue: InboxItem[] = []

  constructor(private readonly session?: SessionLog) {}

  enqueue(kind: InboxItem['kind'], text: string): InboxItem {
    const normalized = text.trim()
    if (!normalized) throw new Error('inbox text must not be empty')
    const item = Object.freeze({ id: randomUUID(), kind, text: normalized })
    this.queue.push(item)
    this.session?.append({ type: 'inbox/enqueue', data: item })
    return item
  }

  consume(kind: InboxItem['kind']): InboxItem[] {
    const selected = this.queue.filter((item) => item.kind === kind)
    for (const item of selected) {
      this.queue.splice(this.queue.indexOf(item), 1)
      this.session?.append({ type: 'inbox/consume', data: { id: item.id, kind: item.kind } })
    }
    return selected
  }

  pending(): readonly InboxItem[] {
    return this.queue
  }
}
