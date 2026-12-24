# 代码结构

```
VS Code 窗口 ── extension.js ──┬─ 侧栏网页 ── 内嵌 ── Orca 原版界面（runtime/web）
                               ├─ lib/live.js + lib/git.js：实时更改
                               └─ lib/server.js ── host/host.js ── Orca 后台服务（runtime/orcad）
```

| 文件 | 职责 |
|---|---|
| `extension.js` | 接入 VS Code：侧栏、编辑区面板、更改列表、对比视图、状态栏 |
| `host/host.js` | 后台守护：所有窗口共用一个 Orca，最后一个窗口关闭后结束它和它的终端 |
| `lib/server.js` | 启动或加入后台，通过 Orca 的本机通道发请求 |
| `lib/live.js` | 跟踪 Agent 所在的文件夹，报告每次改动、是不是 Agent 改的、正在改哪个文件 |
| `lib/marks.js` | 在普通编辑器里标出 Agent 的改动；每处改动上方的接受、撤销按钮 |
| `lib/git.js` | 快照与撤销，使用自己的索引和对象目录，不碰暂存区和提交 |
| `media/port.js` | 对原版界面的主要改动：主题跟随 VS Code，窄栏默认收起两侧面板；精简界面隐藏文件类功能，并把打开文件等操作交给 VS Code |
| `scripts/interface.mjs` | 把 `media/port.js` 加进原版界面，并补上 Agent 权限设置的读取和保存；Orca 升级后对不上时，打包会报错停下 |
| `scripts/` | 从官方发布包拼装 `runtime/`，逐个文件核对官方校验值 |

`runtime/` 不进仓库，由脚本生成。

## 升级 Orca

改 `ORCA_VERSION`，重新打包并跑测试。发布包结构变化时，`build-runtime.mjs` 会报错停下；Node 版本变化时校验值对不上，同样会停下，需要同步改 `package.sh` 里的版本号。
