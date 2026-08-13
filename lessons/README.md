# 逐章实验：从零构建 Mini DeepSeek Harness

这里是面向中文开发者的仓库内课程入口。每一章都可以独立阅读和运行；S02-S11
在上一章源码上累计机制，S11 用一次集成运行验收完整 Mini DSH，S12 切换到锁定版本的官方 DeepSeek Harness。

## 环境准备

- Node.js `^22.19.0` 或 `>=24.0.0`
- pnpm `11.19.0`
- 所有命令都从仓库根目录执行

只需安装一次：

```bash
pnpm install --frozen-lockfile
```

运行全部课程测试：

```bash
pnpm exec vitest run lessons
```

## 固定学习动作

1. 读本章 README，先说清工程问题和心智模型。
2. 直接运行 `code.ts`，观察确定性 JSON Trace，而不只看测试绿色。
3. 运行 `code.test.ts`，定位一个失败或停止边界。
4. 先增加失败测试，再改动本章机制使它通过。
5. 打开锁定 commit 的官方证据，说明课程简化了什么。

S01-S11 不需要 API Key。S12 的 `sdk-smoke` 与 `plugin-smoke` 也不请求模型；只有
官方 Web、Headless、CLI 和 SDK 真实任务需要你在本地配置模型凭据。课程不会读取、
打印或保存凭据。

## 12 章路线

| 章节 | 你会构建什么 | 入口 |
| --- | --- | --- |
| S01 | DSH / Claude Code / Pi 同维度选型器 | [开始](./s01-compare/README.md) |
| S02 | 最小 Agent Loop 与停止边界 | [开始](./s02-agent-loop/README.md) |
| S03 | Tool Registry 与 DeepSeek Adapter | [开始](./s03-tools-adapter/README.md) |
| S04 | Cordis Plugin、Scope 与 Effect | [开始](./s04-cordis-lifecycle/README.md) |
| S05 | Turn、Step 与 Event Waterfall | [开始](./s05-turn-step-waterfall/README.md) |
| S06 | Session Log 与请求重建 | [开始](./s06-session-reconstruction/README.md) |
| S07 | Steering、Resume 与 Fork | [开始](./s07-steering-resume-fork/README.md) |
| S08 | Context 与可审计 Compaction | [开始](./s08-context-compaction/README.md) |
| S09 | 工具并发、屏障与取消 | [开始](./s09-tool-pipeline/README.md) |
| S10 | Permission、路径守卫与 Sandbox 边界 | [开始](./s10-permission-sandbox/README.md) |
| S11 | 完整 Mini DSH 集成运行、Subagent、Goal 与 Workflow | [开始](./s11-subagent-goal-workflow/README.md) |
| S12 | 官方 Web / Headless / SDK / Plugin 毕业项目 | [开始](./s12-official-plugin/README.md) |

## 深入入口

- [在线中文课程](https://adongwanai.github.io/learn-deepseek-harness/)
- [中文源码白皮书](../docs/whitepaper/deepseek-harness-whitepaper.zh-CN.md)
- [证据分级与源码索引](../docs/whitepaper/source-evidence.md)
- [官方 Workbench 中文文档](../apps/workbench/README.md)

Mini DSH 是教学实现，不是官方 DeepSeek Harness，也不承诺 API 兼容。课程中的官方
结论固定在 `0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`。
