import { access, mkdtemp, readFile, realpath, rm, stat } from 'node:fs/promises'
import { constants } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createInterface } from 'node:readline/promises'
import { DSH_VERSION, assertLockedCheckout, defaultCheckoutRoot, sanitizeText } from './workbench.mjs'

const SDK_RELATIVE_PATH = join('packages', 'sdk', 'client', 'lib', 'index.js')
const RUNTIME_RELATIVE_PATH = join('packages', 'examples', 'jsonrpc-demo', 'lib', 'bin.js')
const CONFIG_RELATIVE_PATH = join('examples', 'jsonrpc-agent', 'cordis.yml')
const CREDENTIAL_NAMES = [
  'ANTHROPIC_API_KEY',
  'AZURE_OPENAI_API_KEY',
  'DEEPSEEK_API_KEY',
  'GOOGLE_API_KEY',
  'GROQ_API_KEY',
  'OPENAI_API_KEY',
  'OPENROUTER_API_KEY',
  'XAI_API_KEY',
]

function inside(root, path) {
  return path === root || path.startsWith(`${root}${sep}`)
}

async function verifiedFile(root, relativePath) {
  const path = await realpath(join(root, relativePath))
  if (!inside(root, path) || !(await stat(path)).isFile()) {
    throw new Error(`official SDK path is not a file inside the locked checkout: ${relativePath}`)
  }
  await access(path, constants.R_OK)
  return path
}

/** Resolve only built artifacts from the verified, pinned source checkout. */
export async function officialSdkPaths(options = {}) {
  const { checkoutRoot } = await assertLockedCheckout({ checkoutRoot: options.checkoutRoot ?? defaultCheckoutRoot(options.env), env: options.env })
  const sdkManifest = JSON.parse(await readFile(join(checkoutRoot, 'packages', 'sdk', 'client', 'package.json'), 'utf8'))
  if (sdkManifest.version !== DSH_VERSION) {
    throw new Error(`official SDK version drift: expected ${DSH_VERSION}, got ${String(sdkManifest.version)}`)
  }
  return {
    checkoutRoot,
    sdkEntry: await verifiedFile(checkoutRoot, SDK_RELATIVE_PATH),
    runtimeBin: await verifiedFile(checkoutRoot, RUNTIME_RELATIVE_PATH),
    configPath: await verifiedFile(checkoutRoot, CONFIG_RELATIVE_PATH),
  }
}

export function assertSuccessfulRun(result) {
  const events = Array.isArray(result?.events) ? result.events : []
  const turnEnd = events.findLast(event => event?.type === 'turn/end')
  const reason = turnEnd?.data?.reason
  if (reason?.kind === 'error') {
    const code = typeof reason.error?.code === 'string' ? reason.error.code : 'UNKNOWN'
    const message = typeof reason.error?.message === 'string' ? reason.error.message : '模型调用失败'
    throw new Error(`官方运行时错误 ${code}: ${message}`)
  }
  return result
}

export function officialSdkOptions({ launch, provider, model, cwd, maxTokens }) {
  if (!launch || typeof launch.command !== 'string' || !isAbsolute(launch.command)) {
    throw new TypeError('launch.command must be an absolute official JSON-RPC runtime executable path')
  }
  if (!Array.isArray(launch.args) || !launch.args.every(value => typeof value === 'string')) {
    throw new TypeError('launch.args must be a string array')
  }
  if (launch.cwd !== undefined && !isAbsolute(launch.cwd)) {
    throw new TypeError('launch.cwd must be absolute when provided')
  }
  if (cwd !== undefined && !isAbsolute(cwd)) throw new TypeError('cwd must be absolute when provided')
  return { launch, provider, model, cwd, maxTokens }
}

export function keylessSdkEnvironment(source, dshHome) {
  const env = { ...source, DSH_HOME: dshHome, DSH_TELEMETRY_DISABLED: '1' }
  for (const name of CREDENTIAL_NAMES) delete env[name]
  return env
}

/** Load the official SDK by absolute file URL and point it at the official runtime/config. */
export async function createOfficialHarness(options = {}) {
  const paths = await (options.resolvePaths ?? officialSdkPaths)(options)
  const nodePath = options.nodePath ?? process.execPath
  if (!isAbsolute(nodePath)) throw new TypeError('nodePath must be absolute')
  const workspace = resolve(options.cwd ?? process.cwd())
  const env = {
    ...(options.env ?? process.env),
    DSH_CWD: workspace,
    DSH_CORDIS_CONFIG: paths.configPath,
    ...(options.sessionRoot === undefined ? {} : { DSH_SESSION_ROOT: resolve(options.sessionRoot) }),
  }
  const sdk = await (options.loadSdk ?? (specifier => import(specifier)))(pathToFileURL(paths.sdkEntry).href)
  if (typeof sdk.DeepSeekHarness !== 'function') {
    throw new TypeError('locked official SDK does not export DeepSeekHarness')
  }
  const harness = new sdk.DeepSeekHarness(officialSdkOptions({
    launch: {
      command: nodePath,
      args: [paths.runtimeBin, paths.configPath],
      cwd: paths.checkoutRoot,
      env,
      ...(options.requestTimeoutMs === undefined ? {} : { requestTimeoutMs: options.requestTimeoutMs }),
    },
    cwd: workspace,
    provider: options.provider ?? 'deepseek-official',
    model: options.model ?? 'deepseek-v4-flash',
    maxTokens: options.maxTokens,
  }))
  return { harness, paths }
}

/** Perform the real initialize handshake and close without sending a prompt. */
export async function runOfficialSdkSmoke(options = {}) {
  const dshHome = await mkdtemp(join(tmpdir(), 'learn-dsh-sdk-smoke-'))
  let harness
  try {
    const opened = await createOfficialHarness({
      ...options,
      env: keylessSdkEnvironment(options.env ?? process.env, dshHome),
      sessionRoot: join(dshHome, 'sessions'),
    })
    harness = opened.harness
    await harness.start()
    return opened.paths
  } finally {
    if (harness !== undefined) await harness.close()
    await rm(dshHome, { recursive: true, force: true })
  }
}

/** Run one model-backed turn through the locked SDK and always reap its runtime. */
export async function runWithOfficialSdk({ prompt, ...options }) {
  if (typeof prompt !== 'string' || prompt.trim() === '') throw new TypeError('prompt must be non-empty text')
  const env = options.env ?? process.env
  const { harness } = await createOfficialHarness({ ...options, env })
  try {
    return assertSuccessfulRun(await harness.run(prompt))
  } finally {
    await harness.close()
  }
}

/** Reuse one official runtime across an interactive sequence of model-backed turns. */
export async function runOfficialSdkCli(options = {}) {
  const env = options.env ?? process.env
  const output = options.output ?? process.stdout
  const input = options.input ?? process.stdin
  const interactive = Boolean(input.isTTY && output.isTTY)
  const { harness } = await createOfficialHarness({ ...options, env })
  let readline
  try {
    const session = harness.session(options.sessionId)
    readline = (options.readlineFactory ?? createInterface)({ input, output, terminal: Boolean(output.isTTY) })
    if (interactive) {
      readline.setPrompt?.('dsh> ')
      readline.prompt?.()
    }
    for await (const line of readline) {
      const prompt = String(line)
      if (prompt.trim() === '/exit') break
      if (prompt.trim() !== '') {
        try {
          const result = assertSuccessfulRun(await session.run(prompt))
          output.write(`${result.finalResponse}\n`)
        } catch (error) {
          output.write(`ERROR ${sanitizeText(error instanceof Error ? error.message : error)}\n`)
        }
      }
      if (interactive) readline.prompt?.()
    }
  } finally {
    readline?.close?.()
    await harness.close()
  }
}
