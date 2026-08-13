# S04 - Cordis Plugin、Scope 与 Effect

能力通过 Context 安装；插件产生的副作用归 Scope 所有。Scope 销毁时按后进先出
顺序执行清理，让监听器、服务和资源的生命周期可以被验证。
