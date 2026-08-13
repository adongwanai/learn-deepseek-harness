import { expect, it } from 'vitest'
import { executeGoal } from './code.js'

it('settles owned children before completing the workflow goal', async () => {
  const result = await executeGoal()
  expect(result.children).toHaveLength(2)
  expect(result.workflow.completed).toEqual(['require-settlement'])
  expect(result.control.goals.get('ship-course')).toBe('complete')
})
