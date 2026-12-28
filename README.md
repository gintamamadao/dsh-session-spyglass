# dsh-session-spyglass

DeepSeek Harness（DSH）插件「会话一眼看（Session Spyglass）」的独立 pnpm workspace 仓库。

- npm 包名：`dsh-session-spyglass`（品牌名 Session Spyglass；原本地包名 `dsh-glance` 已被 npm 上的其他插件占用而改名；客户端内部标识仍沿用 `dsh-glance`，不影响已有本地状态）
- 插件目录：[`packages/dsh-session-spyglass`](packages/dsh-session-spyglass/README.md)
- 插件详细说明：[`packages/dsh-session-spyglass/docs/DETAIL.md`](packages/dsh-session-spyglass/docs/DETAIL.md)

## 目录结构

```text
dsh-session-spyglass/
├── package.json          # workspace 根：私有包、统一脚本
├── pnpm-workspace.yaml   # packages/*
├── pnpm-lock.yaml        # 唯一的依赖锁文件
├── scripts/
│   └── build-package.mjs
├── tsconfig.base.json
├── market/
│   └── awesome-dsh-plugin/  # 提交到 awesome-dsh-plugin 的条目文件
└── packages/
    └── dsh-session-spyglass/
```

## 安装

在 DSH 的**插件**页点击**添加插件**，输入 `dsh-session-spyglass` 安装；或：

```bash
dsh plugin --profile <profile> add dsh-session-spyglass
```

本地开发时安装 `packages/dsh-session-spyglass` 目录的绝对路径。

## 开发

需要 Node.js 22+ 与 pnpm 11。

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
```

## 发布条目

提交到 DSH 插件市场的条目位于
`market/awesome-dsh-plugin/gintamamadao__dsh-session-spyglass--packages-dsh-session-spyglass.yml`；
版本变更见 [CHANGELOG](packages/dsh-session-spyglass/CHANGELOG.md)。
