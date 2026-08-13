import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle,
  Database,
  GraduationCap,
  List,
  Moon,
  Sun,
} from '@phosphor-icons/react'
import courseJson from '../../../content/course.json'
import versionJson from '../../../content/version.json'
import interviewJson from '../../../content/interview-comparison.json'
import { ChapterViews } from './components/ChapterViews'
import { EvidenceDrawer } from './components/EvidenceDrawer'
import { Sidebar } from './components/Sidebar'
import { VersionBar } from './components/VersionBar'
import { usePersistentState } from './hooks/usePersistentState'
import {
  chapterHref,
  completionPercent,
  contentForSlug,
  createUnifiedDiff,
  flattenChapters,
  lessonSourcesFor,
  readRoute,
  searchCourse,
  VIEW_IDS,
  VIEW_LABELS,
} from './lib/course'
import type { ChapterContent, CourseData, InterviewBank, VersionData } from './types'

const WhitepaperView = lazy(() => import('./components/WhitepaperView'))

const course = courseJson as CourseData
const version = versionJson as VersionData
const interviewBank = (interviewJson as InterviewBank).questions ?? []
const chapterModules = import.meta.glob('../../../content/chapters/{*.json,*/chapter.json}', { eager: true }) as Record<
  string,
  ChapterContent | { default: ChapterContent }
>
const chapters = flattenChapters(course)
const contentBySlug = new Map(chapters.map((chapter) => [chapter.slug, contentForSlug(chapterModules, chapter.slug)]).filter((entry): entry is [string, ChapterContent] => Boolean(entry[1])))
const lessonModules = import.meta.glob('../../../lessons/*/{code.ts,code.test.ts}', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>

function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement
}

export default function App() {
  const [route, setRoute] = useState(() => readRoute(window.location.hash, chapters[0]?.slug ?? ''))
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [evidenceOpen, setEvidenceOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [interviewMode, setInterviewMode] = usePersistentState('dsh-course-interview-mode', true)
  const [completedIds, setCompletedIds] = usePersistentState<string[]>('dsh-course-completed', [])
  const [theme, setTheme] = usePersistentState<'light' | 'dark'>('dsh-course-theme', 'light')
  const completed = useMemo(() => {
    const chapterIds = new Set(chapters.map((item) => item.id))
    return new Set(completedIds.filter((id) => chapterIds.has(id)))
  }, [completedIds])
  const selectedIndex = Math.max(0, chapters.findIndex((chapter) => chapter.slug === route.slug))
  const chapter = chapters[selectedIndex]
  const content = contentForSlug(chapterModules, chapter.slug)
  const lessonSources = lessonSourcesFor(lessonModules, chapter.lesson)
  const previous = chapters[selectedIndex - 1]
  const previousSources = lessonSourcesFor(lessonModules, previous?.lesson)
  const sourceDiff = lessonSources && previousSources
    ? createUnifiedDiff(previousSources.implementation.filename, previousSources.implementation.source, lessonSources.implementation.filename, lessonSources.implementation.source)
    : undefined
  const next = chapters[selectedIndex + 1]
  const percent = completionPercent(completed, chapters.length)
  const matches = useMemo(() => searchCourse(chapters, contentBySlug, interviewBank, query), [query])
  const whitepaperOpen = window.location.hash.startsWith('#/whitepaper')

  useEffect(() => {
    function onHashChange() {
      setRoute(readRoute(window.location.hash, chapters[0]?.slug ?? ''))
      if (!window.location.hash.startsWith('#/whitepaper?section=')) window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

  useEffect(() => {
    document.title = whitepaperOpen ? `DeepSeek Harness 源码白皮书 | ${course.title}` : `${chapter.title} | ${course.title}`
  }, [chapter.title, whitepaperOpen])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === '/' && !isTypingTarget(event.target)) {
        event.preventDefault()
        setDrawerOpen(true)
        window.setTimeout(() => document.querySelector<HTMLInputElement>('[data-course-search]')?.focus(), 0)
      }
      if (event.key === 'Escape') setDrawerOpen(false)
      if (event.key === 'Escape') setEvidenceOpen(false)
      if (!whitepaperOpen && event.key.toLocaleLowerCase() === 'e' && !isTypingTarget(event.target)) {
        event.preventDefault()
        setEvidenceOpen((current) => !current)
      }
      if (!isTypingTarget(event.target) && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        const currentView = VIEW_IDS.indexOf(route.view)
        const target = VIEW_IDS[currentView + (event.key === 'ArrowRight' ? 1 : -1)]
        if (target) window.location.hash = chapterHref(chapter.slug, target)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [chapter.slug, route.view, whitepaperOpen])

  function navigate(slug: string, view = route.view) {
    window.location.hash = chapterHref(slug, view)
    setDrawerOpen(false)
  }

  function toggleComplete() {
    setCompletedIds((current) =>
      current.includes(chapter.id)
        ? current.filter((id) => id !== chapter.id)
        : [...current, chapter.id],
    )
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#chapter-content">跳到正文</a>
      <Sidebar
        course={course}
        chapters={chapters}
        matches={matches}
        selectedSlug={chapter.slug}
        completed={completed}
        query={query}
        open={drawerOpen}
        courseVersion={version.courseVersion}
        whitepaperActive={whitepaperOpen}
        onQueryChange={setQuery}
        onClose={() => setDrawerOpen(false)}
        onSelect={(slug, view) => navigate(slug, view ?? route.view)}
      />
      <EvidenceDrawer content={content} open={evidenceOpen} onClose={() => setEvidenceOpen(false)} />

      <div className="workspace">
        <header className="workspace-header">
          <div className="mobile-brand">
            <button
              className="icon-button"
              onClick={() => setDrawerOpen(true)}
              aria-label="打开课程目录"
              aria-expanded={drawerOpen}
              aria-controls="course-sidebar"
            >
              <List size={21} aria-hidden="true" />
            </button>
            <strong>Harness Lab</strong>
          </div>
          <div className="progress-summary" aria-label={`课程进度 ${percent}%`}>
            <span>{completed.size} / {chapters.length} 章</span>
            <div className="progress-track" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div>
            <strong>{percent}%</strong>
          </div>
          <div className="header-actions">
            {!whitepaperOpen ? <button className="evidence-button" type="button" onClick={() => setEvidenceOpen(true)} aria-expanded={evidenceOpen}>
              <Database size={18} aria-hidden="true" /><span>源码证据</span><kbd>E</kbd>
            </button> : null}
            <button
              className="icon-button"
              type="button"
              aria-label={theme === 'light' ? '切换深色主题' : '切换浅色主题'}
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            >
              {theme === 'light' ? <Moon size={19} aria-hidden="true" /> : <Sun size={19} aria-hidden="true" />}
            </button>
            {!whitepaperOpen ? <button
              className={completed.has(chapter.id) ? 'complete-button complete' : 'complete-button'}
              type="button"
              onClick={toggleComplete}
            >
              {completed.has(chapter.id) ? <CheckCircle size={18} weight="fill" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}
              <span>{completed.has(chapter.id) ? '已完成' : '标记完成'}</span>
            </button> : null}
          </div>
        </header>

        <VersionBar version={version} />

        {whitepaperOpen ? <Suspense fallback={<main id="chapter-content" className="whitepaper-page" tabIndex={-1}><p className="chapter-summary">正在加载白皮书…</p></main>}><WhitepaperView /></Suspense> : <main id="chapter-content" className="chapter-page" tabIndex={-1}>
          <header className="chapter-heading">
            <div className="chapter-context">
              <span>{chapter.partTitle}</span>
              <span className={`artifact artifact-${chapter.artifact}`}>
                {chapter.artifact === 'runnable' ? '可运行产物' : chapter.artifact === 'capstone' ? '毕业项目' : chapter.artifact === 'comparison' ? '架构对比' : '基础概念'}
              </span>
              {content?.status ? <span>内容状态：{content.status}</span> : null}
            </div>
            <div className="chapter-title-row">
              <div>
                <span className="chapter-number">{chapter.id.toUpperCase()}</span>
                <h1>{chapter.title}</h1>
              </div>
              {route.view === 'interview' ? (
                <label className="interview-toggle">
                  <GraduationCap size={19} aria-hidden="true" />
                  <span>面试模式</span>
                  <input
                    type="checkbox"
                    checked={interviewMode}
                    onChange={(event) => setInterviewMode(event.target.checked)}
                  />
                  <span className="switch" aria-hidden="true" />
                </label>
              ) : null}
            </div>
          </header>

          <nav className="view-tabs" aria-label="章节视图">
            {VIEW_IDS.map((view) => (
              <a
                key={view}
                href={chapterHref(chapter.slug, view)}
                className={route.view === view ? 'active' : undefined}
                aria-current={route.view === view ? 'page' : undefined}
              >
                {VIEW_LABELS[view]}
              </a>
            ))}
          </nav>

          <div className="view-content">
            <ChapterViews chapter={chapter} content={content} view={route.view} interviewMode={interviewMode} interviewBank={interviewBank} lessonSources={lessonSources} sourceDiff={sourceDiff} />
          </div>

          <nav className="chapter-pagination" aria-label="章节翻页">
            {previous ? (
              <button type="button" onClick={() => navigate(previous.slug)}>
                <ArrowLeft size={18} aria-hidden="true" />
                <span><small>上一章</small><strong>{previous.title}</strong></span>
              </button>
            ) : <span />}
            {next ? (
              <button type="button" onClick={() => navigate(next.slug)}>
                <span><small>下一章</small><strong>{next.title}</strong></span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            ) : <span />}
          </nav>
        </main>}
      </div>
    </div>
  )
}
