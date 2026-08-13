# S08 - Context、Compaction 与信息损失

## 工程问题

长任务超过模型窗口时，简单截断可能删除约束、工具因果或尚未解决的目标。

**心智模型：** Session 保存完整事实，Context 只选择本次模型可见投影；Compaction 是有损变换，必须显式记录。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现，并继续导出 [上一章源码](../s07-steering-resume-fork/code.ts)。本章只增加以下机制：

- 保留最近结构化消息
- 把较早上下文压成可见 summary
- 完整日志不被覆盖
- 记录被替换数量与摘要来源

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s08-context-compaction/code.ts
pnpm exec vitest run lessons/s08-context-compaction/code.test.ts
```

## 预期观察

- 直接运行会显示 replaced 数量、明确摘要和仍逐字保留的最近消息。
- keepRecent 小于 1 会失败；完整 Session Log 不会被压缩函数删除。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“哪些内容不应由模型摘要替代？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

摘要器只是确定性拼接；生产实现还要处理 token 预算、工具调用配对、摘要失败和敏感信息。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 Compaction seam](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/compaction/compaction/README.md)：课程只提取与本章相关的契约。
- [官方 basic compaction](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/compaction/compaction-basic/README.md)：课程只提取与本章相关的契约。
- [官方 tool result pruner](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/compaction/compaction-tool-result-pruner/README.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：Steering、Resume 与 Fork](../s07-steering-resume-fork/README.md) | [下一章：Tool Pipeline、并发与取消](../s09-tool-pipeline/README.md)
