# Project Handoff

Last updated: 2026-08-14 (Asia/Shanghai)

## Objective

面向中文社区交付 12 章高密度、逐章可运行的 Mini DSH 源码课程，以及锁定版本的
官方 DSH Workbench、源码证据白皮书、面试体系和 GitHub Pages 学习网站。
V1 明确不包含 30 章全集、完整官方重写或原生桌面壳。

## Current State

- Repository: this repository root
- Repository: `https://github.com/adongwanai/learn-deepseek-harness`
- Branch: `main`
- Published site: `https://adongwanai.github.io/learn-deepseek-harness/`
- Published commit: `531d0b3f6171decfcdaba5584c8ead53392e93ef`
- Research snapshot: DeepSeek Harness `0.1.0-rc.5`, commit
  `47f943859bef60e4160492346772ded9b24f765a`.
- Present implementation areas: `apps/web`, `apps/workbench`,
  `packages/mini-dsh`, `content`, `docs`, and `lessons`.
- S02-S11 已形成只能依赖上一章的累计课程链；S12 切换到锁定官方源码，包含
  keyless profile/plugin smoke、真实 SDK handshake 与课程交互 CLI。
- Web 的 Code/Diff 已由真实 lesson 源码生成，内容检查会拒绝占位和源码漂移。

## Current Validation

2026-08-14 最近一次验证：内容契约、TypeScript 和 Vite 生产构建通过；15 个
Vitest 文件中的 58 个测试与 20 个 Workbench 测试通过。仓库门禁确认 24 道网页
面试题、172 个证据 URL、4 张技术图且无凭据形态。独立内容审查结论为 PASS；官方
锁定源码已成功构建，`workbench:doctor` 全部 PASS，真实 Cordis plugin smoke
观察到 `loaded -> disposed`，真实 SDK smoke 观察到 `initialize -> close`。390/1440
双视口课程扫描与 Playwright 基础无障碍门禁通过（17 passed / 1 skipped），覆盖
12 章 × 6 个视图、源码入口、搜索、进度持久化、减少动态效果、桌面/移动固定视口截图和 S12 完整命令；
55 个唯一证据与课程 URL 通过真实可达性检查。
S02-S12 常见误区已拆成明确的“错误说法 / 正确理解”；SDK 模型
失败现会保留官方错误码并以非零状态退出，所有官方入口共用锁定快照验证。

```bash
pnpm content:check
pnpm typecheck
pnpm test
pnpm repository:check
pnpm links:check
pnpm build
pnpm test:e2e
pnpm workbench:doctor
pnpm workbench:sdk-smoke
pnpm workbench:plugin-smoke
```

## Known Risks

- GPT Image 2 概念封面待用户确认视觉参数后生成；四张技术架构图已完成。项目要求图像本身无文字、无水印，中文标题由网页渲染；这一次项目要求覆盖用户级 Baoyu 默认水印。
- Web 主入口压缩前约 616 kB；后续可按视图拆包，不影响当前正确性。
- Playwright 已覆盖 390/1440 视口、关键路由状态与 axe 基线；详细结果见
  `docs/reviews/release-audit-2026-08-14.md`。
- Credentials were shared in an earlier conversation. Never reproduce them or
  write them into files, logs, generated assets, commits, or handoff notes.
- The custom Responses relay does not implement `/responses/compact`. The local
  Codex configuration now registers it as a compatibility provider so Codex
  uses its built-in summarization path over ordinary `/responses`. Durable
  repository state must still remain usable if a conversation cannot resume.

## Next Step

V1 课程与 Workbench 已发布并完成线上验收。封面作为独立发布项：
用户确认 `conceptual / dark / digital / none / balanced / 16:9 / zh / no watermark /
Baoyu Imagine + GPT Image 2` 后，生成概念封面并接入首页与社交元数据，再重跑视觉门禁。
