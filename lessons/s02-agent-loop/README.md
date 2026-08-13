# S02 - 最小 Agent Loop

心智模型：模型只决定下一步动作，Harness 负责执行并把观察结果回填。
第一章只需要一个循环和一个确定性工具，就能把控制边界讲清楚。

```bash
pnpm exec tsx lessons/s02-agent-loop/code.ts
```

示例模型是固定脚本，因此无需 API Key 也能重复运行：它先请求 `echo`，
收到工具结果后再输出最终答案并停止。
