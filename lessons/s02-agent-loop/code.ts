import { pathToFileURL } from 'node:url'

export type Message = { role: 'user' | 'assistant' | 'tool'; content: string }
export type Response = { text?: string; tool?: { name: string; input: unknown } }

export type Model = (step: number, messages: readonly Message[]) => Promise<Response>
export type Execute = (name: string, input: unknown) => Promise<string>

export async function runLoop(
  prompt: string,
  model: Model,
  execute: Execute,
  maxSteps = 8,
): Promise<Message[]> {
  const messages: Message[] = [{ role: 'user', content: prompt }]
  for (let step = 0; step < maxSteps; step += 1) {
    const response = await model(step, messages)
    if (response.text) {
      messages.push({ role: 'assistant', content: response.text })
      return messages
    }
    if (response.tool) {
      messages.push({ role: 'assistant', content: `call ${response.tool.name}` })
      messages.push({ role: 'tool', content: await execute(response.tool.name, response.tool.input) })
    }
  }
  throw new Error('step limit exceeded')
}

export async function run(prompt: string): Promise<Message[]> {
  return runLoop(
    prompt,
    async (step, messages) => step === 0
      ? { tool: { name: 'echo', input: messages[0]?.content ?? '' } }
      : { text: `Observed: ${messages.at(-1)?.content}` },
    async (name, input) => {
      if (name !== 'echo') throw new Error(`unknown tool: ${name}`)
      return String(input)
    },
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await run('hello harness'), null, 2))
