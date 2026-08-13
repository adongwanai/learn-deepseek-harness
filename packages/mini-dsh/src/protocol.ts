export interface JsonRpcRequest { jsonrpc: '2.0'; id: string | number; method: string; params?: unknown }
export type JsonRpcResponse =
  | { jsonrpc: '2.0'; id: string | number; result: unknown }
  | { jsonrpc: '2.0'; id: string | number | null; error: { code: number; message: string } }

export class JsonRpcRouter {
  private readonly methods = new Map<string, (params: unknown) => unknown | Promise<unknown>>()

  register(method: string, handler: (params: unknown) => unknown | Promise<unknown>): void {
    if (this.methods.has(method)) throw new Error(`duplicate method: ${method}`)
    this.methods.set(method, handler)
  }

  async handle(input: unknown): Promise<JsonRpcResponse> {
    if (!input || typeof input !== 'object') return this.error(null, -32600, 'Invalid Request')
    const request = input as Partial<JsonRpcRequest>
    if (request.jsonrpc !== '2.0' || request.id === undefined || typeof request.method !== 'string') {
      return this.error(request.id ?? null, -32600, 'Invalid Request')
    }
    const handler = this.methods.get(request.method)
    if (!handler) return this.error(request.id, -32601, 'Method not found')
    try {
      return { jsonrpc: '2.0', id: request.id, result: await handler(request.params) }
    } catch (error) {
      return this.error(request.id, -32000, error instanceof Error ? error.message : String(error))
    }
  }

  private error(id: string | number | null, code: number, message: string): JsonRpcResponse {
    return { jsonrpc: '2.0', id, error: { code, message } }
  }
}
