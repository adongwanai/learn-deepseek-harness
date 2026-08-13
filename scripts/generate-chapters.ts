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
    mechanisms: ['ControlState 区分 plan/todo/goal/job', 'Job 只允许合法状态转换', 'Subagent id 唯一且每个任务恰好结算一次', 'Workflow 按显式步骤传递值'],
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

async function chapter(seed: ChapterSeed, previousLesson?: string) {
  const evidence = sources(seed)
  const misconception = splitMisconception(seed.misconception)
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
        ? ['pnpm workbench:prepare', 'pnpm workbench:sdk-smoke', 'pnpm workbench:plugin-smoke']
        : [`pnpm exec vitest run ${testPath}`],
      expected: seed.id === 's12'
        ? ['锁定官方源码已准备', '官方 SDK JSON-RPC initialize -> close 通过', '官方 Cordis 插件 loaded -> disposed']
        : ['本章测试全部通过'],
      boundary: seed.id === 's12'
        ? '两项 smoke 均不发起模型请求；Web、Headless、CLI 和 sdk run 才需要用户在本地提供模型凭据。'
        : '课程使用确定性 fake adapter，不需要模型凭据。',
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
    tradeoffs: { items: [{ decision: seed.title, judgment: seed.tradeoff }] },
    lab: seed.id === 's12' ? {
      goal: '完成从教学实现到锁定官方 DeepSeek Harness 的毕业验证',
      tasks: [
        '运行 workbench:doctor 与 workbench:prepare，确认锁定 commit',
        '运行 keyless SDK smoke，观察 JSON-RPC initialize 与 close',
        '分别启动官方 Web、Headless 或交互 CLI；模型调用只使用本地环境凭据',
        '运行官方插件 smoke，观察 loaded 与 disposed',
        '把 lessons/s12-official-plugin/code.ts 改成一个真实业务插件并重跑验证',
      ],
      verify: ['pnpm workbench:sdk-smoke', 'pnpm workbench:plugin-smoke', '能指出 Mini DSH、Workbench 与官方 runtime 的所有权边界'],
      stretch: '使用 workbench:sdk 运行一次真实任务，并检查返回的 session 与最终回答。',
    } : {
      goal: `改动并验证 ${seed.title} 的一个边界条件`,
      tasks: [`阅读 lessons/${seed.lesson}/code.ts 与测试`, '先增加一个失败路径测试', '只修改本章机制使测试通过', `定位 ${seed.sources[0].path} 中的官方对应概念`],
      verify: [`npx vitest run lessons/${seed.lesson}`, '能口头说明课程实现与官方实现的差异'],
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
for (const configuredSeed of seeds) {
  const configuredLesson = lessonById.get(configuredSeed.id)
  if (!configuredLesson) throw new Error(`${configuredSeed.id}: course.json missing lesson binding`)
  if (configuredSeed.lesson !== configuredLesson) throw new Error(`${configuredSeed.id}: generator lesson drift (${configuredSeed.lesson} != ${configuredLesson})`)
  const seed = { ...configuredSeed, lesson: configuredLesson }
  const directory = resolve(root, 'content/chapters', seed.id)
  await mkdir(directory, { recursive: true })
  await writeFile(resolve(directory, 'chapter.json'), `${JSON.stringify(await chapter(seed, previousLesson), null, 2)}\n`)
  previousLesson = seed.lesson
}

const s01Path = resolve(root, 'content/chapters/s01/chapter.json')
const s01 = JSON.parse(await readFile(s01Path, 'utf8')) as Record<string, unknown>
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

console.log(`Generated ${seeds.length} V1 chapter fixtures and normalized s01 interview card`)
