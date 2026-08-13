# S10 - Permission 与 Sandbox

## 工程问题

只有审批没有隔离时，被批准命令仍可越界；承诺沙箱却静默降级会制造虚假安全。

**心智模型：** Permission 决定是否允许，path guard 约束路径，Sandbox backend 才限制进程、网络与主机能力；三层不可混称。

## 本章新增

[code.ts](./code.ts) 是可直接运行的累计实现，并继续导出 [上一章源码](../s09-tool-pipeline/code.ts)。本章只增加以下机制：

- 工具声明 read/write/execute/network 风险
- Policy 对风险做 allow/deny
- 词法 guard 与 realpath canonicalization 拒绝路径逃逸
- 课程只检查 backend availability；真正 confinement 由外部 sandbox backend 提供

行为契约在 [code.test.ts](./code.test.ts)，修改实现前先阅读失败边界。

## 运行

从仓库根目录执行：

```bash
pnpm exec tsx lessons/s10-permission-sandbox/code.ts
pnpm exec vitest run lessons/s10-permission-sandbox/code.test.ts
```

## 预期观察

- 有 read 权限且 Sandbox Backend 可用时返回“只读结果”。
- Sandbox Backend 不可用时即使 Policy 允许也会 fail closed；越界路径和外部符号链接同样被拒绝。

## 动手练习

先在 [code.test.ts](./code.test.ts) 增加一个失败边界，再只修改 [code.ts](./code.ts) 使测试通过。建议从“为什么 sandbox unavailable 应该拒绝而不是回退？”开始；通过标准是本章测试和直接运行命令都成功。

## 实现边界

路径守卫不是 OS 沙箱；本章没有限制 subprocess、network、credential、syscall 或 device。

课程实现用于暴露机制，不宣称与官方 API 兼容。下列事实固定到 DeepSeek Harness
`0.1.0-rc.5` / commit `47f943859bef60e4160492346772ded9b24f765a`：

- [官方用户审批](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/interaction/user-approval/README.md)：课程只提取与本章相关的契约。
- [官方 Sandbox 服务与 fail-closed 边界](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/sandbox/sandbox/README.md)：课程只提取与本章相关的契约。
- [官方 Sandbox policy](https://github.com/deepseek-ai/deepseek-harness/blob/47f943859bef60e4160492346772ded9b24f765a/packages/sandbox/sandbox-policy/README.md)：课程只提取与本章相关的契约。

## 继续学习

[上一章：Tool Pipeline、并发与取消](../s09-tool-pipeline/README.md) | [下一章：Subagent、Goal 与 Workflow](../s11-subagent-goal-workflow/README.md)
