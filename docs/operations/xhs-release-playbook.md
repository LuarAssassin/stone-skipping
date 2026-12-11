# 小红书小工具部署与发布心得

本文记录《掠水》从小工具改造、真机排雷到 `1.0.0` 过审发布、`1.0.1` 迭代（原生分享 + 排行榜）的完整可复用经验。其他项目可直接参考本文复用项目级 Skill 与发布流程，不污染全局 AGY 上下文。

## 1. 项目级 Skill 隔离与跨项目复用

小红书官方提供两个配套 Skill，本仓库采用**仅项目级安装**，放在 `.agents/skills/`（Antigravity 项目级自动发现目录），绝不写入 `~/.gemini/config/` 或全局 `config/skills/`，避免其他非小红书项目被无关上下文污染：

- [redapp-cli](../../.agents/skills/redapp-cli/SKILL.md)：登录、查询类目/列表/状态、上传代码包与图片、生成手机预览码、送审与编辑基础信息。
- [minitool-zip-builder](../../.agents/skills/minitool-zip-builder/SKILL.md)（v1.11.1）：离线 ZIP 规范、容器 CSP、Chrome 61 兼容基线、性能预算与审计脚本。

### 新项目如何零污染复用

1. 将 `.agents/skills/redapp-cli` 与 `.agents/skills/minitool-zip-builder` 完整复制到新仓库的 `<repo>/.agents/skills/`（或从小红书创服平台「Builder Hub → 小工具 → 用 Agent 创作」获取最新包，并明确指定仅装到项目级 `.agents/skills/`）。
2. 新开或重启该仓库会话，Agent 即可自动发现这两个 Skill。
3. 执行 `redapp` 前，始终用**进程隔离的临时 npm 前缀**跑版本门禁，不修改全局 `~/.npmrc` 或系统全局 npm 目录：

```bash
mkdir -p /tmp/redapp-npm-prefix /tmp/redapp-npm-cache && \
NPM_CONFIG_PREFIX=/tmp/redapp-npm-prefix \
NPM_CONFIG_CACHE=/tmp/redapp-npm-cache \
PATH="/tmp/redapp-npm-prefix/bin:$PATH" \
node ".agents/skills/redapp-cli/scripts/ensure-cli.mjs"
```

4. 仅当输出 `CLI_VERSION_JSON` 且 `status` 为 `current` / `installed` / `updated` 时继续；后续每条 `redapp` 命令均沿用上述 `PATH` 并显式携带 `--agent`。
5. **凭据与临时产物边界**：登录凭证由 CLI 保存在用户目录 `~/.skillhub-upload`（不进仓库）；多步发布的 `session.json`、payload JSON、图标封面原图与预览二维码放在工作区外的持久 scratch 目录，绝不打进 ZIP 或提交 Git。

## 2. 端到端发布流水线

1. **先核对在线文档**：实现或改动端能力前，先拉取 [小红书小工具在线文档](https://miniapp-sandbox.xiaohongshu.com/minitool/doc) 与随包 `js-api.md` 比对，以在线文档为唯一 API 契约。
2. **构建与本地门禁**：
   - `npm run build:xhs`（生成 `dist-xhs/` 与 `dist-xhs.zip`）
   - `npm run check:xhs`（白名单后缀、经典脚本 AST、ES2017、无外网/禁用 API、≤ 10 MiB）
   - `python3 .agents/skills/minitool-zip-builder/scripts/audit_artifact.py ./dist-xhs.zip`
   - `npm run check:xhs:browser`（零外网与零 `blob:` 请求、透明 `#app`、核心交互实测）与 `npm run check`
3. **登录与只读预检**（默认线上 `prod` 不传 `--env`，业务接口来源固定 `--source thirdAgent`）：
   - `redapp login --agent`（首次扫码后自动复用与续期）
   - `redapp config --source thirdAgent --agent`（获取线上真实类目与权限 code）
   - `redapp list --source thirdAgent --page-num 1 --page-size 20 --agent`（确认是新建还是更新已有 `appId`）
4. **两阶段上传素材**（所有写操作先 `--dry-run` 核对 `planHash`，再 `--confirm "<PLAN_HASH>"`）：
   - 代码包：`--type pkg`，ZIP ≤ 10 MiB，解压 ≤ 30 MiB，根目录直接含 `index.html`（禁止多套一层目录）。
   - 图标：`--type image`，JPG/PNG、≤ 5 MiB、**严格 1:1**（建议 `512×512` JPEG）。
   - 封面：`--type image`，JPG/PNG、≤ 10 MiB、**严格 3:4**（检查 `width * 4 === height * 3`，注意 AI 生成图常见 `896×1200` 差 4 px，需用 `sips -c 1192 894` 精确裁齐）。
   - 同账号同环境未改动的素材可复用 `fileId`，不必重复上传。
5. **送审前强制手机扫码预览**：
   - 用待提交版本的 `pkgFileId`、`md5`、`appName`、`iconFileId`、`version` 组装 `preview.json`，执行 `redapp preview --source thirdAgent --file preview.json --confirm "<HASH>" --qr-out "<新文件名>" --agent`。
   - **硬门禁**：必须用真机小红书 App 扫码体验并得到明确「预览通过」反馈后才能送审；代码包或配置有任何修改，原确认失效，必须重打预览码复验。
6. **送审与对账**：
   - 校验 `appName` 与 `slogan` 均非空白且 JS `.length <= 14`、`version` 为未使用过的三段整数、`categories` 单选、`authorizations` 按需填（无需求填 `[]`）。新建省略 `appId`，更新携带真实 `appId`。
   - 提交后 `status: "submitted"` 仅表示受理，须用 `redapp status` 与 `redapp history` 跟进审核结果（`status: 1` 审核中、`2` 已发布、`3` 未通过）。

## 3. 真机实测踩坑速查

| 问题现象 | 真实根因 | 根治做法与防回归 |
| --- | --- | --- |
| 离线容器白屏 / JS 不执行 | Vite 默认输出 `<script type="module">`，离线容器不支持模块相对导入 | `vite.xhs.config.ts` 用 `build.lib` `formats: ['iife']`、`target: ['es2017', 'chrome61']`、`cssTarget: 'chrome61'`，HTML 仅留经典 `<script src="./assets/app.js">`，`check:xhs` 用 `sourceType: 'script'` 校验 |
| 真机首屏黑屏，但盲点能触发逻辑 | 为静态首屏给 `#app` 写了实色 `background`，盖住了下层 WebGL `<canvas>` | 实体背景仅设在 `html, body` 与可卸载的 `.xhs-boot-shell`，`#app` 永远 `background: transparent`；`check:xhs:browser` 断言其计算背景为全透明 |
| 3D 石子与场景模型全变纯白灰素模 | Three.js `GLTFLoader` 默认用 `ImageBitmapLoader` 发 `fetch('blob:...')`，被 WKWebView CSP `connect-src` 静默吞错返回 `null` | 在 [asset-transport.ts](../../src/adapters/asset-transport.ts) 注册 GLTF 插件覆盖 `loadImageSource`，把 `bufferView` 转 `data:image/webp;base64,...` 经 `<img>` 解码；`check:xhs:browser` 禁止一切 `blob:` 请求 |
| iOS 长按蓄力弹出全选与「拷贝/翻译」菜单 | iOS WKWebView 单靠 `pointerdown.preventDefault()` 拦不住系统长按选词识别器 | 在 `<canvas>` 绑定 `{ passive: false }` 的 `touchstart`/`touchmove` `preventDefault()`，全局 `-webkit-user-select: none; -webkit-touch-callout: none` 并拦截 `selectstart` / 非图片 `contextmenu`（保留海报 `<img>` 长按） |
| 顶栏按钮被小红书右上角胶囊遮挡或左右不对称 | 仅按 `safe-area-inset-top` 排版，未避让容器原生胶囊，且子视图与主界面未统一高度 | 启动及 `resize` 调 `getWindowInfo()` 读 `menuButtons.capsule` 写入 `--xhs-capsule-top` / `--xhs-capsule-bottom`；所有视图顶栏按钮下移至胶囊下方并统一 `36px` 等高，蓄力/飞行期隐藏右上角避免与居中计分条撞车 |
| 发笔记失败 / 旧安卓样式异常 | `postNote` 误用 `text`/`images` 字段；CSS 含 `:is()`、`inset`、`min()`；残留 `a[download]` | 严格按在线文档传 `content` + `pageType: 'photo_publish'` + `mediaInfo.image_resources`，`writeTempFile` 直接传完整 `data:` URI；展开 `:is()` 并写物理属性回退；编译期宏裁剪 `a[download]`，本地存储按 `Math.floor(buildVersion / 1000) >= 9460` 走容器 Storage |

## 4. 平台原生能力与免后端要点

- **完全不需要自建后端或 VPS**（小工具沙箱禁止页面连外网）：本地缓存、保存相册、发笔记、震动反馈、屏幕常亮、原生分享与排行榜均由小红书官方全托管。
- **震动反馈（9.50+）**：优先调用 `window.xhs.miniTool.vibrateShort({ type: 'light' | 'medium' | 'heavy' })`（iOS/Android 真机均生效），浏览器回退 `navigator.vibrate`。
- **原生分享（9.53+）**：`miniTool.share({ type: 'card' })` 分享小工具卡片，`type: 'image'` 分享战绩海报图到站内私信；需防并发重入并处理 `15503`（每日 10 次上限）与 `15502`（非全屏/模拟器不支持）。
- **排行榜（9.51+，内测）**：支持最多 5 个榜位（本项目 `board=1` 最多跳数、`board=2` 最远距离），服务端自动拆总/月/周/日四榜；送审时须申请 `apiCloudStore`（用户头像和昵称）权限。客户端必须做 35s 本地缓存防 150 QPS 限频（`2009`）、`2002` 缓存未就绪有限次退避、昵称 `null` 兜底，以及 `1005`/`10003` 未授权时自动静默隐藏入口（开发预览临时 ID 未必继承该权限，自动隐藏属正常表现）。

## 5. 《掠水》线上档案速查

- **小工具 `appId`**：`6b0d9890261c1b0015ec6405`（环境 `prod` · 来源 `thirdAgent` · 类目 `casual_game`）
- **版本记录**：
  - `1.0.0`：已审核通过并发布（权限 `["photos"]`）
  - `1.0.1`：新增原生分享与湖畔风云榜（权限 `["photos", "apiCloudStore"]`）
- **状态查询命令**：`redapp status --source thirdAgent --app-id "6b0d9890261c1b0015ec6405" --agent`
