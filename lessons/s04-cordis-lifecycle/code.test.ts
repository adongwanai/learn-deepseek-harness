import { expect, it } from 'vitest'
import { Context, demo, Scope, use } from './code.js'

it('reverts effects in reverse registration order', async () => {
  const order: number[] = []
  const scope = new Scope()
  scope.add(() => { order.push(1) })
  scope.add(() => { order.push(2) })
  await scope.dispose()
  expect(order).toEqual([2, 1])
})

it('makes plugin acquisition and disposal observable', async () => {
  await expect(demo()).resolves.toEqual({
    output: 'HARNESS', lifecycle: ['plugin:loaded', 'plugin:disposed'], afterDispose: 'service unavailable',
  })
})

it('binds a plugin-owned capability to its scope', async () => {
  const context = new Context()
  const scope = await use(context, { apply(ctx, owner) { owner.add(ctx.provide('answer', 42)) } })
  expect(context.get<number>('answer')).toBe(42)
  await scope.dispose()
  expect(() => context.get('answer')).toThrow('service unavailable')
})
