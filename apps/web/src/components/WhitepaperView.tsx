import { ArrowSquareOut } from '@phosphor-icons/react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import whitepaper from '../../../../docs/whitepaper/deepseek-harness-whitepaper.zh-CN.md?raw'

const article = whitepaper.replace(/^# [^\n]+\n\n> [^\n]+\n/, '').trimStart()

export default function WhitepaperView() {
  return <main id="chapter-content" className="whitepaper-page" tabIndex={-1}>
    <header className="whitepaper-heading">
      <span>中文社区版 · 锁定 0.1.0-rc.5 / 47f9438</span>
      <h1>DeepSeek Harness 源码白皮书</h1>
      <p>从零实现 Agent Harness 的工程地图、源码导读与面试手册。</p>
      <a href="https://github.com/deepseek-ai/deepseek-harness/tree/47f943859bef60e4160492346772ded9b24f765a" target="_blank" rel="noreferrer">查看锁定官方源码 <ArrowSquareOut size={15} /></a>
    </header>
    <article className="whitepaper-body">
      <Markdown remarkPlugins={[remarkGfm]}>{article}</Markdown>
    </article>
  </main>
}
