import { mkdtemp, mkdir, realpath, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { authorizeRead, demo, requireSandboxBackend, resolveExistingInside } from './code.js'

it('requires both authorization and an enforceable execution boundary', () => {
  expect(authorizeRead('/repo', 'src/index.ts')).toBe('/repo/src/index.ts')
  expect(() => authorizeRead('/repo', '../secret')).toThrow('path escapes')
  expect(() => requireSandboxBackend(false, new AbortController().signal)).toThrow('refusing execution')
})

it('puts permission and sandbox checks in front of the real tool pipeline', async () => {
  await expect(demo()).resolves.toEqual({ allowed: '只读结果', denied: 'sandbox backend unavailable; refusing execution' })
})

it('rejects an existing symlink that resolves outside the execution root', async () => {
  const root = await mkdtemp(join(tmpdir(), 'lesson-s10-root-'))
  const outside = await mkdtemp(join(tmpdir(), 'lesson-s10-outside-'))
  await mkdir(join(root, 'src'))
  await symlink(outside, join(root, 'src', 'escape'))
  await expect(resolveExistingInside(root, 'src/escape')).rejects.toThrow('through symlink')
  await expect(resolveExistingInside(root, 'src')).resolves.toBe(await realpath(join(root, 'src')))
})
