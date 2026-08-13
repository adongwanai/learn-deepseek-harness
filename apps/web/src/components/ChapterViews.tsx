import { useEffect, useMemo, useState } from 'react'
import { ArrowCounterClockwise, ArrowSquareOut, BookOpenText, CaretDown, Check, CheckCircle, ClipboardText, Code, GitDiff, Path, Question, Wrench } from '@phosphor-icons/react'
import agentTurnDiagram from '../../../../diagram/agent-turn/agent-turn.svg?url'
import architectureDiagram from '../../../../diagram/course-runtime-architecture/learn-dsh-architecture.svg?url'
import learningPathDiagram from '../../../../diagram/learning-path/learning-path.svg?url'
import permissionSandboxDiagram from '../../../../diagram/permission-sandbox/permission-sandbox.svg?url'
import { usePersistentState } from '../hooks/usePersistentState'
import { chapterSummary, normalizeCode, normalizeDiff, normalizeEvidence, normalizeInterview, normalizeLab, normalizeTrace, VIEW_LABELS } from '../lib/course'
import type { ChapterContent, FlatChapter, InterviewQuestion, LessonSources, ViewId } from '../types'

const VIEW_ICONS = { learn: BookOpenText, trace: Path, code: Code, diff: GitDiff, lab: Wrench, interview: Question } satisfies Record<ViewId, typeof BookOpenText>

interface ChapterViewsProps { chapter: FlatChapter; content?: ChapterContent; view: ViewId; interviewMode: boolean; interviewBank: InterviewQuestion[]; lessonSources?: LessonSources; sourceDiff?: string }

const CHAPTER_DIAGRAMS: Partial<Record<string, { src: string; title: string; alt: string; width: number; height: number }>> = {
  s01: { src: learningPathDiagram, title: '十二章学习路径', alt: '从架构定位到可执行脊柱、可恢复会话、执行安全，再到官方毕业项目的五阶段课程路径', width: 1200, height: 680 },
  s05: { src: agentTurnDiagram, title: 'Turn、Step 与工具往返', alt: '一个 Turn 内两次模型 Step、一次工具调用以及 Session Log 写入的时序图', width: 1120, height: 690 },
  s10: { src: permissionSandboxDiagram, title: 'Permission 与 Sandbox 的责任边界', alt: '工具调用先经过权限策略，再进入沙箱后受限执行；拒绝时不执行', width: 1120, height: 650 },
  s12: { src: architectureDiagram, title: '课程实现与官方运行时边界', alt: '十二章累计课程、Mini DSH 教学实现和锁定官方 DeepSeek Harness Workbench 的整体架构', width: 1200, height: 760 },
}

function EmptyView({ view, chapter, missingFixture = false }: { view: ViewId; chapter: FlatChapter; missingFixture?: boolean }) {
  const Icon = VIEW_ICONS[view]
  const descriptions: Record<ViewId, string> = {
    learn: '本章正文正在根据官方源码与论文证据编写。', trace: '真实执行轨迹尚未录入。后续会展示消息、工具调用与状态变化。',
    code: '可运行示例尚未合入。本页不会使用伪代码替代课程产物。', diff: '增量代码尚未合入。完成后这里会展示相对上一章的精确差异。',
    lab: '实验任务与验收命令尚在校验。', interview: '面试问题、参考答案与追问评分标准尚在审查。',
  }
  return <div className="empty-view" role="status"><span className="empty-icon"><Icon size={27} /></span><div><h3>{missingFixture ? '章节 fixture 尚未就绪' : `${VIEW_LABELS[view]} 正在建设`}</h3><p>{missingFixture ? '课程清单已包含本章，但对应 chapter.json 尚未提供。其他章节仍可正常学习。' : descriptions[view]}</p><small>{chapter.id.toUpperCase()} · {chapter.title}</small></div></div>
}

function renderText(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(renderText)
  if (value && typeof value === 'object') return Object.entries(value as Record<string, unknown>).filter(([key]) => key !== 'claimIds').flatMap(([, child]) => renderText(child))
  return []
}

function misconceptionItems(content: ChapterContent): Array<{ wrong: string; correction: string }> {
  const items = content.misconceptions?.items
  if (!Array.isArray(items)) return []
  return items.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const { wrong, correction } = item as Record<string, unknown>
    return typeof wrong === 'string' && typeof correction === 'string' ? [{ wrong, correction }] : []
  })
}

function LearnView({ content, chapter }: { content: ChapterContent; chapter: FlatChapter }) {
  const structured: Array<{ title: string; body: unknown }> = []
  if (content.mentalModel) structured.push({ title: '心智模型', body: content.mentalModel })
  if (content.problem) structured.push({ title: '本章问题', body: content.problem })
  if (content.mechanism) structured.push({ title: '核心机制', body: content.mechanism })
  if (content.tradeoffs) structured.push({ title: '取舍', body: content.tradeoffs })
  const misconceptions = misconceptionItems(content)
  const summary = chapterSummary(content)
  const diagram = CHAPTER_DIAGRAMS[chapter.id]
  if (!summary && !structured.length && !content.learn?.length) return null
  return <div className="reading-column">
    {summary ? <p className="chapter-summary">{summary}</p> : null}
    {diagram ? <figure className="course-architecture"><div><img src={diagram.src} alt={diagram.alt} width={diagram.width} height={diagram.height} loading={chapter.id === 's01' ? 'eager' : 'lazy'} fetchPriority={chapter.id === 's01' ? 'high' : 'auto'} /></div><figcaption><span>{diagram.title}</span><a href={diagram.src} target="_blank" rel="noreferrer">查看原图 <ArrowSquareOut size={14} /></a></figcaption></figure> : null}
    {content.meta?.learningOutcomes?.length ? <section className="outcomes"><h2>完成后你能</h2><ul>{content.meta.learningOutcomes.map((item) => <li key={item}><Check size={15} />{item}</li>)}</ul></section> : null}
    {content.learn?.map((section) => <section className="prose-section" key={section.title}><h2>{section.title}</h2><p>{section.body}</p></section>)}
    {structured.map((section) => <section className="prose-section" key={section.title}><h2>{section.title}</h2>{renderText(section.body).map((line, index) => <p key={`${line}-${index}`}>{line}</p>)}</section>)}
    {misconceptions.length ? <section className="misconceptions"><h2>常见误区</h2><ul>{misconceptions.map((item) => <li key={item.wrong}><p><strong>错误说法</strong><span>{item.wrong}</span></p><p><strong>正确理解</strong><span>{item.correction}</span></p></li>)}</ul></section> : null}
    {content.courseResources?.length ? <section className="evidence-list"><h2>课程运行手册</h2>{content.courseResources.map((resource) => <a key={resource.url} href={resource.url} target="_blank" rel="noreferrer"><span><strong>{resource.label}</strong>{resource.note ? <small>{resource.note}</small> : null}</span><ArrowSquareOut size={17} /></a>)}</section> : null}
    {normalizeEvidence(content).length ? <section className="evidence-list"><h2>官方证据</h2>{normalizeEvidence(content).slice(0, 5).map((source) => <a key={`${source.url}-${source.label}`} href={source.url} target="_blank" rel="noreferrer"><span><strong>{source.tier ? `[${source.tier}] ` : ''}{source.label}</strong>{source.path ? <small>{source.path}</small> : source.note ? <small>{source.note}</small> : null}</span><ArrowSquareOut size={17} /></a>)}</section> : null}
  </div>
}

function TraceView({ content }: { content: ChapterContent }) {
  const trace = normalizeTrace(content)
  if (!trace.items.length && !trace.rows.length) return null
  return <div className="trace-view">
    {trace.scenario ? <p className="view-intro"><strong>场景：</strong>{trace.scenario}</p> : null}
    {trace.rows.length ? <div className="trace-comparison-scroll" tabIndex={0}>
      <table className="trace-comparison" aria-label="DeepSeek Harness、Claude Code 与 Pi 轨迹对比">
        <thead><tr><th scope="col">阶段</th><th scope="col">DeepSeek Harness</th><th scope="col">Claude Code</th><th scope="col">Pi</th></tr></thead>
        <tbody>{trace.rows.map((row) => <tr key={row.stage}><th scope="row"><strong>{row.stage}</strong>{row.certainty ? <small>{row.certainty}</small> : null}</th><td>{row.deepseekHarness}</td><td>{row.claudeCode}</td><td>{row.pi}</td></tr>)}</tbody>
      </table>
    </div> : <ol className="trace-list">{trace.items.map((item, index) => <li key={`${item.actor}-${index}`}><span className="trace-index">{String(index + 1).padStart(2, '0')}</span><article><span className="trace-actor">{item.actor}</span><h2>{item.title}</h2><p>{item.detail}</p>{item.payload ? <pre><code>{item.payload}</code></pre> : null}</article></li>)}</ol>}
    {trace.guide ? <p className="trace-guide">{trace.guide}</p> : null}
  </div>
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1400) }
  return <button className="copy-button" type="button" onClick={copy} aria-label="复制代码">{copied ? <Check size={16} /> : <ClipboardText size={16} />}<span>{copied ? '已复制' : '复制'}</span></button>
}

function CodeView({ content, lessonSources }: { content: ChapterContent; lessonSources?: LessonSources }) {
  const generated = normalizeCode(content)[0]
  const samples = lessonSources ? [
    {
      ...lessonSources.implementation,
      purpose: generated?.purpose ?? lessonSources.implementation.purpose,
      run: generated?.run,
      expected: generated?.expected,
      boundary: generated?.boundary,
    },
    lessonSources.tests,
  ] : normalizeCode(content)
  if (!samples.length) return null
  return <div className="code-list">{samples.map((sample) => <section key={sample.filename}>{sample.purpose ? <p className="view-intro">{sample.purpose}</p> : null}<div className="code-block"><header><code>{sample.filename}</code><CopyButton text={sample.source} /></header><pre><code>{sample.source}</code></pre></div>{sample.run?.length || sample.expected?.length ? <div className="command-grid">{sample.run?.length ? <div><span>运行</span><code>{sample.run.join('\n')}</code></div> : null}{sample.expected?.length ? <div><span>预期</span><code>{sample.expected.join('\n')}</code></div> : null}</div> : null}{sample.boundary ? <p className="boundary-note">边界：{sample.boundary}</p> : null}</section>)}</div>
}

function DiffView({ content, sourceDiff }: { content: ChapterContent; sourceDiff?: string }) {
  if (sourceDiff) return <section className="code-block diff-block"><header><code>相对上一章的真实源码差异</code><CopyButton text={sourceDiff} /></header><pre><code>{sourceDiff}</code></pre></section>
  const diff = normalizeDiff(content)
  if (!diff) return null
  if (content.diff) return <section className="code-block diff-block"><header><code>相对上一章</code><CopyButton text={content.diff} /></header><pre><code>{content.diff}</code></pre></section>
  if (diff.changes.length === 1 && diff.changes[0].before === '' && diff.changes[0].after.startsWith('diff --git')) {
    const patch = diff.changes[0].after
    return <div className="diff-view">{diff.from || diff.to ? <header><span>{diff.from ?? '上一章'}</span><strong>→</strong><span>{diff.to ?? '本章'}</span></header> : null}<section className="code-block diff-block"><header><code>精确 unified diff</code><CopyButton text={patch} /></header><pre><code>{patch}</code></pre></section>{diff.note ? <p className="boundary-note">{diff.note}</p> : null}</div>
  }
  return <div className="diff-view">{diff.from || diff.to ? <header><span>{diff.from ?? '上一章'}</span><strong>→</strong><span>{diff.to ?? '本章'}</span></header> : null}<ol>{diff.changes.map((change, index) => <li key={index}><div><span>Before</span><code>{change.before || '无'}</code></div><div><span>After</span><code>{change.after}</code></div></li>)}</ol>{diff.note ? <p className="boundary-note">{diff.note}</p> : null}</div>
}

function LabView({ chapter, content }: { chapter: FlatChapter; content: ChapterContent }) {
  const lab = normalizeLab(content)
  const [checked, setChecked] = usePersistentState<number[]>(`dsh-lab-${chapter.id}`, [])
  if (!lab) return null
  const total = lab.tasks.length + (lab.verify?.length ?? 0)
  function toggle(index: number) { setChecked((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index]) }
  return <div className="lab-view"><section className="lab-goal"><Wrench size={22} /><div><span>实验目标 · {checked.length}/{total}</span><h2>{lab.goal}</h2></div></section><ol>{lab.tasks.map((task, index) => <li key={task}><button className={checked.includes(index) ? 'lab-check checked' : 'lab-check'} onClick={() => toggle(index)} aria-label={`${checked.includes(index) ? '取消' : '完成'}步骤 ${index + 1}`}>{checked.includes(index) ? <Check size={16} /> : index + 1}</button><p>{task}</p></li>)}</ol>{lab.verify?.length ? <section className="verify-box"><h3><CheckCircle size={19} /> 验收</h3><ul>{lab.verify.map((item, offset) => { const index = lab.tasks.length + offset; return <li key={item}><label><input type="checkbox" checked={checked.includes(index)} onChange={() => toggle(index)} /><span>{item}</span></label></li> })}</ul></section> : null}{lab.stretch ? <p className="stretch-task"><strong>进阶：</strong>{lab.stretch}</p> : null}</div>
}

function InterviewView({ chapter, content, interviewMode, bank }: { chapter: FlatChapter; content: ChapterContent; interviewMode: boolean; bank: InterviewQuestion[] }) {
  const questions = normalizeInterview(content, bank)
  const [revealed, setRevealed] = useState<Set<number>>(new Set())
  const [notes, setNotes] = usePersistentState<Record<string, string>>('dsh-interview-notes', {})
  const [scores, setScores] = usePersistentState<Record<string, number>>('dsh-interview-scores', {})
  useEffect(() => setRevealed(new Set()), [chapter.id])
  if (!questions.length) return null
  const questionKeys = new Set(questions.map((question, index) => question.id ?? `${chapter.id}-${index}`))
  function resetPractice() {
    setNotes((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !questionKeys.has(key))))
    setScores((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !questionKeys.has(key))))
    setRevealed(new Set())
  }
  return <div className="interview-list">{questions.map((item, index) => {
    const key = item.id ?? `${chapter.id}-${index}`
    const show = !interviewMode || revealed.has(index)
    return <article className="interview-item" key={key}><div className="question-row"><span>{item.level ?? `Q${index + 1}`}</span><h2>{item.question}</h2></div>{interviewMode ? <label className="practice-field"><span>你的回答</span><textarea value={notes[key] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [key]: event.target.value }))} rows={4} placeholder="先写机制、边界与证据，再查看参考答案" /></label> : null}{show ? <div className="answer">{item.shortAnswer ? <p><strong>短答：</strong>{item.shortAnswer}</p> : null}{item.longAnswer ? <div><strong>展开：</strong>{Array.isArray(item.longAnswer) ? <ul>{item.longAnswer.map((line) => <li key={line}>{line}</li>)}</ul> : <p>{item.longAnswer}</p>}</div> : null}{item.rubric ? <div className="rubric"><h3>评分标准</h3>{Object.entries(item.rubric).map(([level, text]) => <p key={level}><strong>{level}</strong>{text}</p>)}</div> : null}{item.followUps?.length ? <><h3>追问</h3><ul>{item.followUps.map((question) => <li key={question}>{question}</li>)}</ul></> : null}<div className="self-score" aria-label="自评分"><span>自评</span>{[1, 2, 3, 4, 5].map((score) => <button type="button" className={scores[key] === score ? 'active' : ''} key={score} onClick={() => setScores((current) => ({ ...current, [key]: score }))}>{score}</button>)}</div></div> : <button type="button" className="reveal-button" onClick={() => setRevealed((current) => new Set(current).add(index))}>显示参考答案 <CaretDown size={15} /></button>}</article>
  })}<button type="button" className="reset-practice" onClick={resetPractice}><ArrowCounterClockwise size={15} />重置本章练习</button></div>
}

export function ChapterViews({ chapter, content, view, interviewMode, interviewBank, lessonSources, sourceDiff }: ChapterViewsProps) {
  if (!content) return <EmptyView view={view} chapter={chapter} missingFixture />
  let rendered = null
  if (view === 'learn') rendered = <LearnView content={content} chapter={chapter} />
  if (view === 'trace') rendered = <TraceView content={content} />
  if (view === 'code') rendered = <CodeView content={content} lessonSources={lessonSources} />
  if (view === 'diff') rendered = <DiffView content={content} sourceDiff={sourceDiff} />
  if (view === 'lab') rendered = <LabView chapter={chapter} content={content} />
  if (view === 'interview') rendered = <InterviewView chapter={chapter} content={content} interviewMode={interviewMode} bank={interviewBank} />
  return rendered ?? <EmptyView view={view} chapter={chapter} />
}
