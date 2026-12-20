import Link from "next/link";
import { pillars } from "@/lib/pillars";

export default function Home() {
  return (
    <section>
      <h1 className="mb-2 text-2xl font-semibold">Discover</h1>
      <p className="mb-6 text-[var(--muted)]">Pick a pillar. Onboarding and recommendations come next.</p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {pillars.map((p) => (
          <li key={p.id}>
            <Link href={`/${p.id}`} className="block min-h-11 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--accent)]">{p.label}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
