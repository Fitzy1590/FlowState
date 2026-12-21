"use client";
import { useEffect, useState } from "react";
import { DEFAULT_THEME, themeIds, themes } from "@/lib/themes";

export default function ThemeSwitcher() {
  const [id, setId] = useState(DEFAULT_THEME);
  useEffect(() => {
    const cur = document.documentElement.dataset.theme ?? DEFAULT_THEME;
    setId(themeIds.includes(cur) ? cur : DEFAULT_THEME);
  }, []);
  function change(next: string) {
    setId(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem("fs-theme", next);
  }
  return (
    <label className="flex flex-col gap-1 text-sm text-[var(--muted)]">
      Theme
      <select
        value={id}
        onChange={(e) => change(e.target.value)}
        className="min-h-11 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 text-[var(--text)]"
      >
        {themes.map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
      </select>
    </label>
  );
}
