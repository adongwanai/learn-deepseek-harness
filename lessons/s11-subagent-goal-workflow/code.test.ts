import { expect, it } from 'vitest'
import { demo, executeGoal, runIntegratedAgent } from './code.js'

it('runs every cumulative harness mechanism before completing the workflow goal', async () => {
  const result = await executeGoal()
  expect(result.children).toHaveLength(2)
  for (const child of result.children) {
    expect(child.status).toBe('fulfilled')
    if (child.status !== 'fulfilled') throw new Error(child.error)
    expect(child.value.lifecycle).toEqual(['plugin:loaded', 'plugin:disposed'])
    expect(child.value.rewritten).toContain('[已校验]')
    expect(child.value.rewritten).toContain('请保留证据')
    expect(child.value.roles).toEqual(['user', 'assistant', 'tool', 'assistant'])
    expect(child.value.sessionEvents).toEqual(expect.arrayContaining([
      'turn/start', 'inbox/consume', 'step/start', 'message', 'step/end', 'turn/end', 'context/compact',
    ]))
    expect(child.value.pending).toEqual(['汇总所有机制证据'])
    expect(child.value.compactionReplaced).toBe(2)
    expect(child.value.visibleContext[0]).toContain('Earlier session summary')
    expect(child.value.roles.at(-1)).toBe('assistant')
    expect(child.value.toolCalls).toEqual(['upper'])
    expect(child.value.toolResult).toContain('[已校验]')
    expect(child.value.serviceAfterDispose).toBe('unavailable')
  }
  expect(result.workflow.completed).toEqual(['require-settlement'])
  expect(result.control.goals.get('ship-course')).toBe('complete')
  expect(result.control.jobs.get('research')).toBe('succeeded')
})

it('fails closed before tool execution and still disposes plugin effects', async () => {
  const lifecycle: string[] = []
  await expect(runIntegratedAgent('拒绝不安全运行', false, lifecycle)).rejects.toThrow('sandbox backend unavailable')
  expect(lifecycle).toEqual(['plugin:loaded', 'plugin:disposed'])
})

it('prints the integrated graduation trace', async () => {
  await expect(demo()).resolves.toMatchObject({
    childIds: ['source', 'tests'],
    childStates: ['fulfilled', 'fulfilled'],
    integrated: {
      lifecycle: ['plugin:loaded', 'plugin:disposed'],
      compactionReplaced: 2,
      toolCalls: ['upper'],
      serviceAfterDispose: 'unavailable',
    },
    workflow: ['require-settlement'],
    goal: 'complete',
    job: 'succeeded',
  })
})
