import { spawn, spawnSync } from 'node:child_process'
import { access, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'

export const DSH_VERSION = '0.1.0-rc.5'
export const DSH_COMMIT = '47f943859bef60e4160492346772ded9b24f765a'
export const DSH_PACKAGE = `@deepseek-ai/dsh@${DSH_VERSION}`
export const DSH_SDK_PACKAGE = `@deepseek-ai/dsh-sdk-client@${DSH_VERSION}`
export const DSH_REPOSITORY = 'https://github.com/deepseek-ai/deepseek-harness.git'
export const DSH_PNPM_VERSION = '11.7.0'
export const DSH_ARCHIVE = `https://github.com/deepseek-ai/deepseek-harness/archive/${DSH_COMMIT}.tar.gz`

export function defaultCheckoutRoot(env = process.env) {
  return resolve(env.DSH_WORKBENCH_CACHE ?? join(homedir(), '.cache', 'learn-dsh', DSH_COMMIT))
}

function inside(root, path) {
  return path === root || path.startsWith(`${root}${sep}`)
}

export async function assertLockedCheckout(options = {}) {
  const requestedRoot = resolve(options.checkoutRoot ?? defaultCheckoutRoot(options.env))
  let checkoutRoot
  try {
    checkoutRoot = await realpath(requestedRoot)
    const marker = JSON.parse(await readFile(join(checkoutRoot, '.learn-dsh-source.json'), 'utf8'))
    if (marker.repository !== DSH_REPOSITORY || marker.commit !== DSH_COMMIT || marker.version !== DSH_VERSION) {
      throw new Error('source marker mismatch')
    }
    const [rootManifest, cliManifest] = await Promise.all([
      readFile(join(checkoutRoot, 'package.json'), 'utf8').then(JSON.parse),
      readFile(join(checkoutRoot, 'apps', 'cli', 'package.json'), 'utf8').then(JSON.parse),
    ])
    if (rootManifest.version !== DSH_VERSION || cliManifest.name !== '@deepseek-ai/dsh' || cliManifest.version !== DSH_VERSION) {
      throw new Error('package version mismatch')
    }
    const cli = await realpath(join(checkoutRoot, 'apps', 'cli', 'lib', 'bin.js'))
    if (!inside(checkoutRoot, cli) || !(await stat(cli)).isFile()) throw new Error('CLI path escaped checkout')
    await access(cli, constants.R_OK)
    return { checkoutRoot, cli }
  } catch {
    throw new Error(`official checkout is not the verified ${DSH_COMMIT.slice(0, 7)} snapshot; run workbench:prepare`)
  }
}

const SECRET_ASSIGNMENT = /\b((?:[A-Z][A-Z0-9_]*_)?(?:KEY|TOKEN|SECRET|PASSWORD|CREDENTIALS?))\s*=\s*([^\s,;]+)/gi
const BEARER_TOKEN = /\bBearer\s+[^\s,;]+/gi
const DEEPSEEK_KEY = /\bsk-[A-Za-z0-9_-]{8,}\b/g

export function sanitizeText(value) {
  return String(value)
    .replace(SECRET_ASSIGNMENT, '$1=[REDACTED]')
    .replace(BEARER_TOKEN, 'Bearer [REDACTED]')
    .replace(DEEPSEEK_KEY, '[REDACTED]')
}

export function buildOfficialInvocation(mode, forwarded = [], options = {}) {
  const checkoutRoot = options.checkoutRoot ?? defaultCheckoutRoot(options.env)
  const cli = join(checkoutRoot, 'apps', 'cli', 'lib', 'bin.js')
  const command = options.nodePath ?? process.execPath
  if (mode === 'web') return { command, args: [cli, 'web', ...forwarded] }
  if (mode === 'headless') {
    return { command, args: [cli, '--profile', 'headless', ...forwarded] }
  }
  throw new Error(`Unsupported official CLI mode: ${sanitizeText(mode)}`)
}

export function buildPrepareSteps(checkoutRoot = defaultCheckoutRoot(), archivePath = join(checkoutRoot, '.source.tar.gz')) {
  return [
    { command: 'curl', args: ['--fail', '--location', '--retry', '3', '--output', archivePath, DSH_ARCHIVE] },
    { command: 'tar', args: ['--extract', '--gzip', '--file', archivePath, '--strip-components=1', '--directory', checkoutRoot] },
    { command: 'npx', args: ['--yes', `pnpm@${DSH_PNPM_VERSION}`, '--dir', checkoutRoot, 'install', '--frozen-lockfile'], officialRegistry: true },
    { command: 'npx', args: ['--yes', `pnpm@${DSH_PNPM_VERSION}`, '--dir', checkoutRoot, 'run', 'build'] },
  ]
}

function runStep(step, options = {}) {
  const env = { ...(options.env ?? process.env) }
  if (step.officialRegistry) env.NPM_CONFIG_REGISTRY = 'https://registry.npmjs.org'
  const result = (options.spawnCheck ?? spawnSync)(step.command, step.args, {
    cwd: options.cwd ?? process.cwd(), encoding: 'utf8', shell: false, stdio: 'inherit', env,
  })
  if (result.status !== 0 || result.error) {
    const detail = result.error?.message ? `: ${sanitizeText(result.error.message)}` : ''
    throw new Error(`prepare step failed (${step.command} ${step.args[0] ?? ''})${detail}`)
  }
}

export async function prepare(options = {}) {
  const checkoutRoot = options.checkoutRoot ?? defaultCheckoutRoot(options.env)
  const prepared = await assertLockedCheckout({ checkoutRoot }).then(() => true, () => false)
    .catch(() => false)
  if (prepared) {
    options.logger?.log(`Official DeepSeek Harness ${DSH_COMMIT.slice(0, 7)} is already prepared at ${checkoutRoot}`)
    return checkoutRoot
  }
  const entries = await readdir(checkoutRoot).catch((error) => {
    if (error?.code === 'ENOENT') return []
    throw error
  })
  if (entries.length > 0) {
    throw new Error(`prepare cache is not empty or verified: ${checkoutRoot}`)
  }

  await rm(checkoutRoot, { recursive: true, force: true })
  await mkdir(dirname(checkoutRoot), { recursive: true })
  const stagingRoot = await mkdtemp(`${checkoutRoot}.staging-`)
  try {
    for (const step of buildPrepareSteps(stagingRoot)) {
      runStep(step, options)
      if (step.command === 'tar') {
        const manifest = JSON.parse(await readFile(join(stagingRoot, 'package.json'), 'utf8'))
        if (manifest.version !== DSH_VERSION) throw new Error(`source version mismatch: expected ${DSH_VERSION}`)
      }
    }
    await access(join(stagingRoot, 'apps', 'cli', 'lib', 'bin.js'), constants.R_OK)
    await writeFile(join(stagingRoot, '.learn-dsh-source.json'), `${JSON.stringify({ repository: DSH_REPOSITORY, commit: DSH_COMMIT, version: DSH_VERSION }, null, 2)}\n`)
    await rename(stagingRoot, checkoutRoot)
  } catch (error) {
    await rm(stagingRoot, { recursive: true, force: true })
    throw error
  }
  options.logger?.log(`Prepared official DeepSeek Harness ${DSH_COMMIT.slice(0, 7)} at ${checkoutRoot}`)
  return checkoutRoot
}

export function runChild(invocation, options = {}) {
  const spawnProcess = options.spawnProcess ?? spawn
  const hostProcess = options.hostProcess ?? process
  const child = spawnProcess(invocation.command, invocation.args, {
    cwd: options.cwd ?? hostProcess.cwd(),
    stdio: 'inherit',
    shell: false,
    env: options.env ?? hostProcess.env,
  })

  const signalHandlers = new Map()
  for (const signal of ['SIGINT', 'SIGTERM']) {
    const handler = () => {
      if (child.exitCode === null && child.signalCode === null) child.kill(signal)
    }
    signalHandlers.set(signal, handler)
    hostProcess.once(signal, handler)
  }

  const cleanup = () => {
    for (const [signal, handler] of signalHandlers) hostProcess.removeListener(signal, handler)
  }

  child.once('error', (error) => {
    cleanup()
    options.logger?.error(`Workbench could not start the official process: ${sanitizeText(error.message)}`)
    hostProcess.exitCode = 1
  })
  child.once('exit', (code, signal) => {
    cleanup()
    hostProcess.exitCode = code ?? (signal === 'SIGINT' ? 130 : signal === 'SIGTERM' ? 143 : 1)
  })
  return child
}

function checkCommand(command, args, spawnCheck) {
  const result = spawnCheck(command, args, { encoding: 'utf8', shell: false, stdio: 'pipe' })
  return result.status === 0 && result.error === undefined
}

export async function collectDoctorChecks(options = {}) {
  const nodeVersion = options.nodeVersion ?? process.versions.node
  const major = Number(nodeVersion.split('.')[0])
  const minor = Number(nodeVersion.split('.')[1])
  const spawnCheck = options.spawnCheck ?? spawnSync
  const cwd = options.cwd ?? process.cwd()
  const checks = [
    {
      name: 'Node.js ^22.19.0 or >=24.0.0',
      ok: major >= 24 || (major === 22 && minor >= 19),
      required: true,
    },
    {
      name: 'curl and tar available',
      ok: checkCommand('curl', ['--version'], spawnCheck) && checkCommand('tar', ['--version'], spawnCheck),
      required: true,
    },
    {
      name: 'npm/npx available (bootstraps pinned pnpm)',
      ok: checkCommand('npm', ['--version'], spawnCheck) && checkCommand('npx', ['--version'], spawnCheck),
      required: true,
    },
  ]
  try {
    await (options.accessPath ?? access)(cwd, constants.R_OK | constants.W_OK)
    checks.push({ name: 'workspace readable and writable', ok: true, required: true })
  } catch {
    checks.push({ name: 'workspace readable and writable', ok: false, required: true })
  }
  const checkoutRoot = options.checkoutRoot ?? defaultCheckoutRoot(options.env)
  try {
    await assertLockedCheckout({ checkoutRoot })
    checks.push({ name: `official source prepared (${DSH_COMMIT.slice(0, 7)})`, ok: true, required: false })
  } catch {
    checks.push({ name: 'official source prepared (run workbench:prepare)', ok: false, required: false })
  }
  return checks
}

export async function doctor(options = {}) {
  const logger = options.logger ?? console
  const checks = await collectDoctorChecks(options)
  logger.log(`Official CLI pin: ${DSH_PACKAGE}`)
  logger.log(`Official SDK pin: ${DSH_SDK_PACKAGE}`)
  logger.log(`Source snapshot: ${DSH_COMMIT.slice(0, 7)}`)
  for (const check of checks) logger.log(`${check.ok ? 'PASS' : 'FAIL'}  ${check.name}`)
  logger.log('INFO  credentials are inherited by the official process and are never inspected or printed by this launcher')
  return checks.every((check) => !check.required || check.ok)
}

export function usage() {
  return `Usage: dsh-workbench <prepare|web|headless|sdk-smoke|sdk|cli|plugin-smoke|doctor> [arguments]

  prepare                      Fetch and build the locked official source
  web [...official args]       Run: dsh web
  headless <task> [...args]    Run: dsh --profile headless <task>
  sdk-smoke                    Initialize and close the official SDK without a model request
  sdk <prompt>                 Run one prompt through the official TypeScript SDK
  cli                          Start an interactive official SDK Coding CLI (/exit to close)
  plugin-smoke                 Compile and load the S12 plugin in a keyless official profile
  doctor                       Check local prerequisites without reading credentials`
}

export async function main(argv, options = {}) {
  const logger = options.logger ?? console
  const hostProcess = options.hostProcess ?? process
  const [mode = 'web', ...forwarded] = argv
  if (mode === 'prepare') {
    try { await prepare({ ...options, logger }) }
    catch (error) { logger.error(sanitizeText(error instanceof Error ? error.message : error)); hostProcess.exitCode = 1 }
    return
  }
  if (mode === 'doctor') {
    if (!(await doctor({ ...options, logger }))) hostProcess.exitCode = 1
    return
  }
  if (mode === 'sdk-smoke' || mode === 'sdk' || mode === 'cli') {
    try {
      const { runOfficialSdkCli, runOfficialSdkSmoke, runWithOfficialSdk } = options.sdkRunners ?? await import('./sdk-example.mjs')
      if (mode === 'sdk-smoke') {
        const paths = await runOfficialSdkSmoke(options)
        logger.log(`PASS  official SDK initialized and closed without a model request (${DSH_COMMIT.slice(0, 7)})`)
        logger.log(`INFO  runtime: ${paths.runtimeBin}`)
        return
      }
      if (mode === 'sdk') {
        const prompt = forwarded.join(' ').trim()
        if (prompt === '') throw new TypeError('sdk requires a non-empty prompt')
        const result = await runWithOfficialSdk({ ...options, prompt })
        logger.log(result.finalResponse)
        return
      }
      await runOfficialSdkCli(options)
    } catch (error) {
      logger.error(sanitizeText(error instanceof Error ? error.message : error))
      hostProcess.exitCode = 1
    }
    return
  }
  if (mode === 'plugin-smoke') {
    try {
      const { runOfficialPluginSmoke } = await import('./plugin-smoke.mjs')
      const result = await runOfficialPluginSmoke({ ...options, logger })
      logger.log(`PASS  official profile loaded and disposed the S12 plugin (${result.events.map(event => event.event).join(' -> ')})`)
      logger.log('INFO  smoke used a zero-bundle profile with common model credential variables removed')
    } catch (error) {
      logger.error(sanitizeText(error instanceof Error ? error.message : error))
      hostProcess.exitCode = 1
    }
    return
  }
  if (mode === 'web' || mode === 'headless') {
    let locked
    try { locked = await assertLockedCheckout({ checkoutRoot: options.checkoutRoot, env: options.env }) }
    catch { logger.error('Official source is missing or does not match the locked commit. Run npm run workbench:prepare first.'); hostProcess.exitCode = 1; return }
    runChild(buildOfficialInvocation(mode, forwarded, { checkoutRoot: locked.checkoutRoot, env: options.env }), { ...options, logger, hostProcess })
    return
  }
  logger.error(usage())
  hostProcess.exitCode = 2
}
