export type ThemeTokens = {
  bg: string; surface: string; text: string; muted: string;
  accent: string; accent2: string; border: string; radius: string;
};
/** Per-theme personality beyond colour: self-hosted type, edge weight, depth and navigation placement. */
export type ThemeStyle = {
  font: string; display: string; mono: string; hcase: "none" | "uppercase"; htrack: string; hweight: number;
  bw: string; shadow: string; nav: "side" | "top";
};
export type Theme = { id: string; name: string; blurb: string; tokens: ThemeTokens; style: ThemeStyle; css: string };

// Typefaces are self-hosted through @fontsource packages imported in app/layout.tsx (no Google request, no system font).
// Only a generic family is listed as the last resort while a file loads.
const f = (name: string, generic: "serif" | "sans-serif" | "monospace") => `"${name}", ${generic}`;
const FRAUNCES = f("Fraunces Variable", "serif");
const INSTRUMENT = f("Instrument Sans Variable", "sans-serif");
const CHAKRA = f("Chakra Petch", "sans-serif");
const SORA = f("Sora Variable", "sans-serif");
const MARTIAN = f("Martian Mono Variable", "monospace");
const PLEX = f("IBM Plex Sans Variable", "sans-serif");
const SCHIBSTED = f("Schibsted Grotesk Variable", "sans-serif");
const HANKEN = f("Hanken Grotesk Variable", "sans-serif");
const CORMORANT = f("Cormorant Garamond Variable", "serif");
const JOST = f("Jost Variable", "sans-serif");
const BRICOLAGE = f("Bricolage Grotesque Variable", "sans-serif");
const FIGTREE = f("Figtree Variable", "sans-serif");
const SYNE = f("Syne Variable", "sans-serif");
const SOFIA = f("Sofia Sans Extra Condensed Variable", "sans-serif");
const ROBOTO = f("Roboto", "sans-serif");
const SPACE = f("Space Mono", "monospace");
const INTER = f("Inter Variable", "sans-serif");
const JETBRAINS = f("JetBrains Mono Variable", "monospace");

export const DEFAULT_THEME = "contact-sheet";

// Shared structure: .fs-hero (art, body, kicker, title, sum, stats, cta), .fs-row / .fs-card / .fs-row-title on carousels.
export const themes: Theme[] = [
  {
    id: "editorial-cream", name: "Editorial Cream", blurb: "Serif display, magazine hero, ruled cards.",
    tokens: { bg: "#F4EFE6", surface: "#FBF8F1", text: "#1C1A17", muted: "#625A4E", accent: "#8A2B1E", accent2: "#2F5D50", border: "#CFC6B4", radius: "2px" },
    style: { font: INSTRUMENT, display: FRAUNCES, mono: INSTRUMENT, hcase: "none", htrack: "-0.015em", hweight: 500, bw: "1px", shadow: "none", nav: "top" },
    css: `
.fs-side{border-bottom:2px solid var(--text)!important;background:var(--bg)!important}
.fs-logo-lockup span:nth-child(2) span:first-child{font-weight:600;letter-spacing:-.02em}
.fs-nav a{border-radius:0!important;border-bottom:2px solid transparent;font-size:.9rem}
.fs-nav a[aria-current=page]{background:transparent!important;color:var(--accent)!important;border-bottom-color:var(--accent)}
.fs-hero{display:grid;grid-template-columns:1.2fr .8fr;gap:2.5rem;align-items:center;padding:1rem 0 2.5rem;border-bottom:1px solid var(--text);margin-bottom:2rem}
.fs-hero-title{font-size:clamp(2.4rem,5.5vw,4.4rem);line-height:1.02;font-weight:500}
.fs-hero-kicker{font-style:italic;color:var(--accent)}
.fs-hero-art{order:2;aspect-ratio:3/4;max-height:26rem}
.fs-hero-stats{display:flex;gap:1.25rem;font-size:.9rem}
.fs-row-title{font-style:italic;font-size:1.5rem!important;border-top:2px solid var(--text);padding-top:.5rem}
.fs-card{border-top:2px solid var(--text);padding-top:.5rem}
.fs-card [class*=aspect]{border-radius:0!important;border:0!important}
`,
  },
  {
    id: "cyber-teal", name: "Cyber Teal", blurb: "Angular mark, underline tabs, hard edges.",
    tokens: { bg: "#070D17", surface: "#0D1B2E", text: "#E4F1F7", muted: "#8AA2B5", accent: "#19D3E3", accent2: "#F59E0B", border: "#1B3652", radius: "0px" },
    style: { font: SORA, display: CHAKRA, mono: MARTIAN, hcase: "uppercase", htrack: "0.03em", hweight: 700, bw: "1px", shadow: "none", nav: "top" },
    css: `
.fs-side{background:#050A12!important}
.fs-nav a{border-radius:0!important;text-transform:uppercase;letter-spacing:.08em;font-size:.78rem;font-weight:600;font-family:${CHAKRA};border-bottom:2px solid transparent}
.fs-nav a[aria-current=page]{background:transparent!important;color:var(--accent)!important;border-bottom-color:var(--accent)}
.fs-hero{display:grid;grid-template-columns:1fr auto;gap:0;margin-bottom:2rem;border:1px solid var(--border);border-left:4px solid var(--accent);background:linear-gradient(90deg,var(--surface),#0A1626)}
.fs-hero-body{padding:2rem}
.fs-hero-title{font-size:clamp(2rem,5vw,3.6rem);line-height:1}
.fs-hero-art{width:13rem;aspect-ratio:2/3;border-left:1px solid var(--border)}
.fs-hero-stats{display:flex;gap:.5rem;margin-top:1.5rem}
.fs-hero-stats>*{border:1px solid var(--accent);padding:.15rem .6rem;font-size:.72rem;text-transform:uppercase;letter-spacing:.08em}
.fs-row-title{font-size:.8rem!important;text-transform:uppercase;letter-spacing:.2em;color:var(--muted);font-weight:600}
.fs-card{border-top:2px solid var(--accent)}
`,
  },
  {
    id: "tactical-hud", name: "Tactical HUD", blurb: "Mono metrics, bracket corners, dense grid.",
    tokens: { bg: "#0F172A", surface: "#131D35", text: "#DCE6F5", muted: "#8E9DBA", accent: "#00F2FE", accent2: "#10B981", border: "#26334F", radius: "0px" },
    style: { font: PLEX, display: MARTIAN, mono: MARTIAN, hcase: "uppercase", htrack: "0.05em", hweight: 600, bw: "1px", shadow: "none", nav: "side" },
    css: `
.fs-side{background:#0B1223!important}
.fs-nav a{font-family:${MARTIAN};font-size:.72rem;text-transform:uppercase;letter-spacing:.08em;border-radius:0!important}
.fs-nav a[aria-current=page]{background:transparent!important;color:var(--accent)!important;box-shadow:inset 3px 0 0 var(--accent)}
.fs-hero{display:grid;grid-template-columns:1fr;gap:.75rem;margin-bottom:2rem}
.fs-hero-art{display:none}
.fs-hero-stats{order:-1;display:grid;grid-template-columns:repeat(4,1fr);gap:.5rem}
.fs-hero-stats>*{position:relative;border:1px solid var(--border);background:var(--surface);padding:.6rem .75rem;font-family:${MARTIAN};font-size:1.3rem;color:var(--accent)}
.fs-hero-stats>*::before{content:"";position:absolute;left:-1px;top:-1px;width:10px;height:10px;border-top:2px solid var(--accent);border-left:2px solid var(--accent)}
.fs-hero-stats small{display:block;font-size:.6rem;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.fs-hero-body{border:1px solid var(--border);background:var(--surface);padding:1.5rem}
.fs-hero-title{font-size:clamp(1.5rem,3.5vw,2.4rem)}
.fs-row-title{font-family:${MARTIAN};font-size:.75rem!important;letter-spacing:.14em;color:var(--accent)}
.fs-row-title::before{content:"// "}
.fs-card{position:relative}
.fs-card [class*=aspect]::after{content:"";position:absolute;right:0;top:0;width:12px;height:12px;border-top:2px solid var(--accent);border-right:2px solid var(--accent)}
`,
  },
  {
    id: "swiss-grid", name: "Swiss Grid", blurb: "Numeric hero, red accent, square corners.",
    tokens: { bg: "#FFFFFF", surface: "#F3F3F1", text: "#0A0A0A", muted: "#575757", accent: "#D90500", accent2: "#0A0A0A", border: "#0A0A0A", radius: "0px" },
    style: { font: HANKEN, display: SCHIBSTED, mono: SCHIBSTED, hcase: "none", htrack: "-0.045em", hweight: 800, bw: "1px", shadow: "none", nav: "top" },
    css: `
.fs-side{border-bottom:3px solid var(--text)!important;background:var(--bg)!important}
.fs-nav a{border-radius:0!important;font-weight:600;font-size:.9rem}
.fs-nav a[aria-current=page]{background:transparent!important;color:var(--accent)!important}
.fs-hero{display:grid;grid-template-columns:1fr;gap:1rem;margin-bottom:2.5rem;border-bottom:3px solid var(--text);padding-bottom:1.5rem}
.fs-hero-art{display:none}
.fs-hero-title{font-size:clamp(3rem,9vw,7rem);line-height:.9;font-weight:800}
.fs-hero-kicker{color:var(--accent);font-weight:700}
.fs-hero-stats{display:flex;gap:2.5rem;font-size:clamp(2rem,5vw,3.4rem);font-weight:800;color:var(--accent);line-height:1}
.fs-hero-stats small{display:block;font-size:.8rem;font-weight:500;color:var(--text);letter-spacing:0}
.fs-row{counter-reset:rank}
.fs-card{counter-increment:rank;border-top:4px solid var(--text);padding-top:.25rem}
.fs-card::before{content:counter(rank);display:block;font-family:${SCHIBSTED};font-weight:800;font-size:2rem;line-height:1;color:var(--accent);margin-bottom:.35rem}
.fs-row-title{font-size:1.6rem!important;font-weight:800;border-bottom:1px solid var(--text);padding-bottom:.3rem}
.fs-card [class*=aspect]{border-color:var(--text)!important}
`,
  },
  {
    id: "ink-and-gold", name: "Ink and Gold", blurb: "Letterbox hero, spaced caps, gold rules.",
    tokens: { bg: "#0B0A08", surface: "#15120D", text: "#EFE6D0", muted: "#B3A483", accent: "#C9A24B", accent2: "#7FA89A", border: "#4A3E24", radius: "0px" },
    style: { font: JOST, display: CORMORANT, mono: JOST, hcase: "uppercase", htrack: "0.2em", hweight: 500, bw: "1px", shadow: "none", nav: "top" },
    css: `
.fs-side{background:var(--bg)!important;border-bottom:1px solid var(--accent)!important;justify-content:center}
.fs-logo-lockup span:nth-child(2) span:first-child{letter-spacing:.25em;text-transform:uppercase;font-weight:500;font-family:${CORMORANT}}
.fs-nav{justify-content:center}
.fs-nav a{border-radius:0!important;text-transform:uppercase;letter-spacing:.2em;font-size:.72rem;color:var(--muted)}
.fs-nav a[aria-current=page]{background:transparent!important;color:var(--accent)!important;border-bottom:1px solid var(--accent)}
.fs-hero{margin-bottom:2.5rem;border:1px solid var(--accent);outline:1px solid var(--border);outline-offset:6px;padding:3.5rem 2rem;text-align:center;display:block}
.fs-hero-art{display:none}
.fs-hero-title{font-size:clamp(2rem,6vw,4.4rem);letter-spacing:.18em;font-weight:500;text-transform:uppercase}
.fs-hero-kicker{color:var(--accent);letter-spacing:.3em;text-transform:uppercase;font-size:.75rem}
.fs-hero-sum{font-family:${CORMORANT};font-style:italic;font-size:1.25rem;color:var(--accent);max-width:36rem;margin:1rem auto}
.fs-hero-stats{display:flex;justify-content:center;gap:2rem;font-size:.8rem;letter-spacing:.15em;text-transform:uppercase;color:var(--muted)}
.fs-hero-cta{justify-content:center}
.fs-row-title{font-size:.75rem!important;letter-spacing:.35em;color:var(--accent);display:flex;align-items:center;gap:1rem}
.fs-row-title::after{content:"";flex:1;height:1px;background:var(--border)}
.fs-card [class*=aspect]{border:1px solid var(--accent)!important;padding:4px;background:var(--surface)!important;box-sizing:border-box}
.fs-card [class*=aspect] img{height:100%}
`,
  },
  {
    id: "soft-bento", name: "Soft Bento", blurb: "Rounded tiles, one big feature, pale grey.",
    tokens: { bg: "#EEF0F5", surface: "#FFFFFF", text: "#12161C", muted: "#5B6372", accent: "#3856F2", accent2: "#0E8F68", border: "#DDE1EA", radius: "24px" },
    style: { font: FIGTREE, display: BRICOLAGE, mono: FIGTREE, hcase: "none", htrack: "-0.035em", hweight: 700, bw: "1px", shadow: "0 1px 2px rgba(18,22,28,.06)", nav: "side" },
    css: `
.fs-side{background:transparent!important;border:0!important}
.fs-nav a{border-radius:999px!important}
.fs-nav a[aria-current=page]{background:var(--accent)!important;color:#fff!important}
.fs-hero{display:grid;grid-template-columns:2fr 1fr;gap:1rem;margin-bottom:2rem}
.fs-hero-body{background:var(--accent);color:#fff;border-radius:var(--radius);padding:2.25rem;min-height:18rem}
.fs-hero-body .fs-hero-sum,.fs-hero-body .fs-hero-kicker{color:rgba(255,255,255,.9)}
.fs-hero-title{font-size:clamp(2rem,4.5vw,3.4rem);line-height:1.02}
.fs-hero-art{border-radius:var(--radius);overflow:hidden;min-height:18rem}
.fs-hero-cta button{background:#fff!important;color:var(--accent)!important;border-radius:999px!important}
.fs-hero-stats{display:flex;gap:.5rem;margin-top:1.25rem}
.fs-hero-stats>*{background:rgba(255,255,255,.18);border-radius:999px;padding:.2rem .75rem;font-size:.8rem}
.fs-row-title{font-size:1.25rem!important}
.fs-card{background:var(--surface);border-radius:var(--radius);padding:.6rem;box-shadow:var(--shadow)}
.fs-card [class*=aspect]{border:0!important;border-radius:calc(var(--radius) - 8px)!important}
`,
  },
  {
    // Layout lives in app/house-lights.css and components/HouseStage.tsx. These colours are the fallback: with artwork, lib/artPalette.ts replaces them.
    id: "house-lights", name: "House Lights", blurb: "Full-screen artwork that colours the whole page.",
    tokens: { bg: "#17110F", surface: "#2A211D", text: "#F8EEE4", muted: "#C6B7AA", accent: "#EFB089", accent2: "#F4CDB2", border: "#4B3E37", radius: "24px" },
    style: { font: INTER, display: SYNE, mono: JETBRAINS, hcase: "none", htrack: "-0.04em", hweight: 800, bw: "1px", shadow: "none", nav: "side" },
    css: "",
  },
  {
    // Layout lives in app/contact-sheet.css and components/ContactSheet.tsx.
    id: "contact-sheet", name: "Contact Sheet", blurb: "A proof sheet of posters you mark in one go.",
    tokens: { bg: "#0C0C0B", surface: "#1B1916", text: "#EDEAE2", muted: "#A8A498", accent: "#FFB000", accent2: "#FF3A1D", border: "#37332D", radius: "2px" },
    style: { font: ROBOTO, display: SOFIA, mono: SPACE, hcase: "none", htrack: "-0.005em", hweight: 800, bw: "1px", shadow: "none", nav: "top" },
    css: "",
  },
];

export const themeIds = themes.map((t) => t.id);

export function themeCss(): string {
  return themes
    .map(({ id, tokens: t, style: y, css }) => {
      const sel = `[data-theme="${id}"]`;
      const vars = `${sel}{--bg:${t.bg};--surface:${t.surface};--text:${t.text};--muted:${t.muted};--accent:${t.accent};--accent2:${t.accent2};--border:${t.border};--radius:${t.radius};--font:${y.font};--display:${y.display};--mono:${y.mono};--hcase:${y.hcase};--htrack:${y.htrack};--hweight:${y.hweight};--bw:${y.bw};--shadow:${y.shadow}}`;
      // Top navigation: the sidebar becomes a header band and the pillar list a row.
      const top = y.nav === "top"
        ? `${sel} .fs-shell{display:block}${sel} .fs-side{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1.5rem;border-right:0;border-bottom:var(--bw) solid var(--border);padding:.75rem 1.5rem}${sel} .fs-side .fs-logo{margin:0}${sel} .fs-nav{flex-direction:row;flex-wrap:wrap}${sel} .fs-theme{margin:0;margin-left:auto;width:12rem;order:2}${sel} .fs-theme>*{flex-direction:row;align-items:center}${sel} .fs-logo{flex:0 0 auto}${sel} .fs-nav{flex:1 1 100%;order:3}${sel} .fs-nav a{padding-inline:.7rem}${sel} .fs-nav a svg{display:none}${sel} .fs-nav a span{margin-left:0!important}${sel} .fs-account,${sel} .fs-nuvio{margin:0;flex:1 1 16rem;max-width:24rem;min-width:0}${sel} .fs-account>p{margin:0}${sel} .fs-main{max-width:72rem;margin:0 auto}`
        : "";
      // Theme-specific rules: every selector is scoped to this theme.
      const scoped = css.split("\n").filter(Boolean).map((r) => {
        const i = r.indexOf("{");
        return `${r.slice(0, i).split(",").map((x) => `${sel} ${x.trim()}`).join(",")}${r.slice(i)}`; // prefix every selector of a comma list
      }).join("\n");
      return vars + top + "\n" + scoped;
    })
    .join("\n");
}
