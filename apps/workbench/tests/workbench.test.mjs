import { EventEmitter } from 'node:events'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  DSH_COMMIT,
  DSH_PACKAGE,
  buildOfficialInvocation,
  buildPrepareSteps,
  doctor,
  prepare,
  runChild,
  sanitizeText,
} from '../src/workbench.mjs'
import { graduationProfileFiles, keylessEnvironment } from '../src/plugin-smoke.mjs'
import { officialSdkOptions } from '../src/sdk-example.mjs'

test('builds the official web and headless grammar without interpolation', () => {
  const hostile = 'task; echo should-not-run'
  assert.deepEqual(buildOfficialInvocation('web', ['--port', '3080'], { checkoutRoot: '/cache/dsh', nodePath: '/node' }), {
    command: '/node',
    args: ['/cache/dsh/apps/cli/lib/bin.js', 'web', '--port', '3080'],
  })
  assert.deepEqual(buildOfficialInvocation('headless', [hostile], { checkoutRoot: '/cache/dsh', nodePath: '/node' }), {
    command: '/node',
    args: ['/cache/dsh/apps/cli/lib/bin.js', '--profile', 'headless', hostile],
  })
})

test('prepares only the locked official commit with argument arrays', () => {
  const steps = buildPrepareSteps('/cache/dsh')
  assert.equal(steps[0].command, 'curl')
  assert.equal(steps[0].args.at(-1), 'https://github.com/deepseek-ai/deepseek-harness/archive/47f943859bef60e4160492346772ded9b24f765a.tar.gz')
  assert.deepEqual(steps[1].args.slice(-2), ['--directory', '/cache/dsh'])
  assert.deepEqual(steps.at(-1).args.slice(0, 2), ['--yes', 'pnpm@11.7.0'])
  assert.equal(steps.find((step) => step.args.includes('install')).officialRegistry, true)
  assert.equal(steps.every((step) => Array.isArray(step.args)), true)
})

test('prepare cleans a failed staging tree and can be retried', async (t) => {
  const parent = await mkdtemp(join(tmpdir(), 'learn-dsh-workbench-'))
  const checkoutRoot = join(parent, 'checkout')
  t.after(() => rm(parent, { recursive: true, force: true }))

  let attempt = 0
  const spawnCheck = (command, args) => {
    const directoryIndex = args.indexOf('--directory')
    if (command === 'tar') {
      const stagingRoot = args[directoryIndex + 1]
      mkdirSync(join(stagingRoot, 'apps', 'cli', 'lib'), { recursive: true })
      writeFileSync(join(stagingRoot, 'package.json'), JSON.stringify({ version: '0.1.0-rc.5' }))
      writeFileSync(join(stagingRoot, 'apps', 'cli', 'lib', 'bin.js'), '#!/usr/bin/env node\n')
    }
    if (command === 'npx' && args.includes('install') && attempt === 0) return { status: 1 }
    return { status: 0 }
  }

  await assert.rejects(prepare({ checkoutRoot, spawnCheck }), /prepare step failed/)
  assert.deepEqual((await readdir(parent)).filter((entry) => entry.includes('.staging-')), [])
  assert.rejects(readFile(join(checkoutRoot, '.learn-dsh-source.json'), 'utf8'))

  attempt += 1
  assert.equal(await prepare({ checkoutRoot, spawnCheck }), checkoutRoot)
  const marker = JSON.parse(await readFile(join(checkoutRoot, '.learn-dsh-source.json'), 'utf8'))
  assert.equal(marker.commit, DSH_COMMIT)
})

test('spawns with shell disabled and forwards termination signals', () => {
  const host = new EventEmitter()
  host.cwd = () => '/workspace'
  host.env = { SAFE: 'yes' }
  host.exitCode = undefined
  const child = new EventEmitter()
  child.exitCode = null
  child.signalCode = null
  child.kill = (signal) => { child.forwarded = signal }
  let call
  runChild(buildOfficialInvocation('web', [], { checkoutRoot: '/cache/dsh', nodePath: '/node' }), {
    hostProcess: host,
    spawnProcess(command, args, options) {
      call = { command, args, options }
      return child
    },
  })
  assert.equal(call.options.shell, false)
  assert.deepEqual(call.options.env, { SAFE: 'yes' })
  host.emit('SIGTERM')
  assert.equal(child.forwarded, 'SIGTERM')
  child.emit('exit', null, 'SIGTERM')
  assert.equal(host.exitCode, 143)
  assert.equal(host.listenerCount('SIGTERM'), 0)
})

test('redacts common secret shapes in launcher-owned errors', () => {
  const source = `DEEPSEEK_API_KEY=${'sk-' + 'exampleSecret123'} Bearer token-value ${'PASS' + 'WORD'}=hunter2`
  const output = sanitizeText(source)
  assert.equal(output.includes('exampleSecret123'), false)
  assert.equal(output.includes('token-value'), false)
  assert.equal(output.includes('hunter2'), false)
  assert.match(output, /\[REDACTED\]/)
})

test('doctor never prints environment values', async () => {
  const secret = 'value-that-must-not-appear'
  const lines = []
  const logger = { log: (line) => lines.push(line), error: (line) => lines.push(line) }
  const ok = await doctor({
    logger,
    nodeVersion: '24.0.0',
    cwd: '/workspace',
    spawnCheck: () => ({ status: 0 }),
    env: { DEEPSEEK_API_KEY: secret },
    checkoutRoot: '/unprepared',
    accessPath: async (path) => { if (String(path).includes('apps/cli')) throw new Error('missing') },
  })
  assert.equal(ok, true)
  assert.equal(lines.join('\n').includes(secret), false)
})

test('graduation profile is patch-loaded, bundle-free, and keyless', () => {
  const files = graduationProfileFiles('/checkout/plugin.js', '/tmp/lifecycle.jsonl')
  const manifest = JSON.parse(files.manifest)
  assert.deepEqual(manifest.dsh.profile.bundles, [])
  assert.match(files.patch, /- insert:/)
  assert.match(files.patch, /name: "\/checkout\/plugin\.js"/)
  assert.match(files.patch, /markerPath: "\/tmp\/lifecycle\.jsonl"/)

  const env = keylessEnvironment({
    PATH: '/bin',
    DEEPSEEK_API_KEY: 'must-disappear',
    OPENAI_API_KEY: 'must-also-disappear',
  }, '/tmp/dsh-home')
  assert.equal(env.PATH, '/bin')
  assert.equal(env.DSH_HOME, '/tmp/dsh-home')
  assert.equal(env.DSH_TELEMETRY_DISABLED, '1')
  assert.equal(env.DEEPSEEK_API_KEY, undefined)
  assert.equal(env.OPENAI_API_KEY, undefined)
})

test('SDK example matches the official nested launch contract without starting a runtime', () => {
  const options = officialSdkOptions({
    launch: { command: 'node', args: ['lib/bin.js', 'cordis.yml'], cwd: '/runtime' },
    cwd: '/workspace',
    provider: 'deepseek-official',
    model: 'deepseek-v4-flash',
    maxTokens: 49_152,
  })
  assert.deepEqual(options.launch, {
    command: 'node',
    args: ['lib/bin.js', 'cordis.yml'],
    cwd: '/runtime',
  })
  assert.equal(options.cwd, '/workspace')
  assert.equal(options.maxTokens, 49_152)
  assert.throws(() => officialSdkOptions({ launch: { command: 'node', args: 'cordis.yml' } }), /launch\.args/)
})
