# Learn DeepSeek Harness

[在线中文课程](https://adongwanai.github.io/learn-deepseek-harness/) ·
[逐章实验](lessons/README.md) ·
[源码白皮书](docs/whitepaper/deepseek-harness-whitepaper.zh-CN.md) ·
[官方 Workbench](apps/workbench/README.md)

面向中文社区的 DeepSeek Harness 可运行源码课程：用 12 个高密度章节从零实现
Mini DSH，再把这些机制映射回锁定版本的官方 DeepSeek Harness。

本仓库有两个边界清晰的交付物：

1. `lessons/` 与 `packages/mini-dsh/`：逐章累积、无需 API Key 的教学实现；
2. `apps/workbench/`：准备并启动锁定提交的官方 DeepSeek Harness。

学习网站把每章组织为 Learn、Trace、Code、Diff、Lab、Interview 六个视图；白皮书
提供跨章节的源码地图与面试复习入口。课程对标 `learn-claude-code` 的不是页面外观，
而是“每章都能运行、每章只增加一个关键机制、最后迁移到真实上游代码”的学习闭环。
网页包含 12 道跨产品题与 12 道逐章题；白皮书另有 25 道从基础到架构深挖的独立题组。

Mini DSH 不是官方实现，也不承诺 API 兼容。学习网站位于 `apps/web/`，技术结论
固定到 DeepSeek Harness `0.1.0-rc.5` / commit `47f9438`，因为上游仍是
developer preview。

## 快速开始

```bash
pnpm install --frozen-lockfile
pnpm dev
```

运行教学实现：

```bash
pnpm mini-dsh -- run "检查这个仓库并总结结构"
```

准备并启动官方 Workbench：

```bash
pnpm workbench:doctor
pnpm workbench:prepare
pnpm workbench:sdk-smoke
pnpm workbench:plugin-smoke
pnpm workbench -- --port 3080
```

`prepare` 只下载并构建锁定提交；`workbench` 不会静默切换到 `latest`。模型凭据由
官方进程从本地环境或官方 Web UI 读取，本课程启动器不读取、不打印、不保存凭据。
完成 keyless smoke 后，可按场景使用 `workbench:headless`、`workbench:cli` 或
`workbench:sdk`。完整命令、凭据边界与故障排查见 Workbench 中文文档。

## 12 章路线

| 章节 | 机制 | 可验证产物 |
| --- | --- | --- |
| S01 | Harness、Claude Code、Pi 与 DSH | 同维度证据对比 |
| S02 | 最小 Agent Loop | 无网络 loop 与停止语义 |
| S03 | Tool Registry 与 DeepSeek Adapter | provider-neutral 工具边界 |
| S04 | Cordis Plugin、Scope 与 Effect | 可逆插件生命周期 |
| S05 | Turn、Step 与 Event Waterfall | 分层事件轨迹 |
| S06 | Session Log 与 Request Reconstruction | 追加日志与请求重建 |
| S07 | Steering、Resume 与 Fork | 稳定边界上的控制与分支 |
| S08 | Context、Compaction 与信息损失 | 不删除事实的有损投影 |
| S09 | Tool Pipeline、并发与取消 | 并行段、屏障与取消闭合 |
| S10 | Permission 与 Sandbox | 策略、路径 guard、隔离边界 |
| S11 | Subagent、Goal 与 Workflow | 子运行所有权与控制面 |
| S12 | Web、Headless、SDK 与官方插件 | 真实 Cordis 插件毕业项目 |

## 深入阅读

- [中文源码白皮书](docs/whitepaper/deepseek-harness-whitepaper.zh-CN.md)
- [证据分级与契约索引](docs/whitepaper/source-evidence.md)
- [逐章实验说明](lessons/README.md)
- [官方 Workbench](apps/workbench/README.md)
- [课程地图](content/course.json)

验证完整仓库：

```bash
pnpm content:check
pnpm typecheck
pnpm test
pnpm build
pnpm workbench:doctor
pnpm workbench:sdk-smoke
pnpm workbench:plugin-smoke
```

## V1 范围

V1 聚焦：12 章可运行课程、官方 DSH Workbench、源码证据白皮书和面试系统。
30 章百科、重写官方包图、另造完整 Coding Agent 与原生桌面壳均明确暂缓，待真实
学习反馈后再决定。机器可检查的课程地图见 `content/course.json`。

## 许可与商标

课程代码采用 MIT。DeepSeek Harness 及其他引用项目保留其各自许可与商标权利。
