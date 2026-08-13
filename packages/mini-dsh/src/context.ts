type Cleanup = () => void | Promise<void>
type EventHandler<T> = (payload: T, next: () => Promise<T>) => Promise<T>

export class Scope {
  private readonly cleanups: Cleanup[] = []
  private disposed = false

  effect(cleanup: Cleanup): void {
    if (this.disposed) throw new Error('scope already disposed')
    this.cleanups.push(cleanup)
  }

  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true
    for (const cleanup of this.cleanups.reverse()) await cleanup()
  }
}

export interface Plugin {
  name: string
  apply(context: HarnessContext, scope: Scope): void | Promise<void>
}

export class HarnessContext {
  private readonly services = new Map<string, unknown>()
  private readonly waterfalls = new Map<string, EventHandler<unknown>[]>()

  provide<T>(name: string, service: T): () => void {
    if (this.services.has(name)) throw new Error(`service already provided: ${name}`)
    this.services.set(name, service)
    return () => this.services.delete(name)
  }

  get<T>(name: string): T {
    if (!this.services.has(name)) throw new Error(`service unavailable: ${name}`)
    return this.services.get(name) as T
  }

  onWaterfall<T>(event: string, handler: EventHandler<T>): () => void {
    const handlers = this.waterfalls.get(event) ?? []
    handlers.push(handler as EventHandler<unknown>)
    this.waterfalls.set(event, handlers)
    return () => {
      const index = handlers.indexOf(handler as EventHandler<unknown>)
      if (index >= 0) handlers.splice(index, 1)
    }
  }

  async waterfall<T>(event: string, payload: T, terminal: (payload: T) => Promise<T>): Promise<T> {
    const handlers = (this.waterfalls.get(event) ?? []) as EventHandler<T>[]
    const dispatch = async (index: number, value: T): Promise<T> => {
      const handler = handlers[index]
      if (!handler) return terminal(value)
      return handler(value, () => dispatch(index + 1, value))
    }
    return dispatch(0, payload)
  }

  async use(plugin: Plugin): Promise<Scope> {
    const scope = new Scope()
    await plugin.apply(this, scope)
    return scope
  }
}
