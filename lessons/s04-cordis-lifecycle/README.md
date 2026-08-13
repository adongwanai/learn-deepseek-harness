# S04 - Cordis Plugin、Scope 与 Effect

## 工程问题

只有 register 没有 dispose 的扩展系统，会留下监听器、服务和子进程，热重载后行为叠加。

**心智模型：** 插件把能力装入 Context；Scope 拥有其生命周期，Effect 同时登记副作用与逆操作。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现，并继续导出 [上一章源码](../s03-tools-adapter/code.ts)。本章只增加以下机制：

- Context 以服务名形成能力 seam
- Plugin 在 Scope 内安装能力
- Effect 注册 cleanup
- 课程 Scope 顺序 await disposer；官方 Cordis 逆序启动清理并可并发等待异步 disposer

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s04-cordis-lifecycle/code.ts
pnpm exec vitest run lessons/s04-cordis-lifecycle/code.test.ts
```

## 预期观察

- 直接运行会依次显示 plugin:loaded、plugin:disposed，销毁后服务变为不可用。
- 重复提供同名服务或在已销毁 Scope 上登记 Effect 会立即失败。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“为什么 cleanup 通常要逆序执行？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

这是 Cordis 生命周期的教学缩写，不是兼容实现；官方 Cordis 还有 Fiber、事件和更完整的异步清理语义。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方 Cordis primer](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/cordis-primer.md)：课程只提取与本章相关的契约。
- [官方 Lifecycle 与 Effect 教程](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/docs/cordis-tutorial/02-lifecycle-and-effects.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：Tool Registry 与 DeepSeek Adapter](../s03-tools-adapter/README.md) | [下一章：Turn、Step 与 Event Waterfall](../s05-turn-step-waterfall/README.md)
