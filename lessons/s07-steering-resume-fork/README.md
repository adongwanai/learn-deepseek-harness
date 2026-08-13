# S07 - Steering、Resume 与 Fork

本章增加两类收件箱语义和两类持久化语义：Steering 在当前 Turn 的安全边界生效，
follow-up 留在下一轮；Resume 恢复同一分支，Fork 复制不可变事件前缀。

Fork 只接受完整 Turn 结束后的稳定边界。它复制已记录状态，不会回滚文件、
子进程、网络请求或其他外部副作用。

```bash
npx vitest run lessons/s07-steering-resume-fork
```
