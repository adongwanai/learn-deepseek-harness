import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const basePath = '/'

test('首页在桌面和移动端均无页面级横向溢出', async ({ page }) => {
  await page.goto(`${basePath}#/chapter/compare-claude-pi-dsh/learn`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Harness、Claude Code、Pi 与 DSH')
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth }))
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width)
})

test('S01 对比轨迹可见，Code 页只在代码块内部滚动', async ({ page }) => {
  await page.goto(`${basePath}#/chapter/compare-claude-pi-dsh/trace`)
  const comparison = page.getByRole('table', { name: /轨迹对比/ })
  await expect(comparison).toBeVisible()
  await expect(comparison.getByRole('columnheader', { name: 'DeepSeek Harness' })).toBeVisible()
  await expect(comparison.getByRole('row', { name: /进入任务/ })).toContainText('Web 新会话或 headless 任务')

  await page.goto(`${basePath}#/chapter/compare-claude-pi-dsh/code`)
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth }))
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width)
  await expect(page.locator('.code-block pre').first()).toBeVisible()
})

test('常见误区明确区分错误说法与正确理解', async ({ page }) => {
  await page.goto(`${basePath}#/chapter/agent-loop/learn`)
  const section = page.getByRole('heading', { name: '常见误区' }).locator('..')
  await expect(section.getByText('错误说法')).toBeVisible()
  await expect(section.getByText('正确理解')).toBeVisible()
  await expect(section.getByText('Agent Loop 本身就是完整 Harness', { exact: true })).toBeVisible()
  await expect(section.getByText('Agent Loop 只是 Harness 的执行脊柱，不包含完整的会话、策略与产品入口。', { exact: true })).toBeVisible()
})

test('白皮书拥有独立标题、目录和当前页状态', async ({ page }) => {
  await page.goto(`${basePath}#/whitepaper`)
  await expect(page).toHaveTitle(/DeepSeek Harness 源码白皮书/)
  await expect(page.getByRole('navigation', { name: '白皮书目录' })).toBeVisible()
  await expect(page.locator('.whitepaper-link')).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('button', { name: /标记完成|已完成/ })).toHaveCount(0)
})

test('关键课程页没有自动可检测的严重无障碍问题', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', '桌面项目执行一次 axe 基线')
  await page.goto(`${basePath}#/chapter/compare-claude-pi-dsh/learn`)
  const results = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze()
  expect(results.violations).toEqual([])
})
