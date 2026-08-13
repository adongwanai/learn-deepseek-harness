import { appendFileSync } from 'node:fs'
import type { Context } from '@deepseek-ai/cordis'

export const name = 'learn-dsh-course-evidence'

export const officialRuntime = {
  package: '@deepseek-ai/dsh',
  version: '0.1.0-rc.5',
  commit: '47f943859bef60e4160492346772ded9b24f765a',
} as const

export interface Config {
  /** JSONL file used by the keyless graduation smoke to observe lifecycle. */
  markerPath: string
}

function record(markerPath: string, event: 'loaded' | 'disposed'): void {
  appendFileSync(markerPath, `${JSON.stringify({
    plugin: name,
    event,
    upstreamCommit: officialRuntime.commit,
  })}\n`, 'utf8')
}

/** Cordis loader entry point. The second argument is the row's `config`. */
export function apply(ctx: Context, config: Config): void {
  if (typeof config?.markerPath !== 'string' || config.markerPath.length === 0) {
    throw new TypeError('learn-dsh-course-evidence: markerPath must be a non-empty string')
  }

  ctx.effect(() => {
    record(config.markerPath, 'loaded')
    return () => record(config.markerPath, 'disposed')
  }, 'learn-dsh-course-evidence marker')
}

export function assertOfficialVersion(version: string): void {
  if (version !== officialRuntime.version) throw new Error(`version drift: expected ${officialRuntime.version}`)
}
