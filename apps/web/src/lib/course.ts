import type {
  ChapterContent,
  Claim,
  CodeSample,
  CourseData,
  EvidenceSource,
  FlatChapter,
  InterviewQuestion,
  LessonSources,
  LabContent,
  SearchMatch,
  TraceItem,
  TraceComparisonRow,
  ViewId,
} from '../types'

export const VIEW_IDS: ViewId[] = ['learn', 'trace', 'code', 'diff', 'lab', 'interview']

export const VIEW_LABELS: Record<ViewId, string> = {
  learn: 'Learn', trace: 'Trace', code: 'Code', diff: 'Diff', lab: 'Lab', interview: 'Interview',
}

export function flattenChapters(course: CourseData): FlatChapter[] {
  let index = 0
  return course.parts.flatMap((part) => part.chapters.map((chapter) => ({
    ...chapter, partId: part.id, partTitle: part.title, index: index++,
  })))
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export function chapterSummary(content?: ChapterContent): string | undefined {
  return content?.summary ?? content?.meta?.summary
}

export function normalizeTrace(content: ChapterContent): { scenario?: string; guide?: string; items: TraceItem[]; rows: TraceComparisonRow[] } {
  if (Array.isArray(content.trace)) return { items: content.trace, rows: [] }
  const trace = asRecord(content.trace)
  const events = Array.isArray(trace?.events) ? trace.events : []
  const rows = Array.isArray(trace?.rows) ? trace.rows.flatMap((row) => {
    const item = asRecord(row)
    if (!item || typeof item.stage !== 'string') return []
    return [{
      stage: item.stage,
      deepseekHarness: String(item.deepseekHarness ?? ''),
      claudeCode: String(item.claudeCode ?? ''),
      pi: String(item.pi ?? ''),
      certainty: typeof item.certainty === 'string' ? item.certainty : undefined,
    }]
  }) : []
  return {
    scenario: typeof trace?.scenario === 'string' ? trace.scenario : undefined,
    guide: typeof trace?.readingGuide === 'string' ? trace.readingGuide : undefined,
    items: events.flatMap((event) => {
      const item = asRecord(event)
      if (!item) return []
      return [{
        actor: String(item.owner ?? item.actor ?? 'runtime'),
        title: String(item.event ?? item.title ?? 'event'),
        detail: String(item.stateChange ?? item.detail ?? ''),
        payload: typeof item.payload === 'string' ? item.payload : undefined,
      }]
    }),
    rows,
  }
}

export function headingId(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('zh-CN')
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}

export function markdownHeadings(markdown: string): Array<{ depth: 2 | 3; text: string; id: string }> {
  return markdown.split('\n').flatMap((line) => {
    const match = line.match(/^(##|###)(?!#)\s+(.+?)\s*#*$/)
    if (!match) return []
    const text = match[2].replace(/[`*_~]/g, '').trim()
    return [{ depth: match[1].length as 2 | 3, text, id: headingId(text) }]
  })
}

export function normalizeCode(content: ChapterContent): CodeSample[] {
  if (content.code?.length) return content.code
  const code = asRecord(content.runnableCode)
  if (!code) return []
  const source = Array.isArray(code.code) ? strings(code.code).join('\n') : typeof code.code === 'string' ? code.code : ''
  if (!source) return []
  return [{
    filename: typeof code.filename === 'string' ? code.filename : 'example.ts',
    language: typeof code.language === 'string' ? code.language : undefined,
    source,
    purpose: typeof code.purpose === 'string' ? code.purpose : undefined,
    run: strings(code.run), expected: strings(code.expected),
    boundary: typeof code.boundary === 'string' ? code.boundary : undefined,
  }]
}

export function normalizeDiff(content: ChapterContent): { from?: string; to?: string; note?: string; changes: Array<{ before: string; after: string }> } | undefined {
  if (content.diff) return { changes: [{ before: '', after: content.diff }] }
  const diff = asRecord(content.sourceDiff)
  if (!diff) return undefined
  if (typeof diff.patch === 'string') return {
    from: typeof diff.from === 'string' ? diff.from : undefined,
    to: typeof diff.to === 'string' ? diff.to : undefined,
    note: typeof diff.note === 'string' ? diff.note : undefined,
    changes: [{ before: '', after: diff.patch }],
  }
  const changes = Array.isArray(diff.changes) ? diff.changes.flatMap((change) => {
    const item = asRecord(change)
    return item ? [{ before: String(item.before ?? ''), after: String(item.after ?? '') }] : []
  }) : []
  return {
    from: typeof diff.from === 'string' ? diff.from : undefined,
    to: typeof diff.to === 'string' ? diff.to : undefined,
    note: typeof diff.note === 'string' ? diff.note : undefined,
    changes,
  }
}

export function normalizeLab(content: ChapterContent): LabContent | undefined {
  const lab = asRecord(content.lab)
  if (!lab) return undefined
  const tasks = strings(lab.tasks)
  if (!tasks.length) return undefined
  return {
    goal: String(lab.goal ?? lab.title ?? '完成本章实验'),
    tasks,
    verify: strings(lab.verify).length ? strings(lab.verify) : strings(lab.acceptance),
    stretch: typeof lab.stretch === 'string' ? lab.stretch : undefined,
  }
}

export function normalizeEvidence(content?: ChapterContent): EvidenceSource[] {
  if (!content) return []
  const official = Array.isArray(content.officialEvidence)
    ? content.officialEvidence
    : content.officialEvidence?.evidence ?? []
  const claims = content.claims?.flatMap((claim) => claim.evidence ?? []) ?? []
  const seen = new Set<string>()
  return [...official, ...claims].filter((source) => {
    const key = `${source.url}|${source.label}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function normalizeClaims(content?: ChapterContent): Claim[] {
  return content?.claims ?? []
}

export function normalizeInterview(content: ChapterContent, bank: InterviewQuestion[]): InterviewQuestion[] {
  if (Array.isArray(content.interview)) return content.interview.map(normalizeInterviewQuestion)
  const interview = asRecord(content.interview)
  const ids = new Set(strings(interview?.questionIds))
  const local = Array.isArray(interview?.questions) ? interview.questions as InterviewQuestion[] : []
  const referenced = ids.size ? bank.filter((question) => question.id && ids.has(question.id)) : []
  const seen = new Set<string>()
  return [...local, ...referenced].flatMap((question, index) => {
    const normalized = normalizeInterviewQuestion(question)
    const key = normalized.id ?? `${normalized.question}|${index}`
    if (seen.has(key)) return []
    seen.add(key)
    return [normalized]
  })
}

function normalizeInterviewQuestion(question: InterviewQuestion): InterviewQuestion {
  return {
    ...question,
    followUps: question.followUps ?? question.followups,
  }
}

function searchable(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(searchable).join(' ')
  const record = asRecord(value)
  return record ? Object.values(record).map(searchable).join(' ') : ''
}

function snippetFor(text: string, query: string): string | undefined {
  const compact = text.replace(/\s+/g, ' ').trim()
  const index = compact.toLocaleLowerCase('zh-CN').indexOf(query)
  if (index < 0) return undefined
  const start = Math.max(0, index - 28)
  const end = Math.min(compact.length, index + query.length + 52)
  return `${start ? '…' : ''}${compact.slice(start, end)}${end < compact.length ? '…' : ''}`
}

export function searchCourse(
  chapters: FlatChapter[], contents: Map<string, ChapterContent>, bank: InterviewQuestion[], query: string,
): SearchMatch[] {
  const needle = query.trim().toLocaleLowerCase('zh-CN')
  if (!needle) return chapters.map((chapter) => ({ chapter, view: 'learn' }))
  const results: SearchMatch[] = []
  for (const chapter of chapters) {
    const content = contents.get(chapter.slug)
    const base = [chapter.id, chapter.slug, chapter.title, chapter.partTitle].join(' ')
    const candidates: Array<[ViewId, string]> = [
      ['learn', `${base} ${searchable(content?.meta)} ${searchable(content?.mentalModel)} ${searchable(content?.problem)} ${searchable(content?.mechanism)} ${searchable(content?.learn)} ${searchable(content?.tradeoffs)} ${searchable(content?.misconceptions)} ${searchable(content?.courseResources)}`],
      ['trace', searchable(content?.trace)],
      ['code', `${searchable(content?.code)} ${searchable(content?.runnableCode)}`],
      ['diff', `${searchable(content?.diff)} ${searchable(content?.sourceDiff)}`],
      ['lab', searchable(content?.lab)],
      ['interview', searchable(content ? normalizeInterview(content, bank) : [])],
    ]
    const matched = candidates.find(([, text]) => text.toLocaleLowerCase('zh-CN').includes(needle))
    if (matched) results.push({ chapter, view: matched[0], snippet: snippetFor(matched[1], needle) })
  }
  return results
}

export function matchChapters(chapters: FlatChapter[], query: string): FlatChapter[] {
  const needle = query.trim().toLocaleLowerCase('zh-CN')
  if (!needle) return chapters
  return chapters.filter((chapter) => [chapter.id, chapter.slug, chapter.title, chapter.partTitle]
    .join(' ').toLocaleLowerCase('zh-CN').includes(needle))
}

export function readRoute(hash: string, fallbackSlug: string): { slug: string; view: ViewId } {
  const match = hash.match(/^#\/chapter\/([^/]+)(?:\/([^/?]+))?/)
  const view = match?.[2]
  return { slug: match?.[1] || fallbackSlug, view: VIEW_IDS.includes(view as ViewId) ? view as ViewId : 'learn' }
}

export function chapterHref(slug: string, view: ViewId): string { return `#/chapter/${slug}/${view}` }

export function contentForSlug(modules: Record<string, unknown>, slug: string): ChapterContent | undefined {
  const entry = Object.entries(modules).find(([path, raw]) => {
    if (path.endsWith(`/${slug}.json`) || path.endsWith(`/${slug}/chapter.json`)) return true
    const value = raw as ChapterContent | { default: ChapterContent }
    const content = 'default' in value ? value.default : value
    return content.slug === slug || content.meta?.slug === slug
  })
  if (!entry) return undefined
  const value = entry[1] as ChapterContent | { default: ChapterContent }
  return 'default' in value ? value.default : value
}

export function completionPercent(completed: Set<string>, total: number): number {
  return total === 0 ? 0 : Math.min(100, Math.round((completed.size / total) * 100))
}

export function lessonSourcesFor(
  modules: Record<string, string>,
  lesson?: string,
): LessonSources | undefined {
  if (!lesson) return undefined
  const implementationPath = Object.keys(modules).find((path) => path.endsWith(`/lessons/${lesson}/code.ts`))
  const testPath = Object.keys(modules).find((path) => path.endsWith(`/lessons/${lesson}/code.test.ts`))
  if (!implementationPath || !testPath) return undefined
  return {
    implementation: {
      filename: `lessons/${lesson}/code.ts`, language: 'typescript', source: modules[implementationPath],
      purpose: '本章可运行的累计实现。顶部 export 连接上一章，本文件只增加当前机制。',
    },
    tests: {
      filename: `lessons/${lesson}/code.test.ts`, language: 'typescript', source: modules[testPath],
      purpose: '本章行为契约。修改实现前先运行它，确保边界可以被机器验证。',
    },
  }
}

export function createUnifiedDiff(fromName: string, from: string, toName: string, to: string): string {
  const left = from.replace(/\n$/, '').split('\n')
  const right = to.replace(/\n$/, '').split('\n')
  const lengths = Array.from({ length: left.length + 1 }, () => new Uint32Array(right.length + 1))
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      lengths[i][j] = left[i] === right[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1])
    }
  }
  const body: string[] = []
  let i = 0
  let j = 0
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      body.push(` ${left[i]}`); i += 1; j += 1
    } else if (j < right.length && (i === left.length || lengths[i][j + 1] >= lengths[i + 1][j])) {
      body.push(`+${right[j]}`); j += 1
    } else {
      body.push(`-${left[i]}`); i += 1
    }
  }
  return [`--- ${fromName}`, `+++ ${toName}`, '@@ cumulative lesson @@', ...body].join('\n')
}
