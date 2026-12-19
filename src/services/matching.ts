import type { CampusLocation, ItemReport } from '../data/schema'

export const POSSIBLE_MATCH = 45
export const STRONG_MATCH = 70

const DAY = 86_400_000
const COLOURS = ['black', 'white', 'grey', 'silver', 'blue', 'navy', 'red', 'green', 'yellow', 'orange', 'brown', 'pink', 'purple', 'gold', 'beige']
const IGNORED = new Set('the and with was near inside from for has have had very some small large size item lost found left only that this its around after before into mine front back side one two'.split(' '))

type Side = Pick<ItemReport, 'category_id' | 'location_id' | 'item_name' | 'description' | 'incident_at'>

function words(report: Side) {
  const text = `${report.item_name} ${report.description}`.toLowerCase().replace(/gray/g, 'grey')
  return new Set((text.match(/[a-z0-9]{3,}/g) ?? []).filter((w) => !IGNORED.has(w)))
}

/** Compare one lost and one found report. Score is 0 to 100; null means it cannot be the same item. */
export function scoreMatch(lost: Side, found: Side, locations: CampusLocation[]): { score: number; reasons: string[] } | null {
  const days = (Date.parse(found.incident_at) - Date.parse(lost.incident_at)) / DAY
  if (days < -1) return null // found well before it was lost

  const reasons: string[] = []
  let score = 0

  if (lost.category_id === found.category_id) {
    score += 40
    reasons.push('Same category')
  }

  const foundWords = words(found)
  const shared = [...words(lost)].filter((w) => foundWords.has(w))
  score += Math.min(25, shared.length * 7)
  const colour = shared.find((w) => COLOURS.includes(w))
  if (colour) reasons.push(`Same colour: ${colour}`)
  if (shared.length > (colour ? 1 : 0)) reasons.push('Similar description')

  const zone = (id: number) => locations.find((l) => l.location_id === id)?.zone
  if (lost.location_id === found.location_id) {
    score += 20
    reasons.push('Same campus location')
  } else if (zone(lost.location_id) === zone(found.location_id)) {
    score += 12
    reasons.push('Nearby campus location')
  }

  if (days <= 3) score += 15
  else if (days <= 14) score += 10
  else if (days <= 30) score += 5
  if (days <= 14) reasons.push('Found within two weeks of the loss')

  return { score, reasons }
}

export const matchLabel = (score: number) => (score >= STRONG_MATCH ? 'Strong match' : 'Possible match')
