import { beforeEach, expect, test } from 'vitest'
import { initDb, read, resetDb } from '../data/db'
import { DEMO_PASSWORD } from '../data/seed'
import { logIn, register } from './auth'
import { addProof, confirmReturned, getClaim, getClaimForReview, getDashboard, listHeldItems, markHandedOver, recordCustody, reviewClaim, submitClaim } from './claims'
import { scoreMatch } from './matching'
import { listConversations, openConversation, sendMessage } from './messages'
import { listNotifications } from './notifications'
import { createReport, flagListing, getReport, listMatches, listReports } from './reports'

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k),
    clear: () => data.clear(), key: () => null, get length() { return data.size },
  }
}
Object.defineProperty(globalThis, 'localStorage', { value: memoryStorage(), configurable: true })
Object.defineProperty(globalThis, 'sessionStorage', { value: memoryStorage(), configurable: true })

const as = (who: string) => logIn(`${who}${who === 'office' ? '@um' : '@siswa.um'}.edu.my`, DEMO_PASSWORD, false)
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
const phone = { category_id: 4, location_id: 1, location_detail: 'Lab 2', photos: [] }
const statuses = (...ids: number[]) => ids.map((id) => read().ITEM_REPORT.find((r) => r.report_id === id)!.report_status)

beforeEach(async () => {
  await initDb()
  await resetDb()
})

async function lostAndFound() {
  await as('bambang')
  const lost = await createReport({ ...phone, report_type: 'LOST', item_name: 'Black phone', description: 'Black phone with a green case', incident_at: hoursAgo(20), secret: 'Photo of a cat on the lock screen' })
  await as('suparto')
  const found = await createReport({ ...phone, report_type: 'FOUND', item_name: 'Black phone', description: 'Phone with green case', incident_at: hoursAgo(5), secret: 'With me' })
  return { lost: lost.report_id, found: found.report_id, matches: found.matches }
}
const proof = (found_report_id: number) => ({ found_report_id, hidden_detail: 'Cat photo on the lock screen', last_seen_detail: 'Lab 2, yesterday', is_declared: true, evidence: [] })

test('full journey: report, match, claim, review, collect, return', async () => {
  const { lost, found, matches } = await lostAndFound()
  expect(matches).toBe(1)

  await as('bambang')
  expect((await listNotifications())[0].title).toBe('Strong match for your black phone')
  expect((await listMatches())[0].matches[0].found.report_id).toBe(found)
  const claim = await submitClaim(proof(found))
  expect(statuses(lost, found)).toEqual(['CLAIMED', 'CLAIMED'])

  await as('office')
  expect((await getClaimForReview(claim)).lost?.private_detail).toBe('Photo of a cat on the lock screen')
  await expect(reviewClaim(claim, 'APPROVED', '')).rejects.toThrow('Record the item')
  await recordCustody(found, 1, 'Cabinet A-04')
  await reviewClaim(claim, 'APPROVED', 'Checked the lock screen')
  await markHandedOver(claim)

  await as('bambang')
  const mine = await getClaim(claim)
  expect(mine.collection?.code).toMatch(/^GOTCHA-\d{4}$/)
  expect(JSON.stringify(mine)).not.toContain('Checked the lock screen')
  await confirmReturned(claim)
  expect(statuses(lost, found)).toEqual(['RETURNED', 'RETURNED'])
  expect((await listReports()).some((r) => r.report_id === found)).toBe(false)
  await expect(confirmReturned(claim)).rejects.toThrow('already')
})

test('more proof goes back to review, and a rejected claim opens both reports again', async () => {
  const { lost, found } = await lostAndFound()
  await as('bambang')
  const claim = await submitClaim(proof(found))
  await expect(submitClaim(proof(found))).rejects.toThrow('already have')
  await as('office')
  await reviewClaim(claim, 'MORE_PROOF', '')
  await as('bambang')
  await addProof(claim, 'The case has a scratch', [])
  expect((await getClaim(claim)).claim_status).toBe('UNDER_REVIEW')
  await as('office')
  await reviewClaim(claim, 'REJECTED', 'No match')
  expect(statuses(lost, found)).toEqual(['OPEN', 'OPEN'])
})

test('approving one claim rejects the others', async () => {
  const { found } = await lostAndFound()
  await as('hadi')
  const wrong = await submitClaim({ ...proof(found), hidden_detail: 'It is mine' })
  await as('bambang')
  const right = await submitClaim(proof(found))
  await as('office')
  await recordCustody(found, 1, 'Cabinet')
  await reviewClaim(right, 'APPROVED', '')
  expect(read().CLAIM.find((c) => c.claim_id === wrong)?.claim_status).toBe('REJECTED')
})

test('private data stays private and the access rules hold', async () => {
  const { lost, found } = await lostAndFound()
  expect((await getReport(lost)).private_detail).toBeNull()
  expect(JSON.stringify(await listReports())).not.toContain('lock screen')
  await expect(submitClaim(proof(found))).rejects.toThrow('You reported this item')
  await expect(getDashboard()).rejects.toThrow('staff')
  await expect(listHeldItems()).rejects.toThrow('staff')
  await expect(register('X', 'x@gmail.com', 'longenough')).rejects.toThrow('university email')
  await as('bambang')
  const claim = await submitClaim(proof(found))
  await as('hadi')
  await expect(getClaim(claim)).rejects.toThrow('someone else')
})

test('a chat about an item is opened once, and flags reach staff', async () => {
  const { found } = await lostAndFound()
  await as('bambang')
  const chat = await openConversation(found)
  expect(await openConversation(found)).toBe(chat)
  await sendMessage(chat, 'Hello')
  await flagListing(found, 'Looks fake')
  await as('suparto')
  expect((await listConversations())[0]).toMatchObject({ conversation_id: chat, other: 'Bambang', unread: 1 })
  await as('office')
  expect((await getDashboard()).flags).toHaveLength(1)
})

test('matching needs a believable date and a similar item', () => {
  const places = [{ location_id: 1, location_name: 'A', zone: 'Z', latitude: null, longitude: null, is_collection_point: false }]
  const lost = { category_id: 1, location_id: 1, item_name: 'Brown wallet', description: 'Brown leather', incident_at: hoursAgo(48) }
  expect(scoreMatch(lost, { ...lost, incident_at: hoursAgo(24) }, places)!.score).toBeGreaterThanOrEqual(70)
  expect(scoreMatch(lost, { ...lost, incident_at: hoursAgo(200) }, places)).toBeNull()
  expect(scoreMatch(lost, { category_id: 2, location_id: 1, item_name: 'Keys', description: 'Three keys', incident_at: hoursAgo(24) }, places)!.score).toBeLessThan(45)
})
