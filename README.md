# Session Spyglass（会话一眼看）

DeepSeek Harness（DSH）插件 **Session Spyglass** 的独立 pnpm workspace。发布包为 `dsh-session-spyglass`；客户端内部标识沿用 `dsh-glance`，以兼容已有本地状态。

- 功能、安装与隐私：[包说明](packages/dsh-session-spyglass/README.md)
- 完整行为与已知限制：[详细说明](packages/dsh-session-spyglass/docs/DETAIL.md)
- 版本记录：[CHANGELOG](packages/dsh-session-spyglass/CHANGELOG.md)

## 仓库结构

```text
dsh-session-spyglass/
├── packages/dsh-session-spyglass/  # 对外发布的插件包
├── scripts/build-package.mjs       # 构建 Host 与 Web Client
├── market/awesome-dsh-plugin/      # 插件市场条目
├── pnpm-workspace.yaml
└── pnpm-lock.yaml                  # 唯一的依赖锁文件
```

## 开发

需要 Node.js 22+ 与 pnpm 11。

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
```

## 发布

### npm 暂存发布

1. 在 `packages/dsh-session-spyglass/package.json` 更新版本号，并同步更新 `CHANGELOG.md`；提交并推送代码。
2. 在包目录检查内容并暂存版本：

   ```bash
   cd packages/dsh-session-spyglass
   npm pack --dry-run          # 检查 tarball，会触发 prepack 构建
   npm login                   # 首次或 token 失效时登录有发布权限的账号
   npm stage publish --access public
   ```

   `npm stage publish` 需要 npm CLI `>= 11.15.0`；本机版本较旧时可用 `npx npm@11.15.0 stage publish --access public` 临时执行。高版本 npm 可能要求更高的 Node 版本，按本机环境选择兼容版本。暂存**不需要 2FA/OTP**，但版本尚未公开可安装。

3. 查看暂存状态并等待维护者批准：

   ```bash
   npm stage list
   npm stage view <stage-id>
   npm stage approve <stage-id>   # 批准需要维护者 2FA
   npm stage reject <stage-id>    # 需要时拒绝并移除
   ```

   也可以在 npmjs.com 的暂存发布页面批准。只有执行 `stage approve` 后版本才会正式发布；可用 `npm view dsh-session-spyglass version` 确认。直接 `npm publish --access public` 会要求 OTP，不作为标准流程。

### 市场条目

条目位于 [`market/awesome-dsh-plugin/gintamamadao__dsh-session-spyglass--packages-dsh-session-spyglass.yml`](market/awesome-dsh-plugin/gintamamadao__dsh-session-spyglass--packages-dsh-session-spyglass.yml)。
