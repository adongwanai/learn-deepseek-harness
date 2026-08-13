import { describe, expect, it } from 'vitest'
import { completionPercent, createUnifiedDiff, flattenChapters, headingId, lessonSourcesFor, markdownHeadings, matchChapters, normalizeInterview, normalizeTrace, readRoute } from './course'
import type { ChapterContent, CourseData, InterviewQuestion } from '../types'

const course: CourseData = {
  title: 'Test',
  promise: 'Test',
  chapterContract: [],
  parts: [
    {
      id: 'part',
      title: 'Part 1 · Agent Spine',
      chapters: [{ id: 's02', slug: 'agent-loop', title: '最小 Agent Loop', artifact: 'runnable' }],
    },
  ],
}

describe('course helpers', () => {
  it('flattens and searches chapters with part context', () => {
    const chapters = flattenChapters(course)
    expect(chapters[0]).toMatchObject({ slug: 'agent-loop', partId: 'part', index: 0 })
    expect(matchChapters(chapters, 'spine')).toHaveLength(1)
    expect(matchChapters(chapters, '不存在')).toHaveLength(0)
  })

  it('parses valid routes and rejects unknown views', () => {
    expect(readRoute('#/chapter/agent-loop/code', 'fallback')).toEqual({
      slug: 'agent-loop',
      view: 'code',
    })
    expect(readRoute('#/chapter/agent-loop/unknown', 'fallback').view).toBe('learn')
  })

  it('calculates bounded course progress for the provided total', () => {
    expect(completionPercent(new Set(['s01', 's02']), 4)).toBe(50)
    expect(completionPercent(new Set(['s01', 's02']), 1)).toBe(100)
    expect(completionPercent(new Set(), 0)).toBe(0)
  })

  it('loads exact cumulative lesson sources and produces a line diff', () => {
    const sources = lessonSourcesFor({
      '../../../lessons/s02-agent-loop/code.ts': 'const loop = 1\n',
      '../../../lessons/s02-agent-loop/code.test.ts': 'expect(loop).toBe(1)\n',
    }, 's02-agent-loop')
    expect(sources?.implementation.source).toContain('const loop')
    const diff = createUnifiedDiff('s02/code.ts', 'const loop = 1\n', 's03/code.ts', 'const loop = 2\nconst tools = 1\n')
    expect(diff).toContain('-const loop = 1')
    expect(diff).toContain('+const tools = 1')
  })

  it('merges chapter and referenced interview questions without duplicate ids', () => {
    const content = {
      interview: {
        questionIds: ['cmp-q01', 'cmp-q02'],
        questions: [{ id: 'chapter-q01', question: '章节题' }, { id: 'cmp-q01', question: '本地改写' }],
      },
    } as ChapterContent
    const bank: InterviewQuestion[] = [
      { id: 'cmp-q01', question: '题库重复' },
      { id: 'cmp-q02', question: '题库题', followups: ['继续追问'] },
    ]
    const questions = normalizeInterview(content, bank)
    expect(questions.map((question) => question.id)).toEqual(['chapter-q01', 'cmp-q01', 'cmp-q02'])
    expect(questions[2]?.followUps).toEqual(['继续追问'])
  })

  it('normalizes comparison rows used by the S01 trace matrix', () => {
    const trace = normalizeTrace({ trace: { scenario: '同一任务', rows: [{ stage: '进入任务', deepseekHarness: 'Web', claudeCode: 'CLI', pi: 'TUI', certainty: 'official' }] } })
    expect(trace.scenario).toBe('同一任务')
    expect(trace.items).toEqual([])
    expect(trace.rows).toEqual([{ stage: '进入任务', deepseekHarness: 'Web', claudeCode: 'CLI', pi: 'TUI', certainty: 'official' }])
  })

  it('generates stable Chinese whitepaper heading anchors', () => {
    expect(headingId('4. Cordis：Everything is a Plugin')).toBe('4-cordis-everything-is-a-plugin')
    expect(markdownHeadings('## 摘要\n### 1.1 锁定版本\n#### 忽略')).toEqual([
      { depth: 2, text: '摘要', id: '摘要' },
      { depth: 3, text: '1.1 锁定版本', id: '1-1-锁定版本' },
    ])
  })
})
