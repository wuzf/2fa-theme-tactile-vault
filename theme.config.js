export const theme = {
  themeApiVersion: 2,
  kind: "app",
  sdkApiVersion: 1,
  id: "tactile-vault",
  name: "Tactile Vault（精密硬件）",
  version: "1.0.0",
  minHostVersion: "2.0.0",
  author: "2FA Theme Contributors",
  description:
    "Braun / Teenage Engineering 精密硬件风双模主题（浅色 Tactile Vault + 深色 Obsidian Titanium）：桌面 220px 服务家族侧栏与快捷工具箱、平板横滑胶囊、手机底部 5 槽硬件 Dock，15 段 LED 倒计时与扫码主入口。",
  preview: "preview.webp",
  entry: "src/theme.js",
  styles: ["src/styles/tokens.css", "src/styles/theme.css"],
  capabilities: ["accounts", "host-flows", "preferences"],
  settings: [
    {
      key: "accent",
      type: "select",
      label: "强调色 / Accent color",
      default: "signal-orange",
      options: [
        { value: "signal-orange", label: "信号橙 / Signal Orange" },
        { value: "emerald", label: "磷光绿 / Phosphor Emerald" },
        { value: "titanium", label: "钛石青 / Titanium Blue" },
      ],
    },
    {
      key: "density",
      type: "select",
      label: "信息密度 / Density",
      default: "comfortable",
      options: [
        { value: "comfortable", label: "舒适 / Comfortable" },
        { value: "compact", label: "紧凑 / Compact" },
      ],
    },
  ],
};
