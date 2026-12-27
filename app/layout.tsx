import "./globals.css";
import "./house-lights.css";
import "./contact-sheet.css";
// Self-hosted typefaces (bundled by Next from node_modules; no third-party font request, no system-font reliance).
import "@fontsource-variable/fraunces";
import "@fontsource-variable/instrument-sans";
import "@fontsource/chakra-petch/latin-500.css";
import "@fontsource/chakra-petch/latin-600.css";
import "@fontsource/chakra-petch/latin-700.css";
import "@fontsource-variable/sora";
import "@fontsource-variable/martian-mono";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/jost";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "@fontsource-variable/syne";
import "@fontsource-variable/sofia-sans-extra-condensed";
import "@fontsource/roboto/latin-400.css";
import "@fontsource/roboto/latin-500.css";
import "@fontsource/roboto/latin-700.css";
import "@fontsource/space-mono/latin-400.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import AppShell from "@/components/AppShell";
import { FullScreenOnTap } from "@/components/FullScreen";
import { DEFAULT_THEME, themeCss, themeIds } from "@/lib/themes";

export const metadata = {
  title: { default: "FlowState: find what's next", template: "%s | FlowState" },
  description: "One recommendation hub for movies, TV shows, music, games, books, audiobooks and podcasts, matched to your taste.",
};

export const viewport = { themeColor: "#0C0C0B" };

const initTheme = `try{var q=new URLSearchParams(location.search);var t=q.get("theme")||localStorage.getItem("fs-theme");document.documentElement.dataset.theme=${JSON.stringify(themeIds)}.indexOf(t)>-1?t:"${DEFAULT_THEME}"}catch(e){document.documentElement.dataset.theme="${DEFAULT_THEME}"}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss() }} />
        <script dangerouslySetInnerHTML={{ __html: initTheme }} />
      </head>
      <body><FullScreenOnTap /><AppShell>{children}</AppShell></body>
    </html>
  );
}
