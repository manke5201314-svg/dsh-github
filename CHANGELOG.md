# Changelog

本项目的所有重要变更都记录在这里，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [0.2.0] - 2026-11-28

### 新增

- 融合「神计划」插件（原 `local-shen`）：仓库面板新增知识库区块，显示仓库地址、规则/缺口/用例计数、知识库文件数。
- 三个动作：**推送知识库**（`~/.dsh/.agent-presets/self-evolving` → GitHub，只推规则/用例/轨迹/缺口/迁移脚本，跳过 `sync/`、`__pycache__`、`.bak`、日志）、**拉取知识库**（换设备恢复）、**建仓**（已存在则复用）。
- 迁移命令一键复制：新机接入 `--check` / `--apply`、全套体检 `grow.sh --strict`。
- 新增 `lib/shen.js`；推送与拉取复用现有 Git Data API 通道，不需要 Python、不需要本机 git。

### 变更

- 神计划功能并入后，`local-shen` 已从本机 profile 卸载（目录保留在插件目录下，可随时 `dsh plugin --profile web add` 装回）。
- 神计划自检用例 C34 / C35 的检查目标从 `local-shen` 改为本插件；C34 顺带要求必须有 `panels` 与 `composer.tools` 贡献，避免再挂在空壳上「永远通过」。

### 修复

- `lib/shen.js` 把 shen-plan 的 owner 写死成 `ccch1mneyyy`，而令牌属于 `manke5201314-svg`，一按推送就会 404。改为只固定仓库名，owner 一律取令牌账号；面板显示的仓库地址同步跟随账号。
- `test/run.mjs` 仍引用 0.1.3 已删除的 `lib/git.js`，现在改为验证 `lib/shen.js`。
- `test/integration.mjs` 仍断言 0.1.2 已下线的状态条与输入框胶囊；改为断言它们确实不在，并把测试宿主隔离到临时 `DSH_HOME`（此前会读到本机真实令牌配置）。

## [0.1.4] - 2026-11-15

### 修复

- 配置与令牌改存到 `$DSH_HOME/dsh-go/plugin-data/dsh-go-github/config.json`。此前存在插件包内的 `data/`，`dsh plugin remove` 升级会把它一起删掉，令牌跟着丢。
- 首次读到旧路径配置时自动迁移过来。

## [0.1.3] - 2026-11-15

### 变更

- 推送、同步、克隆全部改走 GitHub Git Data API（`lib/remote.js`），不再依赖本机 `git`：手机网络里 `github.com:443` 常被掐断，`api.github.com` 可用。
- 推送按内容比对：本地算 git blob sha，只上传变化文件，删除的文件按 `sha: null` 进入 tree。
- 本地仓库用 `.dsh-github.json` 标记（旧的 `.git` 目录仍被识别）。
- 删除 `lib/git.js`。

## [0.1.2] - 2026-11-15

### 变更

- 精简界面：去掉输入框上方的状态条（`composer.strip`）和两个胶囊「建仓」「推代码」（`composer.actions`）。
- 建仓、推送、添加项目全部收进仓库面板的「建仓 / 一键添加 / 推送」表单与按钮里。
- 保留加号面板的「加项目」「设置」（剪贴板令牌兜底）。

## [0.1.1] - 2026-11-10

### 变更

- 插件介绍改为中文：`package.json` 的 `description` 会显示在 npm 与 GitHub 仓库页。
- README 的「License」小节改为「许可证」。

## [0.1.0] - 2026-11-10

### 新增

- **输入框上方状态条**：显示 GitHub 连接状态（未连接 / @登录名），点按打开仓库面板。
- **输入框胶囊**：
  - 「建仓」：用输入框里的文字创建 GitHub 仓库（默认私有、带 README），并克隆到本地、设为当前仓库。
  - 「推代码」：提交当前仓库的改动并推送。
- **加号面板工具**：
  - 「加项目」：fork（可选）+ 克隆任意公开仓库，支持 `owner/repo`、`github.com` 链接和 `git@` 地址。
  - 「设置」：粘贴 GitHub 令牌完成连接，自动读取登录名。
- **仓库面板**：账号、当前仓库、我的仓库（点按切换或克隆）、本地工作副本、拉取、刷新。
- **安全存储**：令牌只写入插件目录 `data/config.json`（权限 600），不进视图、提示和日志。
- **单元测试**：表单解析、仓库名校验、地址解析、本机 git 身份与提交（不联网）。

### 已知限制

- 需要自备 GitHub 令牌（`repo` 权限）。
- 未配置令牌时状态条显示「未连接」。
- 大仓库操作耗时受手机网络影响。

[0.1.1]: https://github.com/manke5201314-svg/dsh-github/releases/tag/v0.1.1
[0.1.0]: https://github.com/manke5201314-svg/dsh-github/releases/tag/v0.1.0
