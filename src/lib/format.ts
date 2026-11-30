const DAY = 24 * 60 * 60 * 1000

export function formatTimeControl(raw: string, fallback?: string): string {
  if (!raw || raw === '-') return fallback ?? 'Unknown'
  const match = raw.match(/^(\d+)(?:\+(\d+))?$/)
  if (!match) return raw
  const base = Math.round(Number(match[1]) / 60)
  const increment = Number(match[2] ?? 0)
  return `${base}+${increment}`
}

export function formatSpeed(value?: string): string {
  if (!value) return 'Game'
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function relativeDate(timestamp: number): string {
  const startOfToday = new Date().setHours(0, 0, 0, 0)
  if (timestamp >= startOfToday) return 'Today'
  if (timestamp >= startOfToday - DAY) return 'Yesterday'
  const days = Math.floor((startOfToday - timestamp) / DAY)
  if (days < 7) return `${days} days ago`
  const date = new Date(timestamp)
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}
