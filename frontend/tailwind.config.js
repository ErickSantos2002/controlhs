/**
 * Cor vinda de token do design system (`src/design-system`).
 *
 * `var(--token)` puro faria o Tailwind 3 deixar de gerar, sem erro, as classes
 * com opacidade (`bg-action/10`). O `color-mix` resolve. Os `--tint-*` já têm
 * transparência própria: usar sem modificador.
 */
const tk = (token) =>
  `color-mix(in srgb, var(${token}) calc(<alpha-value> * 100%), transparent)`;

const rampa = (prefixo, degraus) =>
  Object.fromEntries(degraus.map((d) => [d, tk(`${prefixo}${d}`)]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  // Também das telas não migradas; sai com as cores antigas.
  safelist: [
    "bg-white",
    "bg-red-500",
    "bg-blue-500",
    "dark:bg-darkGray",
    "dark:text-lightGray",
    "dark:hover:bg-accentGray",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: tk("--color-primary-500"),
          ...rampa("--color-primary-", [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]),
        },
        action: {
          DEFAULT: tk("--action"),
          hover: tk("--action-hover"),
          tint: tk("--action-tint"),
          "tint-border": tk("--action-tint-border"),
          danger: tk("--action-danger"),
          "danger-hover": tk("--action-danger-hover"),
          success: tk("--action-success"),
          "success-hover": tk("--action-success-hover"),
        },
        surface: {
          DEFAULT: tk("--surface"),
          base: tk("--bg-base"),
          elevated: tk("--surface-elevated"),
        },
        borda: {
          DEFAULT: tk("--border-color"),
          muted: tk("--border-muted"),
          strong: tk("--border-strong"),
          control: tk("--border-control"),
        },
        conteudo: {
          DEFAULT: tk("--text-body"),
          heading: tk("--text-heading"),
          muted: tk("--text-muted"),
          faint: tk("--text-faint"),
          link: tk("--text-link"),
          "link-hover": tk("--text-link-hover"),
        },
        "on-primary": tk("--text-on-primary"),
        "on-danger": tk("--text-on-danger"),
        "on-success": tk("--text-on-success"),
        "on-tint-primary": tk("--on-tint-primary"),
        "on-tint-neutral": tk("--on-tint-neutral"),
        "on-tint-warning": tk("--on-tint-warning"),
        "on-tint-danger": tk("--on-tint-danger"),
        "on-tint-success": tk("--on-tint-success"),
        "on-tint-info": tk("--on-tint-info"),
        "chart-1": tk("--chart-1"),
        "chart-2": tk("--chart-2"),
        "chart-3": tk("--chart-3"),
        "chart-4": tk("--chart-4"),
        "chart-5": tk("--chart-5"),
        "chart-6": tk("--chart-6"),
        "chart-7": tk("--chart-7"),
        "fill-info": tk("--fill-info"),
        "fill-success": tk("--fill-success"),
        "fill-warning": tk("--fill-warning"),
        "fill-danger": tk("--fill-danger"),
        "tint-primary": tk("--tint-primary"),
        "tint-neutral": tk("--tint-neutral"),
        "tint-success": tk("--tint-success"),
        "tint-danger": tk("--tint-danger"),
        "tint-warning": tk("--tint-warning"),
        "tint-info": tk("--tint-info"),
        success: { DEFAULT: tk("--color-success-500"), ...rampa("--color-success-", [50, 100, 400, 500, 600, 700, 800]) },
        danger:  { DEFAULT: tk("--color-danger-500"),  ...rampa("--color-danger-",  [50, 100, 400, 500, 600, 700]) },
        warning: { DEFAULT: tk("--color-warning-500"), ...rampa("--color-warning-", [50, 100, 400, 500, 600, 700, 800]) },
        info:    { DEFAULT: tk("--color-info-500"),    ...rampa("--color-info-",    [50, 100, 400, 500, 600, 700]) },
        // Cores das telas ainda não migradas. Saem na etapa 8 do redesign.
        darkGray: "#121212",
        mediumGray: "#2a2a2a",
        lightGray: "#d1d1d1",
        accentGray: "#3a3a3a",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      borderRadius: {
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        "2xl": "var(--radius-2xl)",
      },
      // Só da tela "Acesso negado"; sai quando ela for refeita.
      keyframes: {
        blinkLight: { "0%, 100%": { color: "#000000" }, "50%": { color: "#dc2626" } },
        blinkDark: { "0%, 100%": { color: "#ffffff" }, "50%": { color: "#dc2626" } },
      },
      animation: {
        blinkLight: "blinkLight 1s infinite",
        blinkDark: "blinkDark 1s infinite",
      },
    },
  },
  plugins: [],
};
