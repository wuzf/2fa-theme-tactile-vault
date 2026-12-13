const accents = {
  "signal-orange": {
    light: {
      accent: "#c74e00",
      accentHover: "#9f3d00",
      accentText: "#ffffff",
      selected: "#fdf0e7",
    },
    dark: {
      accent: "#ff7a00",
      accentHover: "#ff922b",
      accentText: "#0b0d10",
      selected: "#261b12",
    },
  },
  emerald: {
    light: {
      accent: "#006d41",
      accentHover: "#005532",
      accentText: "#ffffff",
      selected: "#e7f6ee",
    },
    dark: {
      accent: "#10b981",
      accentHover: "#34d399",
      accentText: "#0b0d10",
      selected: "#102821",
    },
  },
  titanium: {
    light: {
      accent: "#25589c",
      accentHover: "#1c447a",
      accentText: "#ffffff",
      selected: "#e6eef9",
    },
    dark: {
      accent: "#60a5fa",
      accentHover: "#93c5fd",
      accentText: "#0b0d10",
      selected: "#152338",
    },
  },
};

/** Colours, corners and fonts for the host's dialogs, menus, toasts, and
    public sign-in / quick-OTP pages (mirroring src/styles/tokens.css). */
export function hostAppearance(settings = {}, dark = false) {
  const palette = accents[settings?.accent] || accents["signal-orange"];
  const mode = dark ? palette.dark : palette.light;
  return {
    surface: dark ? "#161a20" : "#f6f3ee",
    subtle: dark ? "#0d1014" : "#e4e2dd",
    hover: dark ? "#1c2129" : "#f0eee9",
    text: dark ? "#e8ecf2" : "#1b1c19",
    muted: dark ? "#8a94a6" : "#594137",
    line: dark ? "#2a2f38" : "#d6cfc6",
    stroke: dark ? "#3b424e" : "#c6beb4",
    accent: mode.accent,
    accentHover: mode.accentHover,
    accentText: mode.accentText,
    selected: mode.selected,
    danger: dark ? "#f87171" : "#ba1a1a",
    dangerBackground: dark ? "#36181a" : "#ffdad6",
    dangerFill: dark ? "#dc2626" : "#ba1a1a",
    dangerFillHover: dark ? "#ef4444" : "#931212",
    dangerText: "#ffffff",
    warning: dark ? "#f59e0b" : "#944a00",
    warningBackground: dark ? "#2e210e" : "#fdf3e7",
    success: dark ? "#10b981" : "#006d41",
    successBackground: dark ? "#102821" : "#e7f6ee",
    radius: 8,
    controlRadius: 8,
    borderWidth: 1,
    shadow: dark
      ? { x: 0, y: 8, blur: 28, spread: 0, color: "#0000009e" }
      : { x: 0, y: 8, blur: 24, spread: 0, color: "#1b1c1924" },
    controlShadow: null,
    fontFamily: [
      "Space Grotesk",
      "Inter",
      "system-ui",
      "-apple-system",
      "Segoe UI",
      "PingFang SC",
      "Microsoft YaHei",
      "sans-serif",
    ],
  };
}
