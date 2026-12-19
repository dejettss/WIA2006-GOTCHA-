import { nextId, read, write, type Db } from '../data/db'
import type { Notification } from '../data/schema'
import { requireUser } from './auth'

type Link = { match_id: number } | { claim_id: number } | { conversation_id: number }

/** Add an alert inside a running write(). Respects the user's notification settings. */
export function notify(db: Db, user_id: number, link: Link, title: string, body: string) {
  const user = db.USER.find((u) => u.user_id === user_id)!
  const [notif_type, wanted]: [Notification['notif_type'], boolean] =
    'match_id' in link ? ['MATCH', user.notify_matches] : 'claim_id' in link ? ['CLAIM', user.notify_claims] : ['MESSAGE', user.notify_messages]
  if (!wanted) return
  db.NOTIFICATION.push({
    notification_id: nextId(db.NOTIFICATION), user_id, match_id: null, claim_id: null, conversation_id: null, ...link,
    notif_type, title, body, is_read: false, created_at: new Date().toISOString(),
  })
}

export const notifyStaff = (db: Db, claim_id: number, title: string, body: string) =>
  db.USER.filter((u) => u.user_role === 'STAFF').forEach((u) => notify(db, u.user_id, { claim_id }, title, body))

export async function listNotifications() {
  const me = requireUser()
  const db = read()
  return db.NOTIFICATION.filter((n) => n.user_id === me.user_id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.notification_id - a.notification_id)
    .map((n) => ({ ...n, href: linkFor(db, n, me.user_role === 'STAFF') }))
}

function linkFor(db: Db, n: Notification, staff: boolean) {
  if (n.conversation_id) return `/messages/${n.conversation_id}`
  if (n.claim_id) {
    const claim = db.CLAIM.find((c) => c.claim_id === n.claim_id)!
    if (staff) return `/staff/claims/${n.claim_id}`
    return claim.claimant_id === n.user_id ? `/claims/${n.claim_id}` : `/items/${claim.found_report_id}`
  }
  return `/matches?report=${db.ITEM_MATCH.find((m) => m.match_id === n.match_id)?.lost_report_id ?? ''}`
}

export async function markRead(notification_id?: number) {
  const me = requireUser()
  write((db) => {
    for (const n of db.NOTIFICATION) if (n.user_id === me.user_id && (!notification_id || n.notification_id === notification_id)) n.is_read = true
  })
}

export async function unreadCounts() {
  const me = requireUser()
  const db = read()
  const mine = db.CONVERSATION.filter((c) => c.started_by === me.user_id || c.recipient_id === me.user_id).map((c) => c.conversation_id)
  return {
    notifications: db.NOTIFICATION.filter((n) => n.user_id === me.user_id && !n.is_read).length,
    messages: db.MESSAGE.filter((m) => mine.includes(m.conversation_id) && m.sender_id !== me.user_id && !m.is_read).length,
  }
}
