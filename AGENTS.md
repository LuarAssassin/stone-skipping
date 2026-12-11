# 掠水开发指南

1. 从[文档索引](docs/README.md)找当前行为、架构和验收方法。
2. 本地与 CI 使用 `npm run check`。修改投掷、加载、回放或布局后，再跑 `npm run check:browser`。
3. 改变玩家可观察的行为时，先更新对应规格与验收条件。
4. 物理常量、存档格式与画质基准的变更须在 PR 中附可复现证据。
5. 生成文件、临时截图和凭据留在工作区之外或 Git 忽略目录。
6. 小红书小工具打包、真机避坑与发布见[小红书发布心得](docs/operations/xhs-release-playbook.md)；配套 Skill 仅项目级安装在 `.agents/skills/`（`redapp-cli`、`minitool-zip-builder`），不要装入全局 AGY，跨项目直接复制 `.agents/skills/` 即可复用。

工程检查的范围见[工程护栏](docs/architecture/guardrails.md)。
