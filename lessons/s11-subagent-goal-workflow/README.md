# S11 - Subagent、Goal 与 Workflow

## 工程问题

把所有复杂任务塞进一个 prompt，会丢失依赖、并行边界、失败归属和完成判断。

**心智模型：** Goal 描述长期终止条件，Workflow 编排步骤，Subagent 是有所有权、取消和结算语义的子运行。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现，并继续导出 [上一章源码](../s10-permission-sandbox/code.ts)。本章只增加以下机制：

- 每个 Subagent 安装 Scope 所有的 Plugin，并由 Waterfall 改写请求
- 同一次 Agent Loop 消费 Inbox、写入 Session Log 并压缩下一次模型请求
- Tool Pipeline 只有通过 Permission 与 Sandbox 门禁后才执行
- Subagent 结算后 Workflow 才允许 Job 与 Goal 完成

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s11-subagent-goal-workflow/code.ts
pnpm exec vitest run lessons/s11-subagent-goal-workflow/code.test.ts
```

## 预期观察

- 两个子 Agent 的同一次确定性运行会经过 Plugin/Scope、Waterfall、Session Log、Inbox、Compaction、Tool Pipeline、Permission 与 Sandbox，再由 Workflow 结算 Goal。
- Sandbox Backend 不可用时工具执行 fail closed，插件 Effect 仍会销毁；任一子任务失败都会阻止 Goal 完成。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“父任务取消时如何处理已运行的子任务？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

S11 是 Mini DSH 的集成毕业运行，但子 Agent 仍是进程内 Promise；它没有独立模型上下文、邮箱、分布式调度、资源隔离或真实 OS Sandbox。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 Goal](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/goal/goal/README.md)：课程只提取与本章相关的契约。
- [官方 Jobs](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/jobs/jobs/README.md)：课程只提取与本章相关的契约。
- [官方 Subagent](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/subagent/subagent/README.md)：课程只提取与本章相关的契约。
- [官方 Workflow](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/workflow/workflow/README.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：Permission 与 Sandbox](../s10-permission-sandbox/README.md) | [下一章：Web、Headless、SDK 与官方插件](../s12-official-plugin/README.md)
