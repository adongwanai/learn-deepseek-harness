import type { ContentBlock, Message } from './types.js'
import { readFile, writeFile } from 'node:fs/promises'

export type SessionEvent =
  | { seq: number; type: 'turn/start'; data: { turn: number } }
  | { seq: number; type: 'turn/end'; data: { turn: number; reason: string } }
  | { seq: number; type: 'step/start'; data: { turn: number; step: number } }
  | { seq: number; type: 'step/end'; data: { turn: number; step: number } }
  | { seq: number; type: 'message'; data: { message: Message } }
  | { seq: number; type: 'tool/call'; data: { id: string; name: string; arguments: string } }
  | { seq: number; type: 'tool/result'; data: { id: string; content: ContentBlock[]; isError: boolean } }
  | { seq: number; type: 'inbox/enqueue'; data: { id: string; kind: 'steer' | 'follow-up'; text: string } }
  | { seq: number; type: 'inbox/consume'; data: { id: string; kind: 'steer' | 'follow-up' } }
  | { seq: number; type: 'context/compact'; data: { replaced: number; summary: string } }
  | { seq: number; type: 'control'; data: { domain: string; action: string; value: unknown } }
  | { seq: number; type: 'error'; data: { phase: string; message: string } }

export interface SessionSnapshot {
  version: 1
  events: SessionEvent[]
}

export class SessionLog {
  readonly events: SessionEvent[]

  constructor(events: SessionEvent[] = []) {
    this.events = events.map((event, index) => Object.freeze({ ...event, seq: index + 1 })) as SessionEvent[]
  }

  append(event: Omit<SessionEvent, 'seq'>): SessionEvent {
    const sequenced = { ...event, seq: this.events.length + 1 } as SessionEvent
    this.events.push(Object.freeze(sequenced))
    return sequenced
  }

  deriveMessages(): Message[] {
    return this.events
      .filter((event): event is Extract<SessionEvent, { type: 'message' }> => event.type === 'message')
      .map((event) => event.data.message)
  }

  query<T extends SessionEvent['type']>(type: T): Extract<SessionEvent, { type: T }>[] {
    return this.events.filter((event) => event.type === type) as Extract<SessionEvent, { type: T }>[]
  }

  fork(atSeq = this.events.length): SessionLog {
    if (!Number.isInteger(atSeq) || atSeq < 0 || atSeq > this.events.length) {
      throw new Error(`invalid fork sequence: ${atSeq}`)
    }
    const prefix = this.events.slice(0, atSeq)
    if (!isStableTurnPrefix(prefix)) {
      throw new Error(`fork sequence ${atSeq} is not a stable turn boundary`)
    }
    return new SessionLog(prefix)
  }

  nextTurnNumber(): number {
    return Math.max(0, ...this.query('turn/start').map((event) => event.data.turn)) + 1
  }

  snapshot(): SessionSnapshot {
    return { version: 1, events: this.events.map((event) => structuredClone(event)) }
  }

  static restore(snapshot: SessionSnapshot): SessionLog {
    if (snapshot.version !== 1 || !Array.isArray(snapshot.events)) throw new Error('unsupported session snapshot')
    return new SessionLog(snapshot.events)
  }

  async save(path: string): Promise<void> {
    await writeFile(path, `${JSON.stringify(this.snapshot(), null, 2)}\n`, { mode: 0o600 })
  }

  static async load(path: string): Promise<SessionLog> {
    const snapshot = JSON.parse(await readFile(path, 'utf8')) as SessionSnapshot
    return SessionLog.restore(snapshot)
  }
}

function isStableTurnPrefix(events: SessionEvent[]): boolean {
  let openTurn: number | undefined
  let openStep: number | undefined
  for (const event of events) {
    if (event.type === 'turn/start') {
      if (openTurn !== undefined || openStep !== undefined) return false
      openTurn = event.data.turn
    } else if (event.type === 'step/start') {
      if (openTurn !== event.data.turn || openStep !== undefined) return false
      openStep = event.data.step
    } else if (event.type === 'step/end') {
      if (openTurn !== event.data.turn || openStep !== event.data.step) return false
      openStep = undefined
    } else if (event.type === 'turn/end') {
      if (openTurn !== event.data.turn || openStep !== undefined) return false
      openTurn = undefined
    }
  }
  return openTurn === undefined && openStep === undefined
}
