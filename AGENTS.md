# AGENTS.md

本文件约束在本仓库中工作的 Agent 与维护者。本仓库是 DeepSeek Harness（DSH）插件 **Session Spyglass（会话一眼看）** 的独立 pnpm workspace。

## 仓库结构

- 根目录是私有 workspace，只负责依赖、构建、测试与市场条目；真正发布的只有 `packages/dsh-session-spyglass/`。
- npm 包名：`dsh-session-spyglass`；显示名：Session Spyglass / 会话一眼看。
- 原包名 `dsh-glance` 因 npm 重名而改名。以下内部标识必须保持兼容，除非有明确的数据迁移方案，否则不要改名：
  - 客户端标识 `dsh-glance`、`dsh-glance-style`、`dsh-glance-panel`、`data-dsh-glance`、slot `session-glance` / `dsh-glance`；
  - localStorage key：`dsh-session-board:pos`（气泡位置）、`dsh-session-board:ackAt`（旧完成标记清理用）。

## 维护边界

- 插件只读 DSH 官方客户端状态（`uiSession.sessionStatus`、`sessions.list`），只做展示与跳转。
- 不要在插件里折叠会话事件、自建 HTTP 路由、发网络请求、加遥测/上报、保存会话内容或做行内审批。
- 唯一的本地持久化是气泡位置（localStorage）。如果确需改变数据读写或持久化范围，必须同步更新 `README.md`、`docs/DETAIL.md` 与 `locale` 中的隐私说明。
- 保持 `cordis.patch.yml` 的 Loader 行与 `package.json` 的 `dsh.client.inject` 约定；除非确认 DSH 侧 API 变化，否则不要修改。
- 必须兼容 `packages/dsh-session-spyglass/package.json` 中 `engines.dsh` 声明的 DSH 版本。升级 DSH 后先跑完整测试，并在 DSH 中验证加载、气泡展开/跳转与键盘交互。
- `locale/en.json`、`locale/zh.json`、`docs/DETAIL.md`、`README.md` 必须与实际行为一致；面向用户的变更要同时更新中英文案。
- 图标与文案应保持原创或可再分发，不引入远程图片、第三方跟踪资源或未经许可的品牌素材。

## 开发与检查

需要 Node.js 22+、pnpm 11。仓库只有一个根锁文件 `pnpm-lock.yaml`。

```bash
pnpm install
pnpm typecheck
pnpm test
```

- 提交前必须通过 typecheck 与全部 Vitest 测试。
- `dist/` 由 `scripts/build-package.mjs` 生成，不入库；不要手改或提交 `dist/`。
- 修改逻辑或 UI 行为时，在 `test/` 中补充或更新对应测试（客户端交互使用 jsdom）。
- 没有运行时依赖；不要无理由引入新依赖。保持 TypeScript 严格检查与现有代码风格。

## 开源与隐私卫生

- 禁止提交个人绝对路径（如 `/Users/...`）、个人邮箱、Token、Cookie、密钥、公司/内部业务信息或本地调试记录。
- Git 提交作者与提交者使用仓库本地配置的 GitHub noreply 邮箱；不要使用个人邮箱提交。
- 本地调试信息、个人发布命令与本机链接只放在 `.local/`。该目录已被 `.gitignore` 忽略，也不会进入 npm 包；不要强制提交，不要把它加入发布 `files`。
- 发布白名单是 `packages/dsh-session-spyglass/package.json` 的 `files`。新增文件前确认不会误发布本地内容。

## 发布与市场条目

- 版本号在 `packages/dsh-session-spyglass/package.json` 修改，并同步更新 `packages/dsh-session-spyglass/CHANGELOG.md`。
- 发布前在包目录执行 `npm pack --dry-run`（会触发 `prepack` 构建），确认包内只包含 `dist/`、`cordis.patch.yml`、`locale/`、`icon.svg`、`docs/`、README、LICENSE、CHANGELOG。
- npm 使用 staged publishing 作为标准发布流程，需要 npm CLI `>= 11.15.0`（`npm stage publish`）。本机 npm 较旧时可从包目录通过 `npx npm@11.15.0 ...` 临时执行；不要从 workspace 根发布私有包。

  ```bash
  cd packages/dsh-session-spyglass
  npm pack --dry-run
  npx npm@11.15.0 stage publish --access public
  npx npm@11.15.0 stage list
  npx npm@11.15.0 stage view <stage-id>
  npx npm@11.15.0 stage approve <stage-id>   # 批准需要维护者 2FA
  npx npm@11.15.0 stage reject <stage-id>
  ```

  `stage publish` 只把版本送入 npm 暂存区，**不需要 2FA/OTP**，也不会立即公开可安装；维护者需在 npmjs.com 或 CLI 中执行 `stage approve`（批准这一步需要 2FA），之后该版本才正式发布。不要使用直接 `npm publish --access public` 作为标准流程（它会要求 OTP）。
- 仓库地址或包名变化时，同步更新包 `package.json` 的 `repository` / `homepage` / `bugs`，以及 `market/awesome-dsh-plugin/` 下的条目文件名、`url` 与 `name`。
- 市场条目的中英文描述保持准确、简洁，不夸大功能。
