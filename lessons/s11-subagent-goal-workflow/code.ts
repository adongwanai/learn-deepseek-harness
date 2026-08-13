export * from '../s10-permission-sandbox/code.js'

export type JobState = 'queued' | 'running' | 'succeeded' | 'failed'

export class ControlState {
  goals = new Map<string, 'active' | 'complete' | 'blocked'>()
  jobs = new Map<string, JobState>()

  setGoal(id: string, status: 'active' | 'complete' | 'blocked'): void { this.goals.set(id, status) }

  transitionJob(id: string, next: JobState): void {
    const current = this.jobs.get(id) ?? 'none'
    const allowed: Record<JobState | 'none', JobState[]> = {
      none: ['queued'], queued: ['running', 'failed'], running: ['succeeded', 'failed'], succeeded: [], failed: [],
    }
    if (!allowed[current].includes(next)) throw new Error(`invalid job transition: ${current} -> ${next}`)
    this.jobs.set(id, next)
  }
}

export interface SubagentTask<T> { id: string; run(signal: AbortSignal): Promise<T> }

export async function settleSubagents<T>(tasks: SubagentTask<T>[], signal = new AbortController().signal) {
  if (new Set(tasks.map((task) => task.id)).size !== tasks.length) throw new Error('duplicate subagent id')
  return Promise.all(tasks.map(async (task) => {
    try {
      signal.throwIfAborted()
      return { id: task.id, status: 'fulfilled' as const, value: await task.run(signal) }
    } catch (error) {
      return { id: task.id, status: 'rejected' as const, error: error instanceof Error ? error.message : String(error) }
    }
  }))
}

export async function runWorkflow<T>(initial: T, steps: Array<{ id: string; run(value: T): T | Promise<T> }>) {
  let value = initial
  const completed: string[] = []
  for (const step of steps) {
    if (completed.includes(step.id)) throw new Error(`duplicate workflow step: ${step.id}`)
    value = await step.run(value)
    completed.push(step.id)
  }
  return { value, completed }
}

export async function executeGoal() {
  const control = new ControlState()
  control.setGoal('ship-course', 'active')
  control.transitionJob('research', 'queued')
  control.transitionJob('research', 'running')
  const children = await settleSubagents([
    { id: 'source', async run() { return 'evidence verified' } },
    { id: 'tests', async run() { return 'tests passed' } },
  ])
  const workflow = await runWorkflow(children, [
    { id: 'require-settlement', run: (value) => {
      if (value.some((result) => result.status !== 'fulfilled')) throw new Error('child failed')
      return value
    } },
  ])
  control.transitionJob('research', 'succeeded')
  control.setGoal('ship-course', 'complete')
  return { control, children, workflow }
}
