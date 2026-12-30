// "2026-12-30T10:00:00Z" -> "30 Dec 2026, 3:30 pm" (in the visitor's own time zone)
export function formatDate(text) {
  return new Date(text).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}
