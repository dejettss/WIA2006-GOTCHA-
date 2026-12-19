import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { addProof, confirmReturned, getClaim, submitClaim, type MyClaim } from '../services/claims'
import { openConversation } from '../services/messages'
import { getReport, listMyReports } from '../services/reports'
import { CampusMap } from '../ui/CampusMap'
import { date, dateTime } from '../ui/format'
import { useAction, useData } from '../ui/hooks'
import { ItemImage, statusPill } from '../ui/items'
import { Button, ButtonLink, Card, CardTitle, Chip, ConfirmButton, Empty, ErrorNote, Fact, Field, PageHead, Pending, Pill, Stat, TextArea, type Tone } from '../ui/kit'
import { PhotoUpload } from '../ui/PhotoUpload'

export const claimPill: Record<MyClaim['claim_status'], [string, Tone]> = {
  UNDER_REVIEW: ['Under review', 'blue'], MORE_PROOF: ['More proof needed', 'gold'], APPROVED: ['Approved', 'mint'], REJECTED: ['Not approved', 'rose'], DISPUTED: ['In dispute', 'rose'],
}

const TABS = ['All reports', 'Lost', 'Found', 'Claimed', 'Returned'] as const

export function MyReports() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('All reports')
  const { data } = useData(listMyReports)
  if (!data) return null
  const { reports, claims } = data
  const shown = reports.filter((r) => tab === 'All reports' || statusPill(r)[0] === tab)
  const activeClaims = claims.filter((c) => !c.returned && c.claim_status !== 'REJECTED').length

  return (
    <>
      <PageHead eyebrow="From report to reunion" title="My reports">Track your items and every step towards getting them home.</PageHead>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat value={reports.filter((r) => r.report_status === 'OPEN').length} label="Open reports" />
        <Stat value={activeClaims} label="Active claims" />
        <Stat value={reports.filter((r) => r.report_status === 'RETURNED').length} label="Returned items" />
      </div>
      <div className="flex flex-wrap gap-2.5">{TABS.map((t) => <Chip key={t} active={tab === t} onClick={() => setTab(t)}>{t}</Chip>)}</div>
      <Card className="overflow-x-auto">
        {!shown.length ? <Empty title="No reports here">{reports.length ? 'Choose another filter to see your other reports.' : 'Report something you lost or found to get started.'}</Empty> : (
          <table className="w-full min-w-[560px] text-left">
            <thead><tr className="bg-bg text-xs text-muted">{['ITEM', 'LOCATION', 'STATUS', 'UPDATED'].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-semibold first:rounded-l-xl last:rounded-r-xl">{h}</th>)}</tr></thead>
            <tbody>
              {shown.map((r) => {
                const [label, tone] = statusPill(r)
                return (
                  <tr key={r.report_id} className="border-b border-line last:border-0">
                    <td className="px-3 py-4"><Link to={`/items/${r.report_id}`} className="text-[15px] font-semibold underline-offset-2 hover:underline">{r.item_name}</Link><p className="text-xs text-muted">{r.report_type === 'LOST' ? 'Lost' : 'Found'} report #{r.reference_no}</p></td>
                    <td className="px-3 py-4 text-muted">{r.location}</td>
                    <td className="px-3 py-4"><Pill tone={tone}>{label}</Pill></td>
                    <td className="px-3 py-4 whitespace-nowrap text-muted">{date(r.updated_at)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
      {claims.length > 0 && (
        <Card className="grid gap-3.5">
          <CardTitle>My claims</CardTitle>
          {claims.map((c) => {
            const [label, tone] = c.returned ? (['Returned', 'mint'] as const) : claimPill[c.claim_status]
            return (
              <div key={c.claim_id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-4">
                <div className="min-w-40 flex-1"><p className="text-[15px] font-semibold">{c.item_name}</p><p className="text-xs text-muted">Claim #{c.reference_no} • Submitted {date(c.submitted_at)}</p></div>
                <Pill tone={tone}>{label}</Pill>
                <ButtonLink look="secondary" to={`/claims/${c.claim_id}`} aria-label={`View claim ${c.reference_no}`}>View claim</ButtonLink>
              </div>
            )
          })}
        </Card>
      )}
      <div className="flex flex-wrap gap-3"><ButtonLink to="/report/lost">Report lost item</ButtonLink><ButtonLink look="secondary" to="/report/found">Report found item</ButtonLink></div>
    </>
  )
}

const SAFER = [
  ['01', 'Submit your proof', 'Describe something that is not visible in the listing.'],
  ['02', 'Staff review', 'Campus staff check your details against the item.'],
  ['03', 'Collect safely', 'After approval, collect from the designated counter.'],
]

export function SubmitClaim() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: item, error: loadError } = useData(() => getReport(id), [id])
  const [form, setForm] = useState({ hidden_detail: '', last_seen_detail: '', is_declared: false, evidence: [] as string[] })
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }))
  const { run, busy, error } = useAction()
  if (!item) return <Pending error={loadError} />
  const submit = (e: FormEvent) => {
    e.preventDefault()
    run(async () => navigate(`/claims/${await submitClaim({ found_report_id: id, ...form })}`, { replace: true }))
  }

  return (
    <>
      <PageHead eyebrow="Ownership verification" title="Let’s make sure it’s yours.">Your proof is shared only with the verifier, never on the public listing.</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <Card>
          <form onSubmit={submit} className="grid gap-5">
            <Pill tone="mint">Claiming • {item.item_name}</Pill>
            <Field label="Describe a detail only the owner would know *"><TextArea required rows={4} value={form.hidden_detail} onChange={(e) => set({ hidden_detail: e.target.value })} placeholder="e.g. A hidden mark, an inner compartment, or a unique feature" /></Field>
            <Field label="When and where did you last have it? *"><TextArea required rows={2} value={form.last_seen_detail} onChange={(e) => set({ last_seen_detail: e.target.value })} placeholder="Add the approximate time and campus location" /></Field>
            <PhotoUpload title="Attach supporting evidence (optional)" hint="A previous photo or receipt. Hide unrelated personal information." photos={form.evidence} onChange={(evidence) => set({ evidence })} />
            <label className="flex items-start gap-2.5"><input type="checkbox" required checked={form.is_declared} onChange={(e) => set({ is_declared: e.target.checked })} className="mt-0.5 size-4 shrink-0 accent-navy" />I confirm this item belongs to me and these details are accurate.</label>
            <ErrorNote>{error}</ErrorNote>
            <Button type="submit" disabled={busy}>Submit claim for review</Button>
          </form>
        </Card>
        <Card className="grid gap-5">
          <CardTitle>A safer way to reunite.</CardTitle>
          <ol className="grid gap-5">{SAFER.map(([n, title, text]) => <li key={n} className="grid gap-1"><h3 className="text-[15px] font-semibold">{n}&nbsp; {title}</h3><p className="text-muted">{text}</p></li>)}</ol>
          <p className="text-xs text-muted">Never include your password, full identity card number, or bank details.</p>
        </Card>
      </div>
    </>
  )
}

const HEADLINE: Record<MyClaim['claim_status'], [string, string]> = {
  UNDER_REVIEW: ['Your claim is in good hands.', 'We’ll notify you when the review is complete. You can contact the campus counter if you want to add something.'],
  MORE_PROOF: ['We need one more detail.', 'Staff could not confirm your claim yet. Add another detail about the item below.'],
  DISPUTED: ['We’re taking a closer look.', 'There is a question about who owns this item. Add another detail below, or message campus staff.'],
  APPROVED: ['Good news. It’s coming home.', 'Your claim was approved. Open the collection details and bring your student or staff card.'],
  REJECTED: ['This claim was not approved.', 'The details did not match the item. If you lost something similar, your lost report is still open and we keep looking.'],
}

export function ClaimStatus() {
  const id = Number(useParams().id)
  const { data: claim, error } = useData(() => getClaim(id), [id])
  if (!claim) return <Pending error={error} />
  const { claim_status: status, collection } = claim
  const returned = collection?.returned_at
  const [title, advice] = returned ? ['A happy reunion!', 'You confirmed that the item is back with you. This claim is closed.'] : HEADLINE[status]
  const [label, tone] = returned ? (['Returned', 'mint'] as const) : claimPill[status]
  const decided = status === 'APPROVED' || status === 'REJECTED'

  const steps: [string, string, 'done' | 'now' | 'later'][] = [
    ['Claim submitted', `${dateTime(claim.submitted_at)} • Your proof was received.`, 'done'],
    ['Ownership review', decided ? `${dateTime(claim.reviewed_at!)} • ${status === 'APPROVED' ? 'Staff verified your ownership.' : 'Staff could not verify your ownership.'}` : status === 'UNDER_REVIEW' ? 'Campus staff are checking your details.' : 'Staff are waiting for more details.', decided ? 'done' : 'now'],
  ]
  if (status !== 'REJECTED') {
    steps.push(
      ['Ready for collection', collection ? `Collection reference ${collection.code}` : 'You’ll receive the collection instructions after approval.', returned ? 'done' : collection ? 'now' : 'later'],
      ['Returned to owner', returned ? `${dateTime(returned)} • You confirmed the handover.` : 'Confirm the handover to close this report.', returned ? 'done' : 'later'],
    )
  }

  return (
    <>
      <PageHead eyebrow={`Claim #${claim.reference_no}`} title={title}>{claim.item.item_name} • {claim.item.location} • Submitted {date(claim.submitted_at)}</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="grid gap-5">
          <Card className="grid gap-4">
            <Pill tone={tone}>{label}</Pill>
            <ol className="grid gap-4">
              {steps.map(([name, text, state], i) => (
                <li key={name} aria-current={state === 'now' ? 'step' : undefined} className={`grid gap-1.5 rounded-xl p-4.5 ${state === 'done' ? (status === 'REJECTED' && i === 1 ? 'bg-rose' : 'bg-mint') : state === 'now' ? 'bg-blue' : 'bg-bg'}`}>
                  <h2 className="text-[17px] font-semibold">{i + 1}&nbsp; {name}</h2>
                  <p className="text-[13px] text-muted">{text}</p>
                </li>
              ))}
            </ol>
          </Card>
          {(status === 'MORE_PROOF' || status === 'DISPUTED') && <MoreProof claim_id={id} />}
          <Card className="grid gap-4"><CardTitle>What you told us</CardTitle><dl className="grid gap-4"><Fact label="HIDDEN DETAIL">{claim.hidden_detail}</Fact><Fact label="LAST SEEN">{claim.last_seen_detail}</Fact></dl></Card>
        </div>
        <Card className="grid gap-4">
          <ItemImage item={claim.item} className="h-48" />
          <CardTitle>What should I do now?</CardTitle>
          <p className="text-muted">{advice}</p>
          {collection && !returned && <ButtonLink to={`/claims/${id}/collection`}>See collection details</ButtonLink>}
          {status === 'REJECTED' && <ButtonLink to="/matches">See other matches</ButtonLink>}
          {!returned && <MessageStaff report_id={claim.found_report_id} label="Message campus staff" primary={!decided} />}
          <ButtonLink look="secondary" to="/reports">Back to my reports</ButtonLink>
        </Card>
      </div>
    </>
  )
}

function MessageStaff({ report_id, label, primary }: { report_id: number; label: string; primary?: boolean }) {
  const navigate = useNavigate()
  const { run, busy, error } = useAction()
  return (
    <>
      <Button look={primary ? 'primary' : 'secondary'} disabled={busy} onClick={() => run(async () => navigate(`/messages/${await openConversation(report_id, true)}`))}>{label}</Button>
      <ErrorNote>{error}</ErrorNote>
    </>
  )
}

function MoreProof({ claim_id }: { claim_id: number }) {
  const [detail, setDetail] = useState('')
  const [files, setFiles] = useState<string[]>([])
  const { run, busy, error } = useAction()
  return (
    <Card>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); run(() => addProof(claim_id, detail, files)) }}>
        <CardTitle>Add more proof</CardTitle>
        <Field label="Another detail about the item *"><TextArea required value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="e.g. A scratch, what is inside, or when you bought it" /></Field>
        <PhotoUpload title="Attach supporting evidence (optional)" hint="A previous photo or receipt. Hide unrelated personal information." photos={files} onChange={setFiles} />
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" disabled={busy}>Send to campus staff</Button>
      </form>
    </Card>
  )
}

export function Collection() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: claim, error: loadError } = useData(() => getClaim(id), [id])
  const { run, busy, error } = useAction()
  if (!claim) return <Pending error={loadError} />
  const { collection, counter } = claim
  if (!collection || !counter) return <Empty title="Not ready for collection yet" action={<ButtonLink to={`/claims/${id}`}>Back to my claim</ButtonLink>}>You will get a collection reference after staff approve your claim.</Empty>

  return (
    <>
      <PageHead eyebrow={`Claim #${claim.reference_no} / Approved`} title={collection.returned_at ? 'A happy reunion!' : 'Good news. It’s coming home.'}>Your ownership has been verified. Here’s how to collect your {claim.item.item_name.toLowerCase()}.</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card className="grid gap-4">
          <Pill tone="mint">{collection.returned_at ? 'Returned' : 'Claim approved • Ready to collect'}</Pill>
          <h2 className="font-display text-2xl leading-tight font-bold">{counter.name} counter</h2>
          <div className="grid gap-1">
            <p className="text-xs font-semibold text-muted">COLLECTION REFERENCE</p>
            <p className="font-display text-[34px] leading-tight font-bold">{collection.code}</p>
          </div>
          {collection.returned_at ? (
            <><p className="text-muted">You confirmed the return on {dateTime(collection.returned_at)}.</p><ButtonLink to="/reports">Back to my reports</ButtonLink></>
          ) : (
            <>
              <p className="max-w-prose text-muted">Bring your student or staff card and show this reference to the counter staff. Confirm counter opening hours before visiting.</p>
              <h3 className="text-lg font-bold">After the handover</h3>
              <p className="text-muted">{collection.handed_over ? 'Staff marked the item as handed over. Please confirm that you have it.' : 'Mark your item as returned only after you have received it.'}</p>
              <ConfirmButton label="Confirm item returned" question="Do you have the item with you now? This closes your claim." yes="Yes, I have it" disabled={busy} onConfirm={() => run(async () => { await confirmReturned(id); navigate(`/claims/${id}`) })} />
              <ErrorNote>{error}</ErrorNote>
              <MessageStaff report_id={claim.found_report_id} label="Message the counter" />
            </>
          )}
        </Card>
        <Card className="grid gap-4">
          <CardTitle>Your collection point</CardTitle>
          <CampusMap pins={[{ location_id: counter.location_id, name: counter.name }]} selected={counter.location_id} />
          <p className="font-semibold">{counter.name} • Service counter</p>
        </Card>
      </div>
    </>
  )
}
