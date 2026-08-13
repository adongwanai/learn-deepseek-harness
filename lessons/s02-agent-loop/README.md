# S02 - 最小 Agent Loop

## 工程问题

单次聊天补全不会替你执行工具，也不能解释任务为何继续或结束。

**心智模型：** 模型只提出下一步，Harness 循环负责请求、执行工具、回填观察并判断停止。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现。本章只增加以下机制：

- 把 user message 写入状态
- 按 step 构造模型请求
- 把 tool call 交给执行器并回填 result
- 无 tool call 或达到上限时以明确 reason 结束 turn

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s02-agent-loop/code.ts
pnpm exec vitest run lessons/s02-agent-loop/code.test.ts
```

## 预期观察

- 直接运行会输出 user -> assistant(tool call) -> tool -> assistant 四条消息。
- 把模型改成持续请求工具后，测试会在 maxSteps 边界以 step limit exceeded 停止。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“怎样证明一个 turn 不会无限运行？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

本章只有确定性模型与 echo 工具；没有真实网络、注册表、持久化或权限系统。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 Agent Loop 包说明](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/agent-loop/README.md)：课程只提取与本章相关的契约。
- [官方 Core subsystem](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/subsystems/core.md)：课程只提取与本章相关的契约。

## 继续学习

[课程总览](../README.md) | [下一章：Tool Registry 与 DeepSeek Adapter](../s03-tools-adapter/README.md)
