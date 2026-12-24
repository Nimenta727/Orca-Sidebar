# Orca Sidebar (unofficial)

[![build](https://github.com/Nimenta727/Orca-Sidebar/actions/workflows/build.yml/badge.svg)](https://github.com/Nimenta727/Orca-Sidebar/actions/workflows/build.yml)

**English** · [中文说明](#中文说明)

Run [Orca](https://github.com/stablyai/orca), the workspace for running several coding agents side by side, in a VS Code side bar, and see what the agents change in your code as it happens.

- **Agents in the side bar**: chats, terminals, parallel worktrees, tasks and session history, in Orca's own interface.
- **Live diffs**: each edit opens as the usual red and green diff. Accept or undo one change, one file or everything.
- **Your folder is the project**: Orca goes straight to the folder you open and trust in VS Code, with or without Git.
- **Files stay in VS Code**: a file clicked in Orca opens in the editor, at the right line.
- **No desktop app needed**: Orca runs in the background and ends when the last VS Code window closes.

**Install:** search for `Orca Sidebar` by Nimenta727 in the Extensions view, or get it from the [Marketplace](https://marketplace.visualstudio.com/items?itemName=nimenta727.orca-sidebar).

**Before you start:** you need [Git](https://git-scm.com/) and at least one agent, such as Claude Code or Codex, with your own account. The extension does not contain Orca. When you first open the panel, it asks to download Orca and Node.js (about 100 MB, once) from Orca's official GitHub releases and npm.

**Agents can run commands and change files**, and Orca's defaults may let them do so without asking each time. You can change this in Orca under Settings → Agents.

> This is an independent community project. It is not made, endorsed or supported by Lovecast Inc. (Orca), Anthropic, OpenAI, Google, Moonshot AI or Microsoft. Product names belong to their owners and are used only to say what this extension works with.

---

# 中文说明

在 VS Code 侧栏里使用 [Orca](https://github.com/stablyai/orca)（并行运行多个编程 Agent 的工作台），并**实时查看 Agent 对代码的每一处更改**。

这是社区开发的非官方插件，与 Orca 官方无关。

**目录**：[功能](#功能) · [系统要求](#系统要求) · [安装](#安装) · [第一次使用](#第一次使用) · [使用方法](#使用方法) · [命令和设置](#命令和设置) · [常见问题](#常见问题) · [数据与隐私](#数据与隐私) · [卸载](#卸载) · [开发](#开发) · [许可证与声明](#许可证与声明)

## 功能

| 功能 | 说明 |
|---|---|
| Agent 工作台 | 在侧栏里使用 Orca 的对话、终端、并行工作区、任务、自动化和会话历史 |
| 实时对比 | Agent 每改一次代码，自动打开红绿对比并滚动到改动处 |
| 逐处接受或撤销 | 可以只处理一处改动，也可以按文件或全部处理 |
| 与编辑器配合 | 在 Orca 里点文件，直接在 VS Code 中打开并跳到对应的行 |
| 不需要桌面端 | Orca 在后台运行，关闭所有 VS Code 窗口后自动结束 |

## 系统要求

- **VS Code 1.90 或更高版本**。1.106 起显示在右侧栏，更早的版本显示在左侧活动栏。
- **[Git](https://git-scm.com/)**。打开普通文件夹时也需要，实时对比要用到它。
- **至少一个 Agent 和你自己的账号**，例如 Claude Code、Codex、Kimi 或 Antigravity。
- **能访问 GitHub 和 npm 的网络**，只在下载 Orca 时需要。

| 系统 | 状态 |
|---|---|
| Windows x64、macOS（Apple 芯片）、Linux x64 | 每次更新都自动测试 |
| Windows ARM64、macOS（Intel）、Linux ARM64 | 可以安装，但没有测试过 |
| Alpine 等使用 musl 的 Linux | 不支持 |

插件只在本机运行，不支持网页版 VS Code，也不支持 Remote SSH、WSL 或容器里的文件夹。

## 安装

在 VS Code 的扩展面板搜索 `Orca Sidebar`，选择发布者为 **Nimenta727** 的插件，点 **安装**。也可以从[插件市场页面](https://marketplace.visualstudio.com/items?itemName=nimenta727.orca-sidebar)安装。

不能访问插件市场时，在 [Releases](https://github.com/Nimenta727/Orca-Sidebar/releases) 下载 `.vsix` 文件，再在扩展面板右上角点 `…` → **从 VSIX 安装…**。从 0.7.0 起，所有系统使用同一个文件。

## 第一次使用

1. 打开一个文件夹，并选择信任它。Git 项目和普通文件夹都可以。
2. 点侧栏里的 Orca 图标。右侧栏没显示时，按 `Ctrl+Alt+B`（macOS 为 `Option+Command+B`）。
3. 点 **下载 Orca**。插件会从 Orca 官方的 GitHub 发布页下载需要的文件，并从 npm 下载 Node.js，共约 100 MB，只需一次。中途断开或关闭 VS Code，下次会接着下载。
4. 点面板标题栏的人像图标登录 Agent，在终端和浏览器里完成登录，再点 **重新加载**。已经在命令行登录过的 Agent 可以直接用。
5. 点 `＋` 新建对话，开始使用。

> **注意权限**：Agent 可以执行命令和修改文件。Orca 的默认设置权限较高，可能不会每一步都询问你。想改成逐步确认，在 Orca 的“设置 → Agents”里调整。

## 使用方法

### Orca 面板

默认是**精简界面**，只保留和 Agent 有关的功能，文件管理、搜索和 Git 交给 VS Code。

- **VS Code 打开哪个文件夹，Orca 就管理哪个文件夹**，不用在 Orca 里再添加项目。每个窗口只显示自己的文件夹，其他项目的对话仍然保留。
- 左上角按钮：展开当前项目的工作树。
- 右上角按钮：展开会话历史。
- 标题栏的“在编辑区打开 Orca”：需要更大空间时使用。
- 标题栏 `…` 里的“切换精简 / 完整界面”：显示 Orca 的全部功能和所有项目，不会中断正在运行的 Agent。

### 查看和处理更改

Agent 修改代码时，编辑区会自动打开对比视图。

| 范围 | 操作位置 |
|---|---|
| 一处改动 | 改动上方的“接受 \| 撤销” |
| 一个文件 | 第一处改动上方的“全部接受 \| 全部撤销”，或编辑区右上角的按钮 |
| 所有文件 | 源代码管理面板里“Orca 实时更改”标题栏的按钮 |

- **接受**：保留代码，这处不再显示为改动。
- **撤销**：恢复成 Agent 改动之前的代码。Agent 工作时不能撤销，要等它完成。

这些操作不会改动 Git 的暂存区和提交。

在普通编辑界面里，新增的行标绿，被删除的代码用红字显示在旁边。状态栏会显示 Agent 正在改哪个文件。

### 停止 Orca

关闭所有 VS Code 窗口后，Orca 会自动结束，**正在运行的 Agent 和终端也会停止**。也可以运行命令“Orca: 停止 Orca”。

## 命令和设置

按 `Ctrl+Shift+P`（macOS 为 `Command+Shift+P`），输入 `Orca` 查看所有命令。常用的有：

| 命令 | 作用 |
|---|---|
| 打开 Orca / 在编辑区打开 Orca | 显示面板 |
| 重新加载 | 刷新界面，不影响正在运行的 Agent |
| 登录 Agent… | 登录 Claude、Codex、Kimi 或 Antigravity |
| 查看全部更改 | 一次查看所有改动 |
| 查看日志 | 排查问题时使用 |
| 停止 Orca | 结束 Orca、Agent 和终端 |

| 设置 | 默认值 | 作用 |
|---|---|---|
| `orcaSidebar.simpleView` | `true` | 使用精简界面 |
| `orcaSidebar.followChanges` | `true` | Agent 修改代码时自动打开改动 |
| `orcaSidebar.followView` | `diff` | 打开方式：`diff` 为红绿对比，`file` 为文件本身 |
| `orcaSidebar.markChanges` | `true` | 在普通编辑界面里标出改动 |

## 常见问题

| 现象 | 办法 |
|---|---|
| 下载很慢或失败 | 点“重试”会接着下载。使用代理时，在 VS Code 设置里填写 `http.proxy`。 |
| 提示下载的内容和预期不一致 | 文件没有通过校验，已自动丢弃。重试一次；仍然出现时请[提交问题](https://github.com/Nimenta727/Orca-Sidebar/issues)。 |
| Antigravity 登录时提示找不到 `agy` | `agy` 不在默认安装目录里。把它所在的目录加入系统 PATH，然后重启 VS Code。 |
| Kimi 提示 “Authentication required” | 如果完整提示里有 “Your current subscription does not have access to Kimi Code”，说明账号的套餐不含 Kimi Code。 |
| 找不到 Gemini | 需要单独安装 `gemini` 命令，或改用 Antigravity。 |
| Claude 在 Orca 设置里登录失败 | 改用面板标题栏的人像图标登录。Windows 的后台模式不支持 Orca 设置里的“＋”。 |
| Orca 没有启动成功 | 运行命令“Orca: 查看日志”，并把相关内容附在问题里。提交前请删掉个人信息。 |

**普通文件夹和 Git 项目的区别**：Git 项目可以为每个 Agent 建立独立的工作树，互不影响。普通文件夹没有这个功能，多个 Agent 会直接修改同一份文件，最好不要让它们同时改同一个文件。

**没有的功能**：Orca 的内置浏览器、系统托盘和独立弹出窗口需要桌面端。

## 数据与隐私

- **本插件不收集任何数据**，启动 Orca 时也会关闭它的遥测。
- **Orca 只监听本机地址**（127.0.0.1），其他电脑无法连接。
- **登录由各 Agent 自己的官方程序完成**，本插件不读取也不保存你的密码。
- **Agent 会把对话和相关代码发送给它的服务商**，例如 Anthropic 或 OpenAI，适用该服务商的条款和隐私政策。
- **数据保存在用户目录的 `.orca-sidebar` 里**，与桌面版 Orca 分开。

## 卸载

在扩展面板里卸载即可，下载的 Orca 程序会一起删除。对话记录和设置会保留在 `.orca-sidebar` 里，不需要时可以手动删除。

## 开发

需要 Node.js 22 或更高版本。

```bash
npm run runtime                        # 下载 Orca 到 runtime/current，供测试使用
npm test                               # 运行测试
npx @vscode/vsce@4.1.1 package         # 生成 .vsix
```

- [代码结构](docs/architecture.md)
- [发布到插件市场](docs/publishing.md)
- [更新日志](CHANGELOG.md)
- [开发记录](docs/routine)

### 贡献者

- [Nimenta727](https://github.com/Nimenta727)：发起项目，提出需求与设计，在 Windows 上实测，定位 Antigravity 登录问题并给出修复
- Claude：编写代码、测试和文档

## 许可证与声明

- **本插件**的代码和图标采用 [MIT 许可证](LICENSE)。
- **Orca** 由 Lovecast Inc. 开发，采用 [MIT 许可证](licenses/ORCA-LICENSE)。本插件不包含 Orca，而是在你同意后从官方发布页下载，并在你的电脑上对界面做少量调整。
- **第三方组件**：Orca 里包含其他开发者的组件，例如 Anthropic 的 Claude Agent SDK，它不是开源软件，使用时适用 Anthropic 的条款。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- **商标**：Orca、Claude、Codex、Kimi、Antigravity、Gemini、Visual Studio Code 等名称归各自的所有者。这里只用来说明兼容性，不代表这些公司认可、赞助或支持本插件。
