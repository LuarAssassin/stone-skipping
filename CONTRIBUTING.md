# 参与贡献

`main` 为受保护分支，改动通过 PR 合并。

## 提交流程

1. Fork 仓库或从 `main` 创建功能分支（如 `feat/...`、`fix/...`）。
2. 本地验证通过后提交 PR，简述改动内容与验证方式：
   ```sh
   npm ci
   npm run check
   npm run check:browser
   ```
3. 通过 CI `verify` 检查与维护者 Review 后，以 Squash 方式合入 `main`。

## 环境要求

- Node.js 22.12+（与 CI 一致）。
- `public/assets/stone.glb` 会在 `dev` / `build` 时由 `tools/prepare-assets.mjs` 自动生成，无需手动提交。
- 请勿提交 `node_modules/`、`dist/`、日志或临时截图。
