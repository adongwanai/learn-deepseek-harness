import { spawn } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DSH_COMMIT, DSH_VERSION, defaultCheckoutRoot, sanitizeText } from './workbench.mjs'

export const CREDENTIAL_NAMES = [
  'ANTHROPIC_API_KEY',
  'AZURE_OPENAI_API_KEY',
  'DEEPSEEK_API_KEY',
  'GOOGLE_API_KEY',
  'GROQ_API_KEY',
  'OPENAI_API_KEY',
  'OPENROUTER_API_KEY',
  'XAI_API_KEY',
]

export function keylessEnvironment(source, dshHome) {
  const env = { ...source, DSH_HOME: dshHome, DSH_TELEMETRY_DISABLED: '1' }
  for (const name of CREDENTIAL_NAMES) delete env[name]
  return env
}

export function graduationProfileFiles(pluginPath, markerPath) {
  return {
    manifest: `${JSON.stringify({
      name: '@learn-dsh/s12-smoke-profile',
      private: true,
      dsh: { profile: { bundles: [] } },
    }, null, 2)}\n`,
    patch: [
      '- insert:',
      '    - id: learn-dsh-course-evidence',
      `      name: ${JSON.stringify(resolve(pluginPath))}`,
      '      config:',
      `        markerPath: ${JSON.stringify(resolve(markerPath))}`,
      '',
    ].join('\n'),
  }
}

async function assertLockedCheckout(checkoutRoot) {
  const manifest = JSON.parse(await readFile(join(checkoutRoot, 'apps', 'cli', 'package.json'), 'utf8'))
  if (manifest.version !== DSH_VERSION) {
    throw new Error(`official checkout version drift: expected ${DSH_VERSION}, got ${String(manifest.version)}`)
  }
  const marker = await readFile(join(checkoutRoot, '.learn-dsh-source.json'), 'utf8')
    .then(JSON.parse, () => undefined)
  if (marker?.commit !== DSH_COMMIT) {
    throw new Error(`official checkout has no verified ${DSH_COMMIT.slice(0, 7)} workbench marker; run workbench:prepare`)
  }
}

function collectProcess(command, args, options = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = (options.spawnProcess ?? spawn)(command, args, {
      cwd: options.cwd,
      env: options.env,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout?.on('data', chunk => { stdout += chunk })
    child.stderr?.on('data', chunk => { stderr += chunk })
    child.once('error', reject)
    child.once('exit', (code, signal) => resolvePromise({ code, signal, stdout, stderr }))
  })
}

async function compilePlugin(checkoutRoot, buildRoot, sourcePath, options = {}) {
  const sourceCopy = join(buildRoot, basename(sourcePath))
  await copyFile(sourcePath, sourceCopy)
  const tsc = join(checkoutRoot, 'node_modules', '.bin', process.platform === 'win32' ? 'tsc.cmd' : 'tsc')
  const result = await collectProcess(tsc, [
    '--ignoreConfig',
    '--target', 'ES2022',
    '--module', 'NodeNext',
    '--moduleResolution', 'NodeNext',
    '--strict',
    '--skipLibCheck',
    '--types', 'node',
    '--outDir', join(buildRoot, 'lib'),
    sourceCopy,
  ], { ...options, cwd: checkoutRoot })
  if (result.code !== 0) {
    throw new Error(`official dependency compile failed:\n${sanitizeText(result.stderr || result.stdout)}`)
  }
  return join(buildRoot, 'lib', basename(sourceCopy, '.ts') + '.js')
}

async function waitForMarker(markerPath, child, timeoutMs) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const contents = await readFile(markerPath, 'utf8').catch(() => '')
    if (contents.includes('"event":"loaded"')) return
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error('official dsh exited before the graduation plugin loaded')
    }
    await new Promise(resolvePromise => setTimeout(resolvePromise, 25))
  }
  throw new Error(`timed out after ${timeoutMs}ms waiting for official plugin load`)
}

export async function runOfficialPluginSmoke(options = {}) {
  const checkoutRoot = await realpath(resolve(options.checkoutRoot ?? defaultCheckoutRoot(options.env)))
  await (options.assertCheckout ?? assertLockedCheckout)(checkoutRoot)
  const cli = join(checkoutRoot, 'apps', 'cli', 'lib', 'bin.js')
  const sourcePath = resolve(options.sourcePath ?? fileURLToPath(new URL('../../../lessons/s12-official-plugin/code.ts', import.meta.url)))
  // pnpm links Cordis at its real consumer package, not at the workspace root.
  const scratchRoot = await mkdtemp(join(checkoutRoot, 'apps', 'cli', '.learn-dsh-s12-'))
  const dshHome = await mkdtemp(join(tmpdir(), 'learn-dsh-s12-home-'))
  const markerPath = join(dshHome, 'lifecycle.jsonl')
  let child
  let stdout = ''
  let stderr = ''
  try {
    const pluginPath = await compilePlugin(checkoutRoot, scratchRoot, sourcePath, options)
    const profileDir = join(dshHome, 'profiles', 's12-course')
    await mkdir(profileDir, { recursive: true })
    const files = graduationProfileFiles(pluginPath, markerPath)
    await Promise.all([
      writeFile(join(profileDir, 'package.json'), files.manifest),
      writeFile(join(profileDir, 'cordis.patch.yml'), files.patch),
    ])

    child = (options.spawnProcess ?? spawn)(options.nodePath ?? process.execPath, [cli, '--profile', 's12-course'], {
      cwd: options.cwd ?? process.cwd(),
      env: keylessEnvironment(options.env ?? process.env, dshHome),
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    child.stdout?.on('data', chunk => { stdout += chunk })
    child.stderr?.on('data', chunk => { stderr += chunk })
    const outcomePromise = new Promise((resolvePromise, reject) => {
      child.once('error', reject)
      child.once('exit', (code, signal) => resolvePromise({ code, signal }))
    })
    await waitForMarker(markerPath, child, options.timeoutMs ?? 15_000)
    child.kill('SIGTERM')
    const outcome = await outcomePromise
    if (outcome.code !== 0) {
      throw new Error(`official dsh smoke exited ${String(outcome.code ?? outcome.signal)}:\n${sanitizeText(stderr || stdout)}`)
    }
    const events = (await readFile(markerPath, 'utf8')).trim().split('\n').map(line => JSON.parse(line))
    if (events.map(event => event.event).join(',') !== 'loaded,disposed') {
      throw new Error(`official Cordis lifecycle mismatch: ${JSON.stringify(events)}`)
    }
    return { checkoutRoot, events }
  } finally {
    if (child && child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    await Promise.all([rm(scratchRoot, { recursive: true, force: true }), rm(dshHome, { recursive: true, force: true })])
  }
}
