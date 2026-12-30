# Session Spyglass（会话一眼看）

DeepSeek Harness（DSH）Web 界面右上角的常驻会话状态气泡。发布包名为 `dsh-session-spyglass`。

## 功能

- **一眼看到重点**：有活跃会话时显示实心色圆 + 数字，只统计最紧急的一类：等你处理 > 完成未读 > 运行中。
- **空闲不打扰**：没有进行中的会话时显示三点小气泡。
- **点开即可跳转**：查看分类计数、活跃会话与最近 5 条会话；点击会话行进入对应会话，按 `Esc` 关闭。
- **顺手调整**：支持拖拽和键盘操作，并适配“减少动态效果”；位置仅保存在本机。
- **本地运行**：基于 DSH 客户端已有会话状态展示，不发起网络请求。

完整规则与已知限制见 [详细说明](docs/DETAIL.md)。

## 安装

### 从 DSH 插件市场 / npm

在 DSH 的**插件**页点击**添加插件**，输入 `dsh-session-spyglass`。也可以在终端执行：

```bash
dsh plugin --profile <profile> add dsh-session-spyglass
```

无需配置项或 API Key。安装后即可在页面右上角看到气泡。

### 从本地源码

```bash
pnpm install
pnpm build
```

然后在 DSH 的**插件**页添加目录 `packages/dsh-session-spyglass` 的绝对路径。

## 开发

需要 Node.js 22+ 与 pnpm 11。仓库使用单一根锁文件：

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
```

## 隐私与边界

- 以状态展示和会话跳转为主，不替代 DSH 原生审批卡；「标为已读」复用 DSH 官方状态服务。
- 不发起网络请求，不新增模型请求，不保存会话内容或状态历史。
- 唯一的本地持久化是气泡位置（`localStorage`）；等时长从本页首次观测到该状态时算起，并非宿主精确时间戳。

## License

MIT。详见 [LICENSE](LICENSE)。
