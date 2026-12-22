import "./globals.css";
import AppShell from "@/components/AppShell";
import { DEFAULT_THEME, themeCss } from "@/lib/themes";

export const metadata = {
  title: { default: "FlowState: find what's next", template: "%s | FlowState" },
  description: "One recommendation hub for movies, TV shows, music, games, books, audiobooks and podcasts, matched to your taste.",
};

const initTheme = `try{var q=new URLSearchParams(location.search);var t=q.get("theme")||localStorage.getItem("fs-theme");document.documentElement.dataset.theme=t||"${DEFAULT_THEME}"}catch(e){document.documentElement.dataset.theme="${DEFAULT_THEME}"}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss() }} />
        <script dangerouslySetInnerHTML={{ __html: initTheme }} />
      </head>
      <body><AppShell>{children}</AppShell></body>
    </html>
  );
}
