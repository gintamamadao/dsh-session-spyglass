/**
 * dsh-session-spyglass · 宿主半
 *
 * 本插件的数据全部来自浏览器端已存在的官方状态：
 *   ctx.uiSession.sessionStatus → 每会话 { running, pendingInteraction, completionUnread }
 * 因此宿主这一半不做任何事，只提供一个 Loader 行，让浏览器半随插件激活。
 *
 * 早期版本曾在这里折叠 session/event 并自建 HTTP 路由；桌面端页面跑在
 * dsh-app:// 下，自建路由在渲染进程里不可达，已废弃。
 */

export function apply(): void {
  // 无宿主行为：保留行是为了让 package.json 的 dsh.client 被加载。
}
