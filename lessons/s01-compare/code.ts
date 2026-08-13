import { pathToFileURL } from 'node:url'

export type Need = {
  matureSurfaces: boolean
  inspectCore: boolean
  pluginPlatform: boolean
  terminalFirst: boolean
}

export interface Choice {
  choice: 'Claude Code' | 'Pi' | 'DeepSeek Harness' | '用固定任务集继续评测'
  why: string
}

export function choose(need: Need): Choice {
  if (need.matureSurfaces && !need.inspectCore) return { choice: 'Claude Code', why: '成熟的产品入口' }
  if (need.terminalFirst && need.inspectCore && !need.pluginPlatform) return { choice: 'Pi', why: '小型开放核心' }
  if (need.pluginPlatform && need.inspectCore) return { choice: 'DeepSeek Harness', why: '可组合的开放运行时' }
  return { choice: '用固定任务集继续评测', why: '架构特征不能代替实测' }
}

export function demo(): Choice {
  return choose({ matureSurfaces: false, inspectCore: true, pluginPlatform: true, terminalFirst: false })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(demo(), null, 2))
