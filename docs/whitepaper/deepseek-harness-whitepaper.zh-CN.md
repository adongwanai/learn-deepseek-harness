# DeepSeek Harness 源码白皮书

> 从零实现 Agent Harness 的工程地图、源码导读与面试手册

## 摘要

DeepSeek Harness（下文简称 DSH）不是一个新模型，也不只是 DeepSeek API 的客户端。它是一套把模型接入会话、工具、文件系统、进程、权限、子 Agent 与多种交互入口的开源运行时。它最值得学习的不是“又一个能改代码的 Agent”，而是四个工程判断：把能力做成可替换的 seam；把运行时做成 Cordis 插件树；把模型可见历史建立在追加式事件日志上；把授权与执行隔离分层。

本白皮书服务两个目标：

1. 读完能解释 DSH 为什么这样设计，并能沿精确路径继续读官方源码。
2. 跟随 12 章路线，能从零写出 Mini DSH，而不是复刻官方全部包或再造一个同质化 Coding Agent。

V1 的最终交付应是“可运行的 Mini DSH 课程 + 可启动官方 DSH 的 Workbench + 源码证据与面试系统”。原生桌面壳、30 章全集和完整官方包图均延后。

## 1. 证据边界与阅读方法

### 1.1 锁定版本

| 对象             | 基线                                                                   | 能证明什么                                  |
| ---------------- | ---------------------------------------------------------------------- | ------------------------------------------- |
| DeepSeek Harness | `0.1.0-rc.5`，commit `47f943859bef60e4160492346772ded9b24f765a`        | 此快照的源码、文档与公开契约                |
| Pi               | `earendil-works/pi`，commit `6f707eb36064e82af9c1320a7634f4dfad21049b` | 此快照的开源核心与产品文档                  |
| Claude Code      | 2026-08-13 检索的官方文档                                              | 公开产品能力与契约，不证明未公开内部实现    |
| Cordis 论文      | `v8` / `948a07b`，_A Programming Paradigm for Spatiotemporal Composability_ | 设计动机，不证明 DSH 当前代码行为或安全效果 |

DSH 在锁定快照中仍标为 developer preview。[DSH@47f9438：`README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/README.md) 本文中的“官方行为”均指锁定提交，不暗示未来版本兼容。引用形式为“仓库名@短提交：精确路径”，链接直接固定到对应 commit。

### 1.2 五级证据

- A：锁定提交中的官方源码或随源码文档，可描述该快照行为。
- B：当前官方产品文档，可描述公开表面，需注明检索时间。
- C：官方论文，可解释设计思想，不能替代代码证据。
- D：作者或社区解释，只作为背景。
- E：课程推导或 Mini DSH 设计，必须标注“教学实现”。

用户提供的 88 页 PDF 是上述 Cordis 官方预印本，归 C 级；无可验证作者署名的中文整理归 D 级。本文只把 D 级材料用于呈现中文社区的常见问题，其中的技术结论仍需 A/B 级证据支持。本次没有取得身份与内容均可稳定核验的作者推文，因此不建立虚假的“推文证据”条目。尤其不能用论文证明“当前实现不会泄露凭据”，也不能从 Claude Code 的产品文档反推其内部事件总线。

### 1.3 三个必须分开的层次

阅读任何 Harness 时先问三组问题：

1. **模型层**：谁生成下一步内容？provider、model、stream 的契约是什么？
2. **Harness 层**：谁组装上下文、注册工具、记录事件、调度并发、恢复会话？
3. **执行边界**：谁批准动作，谁限制路径，谁真正约束子进程与操作系统资源？

模型更强不代表 Harness 更可靠；弹过确认框也不代表进程已经被隔离。

## 2. Harness 到底是什么

最小 Agent Loop 常写成：

```text
while true:
  response = model(messages, tools)
  if response has no tool call: return response
  results = execute(response.tool_calls)
  messages += response + results
```

这段代码证明了 tool calling 可以工作，却没有回答生产系统的问题：

- 用户运行中追加的信息进当前 step 还是下一个 turn？
- 两个只读工具能否并行，写操作怎样成为屏障？
- 取消 Promise 时，子进程是否也停止？
- 恢复会话后，能否重建模型当时真正看到的请求？
- 压缩后旧信息是否还能审计？
- 插件卸载时，监听器、定时器和服务怎样回收？
- “允许执行”和“只能触及工作区”由谁分别保证？

因此可以把 Harness 定义为：

> Harness 是模型与真实执行环境之间的状态化控制系统。它负责把输入变成可重建的模型请求，把模型意图变成受策略约束的效果，并为生命周期、恢复、取消、审计和扩展建立契约。

DSH 的默认产品可以读写项目、执行命令和调用子 Agent，但它的架构中心不是聊天窗口，而是插件、服务、事件和会话事实流。[DSH@47f9438：`docs/architecture.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/architecture.md)

## 3. DSH 总架构：组合优先于硬编码

### 3.1 一棵运行中的插件树

运行中的 DSH 是由 Cordis 配置装配出来的插件树。模型适配器、Tool Registry、Session Log、Agent Loop 自身都是插件。扩展通常不是修改 loop，而是在相邻位置挂载服务或监听扩展事件。[DSH@47f9438：`docs/architecture.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/architecture.md)

```text
Profile
├── base bundle
│   ├── credentials / settings / telemetry
│   ├── LLM adapters
│   ├── session / persistence
│   ├── tools / fs / shell / subprocess
│   └── approval / sandbox
├── surface bundle (web or headless)
├── profile cordis.patch.yml
├── home cordis.patch.yml
└── optional --patch overlays
```

Profile 是用户目录中的命名组合；bundle 是可分发的 Cordis 配置层。层叠顺序是 bundles、profile patch、home patch、命令行 patch。补丁按稳定 row id 定位，并替换目标 row 的整个 config，而不是深度合并。实际启动树可用 `dsh --profile web --dump-config` 检查。[DSH@47f9438：`apps/cli/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/apps/cli/README.md)

### 3.2 核心脊柱

| 包                   | 所有权                              | Context 入口       |
| -------------------- | ----------------------------------- | ------------------ |
| `core/session`       | 追加式事件日志、surface 投影        | `ctx.sessions`     |
| `core/system-prompt` | prompt section 与 tool schema 组装  | `ctx.systemPrompt` |
| `core/tools`         | scoped tool registry 与执行流水线   | `ctx.tools`        |
| `core/agent`         | Agent 接口、live registry、事件词汇 | `ctx.agents`       |
| `core/agent-loop`    | 默认 loop 的唯一具体实现            | `ctx.agentLoop`    |
| `llm/llm`            | 消息、流与 adapter seam             | `ctx.llm`          |

证据分别位于 [DSH@47f9438：`docs/subsystems/core.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/subsystems/core.md) 与 [DSH@47f9438：`docs/architecture.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/architecture.md)。

### 3.3 Capability Seam

DSH 把一项可替换能力拆成三种角色：

```text
Service Definition  <- stable interface
       ↑
Service Provider    <- local / remote / sandbox implementation
       ↑
Consumer            <- model-facing tool or another service
```

例如 Bash tool 不应自己决定怎样创建本地进程；它消费 shell/subprocess seam。部署方可以替换 provider，把执行世界移到远端或隔离环境，而无需重写模型工具与 Agent Loop。只有接口、实现或消费者中的单独一层，并不构成完整 seam。[DSH@47f9438：`docs/capability-seams.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/capability-seams.md)

面试时不要只说“解耦”。更准确的回答是：seam 明确谁拥有稳定接口、谁提供环境相关实现、谁消费能力，因此 provider replacement 可以跨越整套产品，同时让依赖方向可检查。

## 4. Cordis：Everything is a Plugin

### 4.1 Plugin、Context、Service

Cordis 插件可以是函数，也可以是带 `apply(ctx)` 的对象或 Service 子类。Context 是服务仓库，插件通过稳定 key 访问 `ctx.tools`、`ctx.llm`、`ctx.sessions` 等服务，而不是导入具体实现。`inject` 声明必需依赖；服务未满足时插件等待，而不是依赖人工控制加载顺序。[DSH@47f9438：`docs/cordis-primer.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/cordis-primer.md)

“Everything is a Plugin”不表示每个函数都做成插件。它表示产品能力、默认 loop 和适配器在同一种生命周期与组合模型中，没有一个只能通过打补丁修改的特权核心。

### 4.2 Scope 是所有权，不只是命名空间

Agent 拥有 `agent.ctx`。在这个 context 中注册的工具、prompt section 与监听器只服务相应 Agent，并在 Agent 释放时一起撤销。宿主级 registry 与跨 session 的 persistence 则不能随便移入 agent preset，否则会造成多份服务、消费者失联或历史列表分裂。[DSH@47f9438：`packages/core/agent/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/agent/README.md)

Scope 要回答的是“这项注册由谁拥有、对谁可见、何时失效”。把它理解成名字前缀会错过生命周期边界。

### 4.3 Effect 让资源可逆

监听器、服务注册与子插件本身就是 effect。定时器、连接、watcher 等 Cordis 不认识的资源，需要放进 `ctx.effect(() => disposer)`。插件卸载、热更新或必需服务丢失时，effect 会清理。[DSH@47f9438：`docs/cordis-tutorial/02-lifecycle-and-effects.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/cordis-tutorial/02-lifecycle-and-effects.md)

关键细节是：disposer 以逆注册顺序**开始**，但多个异步 disposer 可并发运行；需要严格顺序的清理步骤必须放在同一个 disposer 中自行 `await`。Mini DSH 若顺序等待所有 disposer，只能称为教学简化，不能声称与官方完全同构。

### 4.4 五种事件派发

| 模式        | 是否等待 | 语义                                  |
| ----------- | -------- | ------------------------------------- |
| `emit`      | 否       | 同步通知，忽略返回值                  |
| `parallel`  | 是       | 所有监听器并发完成                    |
| `serial`    | 是       | 按序等待，可由首个有效值 bail         |
| `bail`      | 否       | 同步按序，首个有效值短路              |
| `waterfall` | 依具体链 | around-middleware，通过 `next()` 委托 |

Waterfall listener 不调用 `next()` 就会短路后续链；调用时可包裹、修改或替换下游结果。这使 pre-step、request 和 tool pipeline 能被插件协作拦截。[DSH@47f9438：`docs/cordis-api/events.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/cordis-api/events.md)

[Cordis 论文@948a07b](https://github.com/cordiverse/paper/blob/948a07b369c62adb3b12e102458be5c18dfb69b9/paper.pdf)把 temporal composability（时间可组合性）限定为组件移除时恢复运行时追踪的环境修改，把 spatial composability（空间可组合性）描述为声明并响应组件依赖变化；`effect` 与 `coeffect` 在 `Context` 范式中统一管理作用和依赖。它还把 self-evolving agent harness 列为动机案例，并描述 Cordis 的 effect tracking、coeffect resolution、声明式 Loader、配置 reconciliation 和热更新。

这能解释这里为什么强调 scope、fiber、effect 与可卸载组合，但不能把“恢复环境修改”外推成任意文件、网络请求或外部系统副作用都能完全回滚。论文末尾仍把自演化 Harness 列为未来验证方向；当前 DSH 的具体状态机、并发清理、事件顺序和安全效果仍应以上述锁定源码和目标平台实测为准。

## 5. Agent Loop：Turn、Step 与 Event Waterfall

### 5.1 两级边界

在 DSH 中：

- Step：一次模型请求，加上该响应触发的工具调用。
- Turn：零个或多个 step；从一次输入被认领前开启，到没有待履行工作时结束。

一个被 pre-step 拒绝的首次输入仍可形成零 step turn。这样日志能记录“尝试过但未进入模型请求”，而不伪造 step。[DSH@47f9438：`docs/architecture.md#turn-flow`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/architecture.md#turn-flow)

### 5.2 一次完整轨迹

```text
turn/start
  claim next-step input + at most one next-turn message
  agent/pre-step waterfall
    reject -> no step
    enter(messages)
      step/start
      user/message*
      derive history + assemble prompt/tools
      agent/request waterfall
      llm/stream waterfall
      assistant/chunk*
      assistant/message
      tool/call*
      tools/pre-execute
      tools/execute
      tools/post-execute
      tool/result*
      step/end
      [tool continuation or steering -> next step]
  agent/turn-stopping
turn/end
```

`turn/*`、`step/*`、`user/message`、`assistant/*`、`tool/*` 是 durable session events；`agent/pre-step`、`agent/request`、`llm/stream` 和三个 `tools/*` 事件是运行时 waterfall。耐久事实与在途控制点不能混为一谈。[DSH@47f9438：`docs/architecture.md#events`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/architecture.md#events)

### 5.3 Inbox、Steering 与 Cancel

Agent inbox 有 `next-turn` 与 `next-step` 两条有序队列：

- `followup()` 放入独立的后续 turn，并唤醒 driver。
- `steer()` 面向最近的 step；空闲时可开启 turn，运行时在下一 step 边界消费。
- `inject()` 只为下一次 pre-step 排队上下文，不主动唤醒。

`cancel()` 终止当前活动；`keepInbox` 可保留尚未开始的排队工作。`whenIdle()` 只证明整个 Agent 到达静止，不把某条消息与某个最终回答做因果绑定。[DSH@47f9438：`docs/subsystems/core.md#the-agent-handle`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/subsystems/core.md#the-agent-handle)

这解释了为什么自动化 API 需要“receipt-to-idle interval”而不是简单等待 `send()` 返回：消息进入队列、被模型看到、Agent 最终空闲是三个不同事实。

## 6. Session Log：事实、投影与恢复

### 6.1 Event Sourcing 的真正含义

`Session` 是追加式事实源，模型消息历史由日志派生。它同时维护一层有序 surface 投影，用于高效生成模型可见消息和执行 compaction replacement。原始日志没有因为投影替换而删除。[DSH@47f9438：`packages/core/session/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/session/README.md)

```text
append-only events
  ├── audit / replay / persistence / transcript
  └── session.surface
        └── deriveMessages()
              └── next model request history
```

“Model-visible means logged”是这里的核心不变量：进入请求的历史必须能从日志重建。原始 `assistant/chunk` 也被保留，以服务回放和 UI fidelity。[DSH@47f9438：`docs/architecture.md#session-log`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/architecture.md#session-log)

### 6.2 Request Reconstruction

仅存聊天文本不够重建模型请求，因为 system prompt、tool schema、provider/model 与调用配置也会变化。`request/header` 保存非历史请求 envelope 的完整规范快照，reason 可为 `initial`、`resume` 或 `change`。`foldRequestHeader()` 选择最近快照；消息历史则由 surface 派生。[DSH@47f9438：`packages/core/session/README.md#request-header-reconstruction-request-headerts`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/session/README.md#request-header-reconstruction-request-headerts)

因此“恢复会话”和“重放同一请求”也不同：恢复意味着从耐久事实继续运行；精确重建还要求请求头、adapter 默认值和 surface 一致。

### 6.3 Resume

Persistence 后端负责读取与兼容处理，再把当前格式 seed 交给 Session；Agent registry 的 resume 路径加载持久会话并创建新的 live Agent。JSONL 或 SQLite 是可替换持久化实现，不属于 root Session 包本身。[DSH@47f9438：`packages/session/session-persistence/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/session/session-persistence/README.md)

崩溃恢复遇到未闭合工具调用时不能盲目假装失败或成功：官方区分“尚未记录为开始”与“已开始但结果未知”，后者要求根据只读性或幂等性确认外部状态后再重试。[DSH@47f9438：`packages/core/session/README.md#crash-repair-result`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/session/README.md#crash-repair-result)

### 6.4 Fork

`ctx.sessions.fork(source, boundary?, childSessionId?)` 选择截至 boundary 的前缀作为新 session seed，并记录 lineage。边界必须结束在 open turn 之外；默认使用当前最后事件。锁定版不支持从未加载的持久 session 直接 fork，也明确没有 Pi 式同文件 entry tree。[DSH@47f9438：`packages/core/session/README.md#public-api`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/session/README.md#public-api)

Fork 只分支 Harness 历史，**不会回滚外部副作用**。源分支已经写过的文件、发过的请求、启动过的服务仍存在。课程实现必须拒绝半个 turn 的分叉，并要求读者检查外部世界。

## 7. Context 与 Compaction：保留日志，改写未来输入

Context window 是有限预算，不能把“日志保存了”误解成“模型永远看得到”。DSH compaction seam 允许不同引擎决定怎样生成替代表面：basic compaction 用摘要 checkpoint 替换一段 surface；tool-result pruner 对旧工具结果做 content-only replacement。[DSH@47f9438：`packages/compaction/compaction/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/compaction/compaction/README.md)

```text
raw log:       A B C D E F G H     (仍保留)
surface before A B C D E F G H
surface after  S--------- F G H    (S 摘要替换 A..E)
```

替换改变之后的 `deriveMessages()`，但不删除 raw events。它也会从第一个被替换消息处破坏 KV cache 前缀复用。[DSH@47f9438：`packages/core/session/README.md#surface-types`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/session/README.md#surface-types)

Compaction 的信息损失需要显式讨论：

- 事实遗漏：摘要没保留约束、错误细节或未完成事项。
- 身份丢失：不同消息或工具结果被压成一段自然语言。
- 时序模糊：先后关系、失败重试与用户 steering 被弱化。
- 行为漂移：后续模型只看到摘要，可能得出与完整历史不同的行动。

所以 compaction 是“未来模型输入的有损投影”，不是日志压缩或数据库清理。安全审计必须读 raw log，不能只读 compacted surface。

## 8. Tool Pipeline：从函数调用到受控效果

### 8.1 Registry 与 DeepSeek Adapter 的边界

Tool Registry 拥有工具 schema、可见性、参数校验、执行管线与结果归一化；LLM adapter 负责把统一请求映射到 provider，并把 provider stream 转成统一 chunk。DeepSeek adapter 注册 `deepseek-official` route，不能把 provider 协议细节塞进工具或 loop。[DSH@47f9438：`packages/core/tools/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/tools/README.md)；[DSH@47f9438：`packages/llm/llm-deepseek/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/llm/llm-deepseek/README.md)

### 8.2 执行流水线

```text
model tool call
  -> resolve + validate
  -> tools/pre-execute waterfall
  -> approval ask (if requested)
  -> monotonic guards
  -> tools/execute waterfall
  -> tool body
  -> tools/post-execute waterfall
  -> final content normalization
  -> tools/result notification
  -> durable tool/result event
```

Pre-execute 可以 allow、deny 或 ask；不可逆的 monotonic guard 位于可扩展策略之后，防止后续插件重新放行已拒绝的调用。Post-execute 可以接受、屏蔽、替换允许的结果或增加上下文。最终只有一个规范化模型可见结果进入 session。[DSH@47f9438：`docs/tool-execution-pipeline.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/tool-execution-pipeline.md)

### 8.3 Parallel Pool 与 Exclusive Barrier

工具 definition 可根据**本次参数**声明 `isConcurrencySafe`。只有分类器严格返回 `true` 才是 `parallel`；未知、隐藏、未声明、无效或分类器抛错都 fail closed 为 `exclusive`。Agent Loop 把连续 parallel 调用放入有界滚动池，exclusive 调用形成排序屏障：它等待前池清空、独占执行，后续调用再继续。[DSH@47f9438：`packages/core/tools/README.md#parallel-execution`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/tools/README.md#parallel-execution)

只有 dispatch/tool body 可以重叠；策略、耐久结果与附加上下文仍保持模型顺序。Mini DSH 若采用“批次中出现任意 exclusive 就整批串行”，应标注为保守教学简化，而不是官方算法。

### 8.4 Cancellation 的传播

取消不是 `Promise.race` 后丢弃结果。Agent turn 的 `AbortSignal` 进入 tool execution，工具与底层 subprocess provider 必须协作终止实际工作；外层还要等待 quiescence，避免被取消的工作晚到并污染下一个 turn。超时通常作为 `tools/execute` 的 around wrapper，而不是直接写进每个工具。[DSH@47f9438：`packages/core/agent/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/core/agent/README.md)

面试追问“AbortSignal 是否保证子进程已死”时，正确答案是：不保证。Signal 是协作通知；执行 provider 需要把它映射为进程树终止，并在 teardown 中等待收敛。

## 9. 安全分层：Permission 不是 Sandbox

### 9.1 四层模型

| 层                           | 回答的问题                               | 不能证明什么                   |
| ---------------------------- | ---------------------------------------- | ------------------------------ |
| Tool policy                  | 这个调用按规则 allow / ask / deny？      | 进程无法绕过规则               |
| User approval                | 用户是否批准这一次扩大权限？             | 被批准的程序只做声明动作       |
| Path guard                   | 目标路径词法或规范化后是否在允许根内？   | 子进程、网络、设备、凭据被隔离 |
| Sandbox / execution provider | 操作系统或远端执行世界实际允许触及什么？ | 业务行为正确、没有社会工程攻击 |

Approval service 是一次性人机决策组合；没有 answerer、headless 无法提问或用户拒绝时，ask 应转为 deny。[DSH@47f9438：`packages/interaction/user-approval/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/interaction/user-approval/README.md)

### 9.2 路径检查的常见幻觉

原始字符串 `startsWith(workspace)` 会遭遇前缀碰撞与 `..`；先 `path.resolve()` 能消除点段，却仍然只是词法归一化，不能解决符号链接或检查到使用之间的竞态。要谈实际文件边界，至少需要 canonicalization、对不存在目标的父链处理，以及由执行后端统一约束 fs 与 subprocess。

课程当前 Mini DSH 的 `policy.ts` 若只做词法路径检查，就必须命名为 **policy + lexical path guard**，不能叫 OS sandbox。一个 `sandboxAvailable: true` 布尔值也不是隔离证明。

### 9.3 DSH 官方 Sandbox 的边界

DSH 的 `SandboxProvider` 负责把请求的 sandbox mode/policy 变成 confined argv；local backend 按平台选择 runner，并在无法建立所请求 enforcement 时抛出 unavailable，体现 fail-closed。[DSH@47f9438：`packages/sandbox/sandbox/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/sandbox/sandbox/README.md)；[DSH@47f9438：`packages/sandbox/sandbox-local/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/sandbox/sandbox-local/README.md)

但锁定版 sandbox 词汇明确聚焦**文件效果**，不自动覆盖网络、syscall、device 或 credential。`workspace-write` 的名字不能被扩写成“完整主机隔离”。要获得更强边界，应替换 subprocess/fs 的执行世界，使用容器、microVM 或受控远端 provider，并重新验证凭据注入和网络策略。

### 9.4 安全结论应怎样表述

错误：

> DSH 有 workspace-write，所以 Agent 是安全的。

可辩护：

> 在锁定提交中，DSH 将 approval 与 sandbox provider 分层，并在本地后端无法建立所请求文件 enforcement 时失败关闭；其公开契约同时声明该 sandbox 词汇不覆盖网络、设备、syscall 与凭据，因此部署仍需独立威胁建模。

## 10. 从一个 Agent 到编排系统

这四项能力不能合并成一个 `ControlState` 来解释，因为它们拥有不同对象、时间尺度和故障语义。

### 10.1 Subagent：创建另一个执行主体

Subagent seam 抽象 provider，可以路由到进程内新建、从稳定边界 fork、ACP、Claude Code、Codex 或 DSH SDK 等后端。父 Agent 获得的是委派能力，不应假设所有 provider 共享同一内存、工具集或取消实现。[DSH@47f9438：`packages/subagent/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/subagent/README.md)

需要分别考虑：父子 lineage、delegation depth、provider 路由、子 Agent 权限、取消传播和结果收集。

### 10.2 Goal：同一 Session 的持续目标

Goal service 管理同一 session 内的 objective；Goal round driver 在 Agent 空闲、目标已激活且仍有轮次容量时安排同 session 后续 round。它不是后台进程管理器，也不是任意多 Agent DAG。[DSH@47f9438：`packages/goal/goal/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/goal/goal/README.md)；[DSH@47f9438：`packages/goal/goal-round-driver/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/goal/goal-round-driver/README.md)

### 10.3 Job：长时间运行工作的句柄注册表

Job registry 管理 start、snapshot、wait、stop 与 terminal delivery。Job 有 owner fence；停止中的状态、生产者结算和调用者取消等待是不同事件。锁定版 registry 是进程内契约，持久化或跨进程后端仍需重新设计 identity、restart 与 ownership。[DSH@47f9438：`packages/jobs/jobs/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/jobs/jobs/README.md)

### 10.4 Workflow：模型编写的编排脚本

Workflow seam 执行可以 fan out subagents 的脚本。当前 engine 在 worker thread 中执行脚本；这是运行机制，不等同于 OS 安全沙箱。`WorkflowRun.result` 用 stop reason 表达失败或取消，holder 必须 dispose。事件只暴露 observe-only run info，不交出取消权限。[DSH@47f9438：`packages/workflow/workflow/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/workflow/workflow/README.md)

锁定版明确限制包括：没有 workflow journaling/resume、没有保存或嵌套 workflow、没有统一 token budget、foreground collection only。它不是已经具备容错恢复的通用工作流引擎。

### 10.5 四者对照

| 能力     | 核心对象                   | 生命周期               | 典型问题             |
| -------- | -------------------------- | ---------------------- | -------------------- |
| Subagent | child Agent                | 父子委派区间           | 谁执行子任务？       |
| Goal     | objective / rounds         | 同一 session 可持续    | 当前目标是否完成？   |
| Job      | long-running handle        | start 到 terminal/stop | 后台工作状态是什么？ |
| Workflow | script run / child fan-out | 一次 holder-owned run  | 多个子任务怎样编排？ |

## 11. Web、Headless 与 SDK：同一内核的不同前门

### 11.1 Web

`dsh web` 是 `--profile web` 的别名。Web profile 在 base bundle 上增加 browser application 所需插件；它不是独立重写 Agent 语义的桌面产品。锁定提交没有官方原生 desktop app。[DSH@47f9438：`apps/cli/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/apps/cli/README.md)

因此课程 Workbench 的合理职责是：帮助配置并启动锁定官方 DSH、展示证据与课程状态，而不是暗示自己就是官方桌面 Agent。

### 11.2 Headless

Headless bundle 不挂 Host、HTTP server、Web runtime 或 browser plugin。它创建一个 fresh persisted Agent，提交一条普通用户消息，等待 quiescence，flush Session，输出该区间最后一条非空 assistant text，然后退出。它只接收一个任务，没有交互式追问入口。[DSH@47f9438：`packages/bundle/headless/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/bundle/headless/README.md)

### 11.3 TypeScript / Python SDK

TypeScript SDK 通过 stdio JSON-RPC 驱动一个完整 DSH 子进程。`DeepSeekHarness` 提供 owned-run 高层 API，`HarnessClient` 提供低层 request/subscription；SDK 本身不注册 Cordis 服务，真正模型体验由子进程加载的 `cordis.yml` 决定。[DSH@47f9438：`packages/sdk/client/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/sdk/client/README.md)

`run()` 收集消息 receipt 到下一次 whole-agent idle 的区间，`finalResponse` 是该区间最后一个 root-session assistant text，不是协议层证明的“这条 prompt 唯一对应回答”。锁定版 SDK wire 也没有 mid-turn 或 per-prompt cancel；放弃运行意味着关闭 runtime。

### 11.4 产品边界结论

锁定官方源码随库交付可运行 Web 产品、one-shot headless profile 和 SDK runtime；它没有内置独立交互 TUI。课程 Workbench 另提供一个官方 SDK 的薄交互 CLI，每轮仍由锁定 JSON-RPC coding-agent composition 执行。官方文档示例提到的外部 `turtle-ui` 仓库当前不可解析，因此不属于本课程的可复现基线。本课程的 V1 也不是“重写一个完整官方桌面 Agent”。准确说法是：

> 我们实现一个教学用 Mini DSH，并提供启动官方 Web、Headless、SDK runtime 和课程 CLI 前门的 Workbench；原生桌面壳与另造完整 Coding Agent 产品延期。

## 12. DSH、Claude Code 与 Pi

### 12.1 同一把尺子

| 维度         | DeepSeek Harness                                  | Claude Code                                                   | Pi                                                                                      |
| ------------ | ------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 产品中心     | 可组合开源 Agent 运行时 + Web/headless            | 成熟多入口编码产品                                            | 小核心、终端优先的开放 Harness                                                          |
| 核心可审计性 | MIT 仓库含核心、CLI、Web 与测试                   | 有公开仓库和公开扩展/SDK 契约，但不能据此声称完整内部核心开源 | MIT 仓库含 agent core、coding agent、TUI、multi-provider API                            |
| 扩展单位     | Cordis service/event/effect/profile               | 官方 plugins、skills、agents、hooks、MCP/LSP 等产品契约       | 同进程 TypeScript extensions、tools、commands、events                                   |
| 会话         | append-only events + surface，稳定 turn 边界 fork | 官方支持 persist/resume/fork；本文不推断内部日志算法          | JSONL entry tree 与 `/tree`、`/fork`、`/clone`                                          |
| Provider     | 明确 LLM seam，含 DeepSeek 与 pi-ai 路线          | 围绕 Claude 产品；按官方当前文档描述支持的 provider 表面      | `pi-ai` 多 provider                                                                     |
| 默认安全边界 | approval 与文件效果 sandbox 分层，边界有明确限制  | 官方权限规则与 Bash sandbox；按官方限制项评估                 | 官方明确不内置限制 fs/process/network/credential 的 permission system，默认继承进程权限 |
| 多 Agent     | subagent seam + workflow engine                   | 官方 subagents/teams/background/SDK 产品能力                  | 核心重心是可扩展单 Agent；组合通常经 extension/SDK/相邻项目                             |

DSH 事实来源见前述锁定路径。Pi 对照锁定于 [Pi@6f707eb：`README.md`](https://github.com/earendil-works/pi/blob/6f707eb36064e82af9c1320a7634f4dfad21049b/README.md)、[Pi@6f707eb：`packages/agent/README.md`](https://github.com/earendil-works/pi/blob/6f707eb36064e82af9c1320a7634f4dfad21049b/packages/agent/README.md) 与 [Pi@6f707eb：`packages/coding-agent/README.md`](https://github.com/earendil-works/pi/blob/6f707eb36064e82af9c1320a7634f4dfad21049b/packages/coding-agent/README.md)。Claude Code 仅使用 2026-08-13 的 [官方 Overview](https://code.claude.com/docs/en/overview)、[Permissions](https://code.claude.com/docs/en/permissions)、[Sandboxing](https://code.claude.com/docs/en/sandboxing) 与 [Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) 契约。

### 12.2 三个最容易混淆的词

**Turn**：DSH 的 turn 可含零到多个 step；Pi 的公开 agent loop 术语把一次模型响应与工具执行称为 turn。不能按名字直接比较计数。

**Fork**：DSH 从完成 turn 的稳定前缀创建 child session；Pi 还拥有同文件 entry tree；Claude Code 官方 fork 契约描述会话历史分支，不等于文件系统快照。

**Plugin/Extension**：DSH 插件覆盖运行时服务与默认 loop；Claude Code plugin 是公开产品扩展包；Pi extension 是同进程 TypeScript 扩展。它们的权限、替换范围和卸载语义不等价。

### 12.3 怎样选

- 要今天就用成熟、多端的编码产品：优先评估 Claude Code。
- 要读懂一个较小、终端优先、容易快速修改的开源 Harness：优先研究 Pi。
- 要研究微内核插件生命周期、能力 seam、事件源会话与产品组合：DSH 的差异最明确。

这不是智能或性能排名。模型、任务集、网络、工具配置和审批成本不一致时，不能从架构表推导胜负。

## 13. 从零构建 Mini DSH：12 章路线

这条路线对标 `learn-claude-code` 的“每章得到可运行增量”，但终点不是复制 DSH 全仓，而是理解核心机制后接回官方实现。

| 章  | 从零实现的增量                         | 必须理解的官方边界                         | 可验收结果                                   |
| --- | -------------------------------------- | ------------------------------------------ | -------------------------------------------- |
| S01 | 三方证据矩阵                           | 产品能力不等于内部实现                     | 能用同一尺度解释 DSH/Claude/Pi               |
| S02 | 最小 Agent Loop                        | turn 与 step 分离                          | fake adapter 可跑完整 tool round             |
| S03 | Tool Registry + DeepSeek adapter       | registry 与 provider seam 分离             | 同一 loop 可换 fake/DeepSeek adapter         |
| S04 | Plugin、Scope、Effect                  | disposer 所有权与异步清理差异              | 卸载插件后无残留注册                         |
| S05 | Turn/Step 事件 + waterfall             | durable event 与 live interception 分离    | trace 可显示短路与包裹顺序                   |
| S06 | Append-only Session + reconstruction   | request header 与 history 都需重建         | 从日志还原下一次请求                         |
| S07 | Steering、Resume、Fork                 | fork 只能在完成 turn 边界                  | 半 turn fork 失败，外部副作用有警告          |
| S08 | Surface + compaction                   | raw log 保留，未来输入有损                 | 比较压缩前后模型可见消息                     |
| S09 | Tool pipeline + scheduler + cancel     | parallel rolling pool 与 exclusive barrier | 并发 trace、取消传播、结果有序               |
| S10 | Policy + approval + execution boundary | path guard 不是 sandbox                    | 显示拒绝、ask、隔离不可用失败                |
| S11 | Subagent、Goal、Job、Workflow          | 四个独立生命周期                           | 可委派、可追踪目标/后台工作/编排             |
| S12 | Web/headless/SDK/CLI + 官方插件        | 教学 runtime、课程前门与官方 Cordis 分开   | SDK initialize/close 与插件 lifecycle smoke  |

### 13.1 每章的固定交付契约

每章都应包含：mental model、失败问题、机制图、可运行代码、与前章 diff、trace、锁定官方证据、trade-off、lab、误区和面试卡。只放一份宽泛 `docs/architecture.md` 不能证明细粒度行为。

### 13.2 最终毕业项目

毕业项目不是自定义一个长得像 Cordis 的接口，而是真实官方插件：

1. 依赖锁定版 `@deepseek-ai/cordis` 与所需 DSH service types。
2. 导出真实 `apply(ctx)`，用 `ctx.effect(() => disposer)` 或官方 registry helper 注册。
3. 提供可审计的 profile/`cordis.patch.yml`。
4. 对锁定官方包完成编译。
5. 启动官方 DSH 做 smoke test，并记录挂载、行为与卸载证据。

只有满足这些条件，课程才能声称“写了一个真实官方插件”。

## 14. 面试系统：25 个高频问题

### L1：必须会（1-10）

#### 1. DeepSeek Harness 与 DeepSeek 模型是什么关系？

DSH 是运行时与 SDK，模型是其中可替换的生成能力。DSH 负责上下文、工具、会话、权限和交互入口；DeepSeek adapter 只是 `ctx.llm` 的一个 provider 路由。

#### 2. 为什么说 Agent Loop 不只是 while 循环？

生产 loop 还要定义 turn/step、消息接纳、请求重建、工具策略、并发、取消、恢复和耐久事件顺序。while 循环是控制流骨架，不是完整契约。

#### 3. DSH 中 turn 和 step 的区别？

Step 是一次模型请求及其工具执行；turn 从输入被认领前开始，可含零到多个 step，直到没有工具 continuation 或 steering 等待处理。

#### 4. “Everything is a Plugin”解决什么？

它把默认 loop、adapter、session、tool 等置于同一组合和生命周期模型，使扩展通过挂载相邻插件完成，并能按 scope 卸载，而不是修改特权核心。

#### 5. Scope 与 Effect 各自负责什么？

Scope 决定注册的所有者、可见范围与失效时间；Effect 把资源取得与 disposer 绑定，确保插件卸载时撤销。

#### 6. Session Event Log 与聊天记录有何不同？

聊天记录通常只有最终消息；Session Log 还保存 turn/step、chunks、tool call/result、request header、inbox 与扩展事件，是恢复、审计和投影的事实源。

#### 7. Resume 和 Fork 有何不同？

Resume 沿原 session id 和历史继续；Fork 从稳定完成边界创建带 lineage 的新 session。两者都不会回滚文件或网络等外部副作用。

#### 8. Permission 和 Sandbox 有何不同？

Permission/approval 决定动作是否获准；sandbox/execution provider 约束获准程序实际能触及的资源。前者是授权，后者是 enforcement。

#### 9. 为什么未知工具调用默认 exclusive？

并发安全需要正面证明。分类器未声明、返回异常或参数无效都无法证明不会竞争状态，因此 fail closed 为 exclusive。

#### 10. Headless 与 SDK 的区别？

Headless 是单任务 profile，完成后输出文本并退出；SDK 通过 JSON-RPC 驱动长期拥有的完整 runtime，能订阅结构化事件和复用 session。

### L2：进阶（11-20）

#### 11. 为什么 durable events 与 live events 要分域？

Durable events 是跨重启事实，必须可序列化、可重放；live events 携带 Agent、signal、`next()` 等进程内控制权。混合会让恢复依赖不可持久对象，或让日志错误地拥有运行时 authority。

#### 12. Waterfall 中忘记调用 `next()` 会怎样？

它会短路后续 listener。这对拥有决策的策略是功能，对只想观察或注释的插件则是 bug。

#### 13. 为什么 `whenIdle()` 不是某条 prompt 的 response future？

因为 steering、injection 和排队工作可能在 idle 前共同执行。它观察整个 Agent 的静止点，不提供 prompt 到 assistant message 的唯一因果映射。

#### 14. Request reconstruction 为什么需要 header？

历史消息之外，provider、model、system prompt、tools schema、session prefix 和调用配置都会影响输出。只重放消息不能重建原请求。

#### 15. Surface replacement 如何兼顾压缩与审计？

它只替换未来 `deriveMessages()` 使用的 surface entries，raw append-only events 仍保留供 transcript、审计与恢复检查。

#### 16. Compaction 为什么会破坏 KV cache？

摘要替换了早期消息，从第一个差异处开始请求前缀变化；即使 raw log 不变，provider 看到的 token prefix 已不同。

#### 17. Exclusive barrier 的正确调度是什么？

连续 parallel-safe 调用进入有界滚动池；遇到 exclusive 先 drain 前池，再独占到 commit 边界，之后才开放后续调用。不是“整批只要有写就全部串行”。

#### 18. AbortSignal 为什么不足以实现取消？

它只是通知。工具、网络库和 subprocess provider 必须监听并停止底层资源；宿主还应等待 quiescence，处理不合作实现的超时或强制终止。

#### 19. 符号链接为什么能绕过简单 path guard？

词法路径位于 workspace 下，不代表解析后的 inode 仍在 workspace。需要 realpath/canonicalization、父目录策略以及底层执行 enforcement，并考虑检查到使用的竞态。

#### 20. 为什么 Goal、Job 与 Workflow 不能合成一个状态对象？

Goal 是同 session objective，Job 是长任务句柄与 terminal lifecycle，Workflow 是 holder-owned 编排 run；它们的 ownership、持久性、取消和失败契约不同。

### L3：架构深挖（21-25）

#### 21. 如何设计一个可替换的远程执行 seam？

先定义与环境无关的接口和身份/取消/结果契约，再让本地与远程 provider 实现；所有 shell、fs、PTY、LSP 消费统一执行世界。还要明确凭据注入、网络、路径映射、流控、断线与幂等恢复。

#### 22. 如何验证“模型可见内容都可重建”？

在每次发请求前，从日志和 request header 独立派生 canonical request，与实际 adapter 输入比较；所有注入内容必须有 durable source event，不能让 UI 或插件旁路直接改 messages。

#### 23. Fork 继承 outcome unknown 事实后怎样处理？

DSH 不能从 open turn 直接 fork；crash repair/resume 会先为已开始但无结果的调用写入 durable `TOOL_OUTCOME_UNKNOWN` 修复结果，之后的稳定边界 fork 才可能继承它。历史分支不改变外部世界：应按 read-only/idempotent 分类，可验证则查询外部状态，不可验证且有副作用则询问用户，禁止盲目重试。

#### 24. 如何审查一个“fail-closed sandbox”声明？

检查所请求 enforcement 的精确定义、平台 runner 探测、启动自测、不可用时是否拒绝、fs 与 subprocess 是否共享边界，以及明确不覆盖的 network/syscall/device/credential。布尔配置或单元测试不能单独证明隔离。

#### 25. 为什么 DSH 值得做成课程而不是重写产品？

课程价值在可迁移机制：插件所有权、事件溯源、可重建请求、调度与安全分层。完整产品重写会把时间耗在 UI 和包数量上，却降低读者完成率；最终接回官方插件才能证明知识迁移。

## 15. 源码导航：问题驱动，而不是按目录漫游

| 你要回答的问题             | 先读                                               | 再深入                                                                                                               |
| -------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 产品怎样组合               | `docs/architecture.md`                             | `apps/cli/README.md`、`packages/boot/app-boot/README.md`                                                             |
| Cordis 怎样加载与卸载      | `docs/cordis-primer.md`                            | `docs/cordis-tutorial/02-lifecycle-and-effects.md`、`vendor/cordis/src/`                                             |
| 一轮如何推进               | `docs/architecture.md#turn-flow`                   | `packages/core/agent-loop/README.md`、`docs/subsystems/core.md`                                                      |
| 工具怎样注册与执行         | `packages/core/tools/README.md`                    | `docs/tool-execution-pipeline.md`、`packages/core/tools/src/index.ts`                                                |
| DeepSeek 请求怎样适配      | `packages/llm/llm-deepseek/README.md`              | `docs/subsystems/llm-streaming.md`                                                                                   |
| 模型历史从哪里来           | `packages/core/session/README.md`                  | `docs/subsystems/session.md`、persistence packages                                                                   |
| 怎样 resume/fork           | `packages/core/session/README.md`                  | `packages/session/session-persistence/README.md`                                                                     |
| 压缩怎样不删历史           | `packages/compaction/compaction/README.md`         | basic 与 tool-result-pruner READMEs                                                                                  |
| 并发与取消怎样交互         | `packages/core/tools/README.md#parallel-execution` | agent-loop scheduler tests、subprocess packages                                                                      |
| ask 与 sandbox 谁负责      | `packages/interaction/user-approval/README.md`     | `packages/sandbox/sandbox/README.md`、`packages/sandbox/sandbox-local/README.md`、`packages/fs/fs-sandbox/README.md` |
| 子 Agent 怎样替换 provider | `packages/subagent/subagent/README.md`             | 各 subagent backend README                                                                                           |
| 长任务怎样管理             | `packages/jobs/jobs/README.md`                     | `packages/jobs/tool-jobs/README.md`                                                                                  |
| 工作流有哪些硬限制         | `packages/workflow/workflow/README.md`             | worker-thread 与 tool-workflow packages                                                                              |
| 自动化怎样驱动 runtime     | `packages/sdk/client/README.md`                    | sdk protocol/server 与 Python SDK                                                                                    |

建议每次阅读只画四样东西：owner、input、durable output、failure/teardown boundary。包多并不可怕；没有问题意识地按目录遍历才会失控。

## 16. 结论

DSH 给 Agent 工程的答案不是“把循环写得更长”，而是建立正式边界：

1. 用 Cordis 把服务、事件和 effect 放进可卸载的插件树。
2. 用 capability seam 隔开接口、provider 与模型消费者。
3. 用 Turn/Step 和 waterfall 定义在途控制顺序。
4. 用 append-only Session Log 与 surface 区分事实和模型上下文。
5. 用 barrier、signal 与 quiescence 管理并发和取消。
6. 用 approval、path policy 和 sandbox 分层描述安全，拒绝把一个布尔开关当作隔离。
7. 用 subagent、goal、job、workflow 的独立契约支撑长任务，而不是制造一个含混的“多 Agent 状态”。

因此，这个项目值得做，但边界必须保持克制：让读者真正从零写出核心机制，再通过真实官方插件和 Workbench 接回 DSH。一个高完成率、可运行、可证据回溯的 12 章课程，比 30 章目录或另一个完整 Coding Agent 更有长期价值。

## 附录 A：剩余不确定性与版本风险

1. DSH 为 pre-release，session format 当前仍不承诺广泛兼容；升级后应重新锁 commit 并跑证据审计。
2. Claude Code 官方文档会持续变化，本文只陈述 2026-08-13 可见产品契约，未验证其未公开内部实现。
3. Pi 已从历史 `badlogic/pi-mono` 路线迁移到 `earendil-works/pi`；比较必须携带仓库身份与 commit。
4. Cordis 论文只用于解释设计动机；其自演化 Harness 仍属未来验证方向，不能证明当前 DSH 的安全性、性能或生产就绪。用户提供的中文二级解读也不独立证明技术行为。
5. 不同操作系统的 DSH local sandbox runner 与 enforcement 能力不同；部署结论必须在目标平台单独验证。
6. SDK 的 prompt-to-idle 收集不是 prompt-level causal response；需要强因果结果的应用应在协议扩展前自行保守处理。
7. Workflow 在锁定版没有 journaling/resume，不适合直接承诺进程崩溃后的编排续跑。
8. 本课程 Mini DSH 中凡与官方不同的 disposer、scheduler、path guard 或 fork 语义，都必须显式标注教学简化。

## 附录 B：一页复习卡

```text
Harness = model + context + tools + state + policy + execution + surfaces

Cordis:
  Context stores services
  Scope owns visibility/lifetime
  Effect owns reversal
  Waterfall owns cooperative interception

Loop:
  Turn = 0..N Steps
  Step = 1 model request + its tools
  durable events != live events

Session:
  raw append-only log -> surface -> deriveMessages
  resume continues identity
  fork copies stable prefix, never rolls back effects
  compaction replaces surface, not history

Tools:
  pre -> approval -> guard -> execute -> post -> durable result
  proven safe => parallel pool
  unknown/unsafe => exclusive barrier
  AbortSignal requires cooperating executor

Security:
  permission != path guard != sandbox != full host isolation

Orchestration:
  subagent = another actor
  goal = same-session objective
  job = long-running handle
  workflow = holder-owned orchestration run
```
