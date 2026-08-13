import { readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { apply, assertOfficialVersion, officialRuntime } from './code.js'

it('uses the official ctx.effect acquisition/disposer contract', async () => {
  const markerPath = join(tmpdir(), `learn-dsh-s12-unit-${process.pid}-${Date.now()}.jsonl`)
  let disposer: (() => void | Promise<void>) | undefined
  const effect = vi.fn((acquire: () => () => void) => { disposer = acquire() })

  apply({ effect } as never, { markerPath })
  expect(effect).toHaveBeenCalledOnce()
  expect(JSON.parse(await readFile(markerPath, 'utf8'))).toMatchObject({
    event: 'loaded',
    upstreamCommit: officialRuntime.commit,
  })

  await disposer?.()
  const events = (await readFile(markerPath, 'utf8')).trim().split('\n').map(line => JSON.parse(line))
  expect(events.map(event => event.event)).toEqual(['loaded', 'disposed'])
  await rm(markerPath, { force: true })
})

it('fails loud on invalid config or version drift', () => {
  expect(() => apply({ effect: vi.fn() } as never, { markerPath: '' })).toThrow('markerPath')
  assertOfficialVersion('0.1.0-rc.5')
  expect(() => assertOfficialVersion('latest')).toThrow('version drift')
})
