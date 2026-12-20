export type ThemeTokens = {
  bg: string; surface: string; text: string; muted: string;
  accent: string; accent2: string; border: string; radius: string;
};
export type Theme = { id: string; name: string; tokens: ThemeTokens };

export const DEFAULT_THEME = "dark-industrial";

export const themes: Theme[] = [
  { id: "dark-industrial", name: "Dark Industrial", tokens: { bg: "#0F172A", surface: "#162036", text: "#E6EDF7", muted: "#8A99B3", accent: "#00F2FE", accent2: "#10B981", border: "#26334F", radius: "6px" } },
  { id: "art-deco", name: "Art Deco", tokens: { bg: "#0E0C0A", surface: "#1A1612", text: "#F3E9D2", muted: "#A8997A", accent: "#D4AF37", accent2: "#2F7F6F", border: "#3A3122", radius: "0px" } },
  { id: "space-age", name: "Space Age", tokens: { bg: "#F4F6FA", surface: "#FFFFFF", text: "#0B1B3A", muted: "#5C6B8A", accent: "#C64619", accent2: "#1D4ED8", border: "#D5DBE8", radius: "20px" } },
  { id: "solarpunk", name: "Solarpunk", tokens: { bg: "#F3F1E4", surface: "#FBFAF1", text: "#1F3A2B", muted: "#5A7463", accent: "#247B46", accent2: "#AD7E00", border: "#D3D9BF", radius: "14px" } },
  { id: "her-os1", name: "Her OS1", tokens: { bg: "#F6EDE6", surface: "#FFF8F3", text: "#3B2320", muted: "#7E6159", accent: "#B84333", accent2: "#B3765A", border: "#E6D2C6", radius: "18px" } },
  { id: "isotype", name: "Isotype", tokens: { bg: "#F7F3EA", surface: "#FFFFFF", text: "#161616", muted: "#5E5E5E", accent: "#D6281C", accent2: "#1B4F9C", border: "#161616", radius: "0px" } },
  { id: "bento-grid", name: "Bento Grid", tokens: { bg: "#EEF0F3", surface: "#FFFFFF", text: "#12161C", muted: "#656D7A", accent: "#3856F2", accent2: "#0E966D", border: "#DDE1E7", radius: "22px" } },
  { id: "tokyo-midnight-cyber", name: "Tokyo Midnight Cyber", tokens: { bg: "#0A0A14", surface: "#12122A", text: "#E8E8FF", muted: "#8484B8", accent: "#00F2FE", accent2: "#F59E0B", border: "#26264A", radius: "4px" } },
  { id: "brutalist-paper", name: "Brutalist Paper", tokens: { bg: "#E9E4D8", surface: "#F6F2E7", text: "#111111", muted: "#555555", accent: "#111111", accent2: "#D9532C", border: "#111111", radius: "0px" } },
  { id: "vaporwave-dusk", name: "Vaporwave Dusk", tokens: { bg: "#1B1033", surface: "#271848", text: "#F4E9FF", muted: "#A592C8", accent: "#FF6EC7", accent2: "#4FD1C5", border: "#3C2A66", radius: "10px" } },
  { id: "swiss-editorial", name: "Swiss Editorial", tokens: { bg: "#FFFFFF", surface: "#F5F5F5", text: "#0A0A0A", muted: "#6B6B6B", accent: "#E10600", accent2: "#0A0A0A", border: "#D9D9D9", radius: "2px" } },
  { id: "retro-crt-terminal", name: "Retro CRT Terminal", tokens: { bg: "#050A06", surface: "#0B140D", text: "#9DFFB0", muted: "#4F9A62", accent: "#39FF6A", accent2: "#F59E0B", border: "#1B3A22", radius: "0px" } },
  { id: "nordic-minimal", name: "Nordic Minimal", tokens: { bg: "#ECEFF4", surface: "#F8FAFC", text: "#2E3440", muted: "#616878", accent: "#516F93", accent2: "#648D9A", border: "#D8DEE9", radius: "8px" } },
  { id: "neo-memphis", name: "Neo-Memphis", tokens: { bg: "#FFF4D6", surface: "#FFFFFF", text: "#1A1A2E", muted: "#5B5B7A", accent: "#C63C55", accent2: "#24988D", border: "#1A1A2E", radius: "12px" } },
];

export function themeCss(): string {
  return themes
    .map(({ id, tokens: t }) =>
      `[data-theme="${id}"]{--bg:${t.bg};--surface:${t.surface};--text:${t.text};--muted:${t.muted};--accent:${t.accent};--accent2:${t.accent2};--border:${t.border};--radius:${t.radius}}`)
    .join("\n");
}
