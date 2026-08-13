# DSH Workbench

Workbench 是课程维护的本地启动器：它下载、验证并构建**完整的官方 DeepSeek
Harness**，然后从锁定快照启动产品入口。它不是 Mini DSH 的换皮，也不代理或保存
模型凭据。

- 官方版本：`0.1.0-rc.5`
- 官方提交：`47f943859bef60e4160492346772ded9b24f765a`
- 本地缓存：`~/.cache/learn-dsh/<commit>`，可由 `DSH_WORKBENCH_CACHE` 覆盖

## 五分钟上手

先检查环境并准备锁定源码：

```bash
pnpm workbench:doctor
pnpm workbench:prepare
```

不需要 API Key 的两项毕业验证：

```bash
pnpm workbench:sdk-smoke
pnpm workbench:plugin-smoke
```

第一项真实启动官方 JSON-RPC runtime，完成 SDK `initialize -> close`；第二项把
S12 插件编译到官方 Cordis 类型上，经 profile/patch/Loader 加载并验证
`loaded -> disposed`。两项都不会请求模型。

## 产品入口

### Web Coding Agent

```bash
pnpm workbench -- --port 3080
```

浏览器打开 `http://127.0.0.1:3080`。官方 Web profile 默认只监听本机；不要在没有
额外认证和网络隔离时绑定 `0.0.0.0`。

### Headless 单次任务

```bash
pnpm workbench:headless -- "检查当前仓库并总结风险"
```

它实际运行 `dsh --profile headless <task>`，适合脚本和 CI。没有模型凭据时，官方
runtime 会明确返回 `MISSING_CREDENTIAL`，不会伪造回答。

### 交互式 Coding CLI

```bash
pnpm workbench:cli
```

该终端循环由课程 Workbench 提供，但每轮任务都经锁定的官方 TypeScript SDK 与
官方 JSON-RPC coding-agent composition 执行；它不是官方随库的 TUI。输入 `/exit`
退出。

### TypeScript SDK

```bash
pnpm workbench:sdk -- "修复测试并说明改动"
```

SDK 入口从锁定缓存加载 `@deepseek-ai/dsh-sdk-client`，显式启动官方
`dsh-jsonrpc-agent` 与 `examples/jsonrpc-agent/cordis.yml`，并在 `finally` 中关闭
子进程。如果官方 `turn/end` 以 `error` 结束，课程入口会保留错误码、
脱敏输出并以非零状态退出，不会把空回答当作成功。代码入口见
`src/sdk-example.mjs`。

## 凭据与模型

Workbench 不读取、不打印、不写入凭据；模型调用由官方进程从本地环境继承。至少
按官方 DeepSeek adapter 的要求提供 `DEEPSEEK_API_KEY`，其他 provider、模型、
base URL 与 profile 配置以锁定官方文档为准。不要把 `.env`、命令输出或会话日志
提交到仓库。

## 锁定与安全边界

`prepare` 只下载锁定 commit 的 archive，核对 release version，以官方
`pnpm-lock.yaml` 安装并构建，再通过 staging + 原子 rename 写入缓存。失败的 staging
会清理，因此可重试；已有但无法验证的非空缓存会被拒绝。Web、
Headless、SDK 和插件验证都会核对 repository、commit、版本与构建入口，
不会仅因为同名文件存在就启动。

所有启动参数都以数组传给 `spawn`，使用 `shell: false`。Workbench 会转发
`SIGINT`/`SIGTERM`，且只对自己产生的错误做凭据脱敏；官方进程输出仍属于官方进程。

## 官方入口边界

- Web：`dsh web [...app args]`
- Headless：`dsh --profile headless "task"`
- SDK runtime：`packages/examples/jsonrpc-demo/lib/bin.js` +
  `examples/jsonrpc-agent/cordis.yml`
- S12 插件：锁定源码的真实 `@deepseek-ai/cordis` + profile patch

锁定快照没有内置独立 TUI。官方文档曾示例通过外部 Git 仓库安装 `turtle-ui`，但该
仓库当前不可解析，因此 Workbench 不把它伪装成可复现交付。这里的交互 CLI 明确是
SDK 的薄终端前门，Agent runtime 仍为官方锁定实现。

## 常见问题

`Official source is not prepared`：先运行 `pnpm workbench:prepare`。

`MISSING_CREDENTIAL`：启动链已成功进入官方 runtime，但本地没有对应 provider 的
凭据；配置凭据后重试模型任务。两个 keyless smoke 不受影响。

缓存损坏或版本不符：删除**精确的 commit 缓存目录**后重跑 `prepare`。不要递归删除
宽泛目录。

原生桌面封装为可选后续项，不属于当前 V1 的必要交付。
