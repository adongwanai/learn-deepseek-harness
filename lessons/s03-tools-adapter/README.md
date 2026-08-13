# S03 - Tool Registry 与 DeepSeek Adapter

## 工程问题

把 provider JSON 和业务工具写进同一个循环，会让换模型、校验参数和测试都变困难。

**心智模型：** Registry 描述可做什么，Adapter 翻译模型协议；二者通过统一 tool call/result 块相遇。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现，并继续导出 [上一章源码](../s02-agent-loop/code.ts)。本章只增加以下机制：

- Registry 导出稳定 schema
- Adapter 把流式 provider 事件归一化
- 执行前解析参数并返回结构化错误
- Fake adapter 让课程无需网络即可复现

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s03-tools-adapter/code.ts
pnpm exec vitest run lessons/s03-tools-adapter/code.test.ts
```

## 预期观察

- 直接运行会同时显示工具目录、HARNESS 工具结果与聚合后的 DeepSeek 文本。
- 删除 finish 事件后，Adapter 会以 provider stream ended without a finish event 失败。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“流式 tool arguments 不完整时应在哪一层缓冲？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

流事件是教学协议，不覆盖真实 DeepSeek API 的全部字段；这一章只建立 Provider 与 Agent Loop 的隔离边界。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 Tools registry](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/tools/README.md)：课程只提取与本章相关的契约。
- [官方 DeepSeek adapter](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/llm/llm-deepseek/README.md)：课程只提取与本章相关的契约。
- [官方 LLM streaming subsystem](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/subsystems/llm-streaming.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：最小 Agent Loop](../s02-agent-loop/README.md) | [下一章：Cordis Plugin、Scope 与 Effect](../s04-cordis-lifecycle/README.md)
