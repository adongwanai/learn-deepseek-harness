# S08 - Context、Compaction 与信息损失

完整 Session 不会被删除。Compaction 只改变下一次模型请求：用显式摘要替换较早
消息，同时原样保留最近的结构化上下文，因此信息损失可以被定位和审计。

```bash
npx vitest run lessons/s08-context-compaction
```
