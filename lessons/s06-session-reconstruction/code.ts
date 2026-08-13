export * from '../s05-turn-step-waterfall/code.js'

import { pathToFileURL } from 'node:url'
import { runTurn } from '../s05-turn-step-waterfall/code.js'

export interface Event<T = unknown> { seq: number; type: string; data: T }

export class Log {
  readonly events: Event[] = []

  append<T>(type: string, data: T): Event<T> {
    const event = Object.freeze({ seq: this.events.length + 1, type, data })
    this.events.push(event)
    return event
  }

  messages(): unknown[] {
    return this.events.filter((event) => event.type === 'message').map((event) => event.data)
  }

  request(): Array<{ role: string; content: string }> {
    return this.events.flatMap((event) => {
      if (event.type !== 'message' || !event.data || typeof event.data !== 'object') return []
      const message = event.data as { role?: unknown; content?: unknown; visibleToModel?: unknown }
      if (message.visibleToModel === false || typeof message.role !== 'string' || typeof message.content !== 'string') return []
      return [{ role: message.role, content: message.content }]
    })
  }

  fork(atSeq = this.events.length): Log {
    if (!Number.isInteger(atSeq) || atSeq < 0 || atSeq > this.events.length) throw new Error('invalid fork sequence')
    const prefix = this.events.slice(0, atSeq)
    let openTurn = 0
    let openStep = 0
    for (const event of prefix) {
      if (event.type === 'turn/start') openTurn += 1
      if (event.type === 'turn/end') openTurn -= 1
      if (event.type === 'step/start') openStep += 1
      if (event.type === 'step/end') openStep -= 1
      if (openTurn < 0 || openStep < 0 || openStep > openTurn) throw new Error('invalid turn/step enclosure')
    }
    if (openTurn !== 0 || openStep !== 0) throw new Error(`fork sequence ${atSeq} is not a stable turn boundary`)
    const fork = new Log()
    for (const event of prefix) fork.append(event.type, structuredClone(event.data))
    return fork
  }
}

export async function runLogged(prompt: string): Promise<Log> {
  const { messages } = await runTurn(prompt)
  const log = new Log()
  log.append('turn/start', { turn: 1 })
  log.append('message', messages[0])
  log.append('step/start', { turn: 1, step: 1 })
  for (const message of messages.slice(1, 3)) log.append('message', message)
  log.append('step/end', { turn: 1, step: 1 })
  log.append('step/start', { turn: 1, step: 2 })
  log.append('message', messages[3])
  log.append('step/end', { turn: 1, step: 2 })
  log.append('turn/end', { turn: 1, reason: 'completed' })
  return log
}

export async function demo() {
  const log = await runLogged('记录这次运行')
  return { eventTypes: log.events.map((event) => event.type), requestRoles: log.request().map((message) => message.role) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await demo(), null, 2))
