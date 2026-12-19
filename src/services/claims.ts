import { nextId, read, write, type Db } from '../data/db'
import type { Claim, ClaimReview } from '../data/schema'
import { requireStaff, requireUser } from './auth'
import { notify, notifyStaff } from './notifications'
import { firstName, publicReport } from './reports'

const now = () => new Date().toISOString()
const isActive = (c: Claim) => c.claim_status !== 'REJECTED'
const reportOf = (db: Db, id: number) => db.ITEM_REPORT.find((r) => r.report_id === id)!
const custodyOf = (db: Db, report_id: number) => db.ITEM_CUSTODY.find((c) => c.report_id === report_id)

function touch(db: Db, report_id: number | null, status: 'OPEN' | 'CLAIMED' | 'RETURNED') {
  if (report_id) Object.assign(reportOf(db, report_id), { report_status: status, updated_at: now() })
}

/** After a rejection, the owner's lost report is open again and the same item is no longer suggested. */
function releaseLostReport(db: Db, claim: Claim) {
  touch(db, claim.lost_report_id, 'OPEN')
  const match = db.ITEM_MATCH.find((m) => m.lost_report_id === claim.lost_report_id && m.found_report_id === claim.found_report_id)
  if (match) match.match_status = 'DISMISSED'
}

export interface NewClaim {
  found_report_id: number
  hidden_detail: string
  last_seen_detail: string
  is_declared: boolean
  evidence: string[]
}

export async function submitClaim(input: NewClaim): Promise<number> {
  const me = requireUser()
  if (me.user_role === 'STAFF') throw new Error('Staff accounts review claims and cannot submit them.')
  if (!input.hidden_detail.trim()) throw new Error('Describe a detail only the owner would know.')
  if (!input.last_seen_detail.trim()) throw new Error('Tell us when and where you last had it.')
  if (!input.is_declared) throw new Error('Confirm that the item belongs to you.')
  return write((db) => {
    const found = reportOf(db, input.found_report_id)
    if (!found || found.report_type !== 'FOUND') throw new Error('Only found items can be claimed.')
    if (found.user_id === me.user_id) throw new Error('You reported this item, so you cannot claim it.')
    if (found.report_status === 'RETURNED' || found.report_status === 'REMOVED') throw new Error('This item is no longer available.')
    const claims = db.CLAIM.filter((c) => c.found_report_id === found.report_id)
    if (claims.some((c) => c.claimant_id === me.user_id && isActive(c))) throw new Error('You already have an open claim for this item.')
    if (claims.some((c) => c.claim_status === 'APPROVED')) throw new Error('Staff already approved a claim for this item.')

    // Link the claimant's own lost report, so staff can compare both hidden details.
    const match = db.ITEM_MATCH.filter((m) => m.found_report_id === found.report_id)
      .filter((m) => reportOf(db, m.lost_report_id).user_id === me.user_id && reportOf(db, m.lost_report_id).report_status === 'OPEN')
      .sort((a, b) => b.match_score - a.match_score)[0]
    const claim_id = nextId(db.CLAIM)
    db.CLAIM.push({
      claim_id, reference_no: `C-${String(claim_id).padStart(4, '0')}`, found_report_id: found.report_id, lost_report_id: match?.lost_report_id ?? null,
      claimant_id: me.user_id, hidden_detail: input.hidden_detail.trim(), last_seen_detail: input.last_seen_detail.trim(), is_declared: true,
      claim_status: 'UNDER_REVIEW', submitted_at: now(),
    })
    addEvidence(db, claim_id, input.evidence)
    if (match) {
      match.match_status = 'CLAIMED'
      touch(db, match.lost_report_id, 'CLAIMED')
    }
    touch(db, found.report_id, 'CLAIMED')
    const item = found.item_name.toLowerCase()
    notifyStaff(db, claim_id, 'New claim to review', `${firstName(me.full_name)} is claiming the ${item}.`)
    notify(db, found.user_id, { claim_id }, 'Someone claimed the item you found', `Staff will check the claim for the ${item}.`)
    return claim_id
  })
}

function addEvidence(db: Db, claim_id: number, files: string[]) {
  for (const file_path of files) db.CLAIM_EVIDENCE.push({ evidence_id: nextId(db.CLAIM_EVIDENCE), claim_id, file_path, uploaded_at: now() })
}

export async function addProof(claim_id: number, detail: string, files: string[]) {
  const me = requireUser()
  if (!detail.trim()) throw new Error('Add another detail about the item.')
  write((db) => {
    const claim = db.CLAIM.find((c) => c.claim_id === claim_id && c.claimant_id === me.user_id)
    if (!claim || !['MORE_PROOF', 'DISPUTED'].includes(claim.claim_status)) throw new Error('Staff did not ask for more proof.')
    claim.hidden_detail += `\nAdded later: ${detail.trim()}`
    claim.claim_status = 'UNDER_REVIEW'
    addEvidence(db, claim_id, files)
    notifyStaff(db, claim_id, 'More proof was added', `${firstName(me.full_name)} added a detail to claim ${claim.reference_no}.`)
  })
}

/** The claimant's own view. Staff notes are never included. */
export async function getClaim(claim_id: number) {
  const me = requireUser()
  const db = read()
  const claim = db.CLAIM.find((c) => c.claim_id === claim_id && c.claimant_id === me.user_id)
  if (!claim) throw new Error('This claim does not exist or belongs to someone else.')
  const collection = db.COLLECTION.find((c) => c.claim_id === claim_id)
  const custody = custodyOf(db, claim.found_report_id)
  const counter = custody && db.CAMPUS_LOCATION.find((l) => l.location_id === custody.location_id)!
  return {
    ...claim,
    item: publicReport(db, reportOf(db, claim.found_report_id)),
    reviewed_at: db.CLAIM_REVIEW.filter((r) => r.claim_id === claim_id).at(-1)?.reviewed_at ?? null,
    collection: collection ? { code: collection.collection_code, issued_at: collection.issued_at, handed_over: !!collection.handled_by, returned_at: collection.returned_at } : null,
    counter: counter ? { location_id: counter.location_id, name: counter.location_name } : null,
  }
}
export type MyClaim = Awaited<ReturnType<typeof getClaim>>

export async function confirmReturned(claim_id: number) {
  const me = requireUser()
  write((db) => {
    const claim = db.CLAIM.find((c) => c.claim_id === claim_id && c.claimant_id === me.user_id)
    const collection = db.COLLECTION.find((c) => c.claim_id === claim_id)
    if (!claim || !collection) throw new Error('This claim is not ready for collection yet.')
    if (collection.returned_at) throw new Error('This item is already marked as returned.')
    collection.returned_at = now()
    touch(db, claim.found_report_id, 'RETURNED')
    touch(db, claim.lost_report_id, 'RETURNED')
    const found = reportOf(db, claim.found_report_id)
    const item = found.item_name.toLowerCase()
    notify(db, me.user_id, { claim_id }, 'A happy reunion!', `Your ${item} has been marked as returned.`)
    notify(db, found.user_id, { claim_id }, 'You made a reunion happen', `The ${item} you found is back with its owner. Thank you!`)
  })
}

// ---------- staff ----------

export async function getClaimForReview(claim_id: number) {
  requireStaff()
  const db = read()
  const claim = db.CLAIM.find((c) => c.claim_id === claim_id)
  if (!claim) throw new Error('This claim does not exist.')
  const nameOf = (id: number) => db.USER.find((u) => u.user_id === id)!.full_name
  const claimant = db.USER.find((u) => u.user_id === claim.claimant_id)!
  const custody = custodyOf(db, claim.found_report_id)
  const lost = claim.lost_report_id ? reportOf(db, claim.lost_report_id) : null
  return {
    ...claim,
    claimant: { name: claimant.full_name, email: claimant.email, faculty: claimant.faculty_dept },
    item: publicReport(db, reportOf(db, claim.found_report_id)),
    lost: lost ? { reference_no: lost.reference_no, private_detail: lost.private_detail, description: lost.description } : null,
    evidence: db.CLAIM_EVIDENCE.filter((e) => e.claim_id === claim_id).map((e) => e.file_path),
    custody: custody ? {
      storage_place: custody.storage_place, received_at: custody.received_at, received_by: nameOf(custody.received_by),
      location: db.CAMPUS_LOCATION.find((l) => l.location_id === custody.location_id)!.location_name,
    } : null,
    reviews: db.CLAIM_REVIEW.filter((r) => r.claim_id === claim_id).map((r) => ({ ...r, staff: nameOf(r.staff_id) })),
    otherClaims: db.CLAIM.filter((c) => c.found_report_id === claim.found_report_id && c.claim_id !== claim_id)
      .map((c) => ({ claim_id: c.claim_id, reference_no: c.reference_no, claim_status: c.claim_status, name: nameOf(c.claimant_id) })),
    collection: db.COLLECTION.find((c) => c.claim_id === claim_id) ?? null,
  }
}

export async function reviewClaim(claim_id: number, decision: ClaimReview['decision'], notes: string) {
  const staff = requireStaff()
  write((db) => {
    const claim = db.CLAIM.find((c) => c.claim_id === claim_id)!
    if (claim.claim_status === 'APPROVED' || claim.claim_status === 'REJECTED') throw new Error('This claim already has a final decision.')
    const found = reportOf(db, claim.found_report_id)
    const item = found.item_name.toLowerCase()
    const record = (c: Claim, d: ClaimReview['decision'], internal_notes: string | null) => {
      db.CLAIM_REVIEW.push({ review_id: nextId(db.CLAIM_REVIEW), claim_id: c.claim_id, staff_id: staff.user_id, decision: d, internal_notes, reviewed_at: now() })
      c.claim_status = d
    }

    if (decision === 'APPROVED') {
      if (!custodyOf(db, found.report_id)) throw new Error('Record the item as received at a counter before approving the claim.')
      record(claim, decision, notes.trim() || null)
      db.COLLECTION.push({
        collection_id: nextId(db.COLLECTION), claim_id, handled_by: null, collection_code: `GOTCHA-${String(claim_id).padStart(4, '0')}`, issued_at: now(), returned_at: null,
      })
      notify(db, claim.claimant_id, { claim_id }, 'Your claim was approved', `You can now collect your ${item}.`)
      for (const other of db.CLAIM.filter((c) => c.found_report_id === found.report_id && c.claim_id !== claim_id && isActive(c))) {
        record(other, 'REJECTED', `Claim ${claim.reference_no} was approved for this item.`)
        releaseLostReport(db, other)
        notify(db, other.claimant_id, { claim_id: other.claim_id }, 'Your claim was not approved', `The ${item} was verified as belonging to someone else.`)
      }
      return
    }

    record(claim, decision, notes.trim() || null)
    if (decision === 'REJECTED') {
      releaseLostReport(db, claim)
      if (!db.CLAIM.some((c) => c.found_report_id === found.report_id && isActive(c))) touch(db, found.report_id, 'OPEN')
      notify(db, claim.claimant_id, { claim_id }, 'Your claim was not approved', `The details did not match the ${item}.`)
    } else if (decision === 'MORE_PROOF') {
      notify(db, claim.claimant_id, { claim_id }, 'Staff need more proof', `Add another detail about the ${item}.`)
    } else {
      notify(db, claim.claimant_id, { claim_id }, 'Your claim needs a closer look', `Staff are checking a dispute about the ${item}.`)
    }
  })
}

export async function recordCustody(report_id: number, location_id: number, storage_place: string) {
  const staff = requireStaff()
  if (!location_id || !storage_place.trim()) throw new Error('Choose the counter and enter where the item is stored.')
  write((db) => {
    if (custodyOf(db, report_id)) throw new Error('This item is already recorded.')
    db.ITEM_CUSTODY.push({ custody_id: nextId(db.ITEM_CUSTODY), report_id, location_id, received_by: staff.user_id, storage_place: storage_place.trim(), received_at: now() })
    reportOf(db, report_id).updated_at = now()
  })
}

export async function markHandedOver(claim_id: number) {
  const staff = requireStaff()
  write((db) => {
    const collection = db.COLLECTION.find((c) => c.claim_id === claim_id)
    if (!collection || collection.returned_at || collection.handled_by) throw new Error('This item is not waiting for a handover.')
    collection.handled_by = staff.user_id
    const claim = db.CLAIM.find((c) => c.claim_id === claim_id)!
    notify(db, claim.claimant_id, { claim_id }, 'Did you get your item back?', 'Staff marked it as handed over. Confirm the return to close your claim.')
  })
}

const daysSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 86_400_000)

/** Every found item that is not returned yet, with how long it has been kept. */
export async function listHeldItems() {
  requireStaff()
  const db = read()
  return db.ITEM_REPORT.filter((r) => r.report_type === 'FOUND' && (r.report_status === 'OPEN' || r.report_status === 'CLAIMED')).map((r) => {
    const custody = custodyOf(db, r.report_id)
    const approved = db.CLAIM.find((c) => c.found_report_id === r.report_id && c.claim_status === 'APPROVED')
    const collection = approved && db.COLLECTION.find((c) => c.claim_id === approved.claim_id)
    return {
      item: publicReport(db, r),
      custody: custody ? { storage_place: custody.storage_place, received_at: custody.received_at, days: daysSince(custody.received_at) } : null,
      collection: collection ? { claim_id: collection.claim_id, code: collection.collection_code, handed_over: !!collection.handled_by } : null,
    }
  }).sort((a, b) => Number(!!a.custody) - Number(!!b.custody) || (b.custody?.days ?? 0) - (a.custody?.days ?? 0))
}

export async function getDashboard() {
  requireStaff()
  const db = read()
  const found = db.ITEM_REPORT.filter((r) => r.report_type === 'FOUND' && r.report_status !== 'REMOVED')
  const pending = db.CLAIM.filter((c) => c.claim_status === 'UNDER_REVIEW' || c.claim_status === 'DISPUTED')
  return {
    reported: db.ITEM_REPORT.filter((r) => r.report_status !== 'REMOVED').length,
    found: found.length,
    returned: found.filter((r) => r.report_status === 'RETURNED').length,
    unclaimed: found.filter((r) => r.report_status === 'OPEN').length,
    claims: pending.sort((a, b) => a.submitted_at.localeCompare(b.submitted_at)).map((c) => ({
      claim_id: c.claim_id, reference_no: c.reference_no, claim_status: c.claim_status,
      item_name: reportOf(db, c.found_report_id).item_name, claimant: firstName(db.USER.find((u) => u.user_id === c.claimant_id)!.full_name),
    })),
    collectionPoints: db.CAMPUS_LOCATION.filter((l) => l.is_collection_point).map((l) => l.location_name),
    flags: db.LISTING_FLAG.filter((f) => f.flag_status === 'OPEN').map((f) => ({ ...f, item_name: reportOf(db, f.report_id).item_name })),
  }
}

export async function resolveFlag(flag_id: number, remove: boolean) {
  requireStaff()
  write((db) => {
    const flag = db.LISTING_FLAG.find((f) => f.flag_id === flag_id)!
    flag.flag_status = 'RESOLVED'
    if (!remove) return
    const report = reportOf(db, flag.report_id)
    if (report.report_status !== 'OPEN') throw new Error('This item has a claim. Decide the claim first.')
    Object.assign(report, { report_status: 'REMOVED', updated_at: now() })
  })
}

/** Spreadsheet file with every report, for the staff export. */
export async function exportReports() {
  requireStaff()
  const db = read()
  const rows = db.ITEM_REPORT.map((r) => {
    const item = publicReport(db, r)
    const custody = custodyOf(db, r.report_id)
    return [r.reference_no, r.report_type, r.item_name, item.category, item.location, r.incident_at.slice(0, 10), r.report_status, item.heldAt ?? '', custody?.storage_place ?? '', custody?.received_at.slice(0, 10) ?? '']
  })
  const header = ['Reference', 'Type', 'Item', 'Category', 'Location', 'Date', 'Status', 'Held at', 'Storage', 'Received']
  // A leading ' stops a spreadsheet from running user text as a formula.
  const cell = (v: string) => `"${v.replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}
