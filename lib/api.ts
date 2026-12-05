// The site is static files, so these APIs are called from the visitor's browser. Only public endpoints are used:
// nothing secret can live in browser code (no API keys, no tokens).

/** Careers: open roles and applications (the "website backend", served at tasks.advartit.in/website). */
export const WEBSITE_API_URL = (process.env.NEXT_PUBLIC_WEBSITE_API_URL || "https://tasks.advartit.in/website").replace(/\/+$/, "")

/** The task-management API: the Contact page's enquiries. */
export const TASKS_API_URL = (process.env.NEXT_PUBLIC_TASKS_API_URL || "https://tasks.advartit.in").replace(/\/+$/, "")

/** A FastAPI error body as one readable line: {"detail": "..."} or a validation list. */
export function apiErrorMessage(body: unknown, fallback: string): string {
  const detail = body && typeof body === "object" ? (body as { detail?: unknown }).detail : undefined
  if (typeof detail === "string" && detail.trim()) return detail.trim()
  if (Array.isArray(detail)) {
    const fields = detail
      .map((item) => (item && typeof item === "object" && Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : null))
      .filter((field): field is string => typeof field === "string")
    if (fields.length) return `Please check: ${[...new Set(fields)].join(", ").replace(/_/g, " ")}`
  }
  return fallback
}
