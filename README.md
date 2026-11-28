# DSH GitHub（dsh-github）

给 [dsh-go](https://github.com/ccch1mneyyy/dsh-Go) 手机 App 的原生插件：**在手机上就把 GitHub 的事办了**——建仓、推代码、fork 并克隆别人的项目。入口只有一个：全部功能 → 插件 → GitHub 仓库。

## 功能

| 位置 | 效果 |
|---|---|
| 加号面板 | **加项目**：fork（可选）+ 克隆任意公开项目；**设置**：粘贴 GitHub 令牌完成连接 |
| 仓库面板 | 账号、建仓、一键添加（fork + 克隆）、当前仓库、**神计划知识库**、我的仓库列表（点一下切换或克隆）、本地工作副本、同步、推送、刷新 |

推送只上传有变化的文件：本地按 git blob 规则算附件哈希，和远端 tree 比对后建 blob / tree / commit，再快进分支。所以手机网络里 `github.com:443` 不通也能推。

## 神计划知识库（0.2.0 并入）

原来单独装的 `local-shen` 插件已经并进来：仓库面板里多一块「神计划知识库」，直接把
`~/.dsh/.agent-presets/self-evolving` 推到私有仓库 `owner/shen-plan`，也能反向拉回来。

| 动作 | 效果 |
|---|---|
| 推送知识库 | 把 `memory.md`、`PLAN-shen.md`、`USAGE.md`、`ledger/`、`traces/`、`gaps/`、`eval/`、`migrate/`、`sources/` 推到仓库；跳过 `sync/`（含令牌）、`__pycache__`、`.bak`、日志 |
| 拉取知识库 | 从仓库拉回并覆盖上面这些条目，换手机时用 |
| 建仓 | 仓库不存在才建私有仓；已存在直接复用 |

推送走的是同一套 Git Data API 通道，**不需要 Python、不需要本机 git**，也不读 `sync/ghapi.py` 的令牌来源——
令牌统一来自本插件面板配置的那一份。

> `local-shen` 已从本机卸载（目录还留在 `~/.dsh/dsh-go/plugins/local-shen`，要恢复就 `dsh plugin --profile web add` 它）。

## 安装

要求：dsh-go 手机 App（本机引擎），dsh ≥ 0.2.1-rc.2。**不需要本机 git**：拉取、推送、克隆全部走 `api.github.com` 的 Git Data API。

```sh
git clone https://github.com/manke5201314-svg/dsh-github.git
dsh plugin --profile web add ./dsh-github
```

然后在 App 的「引擎」页重启一次引擎（或重开 App）。

## 开始使用

1. 在 GitHub 网页版 → Settings → Developer settings → Personal access tokens 生成一个带 `repo` 权限的令牌。
2. 打开插件的仓库面板，把令牌粘进「接入令牌」，点「保存并连接」。
3. 之后：输入框里写仓库名 → 点胶囊「建仓」；或打开一个本地项目 → 点「推代码」；或在加号面板点「加项目」粘贴别人仓库地址。

本地工作副本默认放在 `/sdcard/DeepSeek/github`，可在面板设置里改。

## 隐私与安全

- GitHub 令牌只保存在 `$DSH_HOME/dsh-go/plugin-data/dsh-go-github/config.json`（权限 600，升级插件不会丢），**不会出现在视图、提示或日志里**，也不会上传到任何第三方。
- 网络请求只发往 `api.github.com`；读写仓库内容全部走 Git Data API。
- 神计划推送前不额外做敏感词扫描；不推 `sync/` 目录，正是为了不带出那里的令牌来源与工作副本。
- 只在你点按钮时读输入框 / 剪贴板内容（用于建仓名和仓库地址），不读对话内容。

## 已知限制

- 需要自备 GitHub 令牌（经典令牌勾 `repo`，或细粒度令牌给 Contents 读写 + Administration 只读）。
- 首次使用前必须先在面板配置令牌，否则状态条显示「未连接」。
- 大仓库的克隆/推送耗时受手机网络影响，操作会显示等待状态。

## 变更记录

见 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

MIT
