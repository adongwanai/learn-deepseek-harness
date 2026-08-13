import type { LlmAdapter, ModelRequest, ModelResponse } from './types.js'

export class ScriptedAdapter implements LlmAdapter {
  private index = 0

  constructor(private readonly responses: ModelResponse[]) {}

  async generate(_request: ModelRequest): Promise<ModelResponse> {
    const response = this.responses[this.index]
    if (!response) throw new Error('scripted adapter exhausted')
    this.index += 1
    return response
  }
}
