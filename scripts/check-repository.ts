import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFile, readdir, stat } from 'node:fs/promises'
import { extname, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const errors: string[] = []
const ignoredDirectories = new Set(['.git', 'node_modules', 'dist', 'coverage'])
const textExtensions = new Set(['.css', '.html', '.json', '.md', '.mjs', '.svg', '.ts', '.tsx', '.yml', '.yaml'])
const secretPatterns = [
  { label: 'API key', pattern: /\bsk-[A-Za-z0-9_-]{16,}\b/g },
  { label: 'assigned credential', pattern: /\b(?:API_KEY|TOKEN|SECRET|PASSWORD)\s*=\s*[^\s$][^\s]*/g },
]

async function filesUnder(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  return (await Promise.all(entries.flatMap((entry) => {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) return []
    const path = resolve(directory, entry.name)
    return entry.isDirectory() ? [filesUnder(path)] : [[path]]
  }))).flat()
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

function collectEvidenceUrls(value: unknown, urls: string[]): void {
  if (Array.isArray(value)) {
    for (const child of value) collectEvidenceUrls(child, urls)
    return
  }
  const item = record(value)
  if (!item) return
  if (typeof item.url === 'string') urls.push(item.url)
  for (const child of Object.values(item)) collectEvidenceUrls(child, urls)
}

function questionDefinitions(content: Record<string, unknown>): Array<Record<string, unknown>> {
  const interview = record(content.interview)
  return Array.isArray(interview?.questions) ? interview.questions.flatMap((item) => record(item) ?? []) : []
}

async function digest(paths: string[]): Promise<string> {
  const hash = createHash('sha256')
  for (const path of paths.sort()) hash.update(path).update(await readFile(path))
  return hash.digest('hex')
}

const allFiles = await filesUnder(root)
for (const path of allFiles.filter((item) => textExtensions.has(extname(item)))) {
  const text = await readFile(path, 'utf8')
  for (const { label, pattern } of secretPatterns) {
    pattern.lastIndex = 0
    if (pattern.test(text)) errors.push(`${label} shape found in ${path.slice(root.length + 1)}`)
  }
}

const course = JSON.parse(await readFile(resolve(root, 'content/course.json'), 'utf8')) as {
  parts: Array<{ chapters: Array<{ id: string }> }>
}
const bank = JSON.parse(await readFile(resolve(root, 'content/interview-comparison.json'), 'utf8')) as {
  questions: Array<Record<string, unknown>>
}
const chapterFiles = course.parts.flatMap((part) => part.chapters.map((chapter) => resolve(root, 'content/chapters', chapter.id, 'chapter.json')))
const generatedReadmes = course.parts.flatMap((part) => part.chapters.flatMap((chapter) => {
  const lesson = record(chapter)?.lesson
  return typeof lesson === 'string' ? [resolve(root, 'lessons', lesson, 'README.md')] : []
}))
const chapters = await Promise.all(chapterFiles.map(async (path) => JSON.parse(await readFile(path, 'utf8')) as Record<string, unknown>))
const questions = [...bank.questions, ...chapters.flatMap(questionDefinitions)]
const questionIds = new Set<string>()
if (questions.length < 24) errors.push(`expected at least 24 interview questions, found ${questions.length}`)
for (const question of questions) {
  if (typeof question.id !== 'string' || !question.id) errors.push('interview question missing stable id')
  else if (questionIds.has(question.id)) errors.push(`duplicate interview question id: ${question.id}`)
  else questionIds.add(question.id)
}

const urls: string[] = []
collectEvidenceUrls(bank, urls)
for (const chapter of chapters) collectEvidenceUrls(chapter, urls)
for (const raw of urls) {
  try {
    const url = new URL(raw)
    if (!['http:', 'https:'].includes(url.protocol)) errors.push(`unsupported evidence URL protocol: ${raw}`)
  } catch {
    errors.push(`invalid evidence URL: ${raw}`)
  }
}

const diagrams = [
  'diagram/learning-path/learning-path.svg',
  'diagram/agent-turn/agent-turn.svg',
  'diagram/permission-sandbox/permission-sandbox.svg',
  'diagram/course-runtime-architecture/learn-dsh-architecture.svg',
]
for (const relative of diagrams) {
  const path = resolve(root, relative)
  try {
    if (!(await stat(path)).isFile()) throw new Error('not a file')
    const svg = await readFile(path, 'utf8')
    if (!svg.includes('<title') || !svg.includes('<desc')) errors.push(`${relative}: missing accessible title or description`)
    if (svg.includes('@import') || svg.includes('fonts.googleapis.com')) errors.push(`${relative}: external font dependency is forbidden`)
  } catch {
    errors.push(`missing diagram: ${relative}`)
  }
}

const generatedCourseFiles = [...chapterFiles, ...generatedReadmes, resolve(root, 'lessons/README.md')]
const before = await digest(generatedCourseFiles)
const generated = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/generate-chapters.ts'], {
  cwd: root, encoding: 'utf8', shell: false,
})
if (generated.status !== 0) errors.push(`content generator failed: ${generated.stderr.trim()}`)
const after = await digest(generatedCourseFiles)
if (before !== after) errors.push('content generator is not idempotent; generated chapter files or lesson README files drifted')

if (errors.length) {
  console.error(errors.map((error) => `ERROR ${error}`).join('\n'))
  process.exitCode = 1
} else {
  console.log(`PASS repository gates: ${questions.length} interview questions, ${urls.length} evidence URLs, ${diagrams.length} diagrams, no credential shapes`)
}
