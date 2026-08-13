export * from '../s09-tool-pipeline/code.js'

import { realpath } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import type { Risk, ToolDefinition } from '../s09-tool-pipeline/code.js'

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
