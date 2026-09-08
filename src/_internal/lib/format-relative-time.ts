/** `suffix: false` drops the trailing " ago" — for dense lists where every value is a past time. */
export function formatRelativeTime(ms: number, options?: { suffix?: boolean }): string {
  const ago = options?.suffix === false ? '' : ' ago'
  const diff = Date.now() - ms
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m${ago}`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h${ago}`
  const days = Math.floor(hours / 24)
  return `${days}d${ago}`
}
