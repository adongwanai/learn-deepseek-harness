export type Role = 'system' | 'user' | 'assistant' | 'tool'

export interface TextBlock {
  type: 'text'
  text: string
}

export interface ToolCallBlock {
  type: 'tool-call'
  id: string
  name: string
  arguments: string
}

export interface ToolResultBlock {
  type: 'tool-result'
  toolCallId: string
  content: TextBlock[]
  isError?: boolean
}

export type ContentBlock = TextBlock | ToolCallBlock | ToolResultBlock

export interface Message {
  id: string
  role: Role
  content: ContentBlock[]
}

export interface ToolSchema {
  name: string
  description: string
  inputSchema: Record<string, unknown>
}

export interface ModelRequest {
  messages: Message[]
  tools: ToolSchema[]
  signal: AbortSignal
}

export interface ModelResponse {
  content: ContentBlock[]
  finishReason: 'stop' | 'tool-calls' | 'max-tokens'
}

export type ModelStreamEvent =
  | { type: 'text-delta'; text: string }
  | { type: 'tool-call'; call: ToolCallBlock }
  | { type: 'finish'; reason: ModelResponse['finishReason'] }

export type ModelOutput = ModelResponse | AsyncIterable<ModelStreamEvent>

export interface LlmAdapter {
  generate(request: ModelRequest): Promise<ModelOutput>
}

export interface ToolContext {
  signal: AbortSignal
  cwd: string
}

export interface ToolDefinition<TInput = unknown> extends ToolSchema {
  execute(input: TInput, context: ToolContext): Promise<string>
  mode?: 'parallel' | 'exclusive'
  risk?: 'read' | 'write' | 'execute' | 'network'
}

export interface ExecutionPolicy {
  authorize(tool: ToolDefinition, input: unknown, context: ToolContext): Promise<void> | void
}
