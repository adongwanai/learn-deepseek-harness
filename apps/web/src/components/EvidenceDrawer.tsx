import { ArrowSquareOut, FileCode, GitCommit, X } from '@phosphor-icons/react'
import { normalizeClaims, normalizeEvidence } from '../lib/course'
import type { ChapterContent } from '../types'

export function EvidenceDrawer({ content, open, onClose }: { content?: ChapterContent; open: boolean; onClose: () => void }) {
  const sources = normalizeEvidence(content)
  const claims = normalizeClaims(content)
  return <>
    {open ? <button className="evidence-scrim" aria-label="关闭源码证据" onClick={onClose} /> : null}
    <aside className={`evidence-drawer ${open ? 'evidence-drawer-open' : ''}`} aria-label="源码证据" aria-hidden={!open}>
      <header><div><strong>源码证据</strong><span>{claims.length} 条结论 · {sources.length} 个来源</span></div><button className="icon-button" onClick={onClose} aria-label="关闭源码证据"><X size={19} /></button></header>
      <div className="evidence-drawer-body">
        {claims.length ? <section className="claim-list"><h2>本章结论</h2>{claims.map((claim) => <article key={claim.id} id={`claim-${claim.id}`}><div><code>{claim.id}</code>{claim.currentOrInference ? <span>{claim.currentOrInference}</span> : null}</div><p>{claim.statement}</p>{claim.boundary ? <small>边界：{claim.boundary}</small> : null}</article>)}</section> : null}
        <section className="source-list"><h2>可复核来源</h2>{sources.length ? sources.map((source, index) => <a href={source.url} target="_blank" rel="noreferrer" key={`${source.url}-${index}`}>
          <span className={`tier tier-${source.tier ?? 'B'}`}>{source.tier ?? 'B'}</span>
          <span className="source-copy"><strong>{source.label}</strong>{source.path ? <small><FileCode size={13} />{source.path}</small> : null}{source.commit ? <small><GitCommit size={13} />{source.commit.slice(0, 8)}</small> : null}</span>
          <ArrowSquareOut size={16} />
        </a>) : <p className="drawer-empty">本章尚未录入可复核来源。</p>}</section>
      </div>
    </aside>
  </>
}
