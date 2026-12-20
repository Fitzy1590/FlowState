export type StreamQuality = "In Cinema" | "4K UHD" | "1080p HD" | "720p";

const tone: Record<StreamQuality, string> = {
  "In Cinema": "border-[var(--accent2)] text-[var(--accent2)]",
  "4K UHD": "border-[var(--accent)] text-[var(--accent)]",
  "1080p HD": "border-[var(--border)] text-[var(--text)]",
  "720p": "border-[var(--border)] text-[var(--muted)]",
};

export default function StreamBadge({ quality }: { quality: StreamQuality }) {
  return (
    <span className={`font-metric inline-flex rounded border px-1.5 text-xs ${tone[quality]}`}>{quality}</span>
  );
}
