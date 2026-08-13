export * from '../s09-tool-pipeline/code.js'

import { realpath } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ToolRegistry, type Risk, type ToolDefinition } from '../s09-tool-pipeline/code.js'

export class PolicyDeniedError extends Error {}

export class RiskPolicy {
  constructor(private readonly allowed: ReadonlySet<Risk>) {}
  authorize(tool: ToolDefinition): void {
    const risk = tool.risk ?? 'read'
    if (!this.allowed.has(risk)) throw new PolicyDeniedError(`policy denied ${risk} tool: ${tool.name}`)
  }
}

export function resolveInside(root: string, candidate: string): string {
  const absoluteRoot = resolve(root)
  const absoluteCandidate = resolve(absoluteRoot, candidate)
  if (absoluteCandidate !== absoluteRoot && !absoluteCandidate.startsWith(`${absoluteRoot}${sep}`)) {
    throw new PolicyDeniedError(`path escapes execution root: ${candidate}`)
  }
  return absoluteCandidate
}

export async function resolveExistingInside(root: string, candidate: string): Promise<string> {
  const lexical = resolveInside(root, candidate)
  const [realRoot, realCandidate] = await Promise.all([realpath(root), realpath(lexical)])
  if (realCandidate !== realRoot && !realCandidate.startsWith(`${realRoot}${sep}`)) {
    throw new PolicyDeniedError(`path escapes execution root through symlink: ${candidate}`)
  }
  return realCandidate
}

export function requireSandboxBackend(available: boolean, signal: AbortSignal): void {
  signal.throwIfAborted()
  if (!available) throw new PolicyDeniedError('sandbox backend unavailable; refusing execution')
}

export function authorizeRead(root: string, requestedPath: string): string {
  const policy = new RiskPolicy(new Set(['read']))
  policy.authorize({
    name: 'read-file', description: 'Read a file', risk: 'read', async execute() { return '' },
  })
  return resolveInside(root, requestedPath)
}

export async function executeAuthorized(
  registry: ToolRegistry,
  policy: RiskPolicy,
  call: { id: string; name: string; arguments: string },
  sandboxAvailable: boolean,
  signal = new AbortController().signal,
) {
  const tool = registry.get(call.name)
  if (!tool) return registry.execute(call, signal)
  policy.authorize(tool)
  requireSandboxBackend(sandboxAvailable, signal)
  return registry.execute(call, signal)
}

export async function demo() {
  const tools = new ToolRegistry()
  tools.register({ name: 'read-summary', description: '读取摘要', risk: 'read', async execute() { return '只读结果' } })
  const policy = new RiskPolicy(new Set(['read']))
  const result = await executeAuthorized(tools, policy, { id: 'read-1', name: 'read-summary', arguments: '{}' }, true)
  let denied = ''
  try { await executeAuthorized(tools, policy, { id: 'read-2', name: 'read-summary', arguments: '{}' }, false) }
  catch (error) { denied = error instanceof Error ? error.message : String(error) }
  return { allowed: result.content, denied }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await demo(), null, 2))
