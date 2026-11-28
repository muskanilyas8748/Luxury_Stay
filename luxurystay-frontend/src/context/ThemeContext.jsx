
/* eslint-disable react-refresh/only-export-components */

import { createContext, useContext, useEffect } from "react";

export const COLORS = Object.freeze({
  midnightPurple: "rgba(29, 18, 31, 0.97)",
  blackBackground: "#0F0B10",
  darkBrown: "#2C2226",
  warmBrown: "#604B43",
  bronzeGold: "#8E6440",
  champagneGold: "#BEA595",
  warmIvory: "#E3D0C4",
});

export const GRADIENTS = Object.freeze({
  midnight: `linear-gradient(160deg, ${COLORS.midnightPurple} 0%, ${COLORS.blackBackground} 100%)`,
  gold: `linear-gradient(135deg, ${COLORS.bronzeGold} 0%, ${COLORS.champagneGold} 50%, ${COLORS.bronzeGold} 100%)`,
  surface: `linear-gradient(145deg, ${COLORS.darkBrown} 0%, ${COLORS.blackBackground} 100%)`,
});

export const CHART_PALETTE = Object.freeze([
  COLORS.bronzeGold,
  COLORS.champagneGold,
  COLORS.warmIvory,
  COLORS.warmBrown,
  COLORS.midnightPurple,
  COLORS.darkBrown,
]);

export const STATUS_COLORS = Object.freeze({
  success: "#7FA88B",
  warning: COLORS.champagneGold,
  danger: "#C0615F",
  info: "#d9bf9c",
  neutral: COLORS.warmBrown,
});

const THEME_NAME = "luxury";

const THEME_VALUE = Object.freeze({
  name: THEME_NAME,
  colors: COLORS,
  gradients: GRADIENTS,
  chartPalette: CHART_PALETTE,
  statusColors: STATUS_COLORS,
});

const ThemeContext = createContext(THEME_VALUE);

const ensureMeta = (name, content) => {
  let meta = document.querySelector(`meta[name="${name}"]`);

  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", name);
    document.head.appendChild(meta);
  }

  meta.setAttribute("content", content);
};

const convertToKebabCase = (value) => {
  return value.replace(
    /[A-Z]/g,
    (letter) => `-${letter.toLowerCase()}`
  );
};

const applyCSSVariables = (root) => {
  Object.entries(COLORS).forEach(([key, value]) => {
    const variable = convertToKebabCase(key);
    root.style.setProperty(`--${variable}`, value);
  });

  Object.entries(GRADIENTS).forEach(([key, value]) => {
    root.style.setProperty(`--gradient-${key}`, value);
  });

  Object.entries(STATUS_COLORS).forEach(([key, value]) => {
    root.style.setProperty(`--status-${key}`, value);
  });

  CHART_PALETTE.forEach((value, index) => {
    root.style.setProperty(`--chart-color-${index + 1}`, value);
  });
};

export function ThemeProvider({ children }) {
  useEffect(() => {
    const root = document.documentElement;

    root.setAttribute("data-theme", THEME_NAME);
    root.style.colorScheme = "dark";

    applyCSSVariables(root);

    ensureMeta("theme-color", COLORS.blackBackground);
  }, []);

  return (
    <ThemeContext.Provider value={THEME_VALUE}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
