# S05 - Turn、Step 与 Event Waterfall

一个用户 Turn 可以包含多次模型/工具 Step。拦截器无需修改 Agent Loop 就能继续、
改写或截断请求；控制权通过只能调用一次的 `next` 显式传递。
