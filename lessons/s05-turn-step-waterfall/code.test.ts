import { expect, it } from 'vitest'
import { run, traceTurn, waterfall } from './code.js'

it('composes request rewriting in registration order', async () => {
  const result = await waterfall('request', [
    async (value, next) => next(`${value}:auth`),
    async (value, next) => next(`${value}:context`),
  ])
  expect(result).toBe('request:auth:context')
})

it('keeps multiple steps inside one turn and retains the earlier agent loop', async () => {
  expect(traceTurn(2).filter((event) => event.type === 'step/start')).toHaveLength(3)
  await expect(run('still cumulative')).resolves.toHaveLength(4)
})

it('rejects double next calls', async () => {
  await expect(waterfall('request', [async (_value, next) => { await next(); return next() }]))
    .rejects.toThrow('more than once')
})
