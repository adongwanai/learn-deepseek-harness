import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const root = resolve(import.meta.dirname, '..')
const commit = '47f943859bef60e4160492346772ded9b24f765a'
const upstream = `https://github.com/deepseek-ai/deepseek-harness/blob/${commit}`
const course = JSON.parse(await readFile(resolve(root, 'content/course.json'), 'utf8')) as {
  parts: Array<{ chapters: Array<{ id: string; lesson?: string }> }>
}
const comparisonBank = JSON.parse(await readFile(resolve(root, 'content/interview-comparison.json'), 'utf8')) as {
  questions: Array<{ id?: string }>
}
const lessonById = new Map(course.parts.flatMap((part) => part.chapters).map((chapter) => [chapter.id, chapter.lesson]))

function s01Readme(): string {
  return `# S01 - Harness、Claude Code、Pi 与 DSH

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

\`\`\`bash
pnpm exec tsx lessons/s01-compare/code.ts
pnpm exec vitest run lessons/s01-compare/code.test.ts
\`\`\`

## 预期观察

- 示例需求会选择 DeepSeek Harness，理由是“可组合的开放运行时”。
- 既不要求成熟界面，也不要求开放核心时，决策树不会猜答案，而是要求继续实测。

## 动手练习

新增 \`untrustedRepository\` 与 \`needsDesktop\` 两个需求轴，先写失败测试，再定义退出条件。
通过标准是测试成功，并能解释为什么安全边界与桌面入口不能合成一个分数。

## 实现边界

该决策树只用于暴露比较方法，不代表性能、智能、成本或安全排名。完整证据矩阵见
[中文源码白皮书](../../docs/whitepaper/deepseek-harness-whitepaper.zh-CN.md)。

- [DeepSeek Harness 锁定源码](https://github.com/deepseek-ai/deepseek-harness/tree/${commit})
- [Claude Code 官方文档](https://docs.anthropic.com/en/docs/claude-code/overview)
- [Pi 当前源码](https://github.com/earendil-works/pi)

## 继续学习

[课程总览](../README.md) | [下一章：最小 Agent Loop](../s02-agent-loop/README.md)
`
}

function lessonsIndex(): string {
  const rows = course.parts.flatMap((part) => part.chapters).map((chapter) => {
    const lesson = chapter.lesson
    if (!lesson) throw new Error(`${chapter.id}: course.json missing lesson binding`)
    const builds: Record<string, string> = {
      s01: 'DSH / Claude Code / Pi 同维度选型器', s02: '最小 Agent Loop 与停止边界',
      s03: 'Tool Registry 与 DeepSeek Adapter', s04: 'Cordis Plugin、Scope 与 Effect',
      s05: 'Turn、Step 与 Event Waterfall', s06: 'Session Log 与请求重建',
      s07: 'Steering、Resume 与 Fork', s08: 'Context 与可审计 Compaction',
      s09: '工具并发、屏障与取消', s10: 'Permission、路径守卫与 Sandbox 边界',
      s11: '完整 Mini DSH 集成运行、Subagent、Goal 与 Workflow', s12: '官方 Web / Headless / SDK / Plugin 毕业项目',
    }
    return `| ${chapter.id.toUpperCase()} | ${builds[chapter.id]} | [开始](./${lesson}/README.md) |`
  }).join('\n')
  return `# 逐章实验：从零构建 Mini DeepSeek Harness

这里是面向中文开发者的仓库内课程入口。每一章都可以独立阅读和运行；S02-S11
在上一章源码上累计机制，S11 用一次集成运行验收完整 Mini DSH，S12 切换到锁定版本的官方 DeepSeek Harness。

## 环境准备

- Node.js \`^22.19.0\` 或 \`>=24.0.0\`
- pnpm \`11.19.0\`
- 所有命令都从仓库根目录执行

只需安装一次：

\`\`\`bash
pnpm install --frozen-lockfile
\`\`\`

运行全部课程测试：

\`\`\`bash
pnpm exec vitest run lessons
\`\`\`

## 固定学习动作

1. 读本章 README，先说清工程问题和心智模型。
2. 直接运行 \`code.ts\`，观察确定性 JSON Trace，而不只看测试绿色。
3. 运行 \`code.test.ts\`，定位一个失败或停止边界。
4. 先增加失败测试，再改动本章机制使它通过。
5. 打开锁定 commit 的官方证据，说明课程简化了什么。

S01-S11 不需要 API Key。S12 的 \`sdk-smoke\` 与 \`plugin-smoke\` 也不请求模型；只有
官方 Web、Headless、CLI 和 SDK 真实任务需要你在本地配置模型凭据。课程不会读取、
打印或保存凭据。

## 12 章路线

| 章节 | 你会构建什么 | 入口 |
| --- | --- | --- |
${rows}

## 深入入口

- [在线中文课程](https://adongwanai.github.io/learn-deepseek-harness/)
- [中文源码白皮书](../docs/whitepaper/deepseek-harness-whitepaper.zh-CN.md)
- [证据分级与源码索引](../docs/whitepaper/source-evidence.md)
- [官方 Workbench 中文文档](../apps/workbench/README.md)

Mini DSH 是教学实现，不是官方 DeepSeek Harness，也不承诺 API 兼容。课程中的官方
结论固定在 \`0.1.0-rc.5\` / commit \`${commit}\`。
`
}

interface ChapterSeed {
  id: string
  slug: string
  title: string
  lesson: string
  model: string
  problem: string
  mechanisms: string[]
  sources: Array<{ path: string; label: string }>
  tradeoff: string
  misconception: string
  interview: string
  shortAnswer: string
  followUp: string
}

interface LessonGuide {
  observations: string[]
  implementationBoundary: string
}

const lessonGuides: Record<string, LessonGuide> = {
  s02: {
    observations: ['直接运行会输出 user -> assistant(tool call) -> tool -> assistant 四条消息。', '把模型改成持续请求工具后，测试会在 maxSteps 边界以 step limit exceeded 停止。'],
    implementationBoundary: '本章只有确定性模型与 echo 工具；没有真实网络、注册表、持久化或权限系统。',
  },
  s03: {
    observations: ['直接运行会同时显示工具目录、HARNESS 工具结果与聚合后的 DeepSeek 文本。', '删除 finish 事件后，Adapter 会以 provider stream ended without a finish event 失败。'],
    implementationBoundary: '流事件是教学协议，不覆盖真实 DeepSeek API 的全部字段；这一章只建立 Provider 与 Agent Loop 的隔离边界。',
  },
  s04: {
    observations: ['直接运行会依次显示 plugin:loaded、plugin:disposed，销毁后服务变为不可用。', '重复提供同名服务或在已销毁 Scope 上登记 Effect 会立即失败。'],
    implementationBoundary: '这是 Cordis 生命周期的教学缩写，不是兼容实现；官方 Cordis 还有 Fiber、事件和更完整的异步清理语义。',
  },
  s05: {
    observations: ['实际 Agent 输入被 Waterfall 改写为“[已校验] 检查实现；请保留证据”。', '重复调用同一个 next 会被拒绝；一次工具续跑产生两个 Step，但仍属于一个 Turn。'],
    implementationBoundary: '本章实现确定性责任链与事件轨迹，没有完整事件总线、优先级或插件故障隔离。',
  },
  s06: {
    observations: ['直接运行会输出真实累计 loop 写入的事件类型，并重建 user/assistant/tool/assistant 请求。', 'visibleToModel: false 的消息保留在事实日志中，但不会进入下一次模型请求。'],
    implementationBoundary: 'Log 只存在内存中，没有并发写入、磁盘格式、校验和、快照和版本迁移。',
  },
  s07: {
    observations: ['Steering 会产生 inbox/consume，Follow-up 仍保留在 pending 队列。', '从未结束的 Turn 中间 Fork 会以 stable turn boundary 拒绝。'],
    implementationBoundary: 'Fork 复制事件前缀，不会回滚文件、子进程、网络请求或其他外部副作用。',
  },
  s08: {
    observations: ['直接运行会显示 replaced 数量、明确摘要和仍逐字保留的最近消息。', 'keepRecent 小于 1 会失败；完整 Session Log 不会被压缩函数删除。'],
    implementationBoundary: '摘要器只是确定性拼接；生产实现还要处理 token 预算、工具调用配对、摘要失败和敏感信息。',
  },
  s09: {
    observations: ['真实 Agent Loop 会经 ToolRegistry 执行 upper，并回填 HARNESS。', '畸形 JSON 变成 isError 工具结果；AbortSignal 取消继续抛出，不伪装成普通工具错误。'],
    implementationBoundary: '调度只在进程内运行，没有资源配额、超时、重试和跨进程隔离；并发必须由工具显式选择。',
  },
  s10: {
    observations: ['有 read 权限且 Sandbox Backend 可用时返回“只读结果”。', 'Sandbox Backend 不可用时即使 Policy 允许也会 fail closed；越界路径和外部符号链接同样被拒绝。'],
    implementationBoundary: '路径守卫不是 OS 沙箱；本章没有限制 subprocess、network、credential、syscall 或 device。',
  },
  s11: {
    observations: ['两个子 Agent 的同一次确定性运行会经过 Plugin/Scope、Waterfall、Session Log、Inbox、Compaction、Tool Pipeline、Permission 与 Sandbox，再由 Workflow 结算 Goal。', 'Sandbox Backend 不可用时工具执行 fail closed，插件 Effect 仍会销毁；任一子任务失败都会阻止 Goal 完成。'],
    implementationBoundary: 'S11 是 Mini DSH 的集成毕业运行，但子 Agent 仍是进程内 Promise；它没有独立模型上下文、邮箱、分布式调度、资源隔离或真实 OS Sandbox。',
  },
  s12: {
    observations: ['SDK smoke 会在锁定官方 JSON-RPC runtime 上完成 initialize -> close。', '插件 smoke 会经真实 Cordis Loader 观察 loaded -> disposed；缺少模型凭据的真实任务会明确返回 MISSING_CREDENTIAL。'],
    implementationBoundary: 'Keyless smoke 不发起模型请求；Web、Headless、CLI 与 SDK 真实任务只从本地环境或官方 UI 读取凭据。',
  },
}

const seeds: ChapterSeed[] = [
  {
    id: 's02', slug: 'agent-loop', title: '最小 Agent Loop', lesson: 's02-agent-loop',
    model: '模型只提出下一步，Harness 循环负责请求、执行工具、回填观察并判断停止。',
    problem: '单次聊天补全不会替你执行工具，也不能解释任务为何继续或结束。',
    mechanisms: ['把 user message 写入状态', '按 step 构造模型请求', '把 tool call 交给执行器并回填 result', '无 tool call 或达到上限时以明确 reason 结束 turn'],
    sources: [{ path: 'packages/core/agent-loop/README.md', label: '官方 Agent Loop 包说明' }, { path: 'docs/subsystems/core.md', label: '官方 Core subsystem' }],
    tradeoff: '循环越小越容易证明停止与错误语义，但复杂策略必须通过外部能力接入。',
    misconception: 'Agent Loop 本身就是完整 Harness；Agent Loop 只是 Harness 的执行脊柱，不包含完整的会话、策略与产品入口。',
    interview: '为什么不能把 while(true) + 模型 API 直接称为完整 Harness？',
    shortAnswer: '它只解决多步驱动，没有解决可恢复状态、受控执行、生命周期和多入口契约。',
    followUp: '怎样证明一个 turn 不会无限运行？',
  },
  {
    id: 's03', slug: 'tools-adapter', title: 'Tool Registry 与 DeepSeek Adapter', lesson: 's03-tools-adapter',
    model: 'Registry 描述可做什么，Adapter 翻译模型协议；二者通过统一 tool call/result 块相遇。',
    problem: '把 provider JSON 和业务工具写进同一个循环，会让换模型、校验参数和测试都变困难。',
    mechanisms: ['Registry 导出稳定 schema', 'Adapter 把流式 provider 事件归一化', '执行前解析参数并返回结构化错误', 'Fake adapter 让课程无需网络即可复现'],
    sources: [{ path: 'packages/core/tools/README.md', label: '官方 Tools registry' }, { path: 'packages/llm/llm-deepseek/README.md', label: '官方 DeepSeek adapter' }, { path: 'docs/subsystems/llm-streaming.md', label: '官方 LLM streaming subsystem' }],
    tradeoff: '统一协议损失部分 provider 特性，但换取 loop 与 provider 解耦和确定性测试。',
    misconception: '模型看见 Tool schema，就代表工具已经获批并执行；schema 只描述可调用能力，授权与真实执行发生在后续流水线。',
    interview: '为什么 Tool Registry 与模型 Adapter 应当是两个边界？',
    shortAnswer: 'Registry 管能力与执行，Adapter 管线上协议；分开后工具可跨 provider，provider 可独立演进。',
    followUp: '流式 tool arguments 不完整时应在哪一层缓冲？',
  },
  {
    id: 's04', slug: 'cordis-lifecycle', title: 'Cordis Plugin、Scope 与 Effect', lesson: 's04-cordis-lifecycle',
    model: '插件把能力装入 Context；Scope 拥有其生命周期，Effect 同时登记副作用与逆操作。',
    problem: '只有 register 没有 dispose 的扩展系统，会留下监听器、服务和子进程，热重载后行为叠加。',
    mechanisms: ['Context 以服务名形成能力 seam', 'Plugin 在 Scope 内安装能力', 'Effect 注册 cleanup', '课程 Scope 顺序 await disposer；官方 Cordis 逆序启动清理并可并发等待异步 disposer'],
    sources: [{ path: 'docs/cordis-primer.md', label: '官方 Cordis primer' }, { path: 'docs/cordis-tutorial/02-lifecycle-and-effects.md', label: '官方 Lifecycle 与 Effect 教程' }],
    tradeoff: '可逆生命周期增加注册纪律，却让组合、卸载、测试隔离和故障清理可证明。',
    misconception: 'Everything is a Plugin 只是把所有文件命名为 plugin；它真正统一的是能力组合、作用域和生命周期所有权。',
    interview: 'Scope 与 Effect 分别解决什么问题？',
    shortAnswer: 'Scope 界定所有权和寿命，Effect 把一次副作用与其清理动作绑定，使卸载可逆。',
    followUp: '为什么 cleanup 通常要逆序执行？',
  },
  {
    id: 's05', slug: 'turn-step-waterfall', title: 'Turn、Step 与 Event Waterfall', lesson: 's05-turn-step-waterfall',
    model: 'Turn 是一次用户意图的边界，Step 是一次模型决策；Waterfall 让插件按顺序观察、改写或截断事件。',
    problem: '没有层级边界的消息循环无法准确插入 steering、统计用量或解释停止位置。',
    mechanisms: ['turn/start 包围多个 step', '每个 step 最多产生一次模型决策', 'Waterfall handler 显式调用 next', '不调用 next 即短路后续处理'],
    sources: [{ path: 'docs/architecture.md', label: '官方 Turn flow' }, { path: 'docs/cordis-primer.md', label: '官方 Waterfall 事件说明' }],
    tradeoff: 'Waterfall 比广播事件更强，也更依赖顺序、单次 next 和错误传播约束。',
    misconception: '一个 Turn 就是一条 message；一个 Turn 可以包含多次模型 Step 与 assistant/tool 往返。',
    interview: 'Event Waterfall 与普通 EventEmitter 的关键差别是什么？',
    shortAnswer: 'Waterfall 形成有序责任链，处理器可以包裹 next、改写值或短路；广播通常没有这种控制流。',
    followUp: '如何避免 handler 调用 next 两次？',
  },
  {
    id: 's06', slug: 'session-reconstruction', title: 'Session Log 与 Request Reconstruction', lesson: 's06-session-reconstruction',
    model: 'Append-only log 是事实源；模型请求、UI 和统计都是对同一事件序列的投影。',
    problem: '同时维护 messages、UI state 和 persistence 三份可变状态，崩溃后很难确定哪份是真实历史。',
    mechanisms: ['每个事件获得单调 seq', 'message 事件保留结构化内容块', 'request reconstruction 只投影模型可见事实', 'UI-only 事件不进入模型上下文'],
    sources: [{ path: 'packages/core/session/README.md', label: '官方 Append-only Session Log' }, { path: 'docs/subsystems/persistence.md', label: '官方 Persistence subsystem' }, { path: 'docs/subsystems/session.md', label: '官方 Session subsystem' }],
    tradeoff: '事件溯源换来回放与审计，但要求 schema 版本、投影性能和敏感数据保留策略。',
    misconception: 'Session 可以回放，就代表文件系统也能回滚；日志回放只重建运行事实，外部副作用仍需独立补偿。',
    interview: '为什么 Session Log 应是事实源而 messages 数组只是投影？',
    shortAnswer: '日志能保留 turn、tool、错误和控制事件；messages 只覆盖模型上下文，无法完整恢复运行语义。',
    followUp: '什么时候需要 snapshot，而不是每次从头重放？',
  },
  {
    id: 's07', slug: 'steering-resume-fork', title: 'Steering、Resume 与 Fork', lesson: 's07-steering-resume-fork',
    model: 'Steering 在当前 turn 的安全边界生效，follow-up 留给下一 turn；resume 重建同一分支，fork 复制不可变前缀。',
    problem: '用户中途改意图、进程重启或需要探索另一方案时，简单追加 user message 会混淆因果边界。',
    mechanisms: ['Inbox 区分 steer 与 follow-up', '消费行为也写入事件日志', '版本化 snapshot 恢复事件序列', 'fork 只复制指定 seq 之前的前缀'],
    sources: [{ path: 'packages/core/agent/README.md', label: '官方 Agent inbox contract' }, { path: 'packages/core/session/README.md', label: '官方 Session fork API' }, { path: 'docs/subsystems/session.md', label: '官方 Session recovery 说明' }],
    tradeoff: '更明确的控制语义需要额外事件类型，并规定何时允许注入和分叉。',
    misconception: 'Resume 应重新执行最后一个未完成工具；恢复必须依据事件边界判断，不能盲目重放有副作用的动作。',
    interview: 'Steering、follow-up、resume、fork 为什么不能共用一个 appendMessage？',
    shortAnswer: '它们作用的时间与分支语义不同；统一成消息会丢失当前步控制、下一轮排队、恢复和分叉边界。',
    followUp: '崩溃发生在 tool call 已记录但 result 未记录时怎么办？',
  },
  {
    id: 's08', slug: 'context-compaction', title: 'Context、Compaction 与信息损失', lesson: 's08-context-compaction',
    model: 'Session 保存完整事实，Context 只选择本次模型可见投影；Compaction 是有损变换，必须显式记录。',
    problem: '长任务超过模型窗口时，简单截断可能删除约束、工具因果或尚未解决的目标。',
    mechanisms: ['保留最近结构化消息', '把较早上下文压成可见 summary', '完整日志不被覆盖', '记录被替换数量与摘要来源'],
    sources: [{ path: 'packages/compaction/compaction/README.md', label: '官方 Compaction seam' }, { path: 'packages/compaction/compaction-basic/README.md', label: '官方 basic compaction' }, { path: 'packages/compaction/compaction-tool-result-pruner/README.md', label: '官方 tool result pruner' }],
    tradeoff: '压缩延长任务寿命，但摘要会引入信息损失和事实漂移，需要可审计边界。',
    misconception: 'Compaction 会删除原始历史；它只改变下一次模型请求的上下文投影，事实日志仍应保留。',
    interview: '如何设计可调试的 Compaction？',
    shortAnswer: '保留原始事件，记录压缩边界与摘要，把最近工具因果保持结构化，并允许比较压缩前后请求。',
    followUp: '哪些内容不应由模型摘要替代？',
  },
  {
    id: 's09', slug: 'tool-pipeline', title: 'Tool Pipeline、并发与取消', lesson: 's09-tool-pipeline',
    model: '一次工具调用依次经过解析、校验、授权、调度、执行和结果记录；并发与取消属于调度契约。',
    problem: '直接 Promise.all 所有 tool call 会让写操作竞态、取消失效并破坏事件可解释性。',
    mechanisms: ['参数错误变成 tool result 而非崩溃 turn', '连续 parallel-safe 调用进入并行段', 'exclusive 调用作为 barrier 等待前段并阻塞后段', 'AbortSignal 贯穿 adapter 与 tool context'],
    sources: [{ path: 'packages/core/tools/README.md', label: '官方 Tool pipeline' }, { path: 'packages/core/agent-loop/README.md', label: '官方 Agent Loop 并发与取消' }],
    tradeoff: '保守调度降低吞吐，却避免未知副作用并保留稳定顺序；明确声明后再获得并行。',
    misconception: 'Promise 被 reject，就代表底层进程已经终止；取消必须继续传播到真实执行器和子进程。',
    interview: '工具并发为什么应 opt-in？',
    shortAnswer: 'Harness 无法从名字推断副作用，默认串行能保护顺序；只有工具显式声明安全并行才可同时执行。',
    followUp: '并发结果应按完成顺序还是调用顺序写回？',
  },
  {
    id: 's10', slug: 'permission-sandbox', title: 'Permission 与 Sandbox', lesson: 's10-permission-sandbox',
    model: 'Permission 决定是否允许，path guard 约束路径，Sandbox backend 才限制进程、网络与主机能力；三层不可混称。',
    problem: '只有审批没有隔离时，被批准命令仍可越界；承诺沙箱却静默降级会制造虚假安全。',
    mechanisms: ['工具声明 read/write/execute/network 风险', 'Policy 对风险做 allow/deny', '词法 guard 与 realpath canonicalization 拒绝路径逃逸', '课程只检查 backend availability；真正 confinement 由外部 sandbox backend 提供'],
    sources: [{ path: 'packages/interaction/user-approval/README.md', label: '官方用户审批' }, { path: 'packages/sandbox/sandbox/README.md', label: '官方 Sandbox 服务与 fail-closed 边界' }, { path: 'packages/sandbox/sandbox-policy/README.md', label: '官方 Sandbox policy' }],
    tradeoff: 'Fail-closed 牺牲可用性以守住安全承诺；跨平台沙箱能力仍需明确列出覆盖范围。',
    misconception: '有用户审批就不再需要 OS sandbox；审批、路径守卫和执行隔离解决不同层次的问题，不能互相替代。',
    interview: 'Permission 与 Sandbox 的区别是什么？',
    shortAnswer: 'Permission 是产品策略决策，Sandbox 是执行时能力限制；前者允许也不意味着后者可以省略。',
    followUp: '为什么 sandbox unavailable 应该拒绝而不是回退？',
  },
  {
    id: 's11', slug: 'subagent-goal-workflow', title: 'Subagent、Goal 与 Workflow', lesson: 's11-subagent-goal-workflow',
    model: 'Goal 描述长期终止条件，Workflow 编排步骤，Subagent 是有所有权、取消和结算语义的子运行。',
    problem: '把所有复杂任务塞进一个 prompt，会丢失依赖、并行边界、失败归属和完成判断。',
    mechanisms: ['每个 Subagent 安装 Scope 所有的 Plugin，并由 Waterfall 改写请求', '同一次 Agent Loop 消费 Inbox、写入 Session Log 并压缩下一次模型请求', 'Tool Pipeline 只有通过 Permission 与 Sandbox 门禁后才执行', 'Subagent 结算后 Workflow 才允许 Job 与 Goal 完成'],
    sources: [{ path: 'packages/goal/goal/README.md', label: '官方 Goal' }, { path: 'packages/jobs/jobs/README.md', label: '官方 Jobs' }, { path: 'packages/subagent/subagent/README.md', label: '官方 Subagent' }, { path: 'packages/workflow/workflow/README.md', label: '官方 Workflow' }],
    tradeoff: '结构化控制面提升可观测性，但过度拆分会增加协调成本和上下文复制。',
    misconception: 'Subagent 只是一个普通 Promise；它还需要身份、生命周期、取消、结果归属和资源边界。',
    interview: 'Goal、Workflow 和 Subagent 各自解决什么问题？',
    shortAnswer: 'Goal 定义持续追求的完成条件，Workflow 定义过程，Subagent 提供隔离的子执行与结算。',
    followUp: '父任务取消时如何处理已运行的子任务？',
  },
  {
    id: 's12', slug: 'official-surfaces-plugin', title: 'Web、Headless、SDK 与官方插件', lesson: 's12-official-plugin',
    model: 'Mini DSH 用于学习契约；毕业项目切换到锁定官方运行时，通过 Workbench 启动多入口并实现真实 Cordis 插件。',
    problem: '课程若只停在自制循环，读者无法验证知识能否迁移到官方源码；若声称完整兼容又会误导。',
    mechanisms: ['Workbench 固定 @deepseek-ai/dsh@0.1.0-rc.5', 'Web、headless 与交互 CLI 均启动锁定官方运行时', 'SDK smoke 真实完成 JSON-RPC initialize 与 close', '毕业插件只依赖锁定 commit 的 Cordis 扩展契约'],
    sources: [{ path: 'apps/cli/README.md', label: '官方 CLI Web 与 Headless' }, { path: 'packages/sdk/client/README.md', label: '官方 SDK client' }, { path: 'docs/cordis-tutorial/01-first-plugin.md', label: '官方 Cordis plugin 教程' }],
    tradeoff: '版本锁保证课程可复现，但开发预览升级需要重新核验证据和插件契约。',
    misconception: 'Workbench 是 Mini DSH 的换皮；Workbench 实际启动锁定官方源码，课程代码只负责版本、进程和验证边界。',
    interview: '如何证明教学实现与官方 Harness 的边界既连接又不混淆？',
    shortAnswer: '共享概念映射和源码证据，但包名、CLI、身份标签与运行入口分开；最终插件在锁定官方包上验证。',
    followUp: '上游版本升级时，先核验哪些契约？',
  },
]

function sources(seed: ChapterSeed) {
  return seed.sources.map((source) => ({
    tier: 'A', label: source.label, url: `${upstream}/${source.path}`,
    commit, path: source.path, verifiedAt: '2026-08-14',
  }))
}

function splitMisconception(value: string) {
  const [wrong, ...correctionParts] = value.split('；')
  const correction = correctionParts.join('；').trim()
  if (!wrong?.trim() || !correction) throw new Error(`invalid misconception pair: ${value}`)
  return { wrong: wrong.trim(), correction }
}

function unifiedDiff(previousPath: string | undefined, currentPath: string): string {
  const args = previousPath
    ? ['diff', '--no-index', '--no-color', '--', previousPath, currentPath]
    : ['diff', '--no-index', '--no-color', '--', '/dev/null', currentPath]
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  if (result.status !== 0 && result.status !== 1) throw new Error(`cannot generate source diff: ${result.stderr}`)
  return result.stdout
    .replaceAll(previousPath ? resolve(root, previousPath) : '/dev/null', previousPath ?? '/dev/null')
    .replaceAll(resolve(root, currentPath), currentPath)
}

function lessonReadme(seed: ChapterSeed, previous?: ChapterSeed, next?: ChapterSeed): string {
  const guide = lessonGuides[seed.id]
  if (!guide) throw new Error(`${seed.id}: missing lesson guide`)
  const sourceLinks = seed.sources.map((source) => `- [${source.label}](${upstream}/${source.path})：课程只提取与本章相关的契约。`).join('\n')
  const mechanisms = seed.mechanisms.map((item) => `- ${item}`).join('\n')
  const observations = guide.observations.map((item) => `- ${item}`).join('\n')
  const directRun = seed.id === 's12'
    ? `pnpm workbench:doctor\npnpm workbench:prepare\npnpm workbench:sdk-smoke\npnpm workbench:plugin-smoke\n\n# 以下真实任务需要本地模型凭据\npnpm workbench -- --port 3080\npnpm workbench:headless -- "检查当前仓库并总结风险"\npnpm workbench:cli\npnpm workbench:sdk -- "修复测试并说明改动"`
    : `pnpm exec tsx lessons/${seed.lesson}/code.ts\npnpm exec vitest run lessons/${seed.lesson}/code.test.ts`
  const exercise = seed.id === 's12'
    ? '把 `code.ts` 的 marker 扩展成一个真实业务 Effect，保留 disposer，再运行 `pnpm workbench:plugin-smoke`。通过标准是官方 Loader 仍输出 `loaded -> disposed`。'
    : `先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“${seed.followUp}”开始；通过标准是本章测试和直接运行命令都成功。`
  const navigation = [
    previous ? `[上一章：${previous.title}](../${previous.lesson}/README.md)` : '[课程总览](../README.md)',
    next ? `[下一章：${next.title}](../${next.lesson}/README.md)` : '[官方 Workbench](../../apps/workbench/README.md)',
  ].join(' | ')
  const sourceIntroduction = seed.id === 's12'
    ? '[code.ts](./code.ts) 是真实官方 Cordis 插件源码，需要由 Workbench 的官方 Loader 加载；它不是可直接执行的 Mini DSH 累计实现。本章停止扩展 Mini DSH，切换到锁定官方运行时。本章只增加以下机制：'
    : `[code.ts](./code.ts) 是可直接运行的累计实现${previous ? `，并继续导出 [上一章源码](../${previous.lesson}/code.ts)` : ''}。本章只增加以下机制：`
  return `# ${seed.id.toUpperCase()} - ${seed.title}

## 工程问题

${seed.problem}

**心智模型：** ${seed.model}

## 本章新增

${sourceIntroduction}

${mechanisms}

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

\`\`\`bash
${directRun}
\`\`\`

## 预期观察

${observations}

## 动手练习

${exercise}

## 实现边界

${guide.implementationBoundary}

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
\`0.1.0-rc.5\` / commit \`${commit}\`：

${sourceLinks}

## 继续学习

${navigation}
`
}

async function chapter(seed: ChapterSeed, previousLesson?: string) {
  const evidence = sources(seed)
  const misconception = splitMisconception(seed.misconception)
  const guide = lessonGuides[seed.id]
  const lessonPath = `lessons/${seed.lesson}/code.ts`
  const testPath = `lessons/${seed.lesson}/code.test.ts`
  const [lessonSource, testSource] = await Promise.all([
    readFile(resolve(root, lessonPath), 'utf8'),
    readFile(resolve(root, testPath), 'utf8'),
  ])
  const diff = unifiedDiff(previousLesson ? `lessons/${previousLesson}/code.ts` : undefined, lessonPath)
  return {
    meta: {
      id: seed.id, slug: seed.slug, title: seed.title, artifact: seed.id === 's12' ? 'capstone' : 'runnable',
      summary: seed.model, learningOutcomes: [
        `解释${seed.title}解决的工程问题`, `运行 lessons/${seed.lesson} 的确定性测试`, '用锁定官方源码证据区分事实与课程推断',
      ],
    },
    mentalModel: { oneSentence: seed.model },
    problem: { question: seed.problem },
    mechanism: { steps: seed.mechanisms },
    runnableCode: {
      purpose: `运行本章累计实现：${seed.title}`, filename: lessonPath, language: 'typescript',
      code: lessonSource, testFilename: testPath, testCode: testSource,
      run: seed.id === 's12'
        ? ['pnpm workbench:doctor', 'pnpm workbench:prepare', 'pnpm workbench:sdk-smoke', 'pnpm workbench:plugin-smoke', 'pnpm workbench -- --port 3080', 'pnpm workbench:headless -- "检查当前仓库并总结风险"', 'pnpm workbench:cli', 'pnpm workbench:sdk -- "修复测试并说明改动"']
        : [`pnpm exec tsx ${lessonPath}`, `pnpm exec vitest run ${testPath}`],
      expected: seed.id === 's12'
        ? ['锁定官方源码已准备', '官方 SDK JSON-RPC initialize -> close 通过', '官方 Cordis 插件 loaded -> disposed']
        : guide.observations,
      boundary: guide.implementationBoundary,
    },
    sourceDiff: {
      from: previousLesson ? `lessons/${previousLesson}/code.ts` : '/dev/null', to: lessonPath,
      patch: diff,
      note: '此 unified diff 由课程磁盘源码生成；后续章节只能在上一章累计入口上新增机制。',
    },
    trace: {
      scenario: `执行 ${seed.title} 的最小验证`,
      events: seed.mechanisms.map((item, index) => ({
        seq: index + 1,
        owner: index === 0 ? 'caller' : seed.id === 's12' ? 'workbench / official-dsh' : 'mini-dsh',
        event: `step/${index + 1}`,
        stateChange: item,
      })),
      readingGuide: '沿 seq 观察状态所有权；源码证据用于对照官方契约，不表示 Mini DSH 是官方替代品。',
    },
    officialEvidence: {
      versionWarning: `所有官方事实固定在 ${commit.slice(0, 7)} / 0.1.0-rc.5；developer preview 可能不兼容升级。`,
      evidence,
    },
    courseResources: seed.id === 's12' ? [{
      label: 'Workbench 中文运行手册',
      url: 'https://github.com/adongwanai/learn-deepseek-harness/blob/main/apps/workbench/README.md',
      note: '包含 Web、Headless、CLI、SDK 的精确命令、凭据边界与故障排查。',
    }] : undefined,
    tradeoffs: { items: [{ decision: seed.title, judgment: seed.tradeoff }] },
    lab: seed.id === 's12' ? {
      goal: '完成从教学实现到锁定官方 DeepSeek Harness 的毕业验证',
      tasks: [
        '运行 workbench:doctor 与 workbench:prepare，确认锁定 commit',
        '运行 keyless SDK smoke，观察 JSON-RPC initialize 与 close',
        '运行 pnpm workbench -- --port 3080，并在 http://127.0.0.1:3080 打开官方 Web',
        '运行 pnpm workbench:headless -- "检查当前仓库并总结风险"',
        '运行 pnpm workbench:cli 或 pnpm workbench:sdk -- "修复测试并说明改动"；模型调用只使用本地环境凭据',
        '运行官方插件 smoke，观察 loaded 与 disposed',
        '把 lessons/s12-official-plugin/code.ts 改成一个真实业务插件并重跑验证',
      ],
      verify: ['pnpm workbench:sdk-smoke', 'pnpm workbench:plugin-smoke', '能指出 Mini DSH、Workbench 与官方 runtime 的所有权边界'],
      stretch: '使用 workbench:sdk 运行一次真实任务，并检查返回的 session 与最终回答。',
    } : {
      goal: `改动并验证 ${seed.title} 的一个边界条件`,
      tasks: [`阅读 lessons/${seed.lesson}/code.ts 与测试`, '先增加一个失败路径测试', '只修改本章机制使测试通过', `定位 ${seed.sources[0].path} 中的官方对应概念`],
      verify: [`pnpm exec tsx lessons/${seed.lesson}/code.ts`, `pnpm exec vitest run lessons/${seed.lesson}/code.test.ts`, '能口头说明课程实现与官方实现的差异'],
      stretch: '把事件输出为 JSONL，并检查 seq 与终止条件。',
    },
    misconceptions: { items: [misconception] },
    interview: {
      questions: [{
        id: `${seed.id}-q01`, question: seed.interview, shortAnswer: seed.shortAnswer,
        longAnswer: `${seed.shortAnswer} 回答时应先说明运行时所有权，再给出一个事件序列，最后指出失败或版本边界。`,
        rubric: { strong: '说清机制、事件顺序、失败边界并引用锁定源码。', partial: '能描述用途但缺少生命周期或错误语义。', weak: '只复述名词或把 Mini DSH 当成官方实现。' },
        commonMistakes: [misconception.wrong, '忽略 0.1.0-rc.5 是 developer preview。'],
        followUps: [seed.followUp, 'Mini DSH 对这一点做了哪些教学简化？'], evidence,
      }],
    },
    claims: [{ id: `${seed.id}-c01`, statement: seed.model, kind: 'course-mapping', boundary: '这是课程对锁定源码的教学映射。', evidence }],
  }
}

let previousLesson: string | undefined
for (const [index, configuredSeed] of seeds.entries()) {
  const configuredLesson = lessonById.get(configuredSeed.id)
  if (!configuredLesson) throw new Error(`${configuredSeed.id}: course.json missing lesson binding`)
  if (configuredSeed.lesson !== configuredLesson) throw new Error(`${configuredSeed.id}: generator lesson drift (${configuredSeed.lesson} != ${configuredLesson})`)
  const seed = { ...configuredSeed, lesson: configuredLesson }
  const directory = resolve(root, 'content/chapters', seed.id)
  await mkdir(directory, { recursive: true })
  await writeFile(resolve(directory, 'chapter.json'), `${JSON.stringify(await chapter(seed, previousLesson), null, 2)}\n`)
  await writeFile(resolve(root, 'lessons', seed.lesson, 'README.md'), lessonReadme(seed, seeds[index - 1], seeds[index + 1]))
  previousLesson = seed.lesson
}

const s01Path = resolve(root, 'content/chapters/s01/chapter.json')
const s01 = JSON.parse(await readFile(s01Path, 'utf8')) as Record<string, unknown>
const s01Lesson = 'lessons/s01-compare/code.ts'
const s01Test = 'lessons/s01-compare/code.test.ts'
const [s01Source, s01TestSource] = await Promise.all([
  readFile(resolve(root, s01Lesson), 'utf8'),
  readFile(resolve(root, s01Test), 'utf8'),
])
s01.runnableCode = {
  purpose: '用同一组需求轴生成选型解释，不做脱离任务证据的总分排名。',
  language: 'typescript', filename: s01Lesson, code: s01Source,
  testFilename: s01Test, testCode: s01TestSource,
  run: [`pnpm exec tsx ${s01Lesson}`, `pnpm exec vitest run ${s01Test}`],
  expected: ['输出 DeepSeek Harness 与“可组合的开放运行时”', '证据不足时退回固定任务集评测'],
  boundary: '这是教学决策树，不是性能排名；真实选型还需固定任务集、威胁模型、成本、延迟与维护能力。',
}
s01.sourceDiff = {
  from: '/dev/null', to: s01Lesson, patch: unifiedDiff(undefined, s01Lesson),
  note: 'S01 从可运行的同维度选型器开始，S02 再进入 Agent Loop。',
}
const evidence = ((s01.officialEvidence as { evidence?: unknown[] })?.evidence ?? []).slice(0, 2)
const priorInterview = s01.interview as { questionIds?: string[] } | undefined
s01.interview = {
  ...priorInterview,
  questionIds: comparisonBank.questions.flatMap((question) => question.id ? [question.id] : []),
  questions: [{
    id: 's01-q01', question: 'DeepSeek Harness、Claude Code 与 Pi 应该如何比较，而不滑向功能表？',
    shortAnswer: '先比较运行时责任、扩展模型、状态与安全边界，再区分官方事实和课程推断。',
    longAnswer: 'DSH 的明确差异是 Cordis 插件生命周期、append-only session 与 capability seams；产品成熟度和具体功能应按各自版本证据回答，不能从一个仓库外推全部产品行为。',
    rubric: { strong: '给出相同维度、锁定版本、源码证据和适用边界。', partial: '能说出差异但混合架构与产品功能。', weak: '只说哪个更强或罗列功能。' },
    commonMistakes: ['把闭源 Claude Code 的不可见内部实现当作已证实事实。', '把 Pi 的公开设计等同于所有同名项目。'],
    followUps: ['Cordis 的 Scope/Effect 相比普通插件注册多解决了什么？', '为什么课程不重写官方 219 个包？'],
    evidence,
  }],
}
await writeFile(s01Path, `${JSON.stringify(s01, null, 2)}\n`)
await writeFile(resolve(root, 'lessons/s01-compare/README.md'), s01Readme())
await writeFile(resolve(root, 'lessons/README.md'), lessonsIndex())

console.log(`Generated ${seeds.length} V1 chapter fixtures, all lesson guides, and the course index`)
