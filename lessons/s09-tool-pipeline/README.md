# S09 - Tool Pipeline、并发与取消

畸形参数会变成可观察的工具错误，而不是让整个 Turn 崩溃。连续声明
`mode: parallel` 的调用组成并行段，exclusive 调用是段与段之间的屏障；
取消通过 `AbortSignal` 传播。

```bash
npx vitest run lessons/s09-tool-pipeline
```
