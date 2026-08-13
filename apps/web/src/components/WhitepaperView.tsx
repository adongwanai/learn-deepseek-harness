import { useEffect, type ReactNode } from 'react'
import { ArrowSquareOut, ListBullets } from '@phosphor-icons/react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import whitepaper from '../../../../docs/whitepaper/deepseek-harness-whitepaper.zh-CN.md?raw'
import { headingId, markdownHeadings } from '../lib/course'

const article = whitepaper.replace(/^# [^\n]+\n\n> [^\n]+\n/, '').trimStart()
const headings = markdownHeadings(article)
const sections = headings.filter((heading) => heading.depth === 2)

function nodeText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join('')
  if (node && typeof node === 'object' && 'props' in node) return nodeText((node.props as { children?: ReactNode }).children)
  return ''
}

export default function WhitepaperView() {
  useEffect(() => {
    function scrollToSection() {
      const section = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('section')
      if (!section) return
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        const heading = document.getElementById(section)
        if (heading) window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - 76, behavior: 'instant' })
      }))
    }
    scrollToSection()
    window.addEventListener('hashchange', scrollToSection)
    return () => window.removeEventListener('hashchange', scrollToSection)
  }, [])

  return <main id="chapter-content" className="whitepaper-page" tabIndex={-1}>
    <header className="whitepaper-heading">
      <span>中文社区版 · 锁定 0.1.0-rc.5 / 47f9438</span>
      <h1>DeepSeek Harness 源码白皮书</h1>
      <p>从零实现 Agent Harness 的工程地图、源码导读与面试手册。</p>
      <a href="https://github.com/deepseek-ai/deepseek-harness/tree/47f943859bef60e4160492346772ded9b24f765a" target="_blank" rel="noreferrer">查看锁定官方源码 <ArrowSquareOut size={15} /></a>
    </header>
    <nav className="whitepaper-toc" aria-label="白皮书目录">
      <header><ListBullets size={18} aria-hidden="true" /><strong>白皮书目录</strong><span>{sections.length} 节</span></header>
      <ol>{sections.map((heading) => <li key={heading.id}><a href={`#/whitepaper?section=${heading.id}`}>{heading.text}</a></li>)}</ol>
    </nav>
    <article className="whitepaper-body">
      <Markdown remarkPlugins={[remarkGfm]} components={{
        h2: ({ children }) => <h2 id={headingId(nodeText(children))}>{children}</h2>,
        h3: ({ children }) => <h3 id={headingId(nodeText(children))}>{children}</h3>,
      }}>{article}</Markdown>
    </article>
  </main>
}
