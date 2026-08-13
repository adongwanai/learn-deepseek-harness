# S09 - Tool Pipeline、并发与取消

## 工程问题

直接 Promise.all 所有 tool call 会让写操作竞态、取消失效并破坏事件可解释性。

**心智模型：** 一次工具调用依次经过解析、校验、授权、调度、执行和结果记录；并发与取消属于调度契约。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现，并继续导出 [上一章源码](../s08-context-compaction/code.ts)。本章只增加以下机制：

- 参数错误变成 tool result 而非崩溃 turn
- 连续 parallel-safe 调用进入并行段
- exclusive 调用作为 barrier 等待前段并阻塞后段
- AbortSignal 贯穿 adapter 与 tool context

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s09-tool-pipeline/code.ts
pnpm exec vitest run lessons/s09-tool-pipeline/code.test.ts
```

## 预期观察

- 真实 Agent Loop 会经 ToolRegistry 执行 upper，并回填 HARNESS。
- 畸形 JSON 变成 isError 工具结果；AbortSignal 取消继续抛出，不伪装成普通工具错误。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“并发结果应按完成顺序还是调用顺序写回？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

调度只在进程内运行，没有资源配额、超时、重试和跨进程隔离；并发必须由工具显式选择。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 Tool pipeline](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/tools/README.md)：课程只提取与本章相关的契约。
- [官方 Agent Loop 并发与取消](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/agent-loop/README.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：Context、Compaction 与信息损失](../s08-context-compaction/README.md) | [下一章：Permission 与 Sandbox](../s10-permission-sandbox/README.md)
