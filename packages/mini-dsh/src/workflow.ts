export interface WorkflowStep<T> { id: string; run(value: T): Promise<T> | T }

export async function runWorkflow<T>(initial: T, steps: WorkflowStep<T>[]): Promise<{ value: T; completed: string[] }> {
  const completed: string[] = []
  let value = initial
  for (const step of steps) {
    if (completed.includes(step.id)) throw new Error(`duplicate workflow step: ${step.id}`)
    value = await step.run(value)
    completed.push(step.id)
  }
  return { value, completed }
}

export function codeMode<T>(source: string, api: Record<string, (...args: unknown[]) => unknown>): T {
  const names = Object.keys(api)
  if (!/^[\w\s().,'"+\-*/:[\]{}]+$/.test(source)) throw new Error('code mode contains unsupported syntax')
  const fn = Function(...names, `'use strict'; return (${source})`) as (...values: unknown[]) => T
  return fn(...names.map((name) => api[name]))
}
