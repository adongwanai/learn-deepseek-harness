# S12 - Web、Headless、SDK 与官方插件毕业项目

课程在这里停止扩展 Mini DSH，切换到锁定的官方源码。`code.ts` 是一个可由
官方 Cordis Loader 加载的插件：它直接导入 `@deepseek-ai/cordis` 的 `Context`
类型，导出官方约定的 `apply(ctx, config)`，并用
`ctx.effect(() => disposer)` 把资源清理绑定到插件 fiber。

先完成 Workbench 的两条 keyless 毕业链：

```bash
pnpm workbench:prepare
pnpm workbench:sdk-smoke
pnpm workbench:plugin-smoke
```

SDK smoke 从锁定缓存加载官方 TypeScript SDK，启动官方 JSON-RPC runtime，完成
`initialize -> close`，不提交 prompt。插件 smoke 不会 mock Cordis，它会：

1. 用锁定上游安装的 TypeScript 和 `@deepseek-ai/cordis` 编译 `code.ts`；
2. 在临时 `DSH_HOME` 创建一个零 bundle profile；
3. 通过该 profile 的 `cordis.patch.yml` 插入插件；
4. 启动锁定提交的官方 `dsh --profile`，观察 `loaded` 后发送 `SIGTERM`；
5. 验证官方卸载路径通过 `ctx.effect` 写出 `disposed`。

零 bundle profile 不挂载 LLM、Agent 或 Provider。smoke 还会从子进程环境中移除
常见模型凭据，所以它证明的是“官方 profile/patch/Loader/Cordis 集成可启动并清理”，
不是一次模型推理。

有模型凭据后，再分别体验完整产品入口：

```bash
pnpm workbench -- --port 3080
pnpm workbench:headless -- "检查当前仓库"
pnpm workbench:cli
pnpm workbench:sdk -- "检查当前仓库"
```

Web 与 Headless 是锁定官方 CLI profile。交互 CLI 是课程提供的 SDK 薄前门，每轮
仍由官方 JSON-RPC coding-agent composition 执行；它不是锁定仓库自带的官方 TUI。

手工接入现有 profile 时，先将插件发布或编译为 profile 可解析的模块，再在该
profile 的 `cordis.patch.yml` 中插入：

```yaml
- insert:
    - id: learn-dsh-course-evidence
      name: '/absolute/path/to/code.js'
      config:
        markerPath: '/absolute/path/to/lifecycle.jsonl'
```

Profile 的用户 patch 会排在 bundle layers 之后；插件模块必须能从 profile 或绝对
路径解析。官方来源证据：

- `docs/cordis-tutorial/01-first-plugin.md`
- `docs/cordis-tutorial/02-lifecycle-and-effects.md`
- `packages/boot/app-boot/src/profile.ts`
- `apps/cli/src/profile-boot.ts`
- `packages/sdk/client/README.md`

以上路径均对应锁定提交 `47f943859bef60e4160492346772ded9b24f765a`。
