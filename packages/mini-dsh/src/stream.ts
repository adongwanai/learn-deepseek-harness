import type { ContentBlock, ModelOutput, ModelResponse, ModelStreamEvent } from './types.js'

function isAsyncIterable(value: ModelOutput): value is AsyncIterable<ModelStreamEvent> {
  return Symbol.asyncIterator in value
}

export async function resolveModelOutput(output: ModelOutput): Promise<ModelResponse> {
  if (!isAsyncIterable(output)) return output

  const content: ContentBlock[] = []
  let text = ''
  let finishReason: ModelResponse['finishReason'] | undefined
  for await (const event of output) {
    if (finishReason) {
      if (event.type === 'finish') throw new Error('provider stream emitted more than one finish event')
      throw new Error(`provider stream emitted ${event.type} after the finish event`)
    }
    if (event.type === 'text-delta') text += event.text
    if (event.type === 'tool-call') {
      if (text) { content.push({ type: 'text', text }); text = '' }
      content.push(event.call)
    }
    if (event.type === 'finish') finishReason = event.reason
  }
  if (text) content.push({ type: 'text', text })
  if (!finishReason) throw new Error('provider stream ended without a finish event')
  if (finishReason !== 'tool-calls' && content.some((block) => block.type === 'tool-call')) {
    throw new Error(`provider stream emitted a tool call but finished with ${finishReason}`)
  }
  return { content, finishReason }
}
