import { nextId, read, write } from '../data/db'
import { requireUser } from './auth'
import { notify } from './notifications'
import { firstName } from './reports'

export async function listConversations() {
  const me = requireUser()
  const db = read()
  return db.CONVERSATION.filter((c) => c.started_by === me.user_id || c.recipient_id === me.user_id).map((c) => {
    const other = db.USER.find((u) => u.user_id === (c.started_by === me.user_id ? c.recipient_id : c.started_by))!
    const report = db.ITEM_REPORT.find((r) => r.report_id === c.report_id)!
    const messages = db.MESSAGE.filter((m) => m.conversation_id === c.conversation_id)
    return {
      conversation_id: c.conversation_id,
      other: other.user_role === 'STAFF' ? other.full_name : firstName(other.full_name),
      report_id: report.report_id, item_name: report.item_name, reference_no: report.reference_no, report_type: report.report_type,
      unread: messages.filter((m) => m.sender_id !== me.user_id && !m.is_read).length,
      last: messages.at(-1)?.sent_at ?? c.created_at,
      messages: messages.map((m) => ({ message_id: m.message_id, body: m.body, sent_at: m.sent_at, mine: m.sender_id === me.user_id })),
    }
  }).sort((a, b) => b.last.localeCompare(a.last))
}

/** Open the chat about an item, or make one. Without staff, the other person is whoever reported the item. */
export async function openConversation(report_id: number, withStaff = false): Promise<number> {
  const me = requireUser()
  const db = read()
  const report = db.ITEM_REPORT.find((r) => r.report_id === report_id)!
  const keeper = db.ITEM_CUSTODY.find((c) => c.report_id === report_id)?.received_by
  const recipient = withStaff ? keeper ?? db.USER.find((u) => u.user_role === 'STAFF')!.user_id : report.user_id
  if (recipient === me.user_id) throw new Error('This is your own report.')
  const pair = [me.user_id, recipient]
  const existing = db.CONVERSATION.find((c) => c.report_id === report_id && pair.includes(c.started_by) && pair.includes(c.recipient_id))
  if (existing) return existing.conversation_id
  return write((d) => {
    const conversation_id = nextId(d.CONVERSATION)
    d.CONVERSATION.push({ conversation_id, report_id, started_by: me.user_id, recipient_id: recipient, created_at: new Date().toISOString() })
    return conversation_id
  })
}

export async function sendMessage(conversation_id: number, text: string) {
  const me = requireUser()
  const body = text.trim()
  if (!body) return
  write((db) => {
    const c = db.CONVERSATION.find((x) => x.conversation_id === conversation_id)
    if (!c || ![c.started_by, c.recipient_id].includes(me.user_id)) throw new Error('You are not part of this chat.')
    db.MESSAGE.push({ message_id: nextId(db.MESSAGE), conversation_id, sender_id: me.user_id, body, is_read: false, sent_at: new Date().toISOString() })
    const other = c.started_by === me.user_id ? c.recipient_id : c.started_by
    notify(db, other, { conversation_id }, `New message from ${me.user_role === 'STAFF' ? me.full_name : firstName(me.full_name)}`, body.slice(0, 120))
  })
}

export async function markConversationRead(conversation_id: number) {
  const me = requireUser()
  const unread = (m: { conversation_id: number; sender_id: number; is_read: boolean }) => m.conversation_id === conversation_id && m.sender_id !== me.user_id && !m.is_read
  if (!read().MESSAGE.some(unread)) return
  write((db) => {
    db.MESSAGE.filter(unread).forEach((m) => (m.is_read = true))
    db.NOTIFICATION.filter((n) => n.user_id === me.user_id && n.conversation_id === conversation_id).forEach((n) => (n.is_read = true))
  })
}
