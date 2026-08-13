#!/usr/bin/env node

import { Agent } from './agent.js'
import { ScriptedAdapter } from './fake-adapter.js'
import { JsonRpcRouter } from './protocol.js'
import { SessionLog } from './session.js'
import { ToolRegistry } from './tools.js'

const args = process.argv.slice(2)
if (args[0] === '--') args.shift()
const [command, ...rest] = args

if (command === 'replay' && rest[0]) {
  const session = await SessionLog.load(rest[0])
  console.log(JSON.stringify({ events: session.events.length, messages: session.deriveMessages().length }, null, 2))
} else if (command === 'protocol') {
  const router = new JsonRpcRouter()
  router.register('harness.ping', () => ({ runtime: 'mini-dsh', official: false }))
  console.log(JSON.stringify(await router.handle({ jsonrpc: '2.0', id: 1, method: 'harness.ping' }), null, 2))
} else if (command !== 'run' || rest.length === 0) {
  console.error('Usage: mini-dsh <run <prompt>|replay <session.json>|protocol>')
  process.exitCode = 2
} else {
  const prompt = rest.join(' ')
  const tools = new ToolRegistry()
  tools.register({
    name: 'echo',
    description: 'Echo a value for the deterministic course demo.',
    inputSchema: { type: 'object', properties: { value: { type: 'string' } }, required: ['value'] },
    async execute(input) {
      const value = (input as { value?: unknown }).value
      if (typeof value !== 'string') throw new Error('value must be a string')
      return value
    },
  })
  const adapter = new ScriptedAdapter([
    {
      finishReason: 'tool-calls',
      content: [{ type: 'tool-call', id: 'call-1', name: 'echo', arguments: JSON.stringify({ value: prompt }) }],
    },
    {
      finishReason: 'stop',
      content: [{ type: 'text', text: `Completed deterministic demo for: ${prompt}` }],
    },
  ])
  const agent = new Agent({ adapter, tools })
  const response = await agent.run(prompt)
  const text = response.content.find((block) => block.type === 'text')
  console.log(text?.type === 'text' ? text.text : JSON.stringify(response.content))
  console.log(`Session events: ${agent.session.events.length}`)
}
