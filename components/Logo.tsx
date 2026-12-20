/** FlowState mark: a rounded tile holding one continuous flow line that ends in a point. Colours come from theme tokens. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="1.5" y="1.5" width="29" height="29" rx="8" stroke="var(--accent)" strokeWidth="2" />
      <path d="M7 21c3.2 0 3.6-10 9-10s5.8 10 9 10" stroke="var(--text)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="25" cy="21" r="2.4" fill="var(--accent)" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="fs-logo-lockup flex items-center gap-2.5">
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-xl font-semibold tracking-tight" style={{ fontFamily: "var(--display)" }}>FlowState</span>
        <span className="mt-1 text-[0.6875rem] text-[var(--muted)]">Find what&apos;s next</span>
      </span>
    </span>
  );
}
