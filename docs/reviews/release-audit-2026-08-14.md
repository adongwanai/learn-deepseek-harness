# V1 发布审计 - 2026-08-14

本记录面向中文社区，固定 DeepSeek Harness `0.1.0-rc.5` / `47f9438`。它记录本次
多 Agent 审查发现、修复和可重复验证，不把审查者自报完成当作最终证据。

## 审查分工

| 方向 | 独立审查重点 | 结论 |
| --- | --- | --- |
| 范围与准确性 | V1 是否误称为官方重写、桌面产品或完整 TUI | 通过；原生桌面壳继续明确延期 |
| Workbench 与安全 | SDK 错误语义、锁定快照、进程清理、凭据传递 | 通过；四个官方入口共用 commit/version 验证，真实 keyless SDK/plugin smoke 通过 |
| 教学内容 | 12 章累计链、误区/纠正、S12 所有权与毕业路径 | 通过；11 章误区已拆成独立的“错误说法 / 正确理解”并加入内容门禁 |
| Web 与视觉 | 390/1440 视口、空页面、长代码、白皮书导航、版本警告 | 通过；72 个路由状态无页面级溢出或空视图 |
| 自动化质量 | 单测、类型、构建、链接、浏览器、截图、减少动态效果、基础无障碍 | 通过；命令见下方 |

## 本轮阻断项与处理

1. SDK 原入口只能展示说明，无法从课程仓库解析上游包。现改为只从已验证的锁定
   checkout 加载构建产物，并真实启动官方 JSON-RPC runtime。
2. 锁定上游没有内置独立 TUI。课程提供官方 SDK 的薄交互 CLI，复用一个
   `HarnessSession`；文档明确它不是官方随库 TUI。
3. S01 的 `trace.rows` 未被前端读取，导致三者对比主入口空白。现渲染为语义表格。
4. 390px 的 Code 页被长 `pre` 反向撑宽。现限制 grid item 宽度，仅代码块内部横滚。
5. 白皮书沿用 S01 的标题、证据和完成状态。现有独立标题、目录、深链和当前页状态。
6. `developer-preview` 只存在于数据文件。现每个技术页面都显示中文变更警告。
7. 多章“错误/纠正”完全重复。现由生成器产出真实错误命题与对应纠正。
8. 生成后的 S02-S12 `correction` 仍以错误命题开头，前端又把对象拍平成普通正文。现生成器从源数据拆分两者，前端显式标注“错误说法 / 正确理解”，`content:check` 会拒绝前缀污染。
9. SDK 原先只输出 `finalResponse`，官方 `turn/end { error }` 可能被误判为空回答成功。现保留官方错误码、脱敏输出并以非零状态退出；无凭据实测为 `MISSING_CREDENTIAL` / exit 1。
10. Web/Headless 原先只检查 CLI 文件是否存在。现 Web、Headless、SDK 与插件验证共同核对 repository、commit、root/CLI package version 与真实构建入口。
11. 非 TTY 输入不再写入交互提示符，课程 CLI 可稳定消费管道中的多行 prompt。
12. S11 原先只把前章导出串起来，单次 Agent Run 会绕过部分机制。现以一次确定性
    集成毕业运行真实经过 Plugin/Scope、Waterfall、Session/Inbox、Compaction、
    Tool Pipeline、Permission/Sandbox、Subagent、Workflow 与 Goal。
13. Provider streaming 原先容许结束后事件、重复结束和 tool call/finish reason 冲突。
    现统一 fail closed，并加入协议边界测试。
14. S01 与课程总入口原先不在生成器完整所有权下，S12 还把官方插件误写为可直接运行。
    现生成器负责全部课程 README，门禁校验 12 章拓扑，S12 明确由官方 Loader 加载。
15. R10 原先缺少真实链接请求、reduced-motion 断言和版本化截图。现 CI/Pages 检查
    55 个唯一 URL，Playwright 验证减少动态效果并保存桌面/移动固定视口截图基线。

## 可重复验证

```bash
pnpm content:check
pnpm repository:check
pnpm links:check
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost pnpm test:e2e
pnpm workbench:doctor
pnpm workbench:sdk-smoke
pnpm workbench:plugin-smoke
```

最近结果：Vitest 15 files / 58 tests；Workbench 20 tests；Playwright 双视口 17 passed、
1 skipped，并扫描 12 章 × 6 个视图；55 个唯一证据与课程 URL 可达；官方 SDK `initialize -> close`；官方 Cordis 插件 `loaded -> disposed`；
官方 Web 在 `curl --noproxy '*'` 下 HTTP 200 且含完整插件 manifest。普通
`curl localhost` 在部分本机代理环境可返回 502，这是代理截获而非 Workbench 故障。

## 明确保留的边界

- 课程不证明未来 DSH 版本兼容，也不从 Cordis 论文推导当前安全或性能结论。
- Workbench 不读取或保存模型凭据；模型调用的错误与能力以官方 runtime 为准。
- 浏览器 axe 基线暂不阻断颜色对比规则；视觉审查另行覆盖明暗主题和焦点可见性。
- 主 Web bundle 约 616 KB，构建仅警告；后续可继续按视图拆包。
- GPT Image 2 概念封面是独立发布项，必须完成 Baoyu 参数确认、生成和视觉复核后才计入交付。

## 发布状态

公开交付已完成。PR #1 合并为 `531d0b3` 后，主分支 CI 与 Pages 部署均成功；公开站点
加载 `assets/index-COkuyyBd.js`。线上复验确认课程源码入口、
`lessons/s01-compare/code.ts`、S12 Workbench 中文手册、CLI 与 SDK 命令均存在，
S12 Code 深链返回 HTTP 200。
