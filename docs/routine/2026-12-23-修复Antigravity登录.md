# 2026-12-23 修复 Antigravity 登录（0.3.3）

## 问题
- 点登录选 Antigravity 后，终端提示找不到 `agy`。它装在 `~/.gemini/bin`，不在系统 PATH 里，而 `ownTools()` 只给登录终端补了 Kimi 的目录。
- Kimi 能启动，发消息时服务器返回 “Your current subscription does not have access to Kimi Code right now”。这是账号套餐权限，不是插件的问题。

以上由用户在 Windows 11 上用 0.3.1 排查得出。

## 改动
- `extension.js`：`ownTools()` 加入 `~/.gemini/bin`、`~/.local/bin`，Windows 上再加 `%LOCALAPPDATA%\agy\bin`，与 Orca 自己查找 `agy` 的位置一致；不存在的目录不加入。
- `test/signin.test.js`：新增测试，模拟点击登录并真正运行终端里的命令。
- `README.md`：下载入口指向 Releases，新增“登录遇到问题”。
- `.github/workflows/build.yml`：在网页上创建发布时，自动把三个系统的安装包传上去。

## 下一步
- 在 VS Code 里实际点一次 Antigravity 登录，并发一条消息确认。
- 开通 Kimi Code 套餐或换账号后，确认 Kimi 对话。
- 把“慢电脑自动打开项目”加入自动测试。
