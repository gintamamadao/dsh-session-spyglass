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

## 发布前检查清单

本仓库与 SayPrompt 使用同一套发布流程准则，以下为适配 Session Spyglass 的版本。发布前按顺序逐项完成；任何一项失败或未确认，都不得进入下一步。必须区分「构建通过」「已暂存到 npm」「已批准公开」三种状态，未执行 `stage approve` 前不要对外称已发布。

### 1. 范围与行为审计

- [ ] 明确目标版本号与变更范围；用 `git status`、`git diff` 复核所有改动，确认没有无关改动、调试残留或未提交文件。
- [ ] 复核原有核心链路未被破坏：官方 `uiSession.sessionStatus` / `sessions.list` 只读接入、状态气泡排序（等待 > 未读 > 运行中）、气泡展开与收起、会话列表与跳转、键盘交互、气泡位置恢复和本地状态清理。
- [ ] 新增能力必须具备状态为空、官方服务缺失或改名、权限不足、接口异常或宿主版本变化时的回退/降级路径；保持只读展示与跳转定位，不改变插件职责边界。
- [ ] 不新增网络请求、HTTP 路由、遥测/上报、会话事件折叠、行内审批或会话内容持久化；唯一本地持久化仍是气泡位置，日志/调试输出不得包含会话内容。
- [ ] 保持兼容标识不变：`dsh-glance`、`dsh-glance-style`、`dsh-glance-panel`、`data-dsh-glance`、slot `session-glance` / `dsh-glance`，以及 `localStorage` 键 `dsh-session-board:pos`、`dsh-session-board:ackAt`；确需改变数据读写或持久化范围时，必须同步更新 `README.md`、`docs/DETAIL.md`、`locale` 与 CHANGELOG。
- [ ] 重构不得悄悄改变行为；涉及 UI 交互、官方接口或兼容边界的改动，要在 `docs/DETAIL.md` 与测试中增加对应行为/回归项，并同步 `README.md` 的已知限制。

### 2. 版本、文档与文案

- [ ] 修改 `packages/dsh-session-spyglass/package.json` 的版本号，并同步 `packages/dsh-session-spyglass/CHANGELOG.md`（日期、用户可见行为、隐私/持久化变化）。
- [ ] 同步用户文档：根目录 `README.md`、`packages/dsh-session-spyglass/README.md` 与 `docs/DETAIL.md` 的功能说明、用法、隐私与数据、已知限制；反映实际行为变化，不保留过期描述。
- [ ] 同步双语 UI：新增或修改的文案必须同时更新 `src/client.ts` 中的中文和英文字典（或对应 locale 资源）；`locale/en.json`、`locale/zh.json` 中的插件标题/描述也要跟随用户可见行为更新，不能只改一边。
- [ ] 涉及隐私边界、数据读取、本地存储或官方接口行为变化时，必须更新 README 的隐私说明、`docs/DETAIL.md`、locale 描述和 CHANGELOG。
- [ ] 仓库地址、包名或显示名变化时，同步 `package.json` 的 `repository` / `homepage` / `bugs`，以及 `market/awesome-dsh-plugin/` 下的条目文件名、`url`、`name` 与中英文描述；市场条目描述保持准确、简洁，不夸大功能。
- [ ] 检查 `git diff --check` 通过，且改动中没有个人绝对路径、个人邮箱、Token、Cookie、密钥、公司/内部信息或本地调试记录；图标与文案保持原创或可再分发，不引入远程图片、跟踪资源或未授权品牌素材。

### 3. 构建、测试与打包检查

在最后一次源码或配置修改之后执行：

```bash
cd <workspace-root>
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
git diff --check
```

- [ ] TypeScript 严格检查通过（源码与测试两套 tsconfig）。
- [ ] 全部 Vitest 测试通过；逻辑、UI 交互、状态优先级、本地存储、兼容标识或打包相关改动必须有新增或更新的测试，且空状态/服务缺失等降级路径有覆盖。
- [ ] 构建成功；确认 `dist/index.js`、`dist/client.js`、`dist/logic.js` 等产物由最终代码重新生成（不要手改或提交 `dist/`）。
- [ ] 在 `packages/dsh-session-spyglass/` 执行 `npm pack --dry-run`（会触发 `prepack` 构建），确认包名、版本号与 tarball 文件清单：只允许 `dist/`、`cordis.patch.yml`、`locale/`、`icon.svg`、`docs/`、`README.md`、`LICENSE`、`CHANGELOG.md`。
- [ ] 确认 tarball 不含 `src/`、`test/`、`.local/`、`node_modules/`、缓存、日志、凭据、绝对路径或其他本地文件；发布 `files` 白名单有变化时特别复核。
- [ ] 确认最终改动的检查结果对应当前 HEAD；检查构建、测试或打包过程中没有留下未跟踪缓存/临时文件（例如 `.pnpm-store/`、`.tgz`），发布前 `git status --short` 应为空。

### 4. Git 提交与推送

- [ ] 提交作者与提交者使用仓库本地配置的 GitHub noreply 邮箱。
- [ ] 发布提交包含版本号、CHANGELOG、README、`docs/DETAIL.md`、locale、市场条目、测试以及所有源码改动，且没有把 `.local/`、凭据或构建缓存加入版本库。
- [ ] 先推送发布提交到远程发布分支并确认同步：`git push origin main`（或当前发布分支）后，`git status -sb` 不显示领先/落后远程。
- [ ] 记录发布提交哈希；如推送失败，先解决远程/权限问题，不要跳过推送直接发布 npm。

### 5. npm 登录与 staged publishing

- [ ] 在 `packages/dsh-session-spyglass/` 确认 npm 登录状态：`npm whoami` 成功且账号有发布权限。若返回 401/E401、token 失效或需要 OTP，停止发布并让维护者执行 `npm login`；不要把 token 发到聊天、写进仓库、屏幕输出或日志。
- [ ] 如果 npm 全局 cache/log 目录不可写，仅在当前命令中通过环境变量使用可写临时目录（例如 `npm_config_cache=/tmp/... npm_config_logs_dir=/tmp/...`），不要修改全局配置，也不要把临时目录带进提交。
- [ ] 从包目录执行 `npm pack --dry-run` 复核最终 tarball，再执行 staged publish（本机 npm `< 11.15.0` 时使用 `npx npm@11.15.0`）：

  ```bash
  cd packages/dsh-session-spyglass
  npm pack --dry-run
  npx npm@11.15.0 stage publish --access public
  npx npm@11.15.0 stage list
  npx npm@11.15.0 stage view <stage-id>
  ```

- [ ] 确认 `stage publish` 输出中的包名、版本、tarball 大小/文件数与本地 `npm pack --dry-run` 一致；`stage publish` 会自动触发 `prepack` 构建，不要从 workspace 根发布私有包。
- [ ] 不要把直接 `npm publish --access public` 作为标准流程（它会要求 OTP）；不要使用未经验证的旧版本号发布。
- [ ] 只有维护者执行 `npx npm@11.15.0 stage approve <stage-id>`（需要 2FA）或在 npmjs.com 批准后，版本才公开；在批准前只报告「已暂存」，不要声称已经发布。
- [ ] 批准后验证公开结果：`npm view dsh-session-spyglass version dist-tags` 显示目标版本且 `latest` 指向它；在隔离 profile 中安装目标版本，回归插件加载、气泡显示与优先级、面板展开与跳转、键盘交互、无网络请求以及气泡位置恢复。

## 发布与市场条目

以下为发布命令、staged publishing 细节与市场条目的操作补充；发布前仍须逐项完成上一节清单。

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
