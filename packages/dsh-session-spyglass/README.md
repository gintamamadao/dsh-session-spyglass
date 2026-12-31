# Session Spyglass（会话一眼看）

A lightweight session-status bubble in the top-right corner of the DeepSeek Harness (DSH) Web interface. Published as `dsh-session-spyglass`.

## 中文

DeepSeek Harness（DSH）Web 界面右上角的常驻会话状态气泡。

### 功能

- **一眼看到重点**：有活跃会话时显示实心色圆 + 数字，只统计最紧急的一类：等你处理 > 完成未读 > 运行中。
- **空闲不打扰**：没有进行中的会话时显示三点小气泡。
- **点开即可跳转**：查看分类计数、活跃会话与最近 5 条会话；点击会话行进入对应会话，按 `Esc` 关闭。界面支持中文和英文，跟随 DSH 语言切换。
- **顺手调整**：支持拖拽和键盘操作，并适配“减少动态效果”；位置仅保存在本机。
- **本地运行**：基于 DSH 客户端已有会话状态展示，不发起网络请求。

完整规则与已知限制见 [详细说明](docs/DETAIL.md)。

### 安装

#### 从 DSH 插件市场 / npm

在 DSH 的**插件**页点击**添加插件**，输入 `dsh-session-spyglass`。也可以在终端执行：

```bash
dsh plugin --profile <profile> add dsh-session-spyglass
```

无需配置项或 API Key。安装后即可在页面右上角看到气泡。

#### 从本地源码

```bash
pnpm install
pnpm build
```

然后在 DSH 的**插件**页添加目录 `packages/dsh-session-spyglass` 的绝对路径。

### 开发

需要 Node.js 22+ 与 pnpm 11。仓库使用单一根锁文件：

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
```

### 隐私与边界

- 只做状态展示和会话跳转，不替代 DSH 原生审批卡，也不修改 DSH 的会话状态。
- 不发起网络请求，不新增模型请求，不保存会话内容或状态历史。
- 唯一的本地持久化是气泡位置（`localStorage`）；等时长从本页首次观测到该状态时算起，并非宿主精确时间戳。

## English

A persistent session-status bubble in the top-right corner of the DeepSeek Harness (DSH) Web interface.

### Features

- **See what matters at a glance**: when sessions are active, a solid colored dot with a number shows only the most urgent category: Waiting for you > Unread > Running.
- **Quiet when idle**: a small three-dot bubble when nothing is in progress.
- **Open to jump**: category counts, active sessions, and the five most recent sessions; click a session row to open it, press `Esc` to close. The UI is available in Chinese and English and follows the DSH language setting.
- **Adjust as you like**: drag the bubble and use the keyboard; reduced-motion preferences are respected, and the position is stored on this machine only.
- **Runs locally**: displays the session state already available in the DSH client and makes no network requests.

Full rules and known limitations: [docs/DETAIL.md](docs/DETAIL.md).

### Install

#### From the DSH plugin market / npm

On the **Plugins** page in DSH, click **Add plugin** and enter `dsh-session-spyglass`. Or run:

```bash
dsh plugin --profile <profile> add dsh-session-spyglass
```

No configuration or API key is needed. The bubble appears in the top-right corner of the page after installation.

#### From local source

```bash
pnpm install
pnpm build
```

Then add the absolute path of `packages/dsh-session-spyglass` on the **Plugins** page in DSH.

### Development

Requires Node.js 22+ and pnpm 11. The repository uses a single root lockfile:

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
```

### Privacy and boundaries

- Displays status and navigates to sessions only. It does not replace DSH's native approval cards and does not modify session state.
- No network requests, no additional model requests, and no storage of session content or state history.
- The only local persistence is the bubble position (`localStorage`); elapsed times are measured from when this page first observed the state, not from a precise host timestamp.

## License

MIT. See [LICENSE](LICENSE).
