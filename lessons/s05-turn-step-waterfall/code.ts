export * from '../s04-cordis-lifecycle/code.js'

import { pathToFileURL } from 'node:url'
import { run } from '../s04-cordis-lifecycle/code.js'

export type TurnEvent =
  | { type: 'turn/start'; turn: number }
  | { type: 'step/start'; turn: number; step: number }
  | { type: 'step/end'; turn: number; step: number }
  | { type: 'turn/end'; turn: number; reason: string }

export function traceTurn(toolContinuations: number): TurnEvent[] {
  const events: TurnEvent[] = [{ type: 'turn/start', turn: 1 }]
  for (let step = 1; step <= toolContinuations + 1; step += 1) {
    events.push({ type: 'step/start', turn: 1, step }, { type: 'step/end', turn: 1, step })
  }
  events.push({ type: 'turn/end', turn: 1, reason: 'completed' })
  return events
}

export type Handler<T> = (value: T, next: (value?: T) => Promise<T>) => Promise<T>

export async function waterfall<T>(initial: T, handlers: Handler<T>[]): Promise<T> {
  const dispatch = async (index: number, value: T): Promise<T> => {
    const handler = handlers[index]
    if (!handler) return value
    let called = false
    return handler(value, (replacement = value) => {
      if (called) throw new Error('waterfall next called more than once')
      called = true
      return dispatch(index + 1, replacement)
    })
  }
  return dispatch(0, initial)
}

export async function runTurn(prompt: string) {
  const rewritten = await waterfall(prompt, [
    async (value, next) => next(`[已校验] ${value}`),
    async (value, next) => next(`${value}；请保留证据`),
  ])
  const messages = await run(rewritten)
  const events = traceTurn(messages.filter((message) => message.role === 'tool').length)
  return { rewritten, messages, events }
}

export async function demo() {
  const result = await runTurn('检查实现')
  return { rewritten: result.rewritten, roles: result.messages.map((message) => message.role), events: result.events.map((event) => event.type) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await demo(), null, 2))
