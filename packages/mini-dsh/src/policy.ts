import { resolve, sep } from 'node:path'
import { realpath } from 'node:fs/promises'
import type { ExecutionPolicy, ToolContext, ToolDefinition } from './types.js'

export class PolicyDeniedError extends Error {}

export class RiskPolicy implements ExecutionPolicy {
  constructor(private readonly allowed: ReadonlySet<NonNullable<ToolDefinition['risk']>>) {}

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

export function requireSandboxBackend(available: boolean, context: ToolContext): void {
  context.signal.throwIfAborted()
  if (!available) throw new PolicyDeniedError('sandbox backend unavailable; refusing execution')
}
