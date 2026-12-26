"use client";

/** A render error in any page shows a way back instead of a blank screen. */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <section role="alert" className="max-w-md">
      <h1 className="mb-2 text-2xl font-semibold">Something went wrong</h1>
      <p className="mb-4 text-[var(--muted)]">Your ratings are saved on this device. Try loading the page again.</p>
      <button onClick={reset} className="min-h-11 rounded-[var(--radius)] bg-[var(--accent)] px-5 text-sm font-medium text-[var(--bg)]">Try again</button>
    </section>
  );
}
