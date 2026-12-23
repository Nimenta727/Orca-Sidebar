# Orca Sidebar

把 [Orca](https://github.com/stablyai/orca) 完整放进 VS Code 右侧栏，和 Copilot、Claude Code 并排，并**实时查看 Agent 对代码的更改**。

这是一个独立插件：Orca 的后台服务和原版界面都打包在里面，**不需要安装 Orca 桌面端**。装上就能用，卸掉就停，不修改 VS Code，也不影响你已经装好的桌面版 Orca。

非官方移植，与 Orca 官方无关。

## 安装

1. 准备好 [Git](https://git-scm.com/) 和至少一个 Agent 的命令行程序，例如 `npm install -g @openai/codex`。已有的登录和配置会直接沿用。
2. 下载与你的系统对应的 `.vsix`（Windows 选 `win32-x64`）。
3. VS Code 扩展面板右上角 `…` → **从 VSIX 安装…** → 选择文件。
4. 打开一个项目文件夹，点右侧栏的 Orca 图标。右侧栏没显示时按 `Ctrl+Alt+B`。

VS Code 1.106 及以上显示在右侧栏；1.90 到 1.105 显示在左侧活动栏。

## 使用

- **Orca 面板**：原版界面。左上角按钮展开项目和工作树，`＋` 新建 Agent 对话或终端，右上角按钮展开文件和源代码管理。需要更大空间时，点面板标题栏的“在编辑区打开 Orca”。
- **实时更改**：Agent 每改一次代码，编辑区自动打开前后对比并滚动到改动处。源代码管理面板里的“Orca 实时更改”列出所有文件，可以逐个撤销、全部撤销或全部保留。状态栏显示总数。
- **登录**：点面板标题栏的人像图标，选 Claude、Codex、Kimi 或 Antigravity，在终端和浏览器里完成登录，再点“重新加载”。Windows 上不要用 Orca 设置里 Claude 账户的“＋”，后台模式不支持它。没有单独安装 `claude` 或 `codex` 命令时，会使用它们的 VS Code 扩展自带的程序。
- **关闭**：关掉所有 VS Code 窗口后，Orca 会随之结束，**正在运行的 Agent 和终端也会停止**。也可以用命令“Orca: 停止 Orca”。

> Orca 默认让 Agent 以较高权限运行，可能不逐步询问就修改文件和执行命令。想改成逐步确认，在 Orca 的“设置 → Agents”里调整。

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

## 许可证

本仓库代码为 MIT。打包的 Orca 和 Orca 图标版权归 Lovecast Inc.，MIT 许可，见 [media/ORCA-LICENSE](media/ORCA-LICENSE)。 同时打包了 [Node.js](https://github.com/nodejs/node/blob/v24.22.3/LICENSE) 24.22.3 官方程序。
