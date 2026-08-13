# V1 发布审计 - 2026-08-14

本记录面向中文社区，固定 DeepSeek Harness `0.1.0-rc.5` / `47f9438`。它记录本次
多 Agent 审查发现、修复和可重复验证，不把审查者自报完成当作最终证据。

## 审查分工

| 方向 | 独立审查重点 | 结论 |
| --- | --- | --- |
| 范围与准确性 | V1 是否误称为官方重写、桌面产品或完整 TUI | 通过；原生桌面壳继续明确延期 |
| Workbench 与安全 | SDK 是否真实可解析、进程是否清理、凭据是否进入参数或日志 | 通过；真实 keyless SDK handshake 与插件生命周期 smoke 均通过 |
| 教学内容 | 12 章累计链、误区/纠正、S12 所有权与毕业路径 | 通过；修复 11 章重复误区和 S12 归属表述 |
| Web 与视觉 | 390/1440 视口、空页面、长代码、白皮书导航、版本警告 | 通过；72 个路由状态无页面级溢出或空视图 |
| 自动化质量 | 单测、类型、构建、浏览器、基础无障碍 | 通过；命令见下方 |

## 本轮阻断项与处理

1. SDK 原入口只能展示说明，无法从课程仓库解析上游包。现改为只从已验证的锁定
   checkout 加载构建产物，并真实启动官方 JSON-RPC runtime。
2. 锁定上游没有内置独立 TUI。课程提供官方 SDK 的薄交互 CLI，复用一个
   `HarnessSession`；文档明确它不是官方随库 TUI。
3. S01 的 `trace.rows` 未被前端读取，导致三者对比主入口空白。现渲染为语义表格。
4. 390px 的 Code 页被长 `pre` 反向撑宽。现限制 grid item 宽度，仅代码块内部横滚。
5. 白皮书沿用 S01 的标题、证据和完成状态。现有独立标题、目录、深链和当前页状态。
6. `developer-preview` 只存在于数据文件。现每个技术页面都显示中文变更警告。
7. 多章“错误/纠正”完全重复。现由生成器产出真实错误命题与对应纠正。

## 可重复验证

```bash
pnpm content:check
pnpm repository:check
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost pnpm test:e2e
pnpm workbench:doctor
pnpm workbench:sdk-smoke
pnpm workbench:plugin-smoke
```

最近结果：Vitest 14 files / 41 tests；Workbench 16 tests；Playwright 双视口 7 passed、
1 skipped；官方 SDK `initialize -> close`；官方 Cordis 插件 `loaded -> disposed`。

## 明确保留的边界

- 课程不证明未来 DSH 版本兼容，也不从 Cordis 论文推导当前安全或性能结论。
- Workbench 不读取或保存模型凭据；模型调用的错误与能力以官方 runtime 为准。
- 浏览器 axe 基线暂不阻断颜色对比规则；视觉审查另行覆盖明暗主题和焦点可见性。
- 主 Web bundle 约 541 KB，构建仅警告；后续可继续按视图拆包。
- GPT Image 2 概念封面必须完成 Baoyu 确认、生成和视觉复核后才计入交付。
