# Antigravity Claude Style (Upgraded)

为 Google Antigravity（Windows / macOS）打造的深度 **Claude Code Desktop 风格**非侵入式界面美化补丁。

通过 Chrome DevTools Protocol（CDP）在运行时注入，**不修改 Antigravity 安装目录任何文件**，升级不破坏、随时可一键还原。

---

## 核心特性

1. **Claude Code 视觉与排版**
   - **双色系明暗主题**：支持 **陶土 Clay**（米白 / `#191919` 炭黑 + `#d97757` 陶土橙强调色）与 **经典 Classic** 两套配色。
   - **Anthropic 字体族 + 霞鹜文楷**：通过内置网页字体服务（`webfonts.js`）自动加载 `Anthropic Sans`、`Anthropic Serif`、`Anthropic Mono`，并自动衔接本地安装的 `LXGW WenKai`（霞鹜文楷）。
   - **Claude 品牌标志**：左上角应用图标与新对话欢迎页的大图标替换为 12 瓣陶土橙星芒 + 衬线 `Claude` 字样（零侵入替换，不改变原有布局）。
2. **输入框像素小螃蟹（Clawd）**
   - 驻留在输入框右上角边缘，支持眨眼、张望、悬停/点击挥手以及输入时的打字动画。
3. **左侧栏 5h / 7d 实时额度卡片**
   - 位于侧边栏左下角「设置」上方，以 Claude 风格进度条实时展示各模型池（如 `Claude`、`Gemini`）的 **5 小时 / 7 天剩余额度**与重置倒计时，点击可手动刷新。
4. **新对话紧凑 Token 用量胶囊 + 展开浮层**
   - 在空白新对话页输入框上方展示紧凑统计胶囊（会话数、消息数、Token 总量、活跃天数），不遮挡原生欢迎页。
   - 点击向上平滑展开实心高对比浮层卡片，包含 **概览 / 模型** 切换、**全部 / 30 天 / 7 天** 筛选、6 宫格指标、26 周活跃热力图及趣味换算（支持点击外部或按 `Esc` 收起）。
5. **保留原有扩展能力**
   - 可选简体中文界面翻译（原生已支持中文时可在 `config.json` 中设 `"translate": false`）、中文对话标题、Gemini 独立小窗（`Ctrl+Alt+G`）等。

---

## 环境要求

- **Node.js `>= 22.13.0`**（支持内置 `node:sqlite`）
- **Antigravity 2.33.0+**：需在启动快捷方式中添加 `--remote-debugging-port=0` 参数以开启 CDP 端口。
- **可选中文字体**：[霞鹜文楷 LXGW WenKai](https://github.com/lxgw/LxgwWenKai)（Regular + Medium）。
- **Token 用量统计依赖说明**：`usage-bridge.js` 默认复用本地 `~/.gemini/antigravity/codex-theme/core/daemon/usage-analytics.mjs`（如未安装，胶囊统计会安全降级，不影响主题、小螃蟹与左侧 5h/7d 额度卡片正常运行）。

---

## 快速安装（Windows）

1. 将本仓库下载或克隆到 `%USERPROFILE%\.antigravity-patch`：
   ```powershell
   git clone <你的仓库地址> "$env:USERPROFILE\.antigravity-patch"
   cd "$env:USERPROFILE\.antigravity-patch"
   ```
2. 复制示例配置：
   ```powershell
   Copy-Item config.example.json config.json
   ```
   > 如果你的 Antigravity 已原生支持中文，建议将 `config.json` 中的 `"translate"` 改为 `false`。
3. 确保 Antigravity 快捷方式目标末尾带有 `--remote-debugging-port=0`，并重启一次 Antigravity。
4. 启动后台守护进程：
   - 双击 `watch.bat` 立即生效；
   - 如需开机自启，运行 `autostart-on.bat`（取消自启运行 `autostart-off.bat`）；
   - 如需一键停止并还原界面，运行 `remove.bat`。

---

## 致谢与开源许可

本项目基于以下优秀开源项目整合与二次开发，均遵循 MIT 许可协议：

- [AlexByoung/Claudized-Antigravity](https://github.com/AlexByoung/Claudized-Antigravity) — 基础 CDP 注入框架、主题样式与网页字体服务
- [nwflower/dsh-claude-style](https://github.com/nwflower/dsh-claude-style) — Claude Code Desktop 配色理念、品牌 SVG、像素小螃蟹（Clawd）精灵图与用量卡片设计
- [nkjDSLcvanv/antigravity-codex-theme](https://github.com/nkjDSLcvanv/antigravity-codex-theme) — 本地配额接口与 SQLite 用量分析思路

> **字体说明**：`fonts/` 目录中的 Anthropic 字体仅作学习与个人界面美化参考，公开分发前请自行确认相关字体授权条款；霞鹜文楷遵循 SIL OFL 1.1。
