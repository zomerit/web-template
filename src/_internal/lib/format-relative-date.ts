/**
 * Compact, locale-aware timestamp:
 *  - today      → "14:32"      (HH:mm)
 *  - yesterday  → "Yesterday"
 *  - this year  → "5 Jun"      (D MMM)
 *  - other years→ "2024-11-30" (YYYY-MM-DD)
 */
export function formatRelativeDate(ms: number, now = Date.now()): string {
  const d = new Date(ms)
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)

  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const startOfYear = new Date(today.getFullYear(), 0, 1)

  if (d >= today) {
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
  }
  if (d >= yesterday) {
    return 'Yesterday'
  }
  if (d >= startOfYear) {
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  }
  // The local calendar date — `toISOString()` is UTC and shows the neighbouring day near midnight.
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
