# 代码结构

```
VS Code 窗口 ── extension.js ──┬─ 侧栏网页 ── 内嵌 ── Orca 原版界面（web）
                               ├─ lib/live.js + lib/git.js：实时更改
                               ├─ lib/install.js：从官方下载并校验 Orca
                               └─ lib/server.js ── host/host.js ── Orca 后台服务（orcad）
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
| `lib/install.js` | 经用户同意后，从 Orca 官方发布的 zip 里只读取需要的文件，从 npm 下载 Node.js，逐个校验后放进 `~/.orca-sidebar/runtime/<版本>` |
| `lib/interface.js` | 把 `media/port.js` 加进原版界面，并补上 Agent 权限设置的读取和保存。只在用户电脑上修改下载的文件 |
| `orca.json` | 使用的 Orca 版本、下载地址和校验值 |
| `scripts/update-orca.mjs` | 换用新的 Orca 版本，生成 `orca.json` |
| `scripts/get-runtime.mjs` | 把 Orca 下载到 `runtime/current`，供测试使用 |

## 项目和窗口

VS Code 打开的文件夹就是 Orca 的项目：Git 项目按仓库根目录添加，其他文件夹按 `folder` 类型添加。精简界面通过链接里的 `repos` 得知当前窗口的项目，用 Orca 自带的项目筛选只显示它们。

所有窗口共用一次登录，凭证由 Orca 存在网页存储里。重新登录会覆盖它，让已打开的窗口失去授权，所以只有找不到凭证或凭证失效时，页面才会要求登录链接；各窗口用 `link.lock` 排队，保证只有第一个窗口真正登录。

## 为什么不把 Orca 放进安装包

Orca 是 MIT 许可，但它的发布包里有 Anthropic 的 Claude Agent SDK，许可证为“保留所有权利”，本项目没有再分发它的授权。因此安装包里只有本项目的代码，由用户从官方下载 Orca。**不要把 `runtime/` 提交到仓库或放进安装包。**

## 校验

`orca.json` 固定了官方文件清单和界面文件的 SHA-256。清单里有每个服务端文件和 Node.js 的 SHA-256。任何一个对不上，下载的内容都会丢弃。

## 升级 Orca

运行 `node scripts/update-orca.mjs <Orca 版本> <Node.js 版本>`，再运行 `npm run runtime` 和 `npm test`。发布包结构或界面代码变化时，脚本会报错停下，需要相应修改 `lib/install.js` 或 `lib/interface.js`。
