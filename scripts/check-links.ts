import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const root = resolve(import.meta.dirname, '..')
const urls = new Set<string>()
const runFile = promisify(execFile)

function collectUrls(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(collectUrls)
    return
  }
  if (!value || typeof value !== 'object') return
  const record = value as Record<string, unknown>
  if (typeof record.url === 'string' && /^https?:\/\//.test(record.url)) urls.add(record.url)
  Object.values(record).forEach(collectUrls)
}

collectUrls(JSON.parse(await readFile(resolve(root, 'content/interview-comparison.json'), 'utf8')))
for (let index = 1; index <= 12; index += 1) {
  const id = `s${String(index).padStart(2, '0')}`
  collectUrls(JSON.parse(await readFile(resolve(root, `content/chapters/${id}/chapter.json`), 'utf8')))
}

async function reachable(url: string): Promise<string | undefined> {
  try {
    await runFile('curl', [
      '--location', '--fail', '--silent', '--show-error', '--max-time', '20',
      '--retry', '1', '--user-agent', 'learn-deepseek-harness-link-check/1.0',
      '--output', '/dev/null', url,
    ], { timeout: 45_000 })
    return undefined
  } catch (error) {
    const failure = error as { stderr?: string; message?: string }
    return failure.stderr?.trim() || failure.message || String(error)
  }
}

const queue = [...urls]
const failures: Array<{ url: string; reason: string }> = []
await Promise.all(Array.from({ length: Math.min(6, queue.length) }, async () => {
  while (queue.length) {
    const url = queue.shift()
    if (!url) return
    const reason = await reachable(url)
    if (reason) failures.push({ url, reason })
  }
}))

if (failures.length) {
  for (const failure of failures) console.error(`ERROR ${failure.reason}: ${failure.url}`)
  process.exitCode = 1
} else {
  console.log(`PASS link reachability: ${urls.size} unique evidence and course URLs`)
}
