# dsh-session-spyglass

「会话一眼看（Session Spyglass）」：DeepSeek Harness（DSH）Web 界面右上角的一枚常驻会话状态气泡。品牌名 **Session Spyglass**，发布包名 `dsh-session-spyglass`（原本地包名 `dsh-glance` 因 npm 上已被占用而改名）。

## 功能

- **有事时**：实心色圆 + 数字，数字只数最急那一类会话（等你处理 > 完成未读 > 运行中），颜色表示紧急程度。
- **空闲时**：三点小气泡，点开可以看到最近 5 条会话。
- **展开面板**：列出三类计数与会话列表（标题、工作目录、状态、已过时长）；点任意一行跳到对应会话。
- **零网络请求**：只读取 DSH 客户端已有的会话状态（`uiSession.sessionStatus`、`sessions.list`），不折叠会话事件、不访问网络。
- 可拖拽，位置记在 localStorage；支持 `Esc` 关闭与键盘焦点环。

完整行为与已知限制见 [docs/DETAIL.md](docs/DETAIL.md)。

## 安装

### 从 DSH 插件市场 / npm 安装

在 DSH 的**插件**页点击**添加插件**，输入包名 `dsh-session-spyglass` 安装；或在终端执行：

```bash
dsh plugin --profile <profile> add dsh-session-spyglass
```

安装后在任意页面的右上角即可看到气泡。插件没有必填配置项，也不需要额外的 API Key。

### 从本地源码目录安装

```bash
cd /path/to/dsh-session-spyglass
pnpm install
pnpm build
```

然后在 DSH 的**插件**页添加本地目录 `packages/dsh-session-spyglass`（绝对路径）。

## 开发

需要 Node.js 22+ 与 pnpm（当前使用 pnpm 11）。仓库使用 pnpm workspace，只有一个根锁文件。

```bash
pnpm install
pnpm build        # 编译 Host 并打包 Client 到 packages/dsh-session-spyglass/dist/
pnpm typecheck    # TypeScript 类型检查
pnpm test         # 先构建，再运行 Vitest 测试
pnpm test:coverage
```

## 目录结构

```text
dsh-session-spyglass/
├── package.json          # workspace 根：私有包、统一脚本
├── pnpm-workspace.yaml   # packages/*
├── pnpm-lock.yaml        # 唯一的依赖锁文件
├── scripts/
│   └── build-package.mjs # 构建 Host（tsc）与 Client（esbuild 单文件包装）
├── tsconfig.base.json
└── packages/
    └── dsh-session-spyglass/
        ├── package.json
        ├── cordis.patch.yml
        ├── icon.svg
        ├── locale/       # 中英文插件标题与描述
        ├── docs/         # DETAIL.md 详细说明
        ├── src/          # TypeScript 源码（Host + Web Client）
        └── test/         # Vitest 测试
```

## 隐私与边界

- 只读 + 跳转：点会话行跳到该会话，审批仍在 DSH 原生审批卡中处理，不做行内批准。
- 不发起网络请求，不保存会话内容；只把气泡位置保存在本机 localStorage。
- 「等你回答」对计划确认类形态只做了措辞区分；等待时长是页面首次观测到该状态的时长，不是宿主精确时间戳。

## License

MIT。详见 [LICENSE](LICENSE)。
