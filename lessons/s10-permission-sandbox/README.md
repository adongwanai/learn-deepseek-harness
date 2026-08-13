# S10 - Permission 与 Sandbox

Permission 决定某项风险是否获准；执行隔离限制获准操作实际能触达的范围。
本章实现 policy、词法路径 guard、现有路径 canonicalization，以及隔离后端缺失时
fail closed 的检查。它没有实现 subprocess、network、credential 或 OS confinement，
因此不是一个 sandbox backend。

```bash
npx vitest run lessons/s10-permission-sandbox
```
