/** Flat pastel palette shared by every renderer. Light comes from the upper left. */
export const PALETTE = {
  backdropDark: "#b7c5ee",
  backdropLight: "#d6def8",
  grassDark: "#8fd5a3",
  grassLight: "#b8f0c6",

  wallTop: "#fff6ea",
  wallTopLit: "#fffbf4",
  wallRim: "#f1d9c2",
  wallSideLight: "#f8cfb6",
  wallSideDark: "#e3a98c",
  shadowTint: "#3c4470",

  ink: "#3d5a54",
  inkMuted: "#6f8b84",
  shadow: "rgba(60, 68, 112, 0.22)",
  shadowSoft: "rgba(60, 68, 112, 0.10)",
  ball: "#ffffff",
  ballShade: "#d5dfea",
  aim: "#ffffff",
  pull: "rgba(61, 90, 84, 0.35)",
  meterTrack: "rgba(61, 90, 84, 0.12)",
  powerLow: "#7fd8be",
  powerMid: "#ffd97a",
  powerHigh: "#ff9b85",
  panel: "rgba(255, 255, 255, 0.82)",

  cupRim: "#d8f7e0",
  cupDeep: "#2f4a44",
  cupLit: "#6a8f85",
  pole: "#ffffff",
  poleShade: "#d5dfea",
  finial: "#ffd97a",
  flagFacets: ["#ffb7a6", "#ff9e89", "#f58a74", "#e5745e"],
  banner: "rgba(255, 255, 255, 0.94)",
} as const;

export const FONT = `ui-rounded, "Segoe UI Rounded", "Segoe UI", system-ui, sans-serif`;
