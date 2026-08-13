import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const basePath = '/'
const routes = [
  'compare-claude-pi-dsh', 'agent-loop', 'tools-adapter', 'cordis-lifecycle',
  'turn-step-waterfall', 'session-reconstruction', 'steering-resume-fork',
  'context-compaction', 'tool-pipeline', 'permission-sandbox',
  'subagent-goal-workflow', 'official-surfaces-plugin',
]
const views = ['learn', 'trace', 'code', 'diff', 'lab', 'interview']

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
  await expect(page.locator('.code-block').first()).toContainText('lessons/s01-compare/code.ts')
})

test('72 个章节视图均有内容且无页面级横向溢出', async ({ page }) => {
  for (const slug of routes) {
    for (const view of views) {
      await page.goto(`${basePath}#/chapter/${slug}/${view}`)
      await expect(page.getByRole('main')).toBeVisible()
      await expect(page.locator('.empty-view')).toHaveCount(0)
      const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth }))
      expect(dimensions.scrollWidth, `${slug}/${view}`).toBeLessThanOrEqual(dimensions.width)
    }
  }
})

test('源码入口、全文搜索与学习进度可发现且可持久化', async ({ page }) => {
  await page.goto(`${basePath}#/chapter/agent-loop/learn`)
  if (await page.getByRole('button', { name: '打开课程目录' }).isVisible()) await page.getByRole('button', { name: '打开课程目录' }).click()
  const sourceLink = page.locator('a[href="https://github.com/adongwanai/learn-deepseek-harness"]').first()
  await expect(sourceLink).toBeVisible()
  const closeDrawer = page.getByRole('complementary', { name: '课程目录' }).getByLabel('关闭目录')
  if (await closeDrawer.isVisible()) await closeDrawer.click()

  await page.getByRole('button', { name: /标记完成/ }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: '已完成', exact: true })).toBeVisible()

  if (await page.getByRole('button', { name: '打开课程目录' }).isVisible()) await page.getByRole('button', { name: '打开课程目录' }).click()
  const search = page.getByRole('searchbox', { name: '全文搜索课程' })
  await search.fill('fail closed')
  await expect(page.getByRole('button', { name: /Permission 与 Sandbox/ })).toBeVisible()
})

test('S12 站内给出完整 Workbench 毕业路径', async ({ page }) => {
  await page.goto(`${basePath}#/chapter/official-surfaces-plugin/learn`)
  await expect(page.getByRole('link', { name: /Workbench 中文运行手册/ })).toBeVisible()
  await page.goto(`${basePath}#/chapter/official-surfaces-plugin/code`)
  await expect(page.locator('.command-grid')).toContainText('pnpm workbench -- --port 3080')
  await expect(page.locator('.command-grid')).toContainText('pnpm workbench:headless')
  await expect(page.locator('.command-grid')).toContainText('pnpm workbench:cli')
  await expect(page.locator('.command-grid')).toContainText('pnpm workbench:sdk --')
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

test('减少动态效果偏好生效并保持桌面与移动视觉基线', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`${basePath}#/chapter/agent-loop/learn`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1, name: '最小 Agent Loop' })).toBeVisible({ timeout: 15_000 })
  const motion = await page.getByRole('main').evaluate((element) => {
    const style = getComputedStyle(element)
    const milliseconds = (duration: string) => duration.endsWith('ms')
      ? Number.parseFloat(duration)
      : Number.parseFloat(duration) * 1000
    return {
      animationMilliseconds: milliseconds(style.animationDuration),
      transitionMilliseconds: milliseconds(style.transitionDuration),
    }
  })
  expect(motion.animationMilliseconds).toBeLessThanOrEqual(0.01)
  expect(motion.transitionMilliseconds).toBeLessThanOrEqual(0.01)
  await expect(page).toHaveScreenshot('agent-loop.png', {
    animations: 'disabled',
    fullPage: false,
    maxDiffPixelRatio: 0.08,
  })
})
