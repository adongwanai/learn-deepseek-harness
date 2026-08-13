export interface SubagentTask<T> { id: string; run(signal: AbortSignal): Promise<T> }
export interface SubagentResult<T> { id: string; status: 'fulfilled' | 'rejected'; value?: T; error?: string }

export async function settleSubagents<T>(tasks: SubagentTask<T>[], signal = new AbortController().signal): Promise<SubagentResult<T>[]> {
  const ids = new Set<string>()
  for (const task of tasks) {
    if (ids.has(task.id)) throw new Error(`duplicate subagent id: ${task.id}`)
    ids.add(task.id)
  }
  return Promise.all(tasks.map(async (task) => {
    try {
      signal.throwIfAborted()
      return { id: task.id, status: 'fulfilled' as const, value: await task.run(signal) }
    } catch (error) {
      return { id: task.id, status: 'rejected' as const, error: error instanceof Error ? error.message : String(error) }
    }
  }))
}
