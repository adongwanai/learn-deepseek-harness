export * from '../s10-permission-sandbox/code.js'

import { pathToFileURL } from 'node:url'
import {
  Context,
  Inbox,
  Log,
  RiskPolicy,
  ToolRegistry,
  adaptDeepSeek,
  compactMessages,
  executeAuthorized,
  runLoop,
  use,
  waterfall,
  type Message,
} from '../s10-permission-sandbox/code.js'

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

interface ExecutionService {
  calls: string[]
  execute(name: string, input: unknown, signal: AbortSignal): Promise<string>
}

export interface IntegratedRun {
  rewritten: string
  roles: Message['role'][]
  sessionEvents: string[]
  pending: string[]
  compactionReplaced: number
  visibleContext: string[]
  toolCalls: string[]
  toolResult: string | undefined
  lifecycle: string[]
  serviceAfterDispose: 'available' | 'unavailable'
}

export async function runIntegratedAgent(
  prompt: string,
  sandboxAvailable = true,
  lifecycle: string[] = [],
  signal = new AbortController().signal,
): Promise<IntegratedRun> {
  const context = new Context()
  const log = new Log()
  const inbox = new Inbox(log)
  const tools = new ToolRegistry()
  tools.register({
    name: 'upper', description: '把文本转成大写', mode: 'parallel', risk: 'read',
    async execute(input) { return String(input).toUpperCase() },
  })
  const policy = new RiskPolicy(new Set(['read']))
  const calls: string[] = []
  const scope = await use(context, {
    apply(ctx, owner) {
      lifecycle.push('plugin:loaded')
      owner.add(() => { lifecycle.push('plugin:disposed') })
      owner.add(ctx.provide('rewrite', (value: string) => waterfall(value, [
        async (current, next) => next(`[已校验] ${current}`),
        async (current, next) => next(`${current}；请保留证据`),
      ])))
      owner.add(ctx.provide<ExecutionService>('execute', {
        calls,
        async execute(name, input, signal) {
          calls.push(name)
          const result = await executeAuthorized(
            tools,
            policy,
            { id: `call-${calls.length}`, name, arguments: JSON.stringify(input) },
            sandboxAvailable,
            signal,
          )
          if (result.isError) throw new Error(result.content)
          return result.content
        },
      }))
    },
  })

  let messages: Message[] = []
  let rewritten = ''
  let compacted = { messages: [] as Array<{ content: string }>, replaced: 0 }
  let loggedMessages = 0
  try {
    signal.throwIfAborted()
    log.append('turn/start', { turn: 1 })
    inbox.enqueue('steer', '先验证安全边界')
    inbox.enqueue('follow-up', '汇总所有机制证据')
    const steering = inbox.consume('steer').map((item) => item.text).join('；')
    rewritten = await context.get<(value: string) => Promise<string>>('rewrite')(`${prompt}；${steering}`)
    const execution = context.get<ExecutionService>('execute')
    messages = await runLoop(
      rewritten,
      async (step, currentMessages) => {
        for (const message of currentMessages.slice(loggedMessages)) log.append('message', message)
        loggedMessages = currentMessages.length
        log.append('step/start', { turn: 1, step: step + 1 })
        if (step === 1) {
          compacted = compactMessages(log.request().map((message, index) => ({
            id: `m${index + 1}`,
            role: message.role === 'tool' ? 'user' as const : message.role as 'user' | 'assistant',
            content: message.content,
          })), 1)
          log.append('context/compact', { replaced: compacted.replaced })
        }
        const response = await adaptDeepSeek((async function* () {
          if (step === 0) {
            yield { type: 'tool-call' as const, name: 'upper', input: rewritten }
            yield { type: 'finish' as const, reason: 'tool-calls' as const }
          } else {
            yield { type: 'text-delta' as const, text: `已从 ${compacted.messages.length} 条压缩上下文继续` }
            yield { type: 'finish' as const, reason: 'stop' as const }
          }
        })())
        if (step > 0) log.append('step/end', { turn: 1, step: step + 1 })
        return response
      },
      async (name, input) => {
        const result = await execution.execute(name, input, signal)
        log.append('step/end', { turn: 1, step: 1 })
        return result
      },
    )
    for (const message of messages.slice(loggedMessages)) log.append('message', message)
    log.append('turn/end', { turn: 1, reason: 'completed' })
  } finally {
    await scope.dispose()
  }

  let serviceAfterDispose: IntegratedRun['serviceAfterDispose'] = 'available'
  try { context.get('execute') } catch { serviceAfterDispose = 'unavailable' }
  return {
    rewritten,
    roles: messages.map((message) => message.role),
    sessionEvents: log.events.map((event) => event.type),
    pending: inbox.pending().map((item) => item.text),
    compactionReplaced: compacted.replaced,
    visibleContext: compacted.messages.map((message) => message.content),
    toolCalls: calls,
    toolResult: messages.find((message) => message.role === 'tool')?.content,
    lifecycle,
    serviceAfterDispose,
  }
}

export async function executeGoal() {
  const control = new ControlState()
  control.setGoal('ship-course', 'active')
  control.transitionJob('research', 'queued')
  control.transitionJob('research', 'running')
  const children = await settleSubagents([
    { id: 'source', async run(signal) { return runIntegratedAgent('核对源码证据', true, [], signal) } },
    { id: 'tests', async run(signal) { return runIntegratedAgent('运行测试', true, [], signal) } },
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

export async function demo() {
  const result = await executeGoal()
  const first = result.children[0]
  return {
    childIds: result.children.map((child) => child.id),
    childStates: result.children.map((child) => child.status),
    integrated: first.status === 'fulfilled' ? {
      lifecycle: first.value.lifecycle,
      waterfall: first.value.rewritten,
      session: first.value.sessionEvents,
      inboxPending: first.value.pending,
      compactionReplaced: first.value.compactionReplaced,
      toolCalls: first.value.toolCalls,
      toolResult: first.value.toolResult,
      serviceAfterDispose: first.value.serviceAfterDispose,
    } : undefined,
    workflow: result.workflow.completed,
    goal: result.control.goals.get('ship-course'),
    job: result.control.jobs.get('research'),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await demo(), null, 2))
