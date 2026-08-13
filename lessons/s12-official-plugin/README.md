# S12 - Web、Headless、SDK 与官方插件

## 工程问题

课程若只停在自制循环，读者无法验证知识能否迁移到官方源码；若声称完整兼容又会误导。

**心智模型：** Mini DSH 用于学习契约；毕业项目切换到锁定官方运行时，通过 Workbench 启动多入口并实现真实 Cordis 插件。

## 本章新增

[code.ts](./code.ts) 是真实官方 Cordis 插件源码，需要由 Workbench 的官方 Loader 加载；它不是可直接执行的 Mini DSH 累计实现。本章停止扩展 Mini DSH，切换到锁定官方运行时。本章只增加以下机制：

- Workbench 固定 @deepseek-ai/dsh@0.1.0-rc.5
- Web、headless 与交互 CLI 均启动锁定官方运行时
- SDK smoke 真实完成 JSON-RPC initialize 与 close
- 毕业插件只依赖锁定 commit 的 Cordis 扩展契约

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm workbench:doctor
pnpm workbench:prepare
pnpm workbench:sdk-smoke
pnpm workbench:plugin-smoke

# 以下真实任务需要本地模型凭据
pnpm workbench -- --port 3080
pnpm workbench:headless -- "检查当前仓库并总结风险"
pnpm workbench:cli
pnpm workbench:sdk -- "修复测试并说明改动"
```

## 预期观察

- SDK smoke 会在锁定官方 JSON-RPC runtime 上完成 initialize -> close。
- 插件 smoke 会经真实 Cordis Loader 观察 loaded -> disposed；缺少模型凭据的真实任务会明确返回 MISSING_CREDENTIAL。

## 动手练习

把 `code.ts` 的 marker 扩展成一个真实业务 Effect，保留 disposer，再运行 `pnpm workbench:plugin-smoke`。通过标准是官方 Loader 仍输出 `loaded -> disposed`。

## 实现边界

Keyless smoke 不发起模型请求；Web、Headless、CLI 与 SDK 真实任务只从本地环境或官方 UI 读取凭据。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 CLI Web 与 Headless](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/apps/cli/README.md)：课程只提取与本章相关的契约。
- [官方 SDK client](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/sdk/client/README.md)：课程只提取与本章相关的契约。
- [官方 Cordis plugin 教程](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/cordis-tutorial/01-first-plugin.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：Subagent、Goal 与 Workflow](../s11-subagent-goal-workflow/README.md) | [官方 Workbench](../../apps/workbench/README.md)
