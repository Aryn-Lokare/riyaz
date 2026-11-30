/**
 * Validates a redirect path so attackers cannot trigger open-redirect
 * phishing via `?next=https://evil.com` or `//evil.com`.
 */
export function getSafeNextPath(
  rawNext: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!rawNext) return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}
