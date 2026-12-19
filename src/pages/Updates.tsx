import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { matchLabel, STRONG_MATCH } from '../services/matching'
import { listConversations, markConversationRead, sendMessage } from '../services/messages'
import { listNotifications, markRead } from '../services/notifications'
import { dismissMatch, listMatches } from '../services/reports'
import { date, dateTime, timeAgo } from '../ui/format'
import { useAction, useData } from '../ui/hooks'
import { ItemImage } from '../ui/items'
import { Button, ButtonLink, Card, CardTitle, Chip, Empty, ErrorNote, Field, Input, PageHead, Pill } from '../ui/kit'

export function Matches() {
  const [params, setParams] = useSearchParams()
  const { data } = useData(listMatches)
  const { run, busy, error } = useAction()
  if (!data) return null
  const group = data.find((g) => g.report.report_id === Number(params.get('report'))) ?? data.find((g) => g.matches.length) ?? data[0]
  const count = group?.matches.length ?? 0

  return (
    <>
      <PageHead eyebrow="A little closer to a reunion" title={count ? 'We found a few possibilities.' : 'No match yet.'}>Matches compare category, description, location, and date. You still need to verify ownership.</PageHead>
      {data.length > 1 && (
        <div className="flex flex-wrap gap-2.5" role="group" aria-label="Your lost reports">
          {data.map((g) => <Chip key={g.report.report_id} active={g === group} onClick={() => setParams({ report: String(g.report.report_id) }, { replace: true })}>{g.report.item_name} ({g.matches.length})</Chip>)}
        </div>
      )}
      {!group ? (
        <Empty title="You have no open lost report" action={<ButtonLink to="/report/lost">Report lost item</ButtonLink>}>Report what you lost and we will compare it with every found item.</Empty>
      ) : (
        <>
          <Card className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:p-5">
            <Pill tone={count ? 'mint' : 'blue'}>{count} possible {count === 1 ? 'match' : 'matches'}</Pill>
            <p className="text-[15px] font-semibold">For your report: {group.report.item_name}</p>
            <ButtonLink look="secondary" to={`/items/${group.report.report_id}`} className="sm:ml-auto">View my report</ButtonLink>
          </Card>
          <ErrorNote>{error}</ErrorNote>
          {!count && <Empty title="We are still looking">You will get a notification when someone reports a similar item.</Empty>}
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {group.matches.map((m) => (
              <Card key={m.match_id} className="flex flex-col gap-3 sm:p-5">
                <ItemImage item={m.found} className="h-48" />
                <Pill tone={m.match_score >= STRONG_MATCH ? 'mint' : 'blue'}>{matchLabel(m.match_score)}</Pill>
                <CardTitle>{m.found.item_name}</CardTitle>
                <p className="text-xs text-muted">{m.found.location} • Found {date(m.found.incident_at)}</p>
                <h3 className="text-xs font-semibold text-muted">WHY THIS MATCH?</h3>
                <p className="text-[13px] whitespace-pre-line">{m.match_reason}</p>
                <div className="mt-auto grid gap-2 pt-2">
                  <ButtonLink to={`/items/${m.found.report_id}`}>Review found item</ButtonLink>
                  {m.match_status === 'SUGGESTED' && <Button look="secondary" disabled={busy} onClick={() => run(() => dismissMatch(m.match_id))}>Not my item</Button>}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  )
}

export function Notifications() {
  const [unreadOnly, setUnreadOnly] = useState(false)
  const navigate = useNavigate()
  const { data } = useData(listNotifications)
  if (!data) return null
  const unread = data.filter((n) => !n.is_read).length
  const shown = unreadOnly ? data.filter((n) => !n.is_read) : data

  return (
    <>
      <PageHead eyebrow="Stay in the loop" title="Your campus updates.">Matches, claim decisions, and messages, all in one place.</PageHead>
      <div className="flex flex-wrap items-center gap-2.5">
        <Chip active={!unreadOnly} onClick={() => setUnreadOnly(false)}>All updates</Chip>
        <Chip active={unreadOnly} onClick={() => setUnreadOnly(true)}>Unread&nbsp; {unread}</Chip>
        {unread > 0 && <button type="button" onClick={() => markRead()} className="px-2 text-xs font-semibold text-muted underline underline-offset-2">Mark all as read</button>}
      </div>
      <Card className="grid gap-3.5">
        {!shown.length && <Empty title="You are all caught up">New matches, claim updates and messages will appear here.</Empty>}
        {shown.map((n) => (
          <article key={n.notification_id} className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border p-4 ${n.is_read ? 'border-line' : 'border-navy/30 bg-blue/40'}`}>
            <div className="w-28 shrink-0"><Pill tone={n.is_read ? 'plain' : 'blue'}>{timeAgo(n.created_at)}</Pill></div>
            <div className="grid min-w-48 flex-1 gap-0.5">
              <h2 className="text-[15px] font-semibold">{n.title}{!n.is_read && <span className="sr-only"> (unread)</span>}</h2>
              <p className="text-muted">{n.body}</p>
            </div>
            <Button look="secondary" aria-label={`Open: ${n.title}`} onClick={async () => { await markRead(n.notification_id); navigate(n.href) }}>Open</Button>
          </article>
        ))}
      </Card>
    </>
  )
}

export function Messages() {
  const id = Number(useParams().id) || undefined
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const { run, busy, error } = useAction()
  const { data } = useData(listConversations)
  const thread = data?.find((c) => c.conversation_id === id)
  const list = useRef<HTMLDivElement>(null)
  const count = thread?.messages.length
  useEffect(() => {
    if (thread?.unread) markConversationRead(thread.conversation_id)
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [thread?.conversation_id, thread?.unread, count])
  useEffect(() => setDraft(''), [id])
  if (!data) return null
  const term = search.trim().toLowerCase()
  const shown = data.filter((c) => `${c.other} ${c.item_name} ${c.reference_no}`.toLowerCase().includes(term))

  return (
    <>
      <PageHead eyebrow="Keep the conversation on campus" title="Messages">Ask about an item, then arrange a safe handover at a campus counter.</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
        <Card className={`gap-3.5 sm:p-5 ${id ? 'hidden lg:grid' : 'grid'}`}>
          <Field label="Search conversations"><Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by item or person" /></Field>
          {!shown.length && <p className="py-4 text-muted">{data.length ? 'No conversation fits your search.' : 'No conversations yet. Open an item and choose “Message finder”.'}</p>}
          {shown.map((c) => (
            <Link key={c.conversation_id} to={`/messages/${c.conversation_id}`} aria-current={c === thread ? 'page' : undefined} className={`grid gap-1 rounded-xl border p-4 ${c === thread ? 'border-navy bg-blue' : 'border-line hover:bg-bg'}`}>
              <span className="flex items-center justify-between gap-2 text-[15px] font-semibold">{c.other}{c.unread > 0 && <span className="rounded-full bg-gold px-2 text-xs tabular-nums">{c.unread}<span className="sr-only"> unread</span></span>}</span>
              <span className="text-xs text-muted">{c.item_name}</span>
            </Link>
          ))}
        </Card>
        {!thread ? (
          <Card className={id ? '' : 'hidden lg:block'}>
            <Empty title={id ? 'This conversation does not exist' : 'Choose a conversation'} action={id ? <ButtonLink look="secondary" to="/messages">All conversations</ButtonLink> : undefined}>{id ? undefined : 'Your messages about lost and found items will open here.'}</Empty>
          </Card>
        ) : (
          <Card className="grid gap-4">
            <Link to="/messages" className="w-fit text-xs font-semibold text-muted underline underline-offset-2 lg:hidden">All conversations</Link>
            <CardTitle>{thread.other} • {thread.item_name}</CardTitle>
            <Link to={`/items/${thread.report_id}`} className="w-fit"><Pill tone={thread.report_type === 'FOUND' ? 'mint' : 'rose'}>{thread.report_type === 'FOUND' ? 'Found' : 'Lost'} report #{thread.reference_no}</Pill></Link>
            <div ref={list} role="log" aria-label="Messages" tabIndex={0} className="grid max-h-96 min-h-40 content-start gap-3 overflow-y-auto">
              {!count && <p className="text-muted">No messages yet. Say hello and ask about the item.</p>}
              {thread.messages.map((m) => (
                <div key={m.message_id} className={`w-fit max-w-[85%] rounded-xl px-4 py-3 ${m.mine ? 'ml-auto bg-blue' : 'bg-bg'}`}>
                  <p className="break-words whitespace-pre-line">{m.body}</p>
                  <p className="mt-1 text-[11px] text-muted">{m.mine ? 'You' : thread.other} • {dateTime(m.sent_at)}</p>
                </div>
              ))}
            </div>
            <p className="rounded-xl bg-mint px-4 py-3 text-xs text-green">Meet at a staffed campus counter. Never share passwords or payment details.</p>
            <form className="flex flex-wrap items-end gap-2.5" onSubmit={(e) => { e.preventDefault(); run(async () => { await sendMessage(thread.conversation_id, draft); setDraft('') }) }}>
              <div className="min-w-48 flex-1"><Field label="Your message"><Input value={draft} autoComplete="off" onChange={(e) => setDraft(e.target.value)} placeholder="Type a message…" /></Field></div>
              <Button type="submit" disabled={busy || !draft.trim()}>Send</Button>
            </form>
            <ErrorNote>{error}</ErrorNote>
          </Card>
        )}
      </div>
    </>
  )
}
