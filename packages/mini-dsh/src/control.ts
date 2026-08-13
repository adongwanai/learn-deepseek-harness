export interface Todo { id: string; text: string; done: boolean }
export interface Job { id: string; state: 'queued' | 'running' | 'succeeded' | 'failed'; detail?: string }

export class ControlState {
  plan: string[] = []
  todos: Todo[] = []
  goals = new Map<string, 'active' | 'complete' | 'blocked'>()
  jobs = new Map<string, Job>()

  setPlan(steps: string[]): void {
    if (steps.some((step) => !step.trim())) throw new Error('plan steps must not be empty')
    this.plan = [...steps]
  }

  addTodo(id: string, text: string): void {
    if (this.todos.some((todo) => todo.id === id)) throw new Error(`duplicate todo: ${id}`)
    this.todos.push({ id, text, done: false })
  }

  completeTodo(id: string): void {
    const todo = this.todos.find((item) => item.id === id)
    if (!todo) throw new Error(`unknown todo: ${id}`)
    todo.done = true
  }

  setGoal(id: string, status: 'active' | 'complete' | 'blocked'): void {
    this.goals.set(id, status)
  }

  transitionJob(id: string, state: Job['state'], detail?: string): void {
    const current = this.jobs.get(id)?.state
    const allowed: Record<Job['state'] | 'none', Job['state'][]> = {
      none: ['queued'], queued: ['running', 'failed'], running: ['succeeded', 'failed'], succeeded: [], failed: [],
    }
    if (!allowed[current ?? 'none'].includes(state)) throw new Error(`invalid job transition: ${current ?? 'none'} -> ${state}`)
    this.jobs.set(id, detail === undefined ? { id, state } : { id, state, detail })
  }
}
