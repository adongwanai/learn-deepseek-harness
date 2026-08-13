# Mini DSH 源码证据索引

完整中文白皮书见
[`deepseek-harness-whitepaper.zh-CN.md`](deepseek-harness-whitepaper.zh-CN.md)。
本文件是课程工具使用的紧凑审计策略与契约索引，不替代叙事白皮书。

## 范围

本白皮书解释 12 章 Mini DSH 课程的证据边界。它不声称 Mini DSH 重写了全部官方包，
也不声称教学契约与未来 DeepSeek Harness 版本保持 API 兼容。

官方基线为 DeepSeek Harness `0.1.0-rc.5`，commit
`47f943859bef60e4160492346772ded9b24f765a`。对标基线为
`shareAI-lab/learn-claude-code` commit
`eb4307f4e495d2ed22699e1e5682eb55f8076ade`。Cordis 设计主张固定到论文
_A Programming Paradigm for Spatiotemporal Composability_，`cordiverse/paper`
tag `v8`、commit `948a07b369c62adb3b12e102458be5c18dfb69b9`。

## 证据等级

| 等级 | 含义 | 允许用途 |
| --- | --- | --- |
| A | 锁定官方源码提交中的文件 | 陈述该快照的行为或架构 |
| B | 当前官方产品文档 | 携带检索日期描述公开表面 |
| C | 官方论文或预印本 | 解释设计主张，不证明当前代码行为 |
| D | 作者或社区解释 | 标明说话者与日期后提供背景 |
| E | 课程推导 | 在明确边界下教授心智模型 |

每个技术章节把官方来源保存在 `officialEvidence.evidence`，每张面试卡也携带自己的
证据数组。`npm run content:check` 会拒绝证据缺失、面试卡不完整、课程产物缺失、章节
编号不连续或章节数不是 12 的状态。

## C/D 证据台账

| ID | 等级 | 稳定来源 | 最窄允许主张 | 边界 |
| --- | --- | --- | --- | --- |
| C1 | C | [Cordis 论文 PDF@948a07b](https://github.com/cordiverse/paper/blob/948a07b369c62adb3b12e102458be5c18dfb69b9/paper.pdf) | 定义空间/时间可组合性与 Context/effect/coeffect 模型 | 不证明当前 DSH 代码行为 |
| C2 | C | [Cordis 论文仓库@948a07b](https://github.com/cordiverse/paper/tree/948a07b369c62adb3b12e102458be5c18dfb69b9) | 以预印本主张描述 effect tracking、依赖解析、Loader reconciliation 与 HMR | 预印本仍在主动修订 |
| C3 | C | 同一固定 PDF | 把自演化 Agent Harness 列为动机和未来验证案例 | 不证明安全性、性能或生产就绪 |
| D1 | D | 用户提供的无署名中文解读，核验于 2026-08-14 | 呈现中文社区的常见疑问与学习动机 | 无稳定公开作者/来源；技术结论必须重新获得 A/B 证据 |

本次审计没有取得同时满足稳定访问和作者身份可验证的 X/Twitter 原帖。因此课程不会把
用户整理伪装成社交媒体原始引用。

## 契约地图

| 课程机制 | Mini DSH 实现 | 锁定官方证据面 |
| --------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Agent Loop 与停止原因 | `packages/mini-dsh/src/agent.ts` | `packages/core/agent-loop/README.md` |
| Tool Registry 与 Adapter 边界 | `tools.ts`, `fake-adapter.ts` | `packages/core/tools/README.md`; `packages/llm/llm-deepseek/README.md` |
| 插件生命周期与可逆 Effect | `context.ts` | `docs/cordis-primer.md`; `docs/cordis-tutorial/02-lifecycle-and-effects.md` |
| Turn、Step 与事件拦截 | `agent.ts`, `context.ts` | `docs/architecture.md#turn-flow`; `docs/cordis-api/events.md` |
| 追加式 Session 与重建 | `session.ts` | `packages/core/session/README.md` |
| Steering、Resume 与 Fork | `inbox.ts`, `session.ts` | `docs/subsystems/core.md`; `packages/core/session/README.md` |
| Context Compaction | `compaction.ts` | `packages/compaction/compaction/README.md`; basic/pruner 包 README |
| Tool Policy、并发与取消 | `tools.ts`, `agent.ts` | `packages/core/tools/README.md`; `docs/tool-execution-pipeline.md` |
| Permission 与 Sandbox | `policy.ts` | user-approval、sandbox、sandbox-policy 与 sandbox-local 包 README |
| Goal、Job、Subagent、Workflow | `control.ts`, `subagents.ts`, `workflow.ts` | 四个独立所有权包族的 README |
| Web、Headless、SDK、官方插件 | `apps/workbench`, `lessons/s12-official-plugin` | `apps/cli/README.md`; `packages/bundle/headless/README.md`; `packages/sdk/client/README.md`; Cordis 插件 API |

## 工程结论

1. Cordis 为扩展提供明确所有权与可逆生命周期；可迁移的知识是 Scope/Effect 契约，
   不是复刻每一个官方插件。
2. 追加式 Session Event 把持久事实和模型上下文分开。重建、Resume、Fork 与
   Compaction 是不同投影或分支操作，都不意味着外部副作用自动回滚。
3. Permission 与 Sandbox 回答不同问题：前者授权行动，后者限制已授权执行器能触及
   的范围。承诺的 Sandbox 不可用时必须 fail closed。
4. Web、Headless 与 SDK 是运行时语义之上的入口。Workbench 启动锁定官方包，
   不在课程网站里复制这些语义。

## 面试系统

每章提出一道机制题，包含短答、展开回答、strong/partial/weak 评分标准、常见错误、
追问和证据。网页 Interview 视图会在本地保存学习者草稿和自评分。高质量回答应说明
所有权、事件顺序、失败边界与证据等级，只罗列组件名不够。

## 延后工作

30 章扩展、原生桌面壳、官方包图复制和完整 Coding Agent 产品明确不在 V1 内。应在
12 章课程获得真实完成率与留存数据后再评估。
