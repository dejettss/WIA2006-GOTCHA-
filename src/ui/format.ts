const DAY = 86_400_000

export const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const time = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
export const dateTime = (iso: string) => `${date(iso)}, ${time(iso)}`

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

export function dayLabel(iso: string) {
  const days = Math.round((midnight(new Date()) - midnight(new Date(iso))) / DAY)
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`
}

export function timeAgo(iso: string) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} hour${minutes < 120 ? '' : 's'} ago`
  return dayLabel(iso)
}

/** Value for <input type="datetime-local"> in the user's own time zone. */
export function inputDateTime(d = new Date()) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
