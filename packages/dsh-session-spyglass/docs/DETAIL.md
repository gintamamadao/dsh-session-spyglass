# 会话一眼看

右上角一枚常驻会话状态气泡，用最少的空间提示当前最需要处理的会话。

## 快速上手

- 点击气泡展开或收起面板，点击会话行跳转到对应会话。
- 空闲时查看最近 5 条会话；有活跃会话时，上方显示分类计数与活跃会话，下方补充去重后的最近会话。
- 拖拽气泡可调整位置；按 `Esc` 关闭并回到气泡。

## 状态与优先级

| 状态 | 气泡 | 含义 |
| --- | --- | --- |
| 等你处理 | 琥珀色实心圆 + 脉冲环 | 等你授权、回答或确认的会话 |
| 完成未读 | 绿色实心圆 | 已完成但未读的会话 |
| 运行中 | 蓝色实心圆 + 慢脉冲环 | 正在运行的会话 |
| 空闲 | 三点小气泡 | 没有进行中的会话 |

优先级为 **等你处理 > 完成未读 > 运行中 > 空闲**。气泡上的数字只统计最紧急的一类（超过 99 显示 `99+`）；展开后可同时看到各类非零计数。子代理不单独占行，其状态并入父会话；气泡面板会标出仍在运行或等待的子代理数量（「· N 子代理」）。

## 面板内容

- **活跃会话**：按优先级排序，最多显示 30 条，超出时提示剩余数量；每行显示标题、工作目录名、状态与等时长。
- **最近会话**：按宿主 `updatedAt` 倒序取 5 条，排除子代理、空会话及已列出的活跃会话；显示标题、工作目录名和最后活动时间。
- **会话面板「会话总览」**：DSH 会话面板中提供同内容的分栏，同样展示分类计数、活跃会话和最近会话；分栏显示时，右上角气泡自动让位，分栏收起后恢复。
- **无会话**：显示空状态提示。

界面文案跟随 DSH 语言设置，支持中文和英文；未取到翻译时退回中文。

## 交互与可访问性

- 气泡可拖拽，位置保存在本机，并自动限制在窗口可见范围内。
- 展开后焦点落到第一行；`Esc` 仅在焦点位于面板、气泡或页面空白时收起，不抢占输入框。
- 提供键盘焦点环；系统开启“减少动态效果”时停用脉冲动画。

## 数据与隐私

- 只读取 DSH 官方客户端状态：`uiSession.sessionStatus`（运行、等待交互、完成未读）与 `sessions.list`（标题、目录、更新时间等展示信息）。
- 不发起网络请求，不新增模型请求，不折叠或保存会话内容与事件历史。
- 唯一的本地持久化是气泡位置（`localStorage`）。
- 只做状态展示和会话跳转，不提供审批、回答或修改会话状态的操作；相关交互仍在 DSH 原生界面完成。

## 已知限制

- 「等你回答」对计划确认（`plan-review`）仅做措辞区分，尚未在真实界面单独验证。
- 等时长为页面首次观测到该状态的持续时间，页面刷新或插件重载后重置，不是宿主精确时间戳。
- “最近”按会话最后活动时间排序，不是上次阅读时间。
- 深色主题跟随 DSH 主题 token 推断，尚未在真实界面单独验收；旧内核不支持 `color-mix` 时对比度可能不足。

---

# Session Spyglass

A persistent session-status bubble in the top-right corner that uses as little space as possible to point at the session that currently needs you most.

## Quick start

- Click the bubble to expand or collapse the panel; click a session row to jump to that session.
- When idle, see the five most recent sessions. When sessions are active, category counts and active sessions appear above a deduplicated list of recent sessions.
- Drag the bubble to reposition it; press `Esc` to close it and return to the bubble.

## States and priority

| State | Bubble | Meaning |
| --- | --- | --- |
| Waiting for you | Amber solid dot + pulsing ring | A session waiting for your approval, answer, or confirmation |
| Unread | Green solid dot | A session that has finished but has not been read |
| Running | Blue solid dot + slow pulse ring | A session that is running |
| Idle | Three-dot bubble | No sessions in progress |

Priority is **Waiting for you > Unread > Running > Idle**. The number on the bubble counts only the most urgent category (`99+` above 99); expanding the panel shows every non-zero category count. Subagents do not get their own rows — their state rolls up into the parent session — and the popup panel notes how many subagents are still running or waiting ("· N subagent(s)").

## Panel content

- **Active sessions**: sorted by priority, up to 30 rows, with the remaining count shown when there are more; each row shows the title, working-directory name, state, and elapsed time.
- **Recent sessions**: the five most recent by host `updatedAt`, excluding subagents, blank sessions, and active sessions already listed; each row shows the title, working-directory name, and last-activity time.
- **Session-panel "Session overview"**: the DSH session panel includes a section with the same content — category counts, active sessions, and recent sessions. While the section is shown, the top-right bubble steps aside automatically and returns when the section is collapsed.
- **No sessions**: shows an empty-state message.

UI text follows the DSH language setting and supports Chinese and English; it falls back to Chinese when a translation is unavailable.

## Interaction and accessibility

- The bubble can be dragged; its position is stored locally and automatically clamped to the visible viewport.
- After expanding, focus moves to the first row; `Esc` closes only when focus is in the panel, on the bubble, or on the page body, so it does not take over inputs.
- Keyboard focus rings are provided; pulse animations are disabled when the system requests reduced motion.

## Data and privacy

- Reads only DSH official client state: `uiSession.sessionStatus` (running, waiting for interaction, completion unread) and `sessions.list` (title, directory, update time, and other display information).
- Makes no network requests, adds no model requests, and does not collapse or store session content or event history.
- The only local persistence is the bubble position (`localStorage`).
- Displays status and navigates to sessions only; it offers no approval, answer, or session-state modification actions — those interactions remain in DSH's native UI.

## Known limitations

- The "Waiting for you" label for plan review (`plan-review`) is only a wording distinction and has not been separately verified in the real UI.
- Elapsed time is how long this page has observed the state; it resets when the page refreshes or the plugin reloads and is not a precise host timestamp.
- "Recent" sorts by the session's last activity time, not by last-read time.
- The dark theme follows DSH theme tokens by inference and has not been separately verified in the real UI; on old kernels without `color-mix`, contrast may be insufficient.
