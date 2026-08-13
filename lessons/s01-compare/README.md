# S01 - Harness、Claude Code、Pi 与 DSH

## 工程问题

功能清单会让三种产品看起来相同，却无法解释它们的运行时所有权、开源边界与适用场景。

**心智模型：** 先用相同维度比较产品契约，再用固定任务集验证，不做脱离证据的总分排名。

## 本章新增

- 用成熟产品入口、核心可审计性、插件平台和终端优先四个轴表达需求。
- 明确返回选型理由，不把架构特征伪装成性能结论。
- 信息不足时退回“用固定任务集继续评测”。
- 对 DeepSeek Harness 与 Pi 使用锁定源码，对 Claude Code 只陈述公开产品契约。

阅读 [code.ts](./code.ts) 和行为契约 [code.test.ts](./code.test.ts)。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s01-compare/code.ts
pnpm exec vitest run lessons/s01-compare/code.test.ts
```

## 预期观察

- 示例需求会选择 DeepSeek Harness，理由是“可组合的开放运行时”。
- 既不要求成熟界面，也不要求开放核心时，决策树不会猜答案，而是要求继续实测。

## 动手练习

新增 `untrustedRepository` 与 `needsDesktop` 两个需求轴，先写失败测试，再定义退出条件。
通过标准是测试成功，并能解释为什么安全边界与桌面入口不能合成一个分数。

## 实现边界

该决策树只用于暴露比较方法，不代表性能、智能、成本或安全排名。完整证据矩阵见
[中文源码白皮书](../../docs/whitepaper/deepseek-harness-whitepaper.zh-CN.md)。

- [DeepSeek Harness 锁定源码](https://github.com/deepseek-ai/deepseek-harness/tree/47f943859bef60e4160492346772ded9b24f765a)
- [Claude Code 官方文档](https://docs.anthropic.com/en/docs/claude-code/overview)
- [Pi 当前源码](https://github.com/earendil-works/pi)

## 继续学习

[课程总览](../README.md) | [下一章：最小 Agent Loop](../s02-agent-loop/README.md)
