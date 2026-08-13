# S07 - Steering、Resume 与 Fork

## 工程问题

用户中途改意图、进程重启或需要探索另一方案时，简单追加 user message 会混淆因果边界。

**心智模型：** Steering 在当前 turn 的安全边界生效，follow-up 留给下一 turn；resume 重建同一分支，fork 复制不可变前缀。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现，并继续导出 [上一章源码](../s06-session-reconstruction/code.ts)。本章只增加以下机制：

- Inbox 区分 steer 与 follow-up
- 消费行为也写入事件日志
- 版本化 snapshot 恢复事件序列
- fork 只复制指定 seq 之前的前缀

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s07-steering-resume-fork/code.ts
pnpm exec vitest run lessons/s07-steering-resume-fork/code.test.ts
```

## 预期观察

- Steering 会产生 inbox/consume，Follow-up 仍保留在 pending 队列。
- 从未结束的 Turn 中间 Fork 会以 stable turn boundary 拒绝。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“崩溃发生在 tool call 已记录但 result 未记录时怎么办？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

Fork 复制事件前缀，不会回滚文件、子进程、网络请求或其他外部副作用。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 Agent inbox contract](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/agent/README.md)：课程只提取与本章相关的契约。
- [官方 Session fork API](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/session/README.md)：课程只提取与本章相关的契约。
- [官方 Session recovery 说明](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/subsystems/session.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：Session Log 与 Request Reconstruction](../s06-session-reconstruction/README.md) | [下一章：Context、Compaction 与信息损失](../s08-context-compaction/README.md)
