"use client";

import { useTheme } from "./theme";

/** Theme-aware colours for Recharts (SVG attributes can't read CSS variables). */
export function useChartColors() {
  const { isDark } = useTheme();
  const c = {
    primary: isDark ? "#3b82f6" : "#1d4ed8",
    primarySoft: isDark ? "rgba(59,130,246,0.22)" : "rgba(29,78,216,0.12)",
    success: isDark ? "#17b26a" : "#079455",
    warning: isDark ? "#f79009" : "#dc6803",
    danger: isDark ? "#f04438" : "#d92d20",
    grid: isDark ? "#232d40" : "#eaecf0",
    tick: isDark ? "#98a2b3" : "#667085",
    text: isDark ? "#e6e9ef" : "#101828",
    tooltipBg: isDark ? "#121826" : "#ffffff",
    tooltipBorder: isDark ? "#2f3b52" : "#e4e7ec",
    series: ["#2563eb", "#12b76a", "#f79009", "#7a5af8", "#0ba5ec", "#f04438", "#98a2b3"],
  };
  return {
    ...c,
    tooltip: {
      backgroundColor: c.tooltipBg,
      border: `1px solid ${c.tooltipBorder}`,
      borderRadius: 8,
      color: c.text,
      fontSize: 12,
      boxShadow: "0 8px 24px rgb(0 0 0 / 0.12)",
    } as React.CSSProperties,
    axisTick: { fill: c.tick, fontSize: 12 },
  };
}
