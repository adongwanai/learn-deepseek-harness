# S05 - Turn、Step 与 Event Waterfall

## 工程问题

没有层级边界的消息循环无法准确插入 steering、统计用量或解释停止位置。

**心智模型：** Turn 是一次用户意图的边界，Step 是一次模型决策；Waterfall 让插件按顺序观察、改写或截断事件。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现，并继续导出 [上一章源码](../s04-cordis-lifecycle/code.ts)。本章只增加以下机制：

- turn/start 包围多个 step
- 每个 step 最多产生一次模型决策
- Waterfall handler 显式调用 next
- 不调用 next 即短路后续处理

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s05-turn-step-waterfall/code.ts
pnpm exec vitest run lessons/s05-turn-step-waterfall/code.test.ts
```

## 预期观察

- 实际 Agent 输入被 Waterfall 改写为“[已校验] 检查实现；请保留证据”。
- 重复调用同一个 next 会被拒绝；一次工具续跑产生两个 Step，但仍属于一个 Turn。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“如何避免 handler 调用 next 两次？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

本章实现确定性责任链与事件轨迹，没有完整事件总线、优先级或插件故障隔离。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 Turn flow](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/architecture.md)：课程只提取与本章相关的契约。
- [官方 Waterfall 事件说明](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/cordis-primer.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：Cordis Plugin、Scope 与 Effect](../s04-cordis-lifecycle/README.md) | [下一章：Session Log 与 Request Reconstruction](../s06-session-reconstruction/README.md)
