# S03 - Tool Registry 与 DeepSeek Adapter

相对 S02，本章把工具放进稳定的注册与分发边界，并把 DeepSeek 风格的流式事件
归一化为内部响应。增加工具或更换模型供应方都不再需要修改 Agent Loop。

```bash
pnpm exec vitest run lessons/s03-tools-adapter/code.test.ts
```
