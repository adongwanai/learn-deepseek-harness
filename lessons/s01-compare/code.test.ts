import { describe, expect, it } from 'vitest'
import { choose, demo } from './code.js'

describe('同一组选型维度', () => {
  it('按需求返回路线，而不是给产品做总分排名', () => {
    expect(demo()).toEqual({ choice: 'DeepSeek Harness', why: '可组合的开放运行时' })
    expect(choose({ matureSurfaces: true, inspectCore: false, pluginPlatform: false, terminalFirst: false }).choice).toBe('Claude Code')
    expect(choose({ matureSurfaces: false, inspectCore: true, pluginPlatform: false, terminalFirst: true }).choice).toBe('Pi')
  })

  it('证据不足时要求用固定任务集继续评测', () => {
    expect(choose({ matureSurfaces: false, inspectCore: false, pluginPlatform: false, terminalFirst: false }).choice)
      .toBe('用固定任务集继续评测')
  })
})
