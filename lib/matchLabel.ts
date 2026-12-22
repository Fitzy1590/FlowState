/** Word label for a 0-100 match score. The number itself is never shown. */
export function matchLabel(score: number): string {
  if (score >= 70) return "Strong match";
  if (score >= 50) return "Good match";
  if (score >= 35) return "Fair match";
  return "Loose match";
}
