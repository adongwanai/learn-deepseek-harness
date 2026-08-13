# S06 - Session Log 与 Request Reconstruction

## 工程问题

同时维护 messages、UI state 和 persistence 三份可变状态，崩溃后很难确定哪份是真实历史。

**心智模型：** Append-only log 是事实源；模型请求、UI 和统计都是对同一事件序列的投影。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现，并继续导出 [上一章源码](../s05-turn-step-waterfall/code.ts)。本章只增加以下机制：

- 每个事件获得单调 seq
- message 事件保留结构化内容块
- request reconstruction 只投影模型可见事实
- UI-only 事件不进入模型上下文

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s06-session-reconstruction/code.ts
pnpm exec vitest run lessons/s06-session-reconstruction/code.test.ts
```

## 预期观察

- 直接运行会输出真实累计 loop 写入的事件类型，并重建 user/assistant/tool/assistant 请求。
- visibleToModel: false 的消息保留在事实日志中，但不会进入下一次模型请求。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“什么时候需要 snapshot，而不是每次从头重放？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

Log 只存在内存中，没有并发写入、磁盘格式、校验和、快照和版本迁移。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 Append-only Session Log](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/session/README.md)：课程只提取与本章相关的契约。
- [官方 Persistence subsystem](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/subsystems/persistence.md)：课程只提取与本章相关的契约。
- [官方 Session subsystem](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/subsystems/session.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：Turn、Step 与 Event Waterfall](../s05-turn-step-waterfall/README.md) | [下一章：Steering、Resume 与 Fork](../s07-steering-resume-fork/README.md)
