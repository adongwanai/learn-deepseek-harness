export * from '../s04-cordis-lifecycle/code.js'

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
