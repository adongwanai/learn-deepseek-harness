import { randomUUID } from 'node:crypto'
import { HarnessContext } from './context.js'
import { compactMessages } from './compaction.js'
import { TurnInbox } from './inbox.js'
import { SessionLog } from './session.js'
import { resolveModelOutput } from './stream.js'
import { ToolRegistry } from './tools.js'
import type { LlmAdapter, Message, ModelRequest, ToolCallBlock, ToolResultBlock } from './types.js'

export interface AgentOptions {
  adapter: LlmAdapter
  tools?: ToolRegistry
  session?: SessionLog
  context?: HarnessContext
  cwd?: string
  maxSteps?: number
  systemPrompt?: string
  inbox?: TurnInbox
  compactAfterMessages?: number
  keepRecentMessages?: number
}

export class Agent {
  readonly tools: ToolRegistry
  readonly session: SessionLog
  readonly context: HarnessContext
  private turn = 0

  constructor(private readonly options: AgentOptions) {
    this.tools = options.tools ?? new ToolRegistry()
    this.session = options.session ?? new SessionLog()
    this.context = options.context ?? new HarnessContext()
    this.turn = this.session.nextTurnNumber() - 1
  }

  async run(prompt: string, signal = new AbortController().signal): Promise<Message> {
    signal.throwIfAborted()
    this.turn += 1
    this.session.append({ type: 'turn/start', data: { turn: this.turn } })
    this.appendMessage({ id: randomUUID(), role: 'user', content: [{ type: 'text', text: prompt }] })

    const maxSteps = this.options.maxSteps ?? 32
    try {
      for (let step = 1; step <= maxSteps; step += 1) {
      signal.throwIfAborted()
      this.session.append({ type: 'step/start', data: { turn: this.turn, step } })
      const steering = this.options.inbox?.consume('steer') ?? []
      for (const item of steering) {
        this.appendMessage({
          id: randomUUID(), role: 'user',
          content: [{ type: 'text', text: `[Steering at step boundary] ${item.text}` }],
        })
      }
      const loggedMessages = this.session.deriveMessages()
      let requestMessages = loggedMessages
      const compactAfter = this.options.compactAfterMessages ?? Number.POSITIVE_INFINITY
      if (loggedMessages.length > compactAfter) {
        const compacted = compactMessages(loggedMessages, this.options.keepRecentMessages ?? 4)
        requestMessages = compacted.messages
        this.session.append({
          type: 'context/compact',
          data: { replaced: compacted.replaced, summary: compacted.summary },
        })
      }
      const proposed: ModelRequest = {
        messages: requestMessages,
        tools: this.tools.schemas(),
        signal,
      }
      const request = await this.context.waterfall('agent/request', proposed, async (value) => value)
      let response
      try {
        response = await resolveModelOutput(await this.options.adapter.generate(request))
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const cancelled = signal.aborted
        this.session.append({ type: 'error', data: { phase: cancelled ? 'cancellation' : 'provider', message } })
        this.session.append({ type: 'step/end', data: { turn: this.turn, step } })
        this.session.append({ type: 'turn/end', data: { turn: this.turn, reason: cancelled ? 'cancelled' : 'provider-error' } })
        throw error
      }
      const assistant: Message = { id: randomUUID(), role: 'assistant', content: response.content }
      this.appendMessage(assistant)

      const calls = response.content.filter((block): block is ToolCallBlock => block.type === 'tool-call')
      if (calls.length === 0) {
        this.session.append({ type: 'step/end', data: { turn: this.turn, step } })
        this.session.append({ type: 'turn/end', data: { turn: this.turn, reason: response.finishReason } })
        return assistant
      }

      const executeCall = async (call: { id: string; name: string; arguments: string }): Promise<ToolResultBlock> => {
        this.session.append({
          type: 'tool/call',
          data: { id: call.id, name: call.name, arguments: call.arguments },
        })
        const result = await this.tools.execute(call, {
          signal,
          cwd: this.options.cwd ?? process.cwd(),
        })
        this.session.append({
          type: 'tool/result',
          data: { id: call.id, content: result.content, isError: result.isError ?? false },
        })
        return result
      }

      const results = await this.tools.executeBatch(calls, {
        signal,
        cwd: this.options.cwd ?? process.cwd(),
      }, executeCall)
        this.appendMessage({ id: randomUUID(), role: 'tool', content: results })
        this.session.append({ type: 'step/end', data: { turn: this.turn, step } })
      }

      this.session.append({ type: 'turn/end', data: { turn: this.turn, reason: 'step-limit' } })
      throw new Error(`agent exceeded ${maxSteps} steps`)
    } catch (error) {
      if (this.session.events.at(-1)?.type !== 'turn/end') {
        const message = error instanceof Error ? error.message : String(error)
        this.session.append({ type: 'error', data: { phase: signal.aborted ? 'cancelled' : 'agent', message } })
        this.session.append({ type: 'turn/end', data: { turn: this.turn, reason: signal.aborted ? 'cancelled' : 'error' } })
      }
      throw error
    }
  }

  private appendMessage(message: Message): void {
    this.session.append({ type: 'message', data: { message: Object.freeze(message) } })
  }
}
