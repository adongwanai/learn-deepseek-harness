import { EventEmitter } from 'node:events'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import {
  DSH_COMMIT,
  DSH_PACKAGE,
  DSH_REPOSITORY,
  assertLockedCheckout,
  buildOfficialInvocation,
  buildPrepareSteps,
  doctor,
  main,
  prepare,
  runChild,
  sanitizeText,
} from '../src/workbench.mjs'
import { graduationProfileFiles, keylessEnvironment, runOfficialPluginSmoke } from '../src/plugin-smoke.mjs'
import {
  createOfficialHarness,
  assertSuccessfulRun,
  keylessSdkEnvironment,
  officialSdkPaths,
  officialSdkOptions,
  runOfficialSdkCli,
  runOfficialSdkSmoke,
  runWithOfficialSdk,
} from '../src/sdk-example.mjs'

function writeLockedCheckout(root) {
  mkdirSync(join(root, 'apps', 'cli', 'lib'), { recursive: true })
  writeFileSync(join(root, 'package.json'), JSON.stringify({ version: '0.1.0-rc.5' }))
  writeFileSync(join(root, 'apps', 'cli', 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh', version: '0.1.0-rc.5' }))
  writeFileSync(join(root, 'apps', 'cli', 'lib', 'bin.js'), '#!/usr/bin/env node\n')
  writeFileSync(join(root, '.learn-dsh-source.json'), JSON.stringify({
    repository: DSH_REPOSITORY,
    commit: DSH_COMMIT,
    version: '0.1.0-rc.5',
  }))
}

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
      writeLockedCheckout(stagingRoot)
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

test('rejects unmarked or drifting official checkouts before launch', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'learn-dsh-locked-checkout-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'apps', 'cli', 'lib'), { recursive: true })
  writeFileSync(join(root, 'apps', 'cli', 'lib', 'bin.js'), '')
  await assert.rejects(assertLockedCheckout({ checkoutRoot: root }), /not the verified/)

  writeLockedCheckout(root)
  assert.equal((await assertLockedCheckout({ checkoutRoot: root })).checkoutRoot, await realpath(root))
  writeFileSync(join(root, '.learn-dsh-source.json'), JSON.stringify({
    repository: DSH_REPOSITORY,
    commit: 'wrong',
    version: '0.1.0-rc.5',
  }))
  await assert.rejects(assertLockedCheckout({ checkoutRoot: root }), /not the verified/)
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

test('plugin smoke refuses to continue when the shared checkout verifier fails', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'learn-dsh-plugin-lock-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  let checked
  await assert.rejects(runOfficialPluginSmoke({
    checkoutRoot: root,
    assertCheckout: async options => {
      checked = options.checkoutRoot
      throw new Error('shared verifier rejected checkout')
    },
  }), /shared verifier rejected checkout/)
  assert.equal(checked, await realpath(root))
})

test('SDK example matches the official nested launch contract without starting a runtime', () => {
  const options = officialSdkOptions({
    launch: { command: '/node', args: ['/runtime/lib/bin.js', '/runtime/cordis.yml'], cwd: '/runtime' },
    cwd: '/workspace',
    provider: 'deepseek-official',
    model: 'deepseek-v4-flash',
    maxTokens: 49_152,
  })
  assert.deepEqual(options.launch, {
    command: '/node',
    args: ['/runtime/lib/bin.js', '/runtime/cordis.yml'],
    cwd: '/runtime',
  })
  assert.equal(options.cwd, '/workspace')
  assert.equal(options.maxTokens, 49_152)
  assert.throws(() => officialSdkOptions({ launch: { command: '/node', args: 'cordis.yml' } }), /launch\.args/)
  assert.throws(() => officialSdkOptions({ launch: { command: 'node', args: [] } }), /absolute/)
})

function fakeSdk(calls, implementation = {}) {
  return {
    DeepSeekHarness: class {
      constructor(options) { calls.options = options }
      async start() { calls.started = (calls.started ?? 0) + 1; return implementation.start?.() }
      session(id) {
        calls.sessionIds ??= []
        calls.sessionIds.push(id)
        return { run: prompt => this.run(prompt, { sessionId: id ?? 'official-generated-session' }) }
      }
      async run(prompt, options) {
        calls.prompts ??= []
        calls.prompts.push(prompt)
        calls.runOptions ??= []
        calls.runOptions.push(options)
        return implementation.run?.(prompt, options) ?? { finalResponse: `answer:${prompt}` }
      }
      async close() { calls.closed = (calls.closed ?? 0) + 1; return implementation.close?.() }
    },
  }
}

const fakePaths = {
  checkoutRoot: '/locked/checkout',
  sdkEntry: '/locked/checkout/packages/sdk/client/lib/index.js',
  runtimeBin: '/locked/checkout/packages/examples/jsonrpc-demo/lib/bin.js',
  configPath: '/locked/checkout/examples/jsonrpc-agent/cordis.yml',
}

test('loads the locked SDK by absolute file URL and keeps credentials out of argv', async () => {
  const calls = {}
  let specifier
  await createOfficialHarness({
    cwd: '/workspace',
    nodePath: '/node',
    env: { DEEPSEEK_API_KEY: 'secret-only-in-env' },
    resolvePaths: async () => fakePaths,
    loadSdk: async (value) => { specifier = value; return fakeSdk(calls) },
  })
  assert.equal(specifier, pathToFileURL(fakePaths.sdkEntry).href)
  assert.deepEqual(calls.options.launch.args, [fakePaths.runtimeBin, fakePaths.configPath])
  assert.equal(calls.options.launch.cwd, fakePaths.checkoutRoot)
  assert.equal(calls.options.launch.env.DEEPSEEK_API_KEY, 'secret-only-in-env')
  assert.equal(calls.options.launch.env.DSH_CORDIS_CONFIG, fakePaths.configPath)
  assert.equal(calls.options.launch.args.join(' ').includes('secret-only-in-env'), false)
  assert.equal(calls.options.cwd, '/workspace')
  await assert.rejects(createOfficialHarness({
    nodePath: 'node',
    resolvePaths: async () => fakePaths,
    loadSdk: async () => fakeSdk({}),
  }), /nodePath must be absolute/)
})

test('resolves SDK/runtime/config only from a correctly marked official checkout', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'learn-dsh-sdk-paths-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const files = [
    'packages/sdk/client/lib/index.js',
    'packages/examples/jsonrpc-demo/lib/bin.js',
    'examples/jsonrpc-agent/cordis.yml',
  ]
  for (const file of files) {
    mkdirSync(join(root, file, '..'), { recursive: true })
    writeFileSync(join(root, file), '')
  }
  writeFileSync(join(root, 'package.json'), JSON.stringify({ version: '0.1.0-rc.5' }))
  mkdirSync(join(root, 'apps', 'cli', 'lib'), { recursive: true })
  writeFileSync(join(root, 'apps', 'cli', 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh', version: '0.1.0-rc.5' }))
  writeFileSync(join(root, 'apps', 'cli', 'lib', 'bin.js'), '')
  writeFileSync(join(root, 'packages/sdk/client/package.json'), JSON.stringify({ version: '0.1.0-rc.5' }))
  writeFileSync(join(root, '.learn-dsh-source.json'), JSON.stringify({
    repository: DSH_REPOSITORY,
    commit: DSH_COMMIT,
    version: '0.1.0-rc.5',
  }))
  const paths = await officialSdkPaths({ checkoutRoot: root })
  assert.equal(paths.checkoutRoot, await realpath(root))
  assert.equal(paths.sdkEntry.endsWith(files[0]), true)
  assert.equal(paths.runtimeBin.endsWith(files[1]), true)
  assert.equal(paths.configPath.endsWith(files[2]), true)

  writeFileSync(join(root, '.learn-dsh-source.json'), JSON.stringify({ commit: 'wrong', version: '0.1.0-rc.5' }))
  await assert.rejects(officialSdkPaths({ checkoutRoot: root }), /not the verified/)
})

test('SDK turns surface official error reasons instead of returning an empty success', async () => {
  const calls = {}
  const failure = {
    finalResponse: '',
    events: [{ type: 'turn/end', data: { reason: { kind: 'error', error: { code: 'MISSING_CREDENTIAL', message: '缺少模型凭据' } } } }],
  }
  assert.throws(() => assertSuccessfulRun(failure), /MISSING_CREDENTIAL/)
  await assert.rejects(runWithOfficialSdk({
    prompt: 'inspect',
    cwd: '/workspace',
    nodePath: '/node',
    resolvePaths: async () => fakePaths,
    loadSdk: async () => fakeSdk(calls, { run: () => failure }),
  }), /MISSING_CREDENTIAL/)
  assert.equal(calls.closed, 1)
})

test('sdk-smoke performs initialize and close with a scrubbed environment but never runs a prompt', async () => {
  const calls = {}
  const paths = await runOfficialSdkSmoke({
    cwd: '/workspace',
    nodePath: '/node',
    env: { PATH: '/bin', DEEPSEEK_API_KEY: 'must-disappear' },
    resolvePaths: async () => fakePaths,
    loadSdk: async () => fakeSdk(calls),
  })
  assert.deepEqual(paths, fakePaths)
  assert.equal(calls.started, 1)
  assert.equal(calls.closed, 1)
  assert.equal(calls.prompts, undefined)
  assert.equal(calls.options.launch.env.PATH, '/bin')
  assert.equal(calls.options.launch.env.DEEPSEEK_API_KEY, undefined)
  assert.equal(calls.options.launch.env.DSH_TELEMETRY_DISABLED, '1')
})

test('single-turn SDK runner returns finalResponse, inherits env untouched, and always closes', async () => {
  const calls = {}
  const result = await runWithOfficialSdk({
    prompt: 'inspect this repository',
    cwd: '/workspace',
    nodePath: '/node',
    env: { DEEPSEEK_API_KEY: 'credential' },
    resolvePaths: async () => fakePaths,
    loadSdk: async () => fakeSdk(calls),
  })
  assert.equal(result.finalResponse, 'answer:inspect this repository')
  assert.deepEqual(calls.prompts, ['inspect this repository'])
  assert.equal(calls.options.launch.env.DEEPSEEK_API_KEY, 'credential')
  assert.equal(calls.closed, 1)
})

test('interactive Coding CLI reuses one official harness until /exit and redacts turn errors', async () => {
  const calls = {}
  let closed = false
  const output = { chunks: [], isTTY: true, write(value) { this.chunks.push(value) } }
  const lines = ['first', '', 'fails', '/exit', 'ignored']
  const readline = {
    setPrompt(value) { calls.promptLabel = value },
    prompt() { calls.promptDisplays = (calls.promptDisplays ?? 0) + 1 },
    close() { closed = true },
    async *[Symbol.asyncIterator]() { yield* lines },
  }
  await runOfficialSdkCli({
    cwd: '/workspace',
    nodePath: '/node',
    env: { DEEPSEEK_API_KEY: 'credential' },
    sessionId: 'workbench-test-session',
    output,
    input: { isTTY: true },
    readlineFactory: () => readline,
    resolvePaths: async () => fakePaths,
    loadSdk: async () => fakeSdk(calls, {
      run: prompt => prompt === 'fails'
        ? Promise.reject(new Error(`Bearer ${'private-token'} failed`))
        : { finalResponse: `answer:${prompt}` },
    }),
  })
  assert.deepEqual(calls.prompts, ['first', 'fails'])
  assert.deepEqual(calls.sessionIds, ['workbench-test-session'])
  assert.deepEqual(calls.runOptions, [
    { sessionId: 'workbench-test-session' },
    { sessionId: 'workbench-test-session' },
  ])
  assert.equal(calls.closed, 1)
  assert.equal(closed, true)
  assert.equal(calls.promptLabel, 'dsh> ')
  assert.equal(output.chunks.join('').includes('private-token'), false)
  assert.match(output.chunks.join(''), /answer:first/)
  assert.match(output.chunks.join(''), /Bearer \[REDACTED\]/)
})

test('non-interactive Coding CLI consumes piped prompts without writing terminal prompts', async () => {
  const calls = {}
  const output = { chunks: [], isTTY: false, write(value) { this.chunks.push(value) } }
  const readline = {
    prompt() { calls.promptDisplays = (calls.promptDisplays ?? 0) + 1 },
    close() {},
    async *[Symbol.asyncIterator]() { yield 'first'; yield 'second' },
  }
  await runOfficialSdkCli({
    cwd: '/workspace',
    nodePath: '/node',
    input: { isTTY: false },
    output,
    readlineFactory: () => readline,
    resolvePaths: async () => fakePaths,
    loadSdk: async () => fakeSdk(calls),
  })
  assert.deepEqual(calls.prompts, ['first', 'second'])
  assert.equal(calls.promptDisplays, undefined)
  assert.match(output.chunks.join(''), /answer:first/)
  assert.match(output.chunks.join(''), /answer:second/)
})

test('keyless SDK environment removes common model credentials', () => {
  const env = keylessSdkEnvironment({ PATH: '/bin', OPENAI_API_KEY: 'x', DEEPSEEK_API_KEY: 'y' }, '/tmp/home')
  assert.deepEqual(env, { PATH: '/bin', DSH_HOME: '/tmp/home', DSH_TELEMETRY_DISABLED: '1' })
})

test('workbench routes sdk-smoke, sdk prompt, and cli to the executable SDK layer', async () => {
  const lines = []
  const calls = []
  const hostProcess = { exitCode: undefined }
  const logger = { log: value => lines.push(value), error: value => lines.push(value) }
  const sdkRunners = {
    async runOfficialSdkSmoke() { calls.push(['smoke']); return fakePaths },
    async runWithOfficialSdk(options) { calls.push(['sdk', options.prompt]); return { finalResponse: 'official answer' } },
    async runOfficialSdkCli() { calls.push(['cli']) },
  }
  await main(['sdk-smoke'], { logger, hostProcess, sdkRunners })
  await main(['sdk', 'inspect', 'repo'], { logger, hostProcess, sdkRunners })
  await main(['cli'], { logger, hostProcess, sdkRunners })
  assert.deepEqual(calls, [['smoke'], ['sdk', 'inspect repo'], ['cli']])
  assert.match(lines.join('\n'), /PASS  official SDK initialized/)
  assert.match(lines.join('\n'), /official answer/)
  assert.equal(hostProcess.exitCode, undefined)
})

test('workbench rejects an empty sdk prompt and redacts SDK errors', async () => {
  const secret = 'sensitive-value'
  const lines = []
  const hostProcess = { exitCode: undefined }
  const logger = { log: value => lines.push(value), error: value => lines.push(value) }
  const sdkRunners = {
    async runOfficialSdkSmoke() { throw new Error(`DEEPSEEK_API_KEY=${secret}`) },
    async runWithOfficialSdk() { throw new Error('should not run') },
    async runOfficialSdkCli() {},
  }
  await main(['sdk'], { logger, hostProcess, sdkRunners })
  assert.equal(hostProcess.exitCode, 1)
  assert.match(lines.at(-1), /non-empty prompt/)
  hostProcess.exitCode = undefined
  await main(['sdk-smoke'], { logger, hostProcess, sdkRunners })
  assert.equal(hostProcess.exitCode, 1)
  assert.equal(lines.join('\n').includes(secret), false)
  assert.match(lines.join('\n'), /\[REDACTED\]/)
})
