import { readFile, readdir, stat } from 'node:fs/promises'
import { resolve } from 'node:path'

interface Chapter {
  id: string
  slug: string
  title: string
  artifact: 'concept' | 'comparison' | 'runnable' | 'capstone'
  lesson?: string
}

interface Course {
  chapterContract: string[]
  parts: Array<{ id: string; title: string; chapters: Chapter[] }>
}

async function exists(path: string): Promise<boolean> {
  try { await stat(path); return true } catch { return false }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

function nonEmpty(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0
  if (Array.isArray(value)) return value.length > 0
  return Boolean(record(value) && Object.keys(value as object).length > 0)
}

const root = resolve(import.meta.dirname, '..')
const course = JSON.parse(await readFile(resolve(root, 'content/course.json'), 'utf8')) as Course
const chapters = course.parts.flatMap((part) => part.chapters)
const errors: string[] = []
const ids = new Set<string>()
const slugs = new Set<string>()
const validEvidenceTiers = new Set(['A', 'B', 'C', 'D', 'E'])
const lockedCommit = '47f943859bef60e4160492346772ded9b24f765a'

if (chapters.length !== 12) errors.push(`expected 12 chapters, found ${chapters.length}`)

const lessonIndex = await readFile(resolve(root, 'lessons/README.md'), 'utf8')
for (const chapter of chapters) {
  if (!chapter.lesson || !lessonIndex.includes(`| ${chapter.id.toUpperCase()} |`) || !lessonIndex.includes(`](./${chapter.lesson}/README.md)`)) {
    errors.push(`${chapter.id}: lessons index must match course title and lesson topology`)
  }
}
for (const phrase of ['面向中文开发者', '## 环境准备', '## 固定学习动作', '## 12 章路线', '不需要 API Key']) {
  if (!lessonIndex.includes(phrase)) errors.push(`lessons index missing Chinese course contract: ${phrase}`)
}

const chapterDirectories = (await readdir(resolve(root, 'content/chapters'), { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
const configuredIds = new Set(chapters.map((chapter) => chapter.id))
for (const directory of chapterDirectories) {
  if (!configuredIds.has(directory)) errors.push(`unexpected chapter directory: content/chapters/${directory}`)
}

const lessonDirectories = (await readdir(resolve(root, 'lessons'), { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
const configuredLessons = new Set(chapters.flatMap((chapter) => chapter.lesson ? [chapter.lesson] : []))
for (const directory of lessonDirectories) {
  if (!configuredLessons.has(directory)) errors.push(`unexpected lesson directory: lessons/${directory}`)
}

for (const [index, chapter] of chapters.entries()) {
  const expectedId = `s${String(index + 1).padStart(2, '0')}`
  if (chapter.id !== expectedId) errors.push(`expected chapter ${expectedId} at position ${index + 1}, found ${chapter.id}`)
  if (ids.has(chapter.id)) errors.push(`duplicate chapter id: ${chapter.id}`)
  if (slugs.has(chapter.slug)) errors.push(`duplicate chapter slug: ${chapter.slug}`)
  ids.add(chapter.id); slugs.add(chapter.slug)
  if (!/^[a-z0-9-]+$/.test(chapter.slug)) errors.push(`invalid chapter slug: ${chapter.slug}`)

  const chapterPath = resolve(root, 'content/chapters', chapter.id, 'chapter.json')
  if (!(await exists(chapterPath))) {
    errors.push(`${chapter.id}: missing content/chapters/${chapter.id}/chapter.json`)
    continue
  }
  const content = JSON.parse(await readFile(chapterPath, 'utf8')) as Record<string, unknown>
  const meta = record(content.meta)
  if (meta?.id !== chapter.id) errors.push(`${chapter.id}: content meta.id mismatch`)
  if (meta?.slug !== chapter.slug) errors.push(`${chapter.id}: content meta.slug mismatch`)
  for (const field of course.chapterContract) {
    if (!nonEmpty(content[field])) errors.push(`${chapter.id}: missing or empty contract field ${field}`)
  }

  const evidence = record(content.officialEvidence)
  const sources = Array.isArray(evidence?.evidence) ? evidence.evidence : []
  if (sources.length === 0) errors.push(`${chapter.id}: officialEvidence.evidence must not be empty`)
  for (const raw of sources) {
    const source = record(raw)
    if (!source?.url || !source?.tier || !source?.label) errors.push(`${chapter.id}: incomplete official evidence source`)
    if (!validEvidenceTiers.has(String(source?.tier))) errors.push(`${chapter.id}: invalid evidence tier ${String(source?.tier)}`)
    const isDshSource = typeof source?.url === 'string' && source.url.includes('deepseek-ai/deepseek-harness')
    if (source?.tier === 'A' && isDshSource && source?.commit !== lockedCommit) errors.push(`${chapter.id}: DSH tier A evidence must pin the official commit`)
    if (source?.tier === 'A' && isDshSource && typeof source?.url === 'string' && !source.url.includes(lockedCommit)) {
      errors.push(`${chapter.id}: tier A evidence URL must include the official commit`)
    }
  }

  const claims = Array.isArray(content.claims) ? content.claims : []
  for (const raw of claims) {
    const claim = record(raw)
    if (!claim?.id || !claim?.statement || !Array.isArray(claim?.evidence) || claim.evidence.length === 0) {
      errors.push(`${chapter.id}: claim must have id, statement, and evidence`)
    }
  }

  const interview = record(content.interview)
  const cards = Array.isArray(interview?.questions) ? interview.questions : []
  if (cards.length === 0) errors.push(`${chapter.id}: interview.questions must not be empty`)
  for (const raw of cards) {
    const card = record(raw)
    for (const field of ['question', 'shortAnswer', 'longAnswer', 'rubric', 'commonMistakes', 'followUps', 'evidence']) {
      if (!nonEmpty(card?.[field])) errors.push(`${chapter.id}: interview card missing ${field}`)
    }
  }

  const misconceptions = record(content.misconceptions)
  const misconceptionItems = Array.isArray(misconceptions?.items) ? misconceptions.items : []
  if (misconceptionItems.length === 0) errors.push(`${chapter.id}: misconceptions.items must not be empty`)
  for (const raw of misconceptionItems) {
    const item = record(raw)
    const wrong = typeof item?.wrong === 'string' ? item.wrong.trim() : ''
    const correction = typeof item?.correction === 'string' ? item.correction.trim() : ''
    if (!wrong || !correction) errors.push(`${chapter.id}: misconception requires wrong and correction`)
    if (wrong && correction && (wrong === correction || correction.startsWith(`${wrong}；`))) {
      errors.push(`${chapter.id}: correction must not repeat the wrong statement`)
    }
  }

  if (chapter.artifact === 'comparison' || chapter.artifact === 'runnable' || chapter.artifact === 'capstone') {
    if (!chapter.lesson) {
      errors.push(`${chapter.id}: missing lesson binding`)
      continue
    }
    const lessonDir = resolve(root, 'lessons', chapter.lesson)
    if (!(await exists(lessonDir))) errors.push(`${chapter.id}: missing lesson directory ${chapter.lesson}`)
    for (const file of ['README.md', 'code.ts', 'code.test.ts']) {
      if (!(await exists(resolve(lessonDir, file)))) errors.push(`${chapter.id}: missing lesson artifact ${chapter.lesson}/${file}`)
    }
    const runnable = record(content.runnableCode)
    const expectedFilename = `lessons/${chapter.lesson}/code.ts`
    const expectedTestFilename = `lessons/${chapter.lesson}/code.test.ts`
    if (runnable?.filename !== expectedFilename) errors.push(`${chapter.id}: runnableCode.filename must equal ${expectedFilename}`)
    if (runnable?.testFilename !== expectedTestFilename) errors.push(`${chapter.id}: runnableCode.testFilename must equal ${expectedTestFilename}`)
    if (runnable?.code !== await readFile(resolve(root, expectedFilename), 'utf8')) errors.push(`${chapter.id}: embedded lesson source drift`)
    if (runnable?.testCode !== await readFile(resolve(root, expectedTestFilename), 'utf8')) errors.push(`${chapter.id}: embedded lesson test drift`)
    const diff = record(content.sourceDiff)
    if (typeof diff?.patch !== 'string' || !diff.patch.startsWith('diff --git')) errors.push(`${chapter.id}: missing exact unified diff`)
    if (JSON.stringify(content).includes('完整源码见') || JSON.stringify(content).includes('该契约尚未显式建模')) {
      errors.push(`${chapter.id}: placeholder course content is forbidden`)
    }
    if (chapter.id !== 's01' && chapter.id !== 's02' && chapter.id !== 's12') {
      const numeric = Number(chapter.id.slice(1))
      const previousId = `s${String(numeric - 1).padStart(2, '0')}`
      const source = await readFile(resolve(root, expectedFilename), 'utf8')
      if (!source.includes(`../${previousId}-`)) errors.push(`${chapter.id}: lesson must import/export the previous cumulative chapter`)
      if (source.includes('packages/mini-dsh')) errors.push(`${chapter.id}: lesson must not import the final integrated mini-dsh package`)
    }
  }
  if (chapter.lesson) {
    const lessonDir = resolve(root, 'lessons', chapter.lesson)
    for (const file of ['README.md', 'code.ts', 'code.test.ts']) {
      if (!(await exists(resolve(lessonDir, file)))) errors.push(`${chapter.id}: missing lesson artifact ${chapter.lesson}/${file}`)
    }
    const readme = await readFile(resolve(lessonDir, 'README.md'), 'utf8')
    for (const heading of ['## 工程问题', '## 本章新增', '## 运行', '## 预期观察', '## 动手练习', '## 实现边界', '## 继续学习']) {
      if (!readme.includes(heading)) errors.push(`${chapter.id}: lesson README missing ${heading}`)
    }
  }
}

if (errors.length) {
  console.error(errors.map((error) => `ERROR ${error}`).join('\n'))
  process.exitCode = 1
} else {
  console.log(`PASS V1 contract: ${chapters.length} chapters, runnable lessons, evidence, and interview cards`)
}
