import { nextId, read, write, type Db } from '../data/db'
import type { ItemReport } from '../data/schema'
import { currentUser, requireUser } from './auth'
import { matchLabel, POSSIBLE_MATCH, scoreMatch } from './matching'
import { notify } from './notifications'

export const firstName = (name: string) => name.split(' ')[0]

/** What other users may see. The hidden detail never leaves the services for someone else's report. */
export function publicReport(db: Db, r: ItemReport) {
  const me = currentUser()
  const isMine = me?.user_id === r.user_id
  const location = db.CAMPUS_LOCATION.find((l) => l.location_id === r.location_id)!
  const custody = db.ITEM_CUSTODY.find((c) => c.report_id === r.report_id)
  const reporter = db.USER.find((u) => u.user_id === r.user_id)!
  return {
    ...r,
    private_detail: isMine ? r.private_detail : null,
    safekeeping_info: isMine || me?.user_role === 'STAFF' ? r.safekeeping_info : null,
    isMine,
    category: db.CATEGORY.find((c) => c.category_id === r.category_id)!.category_name,
    location: location.location_name,
    reporter: firstName(reporter.full_name),
    photos: db.ITEM_PHOTO.filter((p) => p.report_id === r.report_id).map((p) => p.file_path),
    heldAt: custody ? db.CAMPUS_LOCATION.find((l) => l.location_id === custody.location_id)!.location_name : null,
  }
}
export type Report = ReturnType<typeof publicReport>

export async function listCategories() {
  return read().CATEGORY
}

export async function listLocations() {
  return read().CAMPUS_LOCATION
}

export interface Filter {
  text?: string
  type?: ItemReport['report_type']
  category_id?: number
  location_id?: number
  /** Only items lost or found in the last number of days. */
  days?: number
}

const isListed = (r: ItemReport) => r.report_status === 'OPEN' || r.report_status === 'CLAIMED'

export async function listReports(filter: Filter = {}): Promise<Report[]> {
  const db = read()
  const terms = (filter.text ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  return db.ITEM_REPORT.filter(isListed)
    .filter((r) => !filter.type || r.report_type === filter.type)
    .filter((r) => !filter.category_id || r.category_id === filter.category_id)
    .filter((r) => !filter.location_id || r.location_id === filter.location_id)
    .filter((r) => !filter.days || Date.now() - Date.parse(r.incident_at) <= filter.days * 86_400_000)
    .map((r) => publicReport(db, r))
    .filter((r) => {
      const text = `${r.item_name} ${r.description} ${r.category} ${r.location} ${r.location_detail ?? ''}`.toLowerCase()
      return terms.every((t) => text.includes(t))
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function getReport(report_id: number) {
  const db = read()
  const me = requireUser()
  const report = db.ITEM_REPORT.find((r) => r.report_id === report_id)
  if (!report) throw new Error('This item does not exist.')
  if (report.report_status === 'REMOVED') throw new Error('This listing was removed by campus staff.')
  const myClaim = db.CLAIM.filter((c) => c.found_report_id === report_id && c.claimant_id === me.user_id).at(-1)
  const approved = db.CLAIM.some((c) => c.found_report_id === report_id && c.claim_status === 'APPROVED')
  return {
    ...publicReport(db, report),
    isClaimable: report.report_type === 'FOUND' && isListed(report) && !approved,
    myClaim: myClaim ? { claim_id: myClaim.claim_id, claim_status: myClaim.claim_status } : null,
  }
}

export async function listMyReports() {
  const me = requireUser()
  const db = read()
  const claims = db.CLAIM.filter((c) => c.claimant_id === me.user_id).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
  return {
    reports: db.ITEM_REPORT.filter((r) => r.user_id === me.user_id && r.report_status !== 'REMOVED')
      .map((r) => publicReport(db, r))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    claims: claims.map((c) => ({
      claim_id: c.claim_id, reference_no: c.reference_no, claim_status: c.claim_status, submitted_at: c.submitted_at,
      item_name: db.ITEM_REPORT.find((r) => r.report_id === c.found_report_id)!.item_name,
      returned: !!db.COLLECTION.find((k) => k.claim_id === c.claim_id)?.returned_at,
    })),
  }
}

export interface NewReport {
  report_type: ItemReport['report_type']
  item_name: string
  category_id: number
  location_id: number
  location_detail: string
  incident_at: string
  description: string
  /** Hidden detail for a lost item, where it is kept for a found item. */
  secret: string
  photos: string[]
}

export async function createReport(input: NewReport): Promise<{ report_id: number; matches: number }> {
  const me = requireUser()
  if (!input.item_name.trim() || !input.description.trim()) throw new Error('Enter the item name and a description.')
  if (!input.category_id || !input.location_id) throw new Error('Choose a category and a campus location.')
  const when = new Date(input.incident_at)
  if (Number.isNaN(when.getTime()) || when.getTime() > Date.now() + 60_000) throw new Error('The date cannot be in the future.')
  const lost = input.report_type === 'LOST'
  if (!lost && !input.secret.trim()) throw new Error('Tell us where the item is being kept.')

  return write((db) => {
    const now = new Date().toISOString()
    const report_id = nextId(db.ITEM_REPORT)
    const report: ItemReport = {
      report_id, reference_no: `${input.report_type[0]}-${new Date().getFullYear()}-${String(report_id).padStart(4, '0')}`, user_id: me.user_id,
      category_id: input.category_id, location_id: input.location_id, report_type: input.report_type,
      item_name: input.item_name.trim(), description: input.description.trim(),
      private_detail: lost ? input.secret.trim() || null : null, safekeeping_info: lost ? null : input.secret.trim(),
      location_detail: input.location_detail.trim() || null, incident_at: when.toISOString(), report_status: 'OPEN', created_at: now, updated_at: now,
    }
    db.ITEM_REPORT.push(report)
    for (const file_path of input.photos) db.ITEM_PHOTO.push({ photo_id: nextId(db.ITEM_PHOTO), report_id, file_path, uploaded_at: now })
    return { report_id, matches: runMatching(db, report) }
  })
}

/** Compare a new report with every open report on the other side and alert the owners. */
function runMatching(db: Db, report: ItemReport) {
  let count = 0
  for (const other of db.ITEM_REPORT) {
    if (other.report_type === report.report_type || other.user_id === report.user_id || !isListed(other)) continue
    const [lost, found] = report.report_type === 'LOST' ? [report, other] : [other, report]
    const result = scoreMatch(lost, found, db.CAMPUS_LOCATION)
    if (!result || result.score < POSSIBLE_MATCH) continue
    const match_id = nextId(db.ITEM_MATCH)
    db.ITEM_MATCH.push({
      match_id, lost_report_id: lost.report_id, found_report_id: found.report_id, match_score: result.score,
      match_reason: result.reasons.join('\n'), match_status: 'SUGGESTED', generated_at: report.created_at,
    })
    const place = db.CAMPUS_LOCATION.find((l) => l.location_id === found.location_id)!.location_name
    notify(db, lost.user_id, { match_id }, `${matchLabel(result.score)} for your ${lost.item_name.toLowerCase()}`, `A found report at ${place} looks similar to your lost item.`)
    count++
  }
  return count
}

/** Suggested found items for each of the user's open lost reports. */
export async function listMatches() {
  const me = requireUser()
  const db = read()
  return db.ITEM_REPORT.filter((r) => r.user_id === me.user_id && r.report_type === 'LOST' && isListed(r)).reverse().map((r) => ({
    report: publicReport(db, r),
    matches: db.ITEM_MATCH.filter((m) => m.lost_report_id === r.report_id && m.match_status !== 'DISMISSED')
      .map((m) => ({ ...m, found: db.ITEM_REPORT.find((f) => f.report_id === m.found_report_id)! }))
      .filter((m) => isListed(m.found))
      .map((m) => ({ ...m, found: publicReport(db, m.found) }))
      .sort((a, b) => b.match_score - a.match_score),
  }))
}

export async function dismissMatch(match_id: number) {
  const me = requireUser()
  write((db) => {
    const match = db.ITEM_MATCH.find((m) => m.match_id === match_id)
    const lost = db.ITEM_REPORT.find((r) => r.report_id === match?.lost_report_id)
    if (!match || lost?.user_id !== me.user_id) throw new Error('This match is not yours.')
    match.match_status = 'DISMISSED'
  })
}

export async function flagListing(report_id: number, reason: string) {
  const me = requireUser()
  if (!reason.trim()) throw new Error('Tell us what seems wrong.')
  write((db) => {
    db.LISTING_FLAG.push({ flag_id: nextId(db.LISTING_FLAG), report_id, flagged_by: me.user_id, reason: reason.trim(), flag_status: 'OPEN', created_at: new Date().toISOString() })
  })
}
