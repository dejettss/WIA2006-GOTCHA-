import type { Db } from './db'
import type { Claim, ItemCustody, ItemReport, User } from './schema'
import { POSSIBLE_MATCH, scoreMatch } from '../services/matching'
import { hashPassword } from '../services/password'

/** Sample data. All people are made up. Every demo account uses this password. */
export const DEMO_PASSWORD = 'gotcha-demo'

const HOUR = 3_600_000

/** A moment in the past. Earlier days are set around 2 PM, so the sample data always looks like a normal campus day. */
function ago(days: number, hours = 0) {
  const d = new Date(Date.now() - days * 24 * HOUR)
  if (days > 0) d.setHours(14, (days * 13) % 60, 0, 0)
  return new Date(d.getTime() - hours * HOUR).toISOString()
}

export async function buildSeed(): Promise<Db> {
  const password_hash = await hashPassword(DEMO_PASSWORD)

  const user = (user_id: number, full_name: string, email: string, faculty_dept: string, user_role: User['user_role'] = 'MEMBER'): User => ({
    user_id, full_name, email, password_hash, faculty_dept, user_role, contact_pref: 'IN_APP',
    notify_matches: true, notify_claims: true, notify_messages: true, created_at: ago(60),
  })
  const FCSIT = 'Faculty of Computer Science & Information Technology'

  const USER = [
    user(1, 'Sutrisno Prasetyo', 'sutrisno@siswa.um.edu.my', FCSIT),
    user(2, 'Suparto Nugroho', 'suparto@siswa.um.edu.my', FCSIT),
    user(3, 'Hadi Raharjo', 'hadi@siswa.um.edu.my', FCSIT),
    user(4, 'Bambang Santoso', 'bambang@siswa.um.edu.my', 'Faculty of Engineering'),
    user(5, 'FCSIT office staff', 'office@um.edu.my', FCSIT, 'STAFF'),
    user(6, 'Main Library staff', 'library@um.edu.my', 'University Library', 'STAFF'),
  ]

  const CATEGORY = ([
    ['Wallet', 'Wallets, purses and pouches'],
    ['Bag', 'Backpacks, totes and sleeves'],
    ['Water bottle', 'Bottles and tumblers'],
    ['Electronics', 'Phones, laptops, chargers and calculators'],
    ['Keys', 'House, car and locker keys'],
    ['Card or ID', 'Matric cards, IC and access cards'],
    ['Clothing', 'Jackets, caps and other clothing'],
    ['Umbrella', 'Umbrellas and raincoats'],
    ['Other', 'Anything else'],
  ] as const).map(([category_name, description], i) => ({ category_id: i + 1, category_name, description }))

  // Coordinates are filled in when a real map service is used. The prototype uses the campus map picture.
  const CAMPUS_LOCATION = ([
    ['FCSIT', 'Rimba Ilmu', true],
    ['Main Library', 'Library', true],
    ['Dewan Tunku Canselor', 'Chancellery', false],
    ['Faculty of Engineering', 'Chancellery', true],
    ['Kompleks Perdanasiswa', 'Chancellery', false],
    ['Campus Security Office', 'Chancellery', true],
    ['UM Arena', 'Rimba Ilmu', false],
    ['Faculty of Science', 'Rimba Ilmu', false],
  ] as const).map(([location_name, zone, is_collection_point], i) => ({
    location_id: i + 1, location_name, zone, latitude: null, longitude: null, is_collection_point,
  }))

  const ITEM_REPORT: ItemReport[] = []
  const year = new Date().getFullYear()
  const report = (
    report_type: ItemReport['report_type'], user_id: number, category_id: number, location_id: number, item_name: string,
    description: string, location_detail: string, days: number, extra: Partial<ItemReport> = {},
  ) => {
    const report_id = ITEM_REPORT.length + 1
    ITEM_REPORT.push({
      report_id, reference_no: `${report_type[0]}-${year}-${String(report_id).padStart(4, '0')}`, user_id, category_id, location_id,
      report_type, item_name, description, private_detail: null, safekeeping_info: null, location_detail,
      incident_at: ago(days, 2), report_status: 'OPEN', created_at: ago(days), updated_at: ago(days), ...extra,
    })
  }
  const office = 'Handed to the FCSIT general office'

  report('LOST', 1, 1, 1, 'Brown leather wallet', 'Brown leather wallet with a gold button, folds in half.', 'Student lounge', 2, { private_detail: 'Small star sticker inside the left card pocket' })
  report('FOUND', 2, 1, 1, 'Brown leather wallet', 'A brown leather wallet with a button was found on a sofa.', 'Student lounge, Block A', 1, { safekeeping_info: office })
  report('FOUND', 3, 1, 5, 'Small brown wallet', 'Small brown card wallet, no zip.', 'Ground floor, near the cafe', 1, { safekeeping_info: 'I am keeping it with me' })
  report('LOST', 3, 3, 3, 'Blue water bottle', 'Blue steel water bottle with a dark blue cap.', 'Main hall, after an event', 3, { private_detail: 'Initials HR scratched under the base' })
  report('FOUND', 4, 2, 4, 'Navy backpack', 'A navy backpack was found near the faculty entrance.', 'Main entrance', 12, { safekeeping_info: 'Handed to the Engineering office' })
  report('FOUND', 1, 8, 1, 'Black umbrella', 'Long black umbrella with a wooden handle.', 'Lecture hall, back row', 4, { safekeeping_info: office })
  report('FOUND', 2, 2, 8, 'Black laptop sleeve', 'Black laptop sleeve, 14 inch, soft fabric.', 'Level 2 corridor', 5, { safekeeping_info: office, report_status: 'CLAIMED' })
  report('FOUND', 2, 3, 5, 'Blue steel bottle', 'Blue steel water bottle found on a table.', 'Study area', 2, { safekeeping_info: 'I am keeping it with me', report_status: 'CLAIMED' })
  report('LOST', 4, 6, 1, 'Matric card', 'Student matric card in a clear holder with a green lanyard.', 'Computer lab, Block B', 1, { private_detail: 'Bus card behind the matric card' })
  report('FOUND', 3, 5, 2, 'Keys with red lanyard', 'Three keys on a red lanyard.', 'Level 1, self-checkout area', 35, { safekeeping_info: 'Handed to the Main Library counter' })
  report('LOST', 1, 7, 7, 'Grey hoodie', 'Grey hoodie, size M, plain front.', 'Spectator seats', 20, { private_detail: 'Name tag sewn inside the collar', report_status: 'RETURNED', updated_at: ago(15) })
  report('FOUND', 4, 7, 7, 'Grey hoodie', 'Grey hoodie left on a seat.', 'Spectator seats', 19, { safekeeping_info: office, report_status: 'RETURNED', updated_at: ago(15) })
  report('FOUND', 1, 4, 2, 'Scientific calculator', 'Black scientific calculator with a slide cover.', 'Level 3 study desks', 8, { safekeeping_info: 'Handed to the Main Library counter', report_status: 'CLAIMED' })

  const ITEM_CUSTODY: ItemCustody[] = ([
    [2, 1, 5, 'Office cabinet A-03', 1], [5, 4, 5, 'Engineering office shelf 2', 12], [6, 1, 5, 'Umbrella stand', 4],
    [7, 1, 5, 'Office cabinet A-01', 5], [10, 2, 6, 'Counter drawer 4', 35], [12, 1, 5, 'Office cabinet B-02', 19],
    [13, 2, 6, 'Counter cabinet C-01', 8],
  ] as const).map(([report_id, location_id, received_by, storage_place, days], i) => ({
    custody_id: i + 1, report_id, location_id, received_by, storage_place, received_at: ago(days, -1),
  }))

  const claim = (
    claim_id: number, found_report_id: number, lost_report_id: number | null, claimant_id: number,
    hidden_detail: string, last_seen_detail: string, claim_status: Claim['claim_status'], days: number,
  ): Claim => ({
    claim_id, reference_no: `C-${String(claim_id).padStart(4, '0')}`, found_report_id, lost_report_id, claimant_id,
    hidden_detail, last_seen_detail, is_declared: true, claim_status, submitted_at: ago(days),
  })
  const CLAIM = [
    claim(1, 12, 11, 1, 'My name tag is sewn inside the collar.', 'UM Arena, after a match at about 6 PM.', 'APPROVED', 17),
    claim(2, 7, null, 4, 'There is a blue pen mark on the inside label.', 'Faculty of Science, Level 2, last week.', 'UNDER_REVIEW', 1),
    claim(3, 8, 4, 3, 'My initials HR are scratched under the base.', 'Dewan Tunku Canselor, after an event.', 'UNDER_REVIEW', 0),
    claim(4, 13, null, 3, 'The battery cover is taped.', 'Main Library, Level 3.', 'DISPUTED', 3),
  ]

  const db: Db = {
    USER, CATEGORY, CAMPUS_LOCATION, ITEM_REPORT, ITEM_CUSTODY, CLAIM,
    ITEM_PHOTO: [], ITEM_MATCH: [], CLAIM_EVIDENCE: [], LISTING_FLAG: [],
    CLAIM_REVIEW: [
      { review_id: 1, claim_id: 1, staff_id: 5, decision: 'APPROVED', internal_notes: 'Name tag checked against the hoodie.', reviewed_at: ago(16) },
      { review_id: 2, claim_id: 4, staff_id: 6, decision: 'DISPUTED', internal_notes: 'No tape on the battery cover. Ask for another detail.', reviewed_at: ago(2) },
    ],
    COLLECTION: [{ collection_id: 1, claim_id: 1, handled_by: 5, collection_code: 'GOTCHA-0001', issued_at: ago(16), returned_at: ago(15) }],
    CONVERSATION: [
      { conversation_id: 1, report_id: 2, started_by: 1, recipient_id: 2, created_at: ago(0, 5) },
      { conversation_id: 2, report_id: 12, started_by: 1, recipient_id: 5, created_at: ago(16) },
    ],
    MESSAGE: [
      { message_id: 1, conversation_id: 1, sender_id: 1, body: 'Hi! I think the brown wallet may be mine.', is_read: true, sent_at: ago(0, 5) },
      { message_id: 2, conversation_id: 1, sender_id: 2, body: 'I handed it to the FCSIT general office. Staff can check your details there.', is_read: false, sent_at: ago(0, 1) },
      { message_id: 3, conversation_id: 2, sender_id: 1, body: 'Can I collect the hoodie after 2 PM?', is_read: true, sent_at: ago(16) },
      { message_id: 4, conversation_id: 2, sender_id: 5, body: 'Yes, the office is open until 5 PM. Bring your matric card.', is_read: true, sent_at: ago(16) },
    ],
    NOTIFICATION: [],
  }

  for (const lost of ITEM_REPORT.filter((r) => r.report_type === 'LOST' && r.report_status === 'OPEN')) {
    for (const found of ITEM_REPORT.filter((r) => r.report_type === 'FOUND' && r.report_status !== 'RETURNED' && r.user_id !== lost.user_id)) {
      const m = scoreMatch(lost, found, CAMPUS_LOCATION)
      if (!m || m.score < POSSIBLE_MATCH) continue
      db.ITEM_MATCH.push({
        match_id: db.ITEM_MATCH.length + 1, lost_report_id: lost.report_id, found_report_id: found.report_id,
        match_score: m.score, match_reason: m.reasons.join('\n'), match_status: CLAIM.some((c) => c.found_report_id === found.report_id && c.lost_report_id === lost.report_id) ? 'CLAIMED' : 'SUGGESTED', generated_at: found.created_at,
      })
    }
  }

  // Older reunions, so the staff dashboard has a history to show.
  const history = [
    ['Pencil case', 2, 1], ['White earphones', 4, 1], ['Student ID card', 6, 2], ['Green tumbler', 3, 1], ['Car key', 5, 4], ['Blue umbrella', 8, 1],
  ] as const
  history.forEach(([name, category, place], i) => {
    const days = 22 + i * 4
    const counter = place === 2 ? 6 : 5
    report('FOUND', 2 + (i % 3), category, place, name, `${name} left on a desk.`, 'Study area', days, { safekeeping_info: 'Handed to the counter', report_status: 'RETURNED', updated_at: ago(days - 3) })
    const report_id = ITEM_REPORT.length
    const claim_id = CLAIM.length + 1
    ITEM_CUSTODY.push({ custody_id: ITEM_CUSTODY.length + 1, report_id, location_id: place, received_by: counter, storage_place: `Cabinet B-${i + 10}`, received_at: ago(days, -1) })
    CLAIM.push(claim(claim_id, report_id, null, i % 3 === 2 ? 3 : 4, 'My name is written inside.', 'Study area, the same day.', 'APPROVED', days - 1))
    db.CLAIM_REVIEW.push({ review_id: db.CLAIM_REVIEW.length + 1, claim_id, staff_id: counter, decision: 'APPROVED', internal_notes: 'Name checked.', reviewed_at: ago(days - 2) })
    db.COLLECTION.push({ collection_id: db.COLLECTION.length + 1, claim_id, handled_by: counter, collection_code: `GOTCHA-${String(claim_id).padStart(4, '0')}`, issued_at: ago(days - 2), returned_at: ago(days - 3) })
  })

  const walletMatch = db.ITEM_MATCH.find((m) => m.lost_report_id === 1 && m.found_report_id === 2)!
  const none = { match_id: null, claim_id: null, conversation_id: null }
  db.NOTIFICATION = [
    { notification_id: 1, user_id: 1, ...none, claim_id: 1, notif_type: 'CLAIM', title: 'A happy reunion!', body: 'Your grey hoodie has been marked as returned.', is_read: true, created_at: ago(15) },
    { notification_id: 2, user_id: 1, ...none, match_id: walletMatch.match_id, notif_type: 'MATCH', title: 'A possible match for your brown leather wallet', body: 'A found report at FCSIT looks similar to your lost item.', is_read: false, created_at: ago(1) },
    { notification_id: 3, user_id: 1, ...none, conversation_id: 1, notif_type: 'MESSAGE', title: 'New message from Suparto', body: 'I handed it to the FCSIT general office. Staff can check your details there.', is_read: false, created_at: ago(0, 1) },
    { notification_id: 4, user_id: 5, ...none, claim_id: 3, notif_type: 'CLAIM', title: 'New claim to review', body: 'Hadi is claiming the blue steel bottle.', is_read: false, created_at: ago(0) },
    { notification_id: 5, user_id: 5, ...none, claim_id: 2, notif_type: 'CLAIM', title: 'New claim to review', body: 'Bambang is claiming the black laptop sleeve.', is_read: false, created_at: ago(1) },
  ]
  return db
}
