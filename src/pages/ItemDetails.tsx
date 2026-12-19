import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { currentUser } from '../services/auth'
import { openConversation } from '../services/messages'
import { flagListing, getReport } from '../services/reports'
import { CampusMap } from '../ui/CampusMap'
import { date, dateTime, time } from '../ui/format'
import { useAction, useData } from '../ui/hooks'
import { ItemImage } from '../ui/items'
import { Button, ButtonLink, Card, CardTitle, ErrorNote, Fact, Field, Input, PageHead, Pending, Pill } from '../ui/kit'

type Item = Awaited<ReturnType<typeof getReport>>

export function ItemDetails() {
  const id = Number(useParams().id)
  const { data: item, error } = useData(() => getReport(id), [id])
  if (!item) return <Pending error={error} />

  const found = item.report_type === 'FOUND'
  const closed = item.report_status === 'RETURNED'
  const status = closed ? 'Returned to owner' : item.report_status === 'CLAIMED' ? 'Claim in review' : found ? 'Awaiting owner' : 'Looking for item'
  const safekeeping = closed ? 'Back with its owner' : !found ? 'Not recovered yet' : item.heldAt ? `Held at the ${item.heldAt} counter` : 'Not at a counter yet'

  return (
    <>
      <PageHead eyebrow={`Explore / ${found ? 'Found' : 'Lost'} item`} title={found ? 'A familiar find?' : 'Have you seen this?'}>Report #{item.reference_no} • Posted {dateTime(item.created_at)}</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)]">
        <Card className="grid gap-4">
          <ItemImage item={item} className="h-64" />
          {item.photos.length > 1 && (
            <div className="flex gap-2">{item.photos.slice(1).map((p, i) => <img key={i} src={p} alt={`Photo ${i + 2} of ${item.item_name}`} className="size-24 rounded-xl object-cover" />)}</div>
          )}
          <Pill tone={found ? 'mint' : 'rose'}>{found ? 'Found' : 'Lost'} • {status}</Pill>
          <h2 className="font-display text-[26px] leading-tight font-bold">{item.item_name}</h2>
          <p className="max-w-prose text-muted">{item.description}</p>
          <div className="max-w-md rounded-xl border border-line"><CampusMap pins={[{ location_id: item.location_id, name: item.location }]} selected={item.location_id} /></div>
        </Card>
        <Card className="grid gap-4">
          <div className="grid gap-1">
            <CardTitle>{found ? 'Found at' : 'Last seen at'} {item.location}</CardTitle>
            {item.location_detail && <p className="text-muted">{item.location_detail}</p>}
          </div>
          <dl className="grid gap-4">
            <Fact label={found ? 'FOUND ON' : 'LOST ON'}>{date(item.incident_at)} • {time(item.incident_at)}</Fact>
            <Fact label="CATEGORY">{item.category}</Fact>
            <Fact label="SAFEKEEPING">{safekeeping}</Fact>
            {item.safekeeping_info && <Fact label="FINDER’S NOTE (ONLY THE FINDER AND STAFF SEE THIS)">{item.safekeeping_info}</Fact>}
            {item.private_detail && <Fact label="YOUR PRIVATE DETAIL (ONLY YOU AND STAFF SEE THIS)">{item.private_detail}</Fact>}
          </dl>
          <p className="text-muted">Reported by {item.isMine ? 'you' : item.reporter} • UM community</p>
          <Actions item={item} found={found} closed={closed} />
        </Card>
      </div>
    </>
  )
}

function Actions({ item, found, closed }: { item: Item; found: boolean; closed: boolean }) {
  const navigate = useNavigate()
  const chat = useAction()
  const claim = item.myClaim?.claim_status !== 'REJECTED' ? item.myClaim : null

  if (item.isMine) {
    return (
      <div className="grid gap-2.5">
        {!found && !closed && <ButtonLink to={`/matches?report=${item.report_id}`}>See possible matches</ButtonLink>}
        {found && !item.heldAt && !closed && <p className="rounded-xl bg-blue p-4">Please hand the item to a campus counter. Staff can return it only after they receive it.</p>}
        <ButtonLink look="secondary" to="/reports">Back to my reports</ButtonLink>
      </div>
    )
  }
  if (currentUser()?.user_role === 'STAFF') return found ? <ButtonLink to="/staff/items">Open held items</ButtonLink> : null
  if (closed) return claim && <ButtonLink to={`/claims/${claim.claim_id}`}>View my claim</ButtonLink>

  return (
    <>
      <div className="grid gap-1.5 rounded-xl border border-line p-4">
        <h3 className="font-semibold">Your details stay protected</h3>
        <p className="text-xs text-muted">{found ? 'Describe a hidden detail to prove ownership. Exact contents and personal contacts are never shown publicly.' : 'Post what you found so staff can check it. Never share personal contacts in public.'}</p>
      </div>
      <div className="grid gap-2.5">
        {!found && <ButtonLink to={`/report/found?like=${item.report_id}`}>I found this item</ButtonLink>}
        {found && claim && <ButtonLink to={`/claims/${claim.claim_id}`}>View my claim</ButtonLink>}
        {found && !claim && item.isClaimable && <ButtonLink to={`/items/${item.report_id}/claim`}>This might be mine</ButtonLink>}
        {found && !claim && !item.isClaimable && <p className="rounded-xl bg-blue p-4">Staff already verified the owner of this item.</p>}
        <Button look="secondary" disabled={chat.busy} onClick={() => chat.run(async () => navigate(`/messages/${await openConversation(item.report_id)}`))}>{found ? 'Message finder' : 'Message owner'}</Button>
        <ErrorNote>{chat.error}</ErrorNote>
      </div>
      <FlagListing report_id={item.report_id} />
    </>
  )
}

function FlagListing({ report_id }: { report_id: number }) {
  const [sent, setSent] = useState(false)
  const [reason, setReason] = useState('')
  const { run, busy, error } = useAction()
  if (sent) return <p role="status" className="text-green">Thank you. Campus staff will check this listing.</p>
  return (
    <details className="text-xs text-muted">
      <summary className="w-fit underline-offset-2 hover:underline">Something seems wrong? Report this listing</summary>
      <form
        className="mt-3 grid gap-3 text-ink"
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => {
            await flagListing(report_id, reason)
            setSent(true)
          })
        }}
      >
        <Field label="What seems wrong?"><Input required value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} /></Field>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" look="secondary" disabled={busy}>Send to campus staff</Button>
      </form>
    </details>
  )
}
