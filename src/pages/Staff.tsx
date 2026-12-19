import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { exportReports, getClaimForReview, getDashboard, listHeldItems, markHandedOver, recordCustody, resolveFlag, reviewClaim } from '../services/claims'
import { listLocations } from '../services/reports'
import { date, dateTime, plural } from '../ui/format'
import { useAction, useData } from '../ui/hooks'
import { ItemImage } from '../ui/items'
import { Button, ButtonLink, Card, CardTitle, Chip, ConfirmButton, Empty, ErrorNote, Fact, Field, Input, PageHead, Pending, Pill, Select, Stat, TextArea } from '../ui/kit'
import { claimPill } from './Claims'

/** After this many days staff should decide what happens to an unclaimed item. */
const LONG_STAY = 30

async function download() {
  const url = URL.createObjectURL(new Blob(['\ufeff', await exportReports()], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'gotcha-reports.csv' })
  a.click()
  URL.revokeObjectURL(url)
}

export function StaffDashboard() {
  const { data } = useData(getDashboard)
  const { run, busy, error } = useAction()
  if (!data) return null
  const rate = data.found ? Math.round((data.returned / data.found) * 100) : 0
  const disputes = data.claims.filter((c) => c.claim_status === 'DISPUTED')

  return (
    <>
      <PageHead eyebrow="Staff workspace • Sample data" title="Campus care, at a glance.">Review claims, manage held items, and keep reunions moving.</PageHead>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat value={data.reported} label="Items reported" />
        <Stat value={data.returned} label="Returned" />
        <Stat value={data.unclaimed} label="Unclaimed" />
        <Stat value={data.claims.length} label="Pending claims" />
      </div>
      <div className="flex flex-wrap gap-3">
        {data.claims[0] && <ButtonLink to={`/staff/claims/${data.claims[0].claim_id}`}>Review oldest claim</ButtonLink>}
        <ButtonLink look="secondary" to="/staff/items">Held items inventory</ButtonLink>
        <Button look="secondary" disabled={busy} onClick={() => run(download)}>Export report</Button>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,15fr)_minmax(0,8fr)]">
        <div className="grid gap-5">
          <Card className="grid gap-3.5">
            <CardTitle>Needs your attention</CardTitle>
            {!data.claims.length && <Empty title="No claims are waiting">New claims will appear here.</Empty>}
            {data.claims.map((c) => (
              <div key={c.claim_id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-4">
                <div className="min-w-36 flex-1"><p className="text-[15px] font-semibold">{c.item_name}</p><p className="text-xs text-muted">{c.claimant} • Claim #{c.reference_no}</p></div>
                {c.claim_status === 'DISPUTED' && <Pill tone="rose">In dispute</Pill>}
                <ButtonLink look="secondary" to={`/staff/claims/${c.claim_id}`} aria-label={`Review claim ${c.reference_no}`}>Review</ButtonLink>
              </div>
            ))}
          </Card>
          {data.flags.length > 0 && (
            <Card className="grid gap-3.5">
              <CardTitle>Reported listings</CardTitle>
              {data.flags.map((f) => (
                <div key={f.flag_id} className="grid gap-3 rounded-xl border border-line p-4">
                  <p><Link to={`/items/${f.report_id}`} className="text-[15px] font-semibold underline underline-offset-2">{f.item_name}</Link><span className="block text-muted">{f.reason}</span></p>
                  <div className="flex flex-wrap gap-2">
                    <Button look="secondary" disabled={busy} onClick={() => run(() => resolveFlag(f.flag_id, false))}>Keep listing</Button>
                    <ConfirmButton look="danger" label="Remove listing" question="Remove this listing for everyone?" yes="Yes, remove" disabled={busy} onConfirm={() => run(() => resolveFlag(f.flag_id, true))} />
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
        <Card className="grid gap-4">
          <CardTitle>Reunions so far</CardTitle>
          <p className="font-display text-[28px] leading-tight font-bold">{rate}% returned</p>
          <p className="text-xs text-muted">{data.returned} of {plural(data.found, 'found item')}</p>
          <div role="img" aria-label={`${rate}% of found items returned`} className="h-5 overflow-hidden rounded-xl bg-bg"><div className="h-full rounded-xl bg-gold" style={{ width: `${rate}%` }} /></div>
          <h3 className="text-[15px] font-semibold">Campus collection points</h3>
          <ul className="grid gap-1 text-muted">{data.collectionPoints.map((p) => <li key={p}>{p}</li>)}</ul>
          <p className={`font-semibold ${disputes.length ? 'text-red' : 'text-muted'}`}>Open disputes: {disputes.length}</p>
          {disputes[0] && <ButtonLink look="secondary" to={`/staff/claims/${disputes[0].claim_id}`}>Review disputed claim</ButtonLink>}
        </Card>
      </div>
    </>
  )
}

function CustodyForm({ report_id }: { report_id: number }) {
  const { data: locations } = useData(listLocations)
  const [location_id, setLocation] = useState(1)
  const [place, setPlace] = useState('')
  const { run, busy, error } = useAction()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    run(() => recordCustody(report_id, location_id, place))
  }
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl bg-blue p-4">
      <p className="font-semibold">Record item as received</p>
      <Field label="Counter *"><Select value={location_id} onChange={(e) => setLocation(Number(e.target.value))}>{locations?.filter((l) => l.is_collection_point).map((l) => <option key={l.location_id} value={l.location_id}>{l.location_name}</option>)}</Select></Field>
      <Field label="Storage place *"><Input required value={place} maxLength={100} placeholder="e.g. Office cabinet A-04" onChange={(e) => setPlace(e.target.value)} /></Field>
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" disabled={busy}>Save as received</Button>
    </form>
  )
}

export function StaffClaim() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const [notes, setNotes] = useState('')
  const { data: claim, error: loadError } = useData(() => getClaimForReview(id), [id])
  const { run, busy, error } = useAction()
  if (!claim) return <Pending error={loadError} />
  const decide = (decision: Parameters<typeof reviewClaim>[1]) => run(async () => {
    await reviewClaim(id, decision, notes)
    setNotes('')
    if (decision !== 'APPROVED') navigate('/staff')
  })
  const open = claim.claim_status !== 'APPROVED' && claim.claim_status !== 'REJECTED'
  const [label, tone] = claim.collection?.returned_at ? (['Returned', 'mint'] as const) : claimPill[claim.claim_status]
  const rivals = claim.otherClaims.filter((c) => c.claim_status !== 'REJECTED')

  return (
    <>
      <PageHead eyebrow="Staff workspace / Claim review" title="Review the proof. Protect the owner.">Claim #{claim.reference_no} • {claim.item.item_name} • Staff-only information</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <div className="grid gap-5">
          <Card className="grid gap-4">
            <div className="flex flex-wrap gap-2"><Pill tone="rose">Private • Authorised staff only</Pill><Pill tone={tone}>{label}</Pill></div>
            <div className="grid gap-1"><CardTitle>Claimant: {claim.claimant.name}</CardTitle><p className="text-muted">{claim.claimant.email} • Submitted {dateTime(claim.submitted_at)}</p></div>
            <dl className="grid gap-4">
              <Fact label="HIDDEN DETAIL PROVIDED">{claim.hidden_detail}</Fact>
              {claim.lost ? (
                <div className="rounded-xl bg-blue p-4"><Fact label={`WRITTEN EARLIER IN THEIR LOST REPORT #${claim.lost.reference_no}`}>{claim.lost.private_detail ?? 'No private detail was added.'}</Fact></div>
              ) : <p className="text-muted">This person did not post a matching lost report.</p>}
              <Fact label="LAST SEEN">{claim.last_seen_detail}</Fact>
            </dl>
            {claim.evidence.length > 0 && <div className="flex flex-wrap gap-2">{claim.evidence.map((src, i) => <img key={i} src={src} alt={`Evidence ${i + 1}`} className="max-h-56 rounded-xl" />)}</div>}

            {open ? (
              <>
                <Field label="Internal verification notes"><TextArea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Check the detail against the held item. Notes are not public." /></Field>
                <ErrorNote>{error}</ErrorNote>
                <div className="flex flex-wrap gap-2.5">
                  <ConfirmButton label="Approve claim" question={`Give this item to ${claim.claimant.name}?${rivals.length ? ' Other claims for it will be closed.' : ''}`} yes="Yes, approve" disabled={busy || !claim.custody} onConfirm={() => decide('APPROVED')} />
                  <Button look="secondary" disabled={busy} onClick={() => decide('MORE_PROOF')}>Request more proof</Button>
                  {claim.claim_status !== 'DISPUTED' && <Button look="secondary" disabled={busy} onClick={() => decide('DISPUTED')}>Flag dispute</Button>}
                  <ConfirmButton look="danger" label="Reject" question="Reject this claim? This is a final decision." yes="Yes, reject" disabled={busy} onConfirm={() => decide('REJECTED')} />
                </div>
                {!claim.custody && <p className="text-muted">You can approve this claim after the item is recorded at a counter.</p>}
              </>
            ) : claim.collection && !claim.collection.returned_at ? (
              <div className="grid gap-3 rounded-xl bg-mint p-4">
                <p className="text-green">Collection reference</p>
                <p className="font-display text-2xl font-bold">{claim.collection.collection_code}</p>
                <p>{claim.collection.handled_by ? 'Handed over. Waiting for the owner to confirm the return.' : 'Check the owner’s card and this reference before you hand over the item.'}</p>
                {!claim.collection.handled_by && <Button disabled={busy} className="w-fit" onClick={() => run(() => markHandedOver(id))}>Mark as handed over</Button>}
                <ErrorNote>{error}</ErrorNote>
              </div>
            ) : <ButtonLink look="secondary" to="/staff" className="w-fit">Back to dashboard</ButtonLink>}
          </Card>
          {claim.reviews.length > 0 && (
            <Card className="grid gap-4">
              <CardTitle>Review history</CardTitle>
              <ul className="grid gap-4">{claim.reviews.map((r) => <li key={r.review_id} className="grid gap-1"><p className="font-semibold">{claimPill[r.decision][0]} <span className="font-normal text-muted">• {r.staff} • {dateTime(r.reviewed_at)}</span></p>{r.internal_notes && <p>{r.internal_notes}</p>}</li>)}</ul>
            </Card>
          )}
        </div>
        <Card className="grid gap-4">
          <ItemImage item={claim.item} className="h-48" />
          <CardTitle>{claim.custody ? `Held at ${claim.custody.location}` : 'Not at a counter yet'}</CardTitle>
          {claim.custody ? (
            <p className="leading-relaxed text-muted">Report #{claim.item.reference_no}<br />Received {dateTime(claim.custody.received_at)}<br />Storage: {claim.custody.storage_place}<br />Received by: {claim.custody.received_by}</p>
          ) : (
            <><p className="text-muted">Finder’s note: {claim.item.safekeeping_info}</p><CustodyForm report_id={claim.found_report_id} /></>
          )}
          {rivals.length > 0 && (
            <div className="grid gap-2 rounded-xl bg-rose p-4">
              <h3 className="font-semibold text-red">{plural(rivals.length, 'other claim')} for this item</h3>
              {rivals.map((c) => <Link key={c.claim_id} to={`/staff/claims/${c.claim_id}`} className="underline underline-offset-2">#{c.reference_no} • {c.name}</Link>)}
            </div>
          )}
          {open && (
            <>
              <h3 className="text-[15px] font-semibold">Before approval</h3>
              <ul className="grid gap-1 text-muted"><li>✓ Compare the private detail</li><li>✓ Check any conflicting claims</li><li>✓ Record the review decision</li></ul>
            </>
          )}
        </Card>
      </div>
    </>
  )
}

const VIEWS = ['All items', 'To be received', 'In storage', `Over ${LONG_STAY} days`] as const

export function StaffItems() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('All items')
  const [receiving, setReceiving] = useState<number>()
  const { data } = useData(listHeldItems)
  if (!data) return null
  const shown = data.filter((r) => view === 'All items' || (view === 'To be received' ? !r.custody : view === 'In storage' ? !!r.custody : (r.custody?.days ?? 0) > LONG_STAY))

  return (
    <>
      <PageHead eyebrow="Staff workspace / Held items" title="Every found item, in one place.">Record what arrives at the counter and see how long it has been waiting.</PageHead>
      <div className="flex flex-wrap gap-2.5">{VIEWS.map((v) => <Chip key={v} active={v === view} onClick={() => setView(v)}>{v}</Chip>)}</div>
      <Card className="grid gap-3.5">
        {!shown.length && <Empty title="No items here">Choose another filter to see the other items.</Empty>}
        {shown.map(({ item, custody, collection }) => (
          <article key={item.report_id} className="grid gap-4 rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-center gap-4">
              <ItemImage item={item} className="size-16" />
              <div className="min-w-44 flex-1">
                <Link to={`/items/${item.report_id}`} className="text-[15px] font-semibold underline-offset-2 hover:underline">{item.item_name}</Link>
                <p className="text-xs text-muted">#{item.reference_no} • Found at {item.location}, {date(item.incident_at)}</p>
              </div>
              <div className="min-w-44 flex-1">
                <p className="font-semibold">{custody ? custody.storage_place : 'Not received yet'}</p>
                <p className="text-xs text-muted">{custody ? `${item.heldAt} • Received ${date(custody.received_at)}` : `Finder’s note: ${item.safekeeping_info}`}</p>
              </div>
              {custody && <Pill tone={custody.days > LONG_STAY ? 'gold' : 'plain'}>{custody.days < 1 ? 'Arrived today' : `${plural(custody.days, 'day')} in storage`}</Pill>}
              {collection ? <ButtonLink look="secondary" to={`/staff/claims/${collection.claim_id}`}>{collection.handed_over ? 'Waiting for owner' : 'Hand over'}</ButtonLink>
                : !custody ? <Button look="secondary" aria-expanded={receiving === item.report_id} onClick={() => setReceiving(receiving === item.report_id ? undefined : item.report_id)}>Record received</Button>
                : item.report_status === 'CLAIMED' && <Pill>Claim in review</Pill>}
            </div>
            {receiving === item.report_id && !custody && <CustodyForm report_id={item.report_id} />}
          </article>
        ))}
      </Card>
    </>
  )
}
