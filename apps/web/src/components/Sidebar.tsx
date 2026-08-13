import { BookOpenText, Check, CheckCircle, GithubLogo, MagnifyingGlass, SidebarSimple, X } from '@phosphor-icons/react'
import type { CourseData, FlatChapter, SearchMatch, ViewId } from '../types'

interface SidebarProps {
  course: CourseData
  chapters: FlatChapter[]
  matches: SearchMatch[]
  selectedSlug: string
  completed: Set<string>
  query: string
  open: boolean
  courseVersion: string
  whitepaperActive: boolean
  onQueryChange: (value: string) => void
  onClose: () => void
  onSelect: (slug: string, view?: ViewId) => void
}

export function Sidebar({ course, chapters, matches, selectedSlug, completed, query, open, courseVersion, whitepaperActive, onQueryChange, onClose, onSelect }: SidebarProps) {
  const matchById = new Map(matches.map((match) => [match.chapter.id, match]))

  return <>
    {open ? <button className="drawer-scrim" aria-label="关闭目录" onClick={onClose} /> : null}
    <aside id="course-sidebar" className={`sidebar ${open ? 'sidebar-open' : ''}`} aria-label="课程目录">
      <div className="sidebar-header">
        <a className="brand" href="#/" aria-label="课程首页">
          <span className="brand-mark">DS</span>
          <span><strong>Harness Lab</strong><small>从零构建课程</small></span>
        </a>
        <button className="icon-button sidebar-close" onClick={onClose} aria-label="关闭目录"><X size={19} /></button>
      </div>

      <label className="search-field">
        <MagnifyingGlass size={17} aria-hidden="true" />
        <span className="sr-only">全文搜索课程</span>
        <input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="全文搜索  /" type="search" data-course-search />
        {query ? <button type="button" onClick={() => onQueryChange('')} aria-label="清空搜索"><X size={15} /></button> : null}
      </label>

      <a className={whitepaperActive ? 'whitepaper-link active' : 'whitepaper-link'} href="#/whitepaper" onClick={onClose} aria-current={whitepaperActive ? 'page' : undefined}><BookOpenText size={17} aria-hidden="true" /><span><strong>源码白皮书</strong><small>653 行中文深度导读</small></span></a>

      <nav className="course-nav" aria-label="课程章节">
        {matches.length === 0 ? <div className="search-empty"><MagnifyingGlass size={24} /><p>正文、代码和题库中都没有匹配项</p><button type="button" onClick={() => onQueryChange('')}>清除搜索</button></div> :
          course.parts.map((part) => {
            const visible = part.chapters.filter((chapter) => matchById.has(chapter.id))
            if (!visible.length) return null
            return <section className="nav-part" key={part.id}>
              <h2>{part.title}</h2>
              <ol>{visible.map((chapter) => {
                const match = matchById.get(chapter.id)!
                const active = !whitepaperActive && chapter.slug === selectedSlug
                const isComplete = completed.has(chapter.id)
                return <li key={chapter.id}>
                  <button className={active ? 'chapter-link active' : 'chapter-link'} onClick={() => onSelect(chapter.slug, match.view)} aria-current={active ? 'page' : undefined}>
                    <span className="chapter-index">{chapter.id.slice(1)}</span>
                    <span className="chapter-link-copy"><span className="chapter-link-title">{chapter.title}</span>{query && match.snippet ? <small>{match.snippet}</small> : null}</span>
                    {isComplete ? <CheckCircle size={17} weight="fill" aria-label="已完成" /> : active ? <SidebarSimple size={16} /> : null}
                  </button>
                </li>
              })}</ol>
            </section>
          })}
      </nav>

      <footer className="sidebar-footer"><span><Check size={14} /> {completed.size}/{chapters.length} 已完成</span><a href="https://github.com/adongwanai/learn-deepseek-harness" target="_blank" rel="noreferrer"><GithubLogo size={14} />获取源码</a><span>课程 v{courseVersion}</span></footer>
    </aside>
  </>
}
