import { ArrowSquareOut, GithubLogo, GitCommit, SealCheck, Warning } from '@phosphor-icons/react'
import type { VersionData } from '../types'

interface VersionBarProps {
  version: VersionData
}

function shortCommit(commit: string) {
  return commit.slice(0, 8)
}

export function VersionBar({ version }: VersionBarProps) {
  return (
    <aside className="version-bar" aria-label="版本与证据">
      <div className="version-status">
        <SealCheck aria-hidden="true" size={16} weight="fill" />
        <span>证据基线</span>
      </div>
      <a
        href={`${version.deepseekHarness.repository}/tree/${version.deepseekHarness.commit}`}
        target="_blank"
        rel="noreferrer"
      >
        <strong>DeepSeek Harness {version.deepseekHarness.version}</strong>
        <GitCommit aria-hidden="true" size={15} />
        <code>{shortCommit(version.deepseekHarness.commit)}</code>
        <ArrowSquareOut aria-hidden="true" size={14} />
      </a>
      {version.deepseekHarness.status === 'developer-preview' ? <span className="preview-warning"><Warning aria-hidden="true" size={15} weight="fill" /><span>开发者预览<span className="preview-warning-detail">，接口可能变化</span></span></span> : null}
      <span className="version-divider" aria-hidden="true" />
      <span className="verified-at">核验于 {version.verifiedAt}</span>
      <span className="version-spacer" />
      <a href="https://github.com/adongwanai/learn-deepseek-harness" target="_blank" rel="noreferrer">
        <GithubLogo aria-hidden="true" size={14} />
        获取课程源码
        <ArrowSquareOut aria-hidden="true" size={14} />
      </a>
      <a href={version.benchmark.repository} target="_blank" rel="noreferrer">
        对标 learn-claude-code
        <ArrowSquareOut aria-hidden="true" size={14} />
      </a>
    </aside>
  )
}
