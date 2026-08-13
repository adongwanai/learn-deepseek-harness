export * from '../s03-tools-adapter/code.js'

import { pathToFileURL } from 'node:url'

export class Context {
  private readonly services = new Map<string, unknown>()

  provide<T>(name: string, service: T): () => void {
    if (this.services.has(name)) throw new Error(`service already provided: ${name}`)
    this.services.set(name, service)
    return () => this.services.delete(name)
  }

  get<T>(name: string): T {
    if (!this.services.has(name)) throw new Error(`service unavailable: ${name}`)
    return this.services.get(name) as T
  }
}

export class Scope {
  private effects: Array<() => void | Promise<void>> = []
  private disposed = false

  add(revert: () => void | Promise<void>): void {
    if (this.disposed) throw new Error('scope already disposed')
    this.effects.push(revert)
  }

  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true
    for (const revert of this.effects.reverse()) await revert()
    this.effects = []
  }
}

export interface Plugin { apply(context: Context, scope: Scope): void | Promise<void> }

export async function use(context: Context, plugin: Plugin): Promise<Scope> {
  const scope = new Scope()
  await plugin.apply(context, scope)
  return scope
}

export async function demo() {
  const context = new Context()
  const lifecycle: string[] = []
  const scope = await use(context, {
    apply(ctx, owner) {
      lifecycle.push('plugin:loaded')
      owner.add(ctx.provide('format', (value: string) => value.toUpperCase()))
      owner.add(() => { lifecycle.push('plugin:disposed') })
    },
  })
  const output = context.get<(value: string) => string>('format')('harness')
  await scope.dispose()
  let afterDispose = 'available'
  try { context.get('format') } catch { afterDispose = 'service unavailable' }
  return { output, lifecycle, afterDispose }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await demo(), null, 2))
