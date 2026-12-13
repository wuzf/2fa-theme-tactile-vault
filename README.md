# Tactile Vault（精密硬件）

**[在线体验此主题](https://2fa-themes.pages.dev/#tactile-vault)**

[wuzf/2fa](https://github.com/wuzf/2fa) 的独立完整前端主题包（`themeApiVersion: 2`，`kind: "app"`，`sdkApiVersion: 1`），需要 2FA `2.0.0+`。

![Tactile Vault 预览](preview.webp)

## 特点

- **双模精密硬件视觉**：浅色 **Tactile Vault**（暖灰工程基座 + Braun 信号橙）与深色 **Obsidian Titanium**（黑曜石钛金属 + 翡翠磷光 TOTP / 琥珀橙 HOTP），通过 `sdk.host.setAppearance()` 与 `public-appearance.json` 同步适配宿主弹窗、登录页与 `/otp`。
- **全端自适应布局**：
  - 桌面（`>1120px`）：64px 粘性顶栏（内嵌 `⌘K` 搜索、聚合/平铺直切、排序弹窗、明暗切换、管理与「扫描二维码」主按钮）+ 220px 服务家族侧栏与 6 项快捷工具（首项「手动添加」）。
  - 平板（`769px – 1120px`）：侧栏切换为顶部横滑服务胶囊，顶栏保留全部核心操作。
  - 手机（`<=768px`）：紧凑两行顶栏 + 横滑服务胶囊 + 底部浮动 5 槽硬件 Dock。
- **高性能 15 段 LED 倒计时**：纯 CSS `repeating-linear-gradient` 分段进度条 + 1Hz 差量更新，零 `mask-image`、零 `backdrop-filter`、零强制同步回流（周期换码不卡顿）。
- **可调主题设置**：3 套强调色（信号橙 / 磷光绿 / 钛石青）+ 信息密度（舒适 / 紧凑），内置 15 种语言。

## 本地开发与校验

```bash
npm ci
npm run dev        # 本地合成开发壳预览
npm test           # 主题合约测试（含触控、i18n、打包与零回流回归）
HOST_ROOT=../2fa npm test       # 连接主仓库运行真实 SDK 集成测试
npm run build      # 生成 dist/2fa-theme.zip
HOST_ROOT=../2fa npm run test:host  # 使用 2FA 生产级 v2 导入器校验
```

## 许可

基于 [MIT License](LICENSE) 分发；主题包所有运行资源均自包含，不依赖任何远端 CDN 或外部脚本。
