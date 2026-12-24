# 发布到 VS Code 插件市场

## 第一次发布

已于 2026-12-25 完成（0.7.0）。以后只需看“发布新版本”。

1. 用微软账号登录 [Marketplace 管理页](https://marketplace.visualstudio.com/manage)。
2. 点 **Create publisher**。**ID** 填 `nimenta727`，必须和 `package.json` 的 `publisher` 一致，创建后不能修改。**Name** 是显示名称。
3. 在 GitHub 仓库的 [Actions](https://github.com/Nimenta727/Orca-Sidebar/actions) 里打开 `main` 最近一次成功的构建，下载 `vsix` 并解压，得到 `orca-sidebar-<版本>.vsix`。
4. 回到管理页，点 **New extension → Visual Studio Code**，上传这个文件。
5. 等待微软自动检查。通过后，在扩展面板搜索 `Orca Sidebar`，安装并试用。

## 发布新版本

1. 修改 `package.json` 的 `version`，并更新 `CHANGELOG.md`。用过的版本号不能再用。
2. 推送到 `main`，等构建通过。
3. 推送同名标签，例如 `git tag v0.7.1 && git push origin v0.7.1`。GitHub 会自动创建 Release 并附上安装包。
4. 在管理页对插件选择 **Update**，上传新的 `.vsix`。

想自动上架，可以在管理页设置 Trusted Publishing，再在工作流里运行 `npx @vscode/vsce publish --oidc`。不要使用全局 PAT，它将在 2027 年 1 月 27 日停用。见[官方文档](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)。

## 发布前检查

- 安装包里没有 Orca、Node.js 或任何 Agent 的程序。运行 `npx @vscode/vsce@4.1.1 ls` 查看包含的文件。
- 名称带有 “unofficial”，图标不使用 Orca 或任何 Agent 的标志。
- 插件名删除后不能再次使用。想暂时下架时选 **Unpublish**，不要选 **Remove**。
