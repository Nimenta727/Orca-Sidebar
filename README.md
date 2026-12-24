# Orca Sidebar

把 [Orca](https://github.com/stablyai/orca) 完整放进 VS Code 右侧栏，和 Copilot、Claude Code 并排，并**实时查看 Agent 对代码的更改**。

这是一个独立插件：Orca 的后台服务和原版界面都打包在里面，**不需要安装 Orca 桌面端**。装上就能用，卸掉就停，不修改 VS Code，也不影响你已经装好的桌面版 Orca。

非官方移植，与 Orca 官方无关。

## 安装

1. 准备好 [Git](https://git-scm.com/) 和至少一个 Agent 的命令行程序，例如 `npm install -g @openai/codex`。已有的登录和配置会直接沿用。
2. 在 [Releases](https://github.com/Nimenta727/Orca-Sidebar/releases) 下载与你的系统对应的 `.vsix`：Windows 选 `win32-x64`，Apple 芯片的 Mac 选 `darwin-arm64`，Linux 选 `linux-x64`。
3. VS Code 扩展面板右上角 `…` → **从 VSIX 安装…** → 选择文件。
4. 打开一个项目文件夹，点右侧栏的 Orca 图标。右侧栏没显示时按 `Ctrl+Alt+B`。

VS Code 1.106 及以上显示在右侧栏；1.90 到 1.105 显示在左侧活动栏。

## 使用

- **Orca 面板**：默认是精简界面，只留下和 AI 有关的功能：对话、终端、并行工作区、任务、自动化、Bots、会话历史、检查项和用量。左上角按钮展开项目和工作树，`＋` 新建 Agent 对话或终端，右上角按钮展开会话历史。需要更大空间时，点面板标题栏的“在编辑区打开 Orca”。
- **文件交给 VS Code**：在 Orca 的对话或终端里点文件，会直接在 VS Code 里打开并跳到对应的行。文件管理、搜索和 Git 用 VS Code 自己的。需要 Orca 的全部功能时，在面板右上角 `…` 里选“切换精简 / 完整界面”，切换不会中断正在运行的 Agent。
- **实时对比**：Agent 每改一次代码，编辑区自动打开标准的红绿增删对比（和 Git 用的是同一种视图），并滚动到改动处。编辑区较窄时上下合并显示，较宽时左右并排，可以在对比窗口右上角 `…` 里切换。
- **接受和撤销**：
  - 一处：每处改动上方有“接受 | 撤销”。
  - 一个文件：第一处改动上方有“全部接受 | 全部撤销”，编辑区右上角也有同样的按钮。
  - 所有文件：用“Orca 实时更改”列表标题栏的按钮。
  - 接受后这处不再显示为改动；撤销会恢复成 Agent 改动之前的代码。Agent 还在工作时可以接受，撤销要等它完成。
- **代码内标注**：在普通编辑界面打开被 Agent 改过的文件时，新增的行标绿，删除的代码用红字显示在旁边。用命令“Orca: 开关代码内标注”关闭。
- **正在改哪个文件**：状态栏显示“Claude 正在改 main.c”，“Orca 实时更改”列表和资源管理器里的对应文件也会标出来。
- **更改列表**：源代码管理面板里的“Orca 实时更改”列出所有文件，可以逐个或全部接受、撤销。状态栏显示总数。
- **登录**：点面板标题栏的人像图标，选 Claude、Codex、Kimi 或 Antigravity，在终端和浏览器里完成登录，再点“重新加载”。Windows 上不要用 Orca 设置里 Claude 账户的“＋”，后台模式不支持它。没有单独安装 `claude` 或 `codex` 命令时，会使用它们的 VS Code 扩展自带的程序。
- **关闭**：关掉所有 VS Code 窗口后，Orca 会随之结束，**正在运行的 Agent 和终端也会停止**。也可以用命令“Orca: 停止 Orca”。

> Orca 默认让 Agent 以较高权限运行，可能不逐步询问就修改文件和执行命令。想改成逐步确认，在 Orca 的“设置 → Agents”里调整。

## 登录遇到问题

| 现象 | 原因和办法 |
|---|---|
| Antigravity 登录时终端提示找不到 `agy` | 0.3.2 及更早版本的问题，升级到 0.3.3。仍然找不到时，说明 `agy` 不在它的默认安装目录里，把所在目录加入系统 PATH 后重启 VS Code。 |
| Kimi 提示 “Authentication required”，重新登录也没用 | 可能是账号的套餐不含 Kimi Code。完整提示里有 “Your current subscription does not have access to Kimi Code” 时就是这个原因，需要开通套餐，或换一个已开通的账号运行 `kimi login`。 |
| 找不到 Gemini | Orca 的 Gemini 需要单独安装 `gemini` 命令。已经装了 Antigravity 的话，直接用 Antigravity。 |
| Claude 在 Orca 设置里登录失败 | 改用面板标题栏的人像图标登录。 |

## 没有的功能

- **内置浏览器**和依赖它的网页操作：它们要求桌面端环境。
- **自动更新 Orca**：Orca 版本随插件更新。
- 其他需要桌面窗口的功能，例如系统托盘和独立弹出窗口。

## 数据

数据在用户目录的 `.orca-sidebar` 里，与桌面版 Orca 分开。卸载插件不会删除它，需要时可以手动删除。Orca 只监听本机地址，遥测已关闭。

## 开发

```bash
scripts/fetch-orca.sh 1.4.320 /tmp/orca                               # 下载官方发布包（在 Linux 上运行）
scripts/package.sh /tmp/orca/squashfs-root/resources win32-x64        # 生成 .vsix
npm test
```

代码结构见 [docs/architecture.md](docs/architecture.md)，每次改动的记录见 [docs/routine](docs/routine)。

## 贡献者

- [Nimenta727](https://github.com/Nimenta727)：发起项目，提出需求与设计，在 Windows 上实测，定位 Antigravity 登录问题并给出修复
- Claude：编写代码、测试和文档

## 许可证

本仓库代码为 MIT。打包的 Orca 和 Orca 图标版权归 Lovecast Inc.，MIT 许可，见 [media/ORCA-LICENSE](media/ORCA-LICENSE)。 同时打包了 [Node.js](https://github.com/nodejs/node/blob/v24.22.3/LICENSE) 24.22.3 官方程序。
