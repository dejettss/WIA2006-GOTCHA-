import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { createReport, getReport, listCategories, listLocations, type NewReport } from '../services/reports'
import { CampusMap } from '../ui/CampusMap'
import { dateTime, inputDateTime } from '../ui/format'
import { useAction, useData } from '../ui/hooks'
import { Button, ButtonLink, Card, CardTitle, ErrorNote, Fact, Field, Input, PageHead, Pill, Select, TextArea } from '../ui/kit'
import { PhotoUpload } from '../ui/PhotoUpload'

export function ReportForm({ type }: { type: NewReport['report_type'] }) {
  const lost = type === 'LOST'
  const like = Number(useSearchParams()[0].get('like'))
  const [form, setForm] = useState<NewReport>({
    report_type: type, item_name: '', category_id: 0, location_id: 0, location_detail: '', incident_at: inputDateTime(), description: '', secret: '', photos: [],
  })
  const [reviewing, setReviewing] = useState(false)
  const [result, setResult] = useState<{ report_id: number; matches: number }>()
  const { run, busy, error } = useAction()
  const { data } = useData(async () => ({ categories: await listCategories(), locations: await listLocations() }))
  const set = (change: Partial<NewReport>) => setForm((f) => ({ ...f, ...change }))

  // "I found this item" starts with what the owner already wrote.
  useEffect(() => {
    if (like) getReport(like).then((r) => set({ item_name: r.item_name, category_id: r.category_id, location_id: r.location_id }), () => {})
  }, [like])

  if (!data) return null
  const place = data.locations.find((l) => l.location_id === form.location_id)
  const category = data.categories.find((c) => c.category_id === form.category_id)
  if (result) return <Published lost={lost} subtitle={`${form.item_name} • ${place?.location_name}`} {...result} />

  const detailsDone = !!(form.item_name.trim() && form.category_id && form.description.trim() && (lost || form.secret.trim()))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (reviewing) run(async () => setResult(await createReport(form)))
    else setReviewing(true)
  }

  return (
    <>
      <PageHead eyebrow="Report an item" title={lost ? 'Tell us what went missing.' : 'Found something? You’re someone’s hero.'}>
        {lost ? 'We’ll look for possible matches as soon as your report is posted.' : 'A few details can make a big difference.'}
      </PageHead>
      <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card className="grid gap-5">
          <div className="flex flex-wrap gap-2.5">
            <Pill tone={detailsDone ? 'mint' : 'blue'}>1&nbsp; Item details</Pill>
            <Pill tone={place ? 'mint' : 'blue'}>2&nbsp; Location</Pill>
            <Pill tone={reviewing ? 'mint' : 'blue'}>3&nbsp; Review</Pill>
          </div>
          {reviewing ? (
            <>
              <CardTitle>Check before you publish</CardTitle>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Fact label="ITEM">{form.item_name}</Fact>
                <Fact label="CATEGORY">{category?.category_name}</Fact>
                <Fact label={lost ? 'LOST ON' : 'FOUND ON'}>{dateTime(form.incident_at)}</Fact>
                <Fact label="LOCATION">{[place?.location_name, form.location_detail].filter(Boolean).join(' • ')}</Fact>
                <div className="sm:col-span-2"><Fact label="DESCRIPTION">{form.description}</Fact></div>
                {form.secret && <div className="sm:col-span-2"><Fact label={lost ? 'PRIVATE DETAIL (NOT SHOWN TO OTHERS)' : 'KEPT AT (NOT SHOWN TO OTHERS)'}>{form.secret}</Fact></div>}
              </dl>
              {form.photos.length > 0 && <div className="flex gap-2">{form.photos.map((p, i) => <img key={i} src={p} alt={`Photo ${i + 1}`} className="size-24 rounded-xl object-cover" />)}</div>}
            </>
          ) : (
            <>
              <Field label="Item name *"><Input required maxLength={100} value={form.item_name} placeholder={lost ? 'e.g. Navy backpack' : 'e.g. Brown leather wallet'} onChange={(e) => set({ item_name: e.target.value })} /></Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Category *">
                  <Select required value={form.category_id || ''} onChange={(e) => set({ category_id: Number(e.target.value) })}>
                    <option value="">Select category</option>
                    {data.categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
                  </Select>
                </Field>
                <Field label={lost ? 'Date lost *' : 'Date found *'}><Input type="datetime-local" required max={inputDateTime()} value={form.incident_at} onChange={(e) => set({ incident_at: e.target.value })} /></Field>
              </div>
              <Field label="Description *"><TextArea required value={form.description} placeholder="Colour, brand, size, and other visible details" onChange={(e) => set({ description: e.target.value })} /></Field>
              <PhotoUpload title="Add photos" hint="Drag photos here or choose files • JPG, PNG • Up to 5 MB" photos={form.photos} onChange={(photos) => set({ photos })} />
              <Field label={lost ? 'Private identifying detail' : 'Where is the item being kept? *'} hint={lost ? 'Something only you know, like a sticker inside. Do not write it in the description.' : undefined}>
                <Input required={!lost} value={form.secret} placeholder={lost ? 'Only shared during verification' : 'e.g. FCSIT general office, or with me'} onChange={(e) => set({ secret: e.target.value })} />
              </Field>
            </>
          )}
          <ErrorNote>{error}</ErrorNote>
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" disabled={busy} className="flex-1">{reviewing ? 'Publish report' : 'Review report'}</Button>
            {reviewing ? <Button look="secondary" className="flex-1" onClick={() => setReviewing(false)}>Edit</Button> : <ButtonLink look="secondary" to="/" className="flex-1">Cancel</ButtonLink>}
          </div>
        </Card>
        <Card>
          <fieldset disabled={reviewing} className="grid gap-4">
            <div className="grid gap-1">
              <CardTitle>Where did it happen?</CardTitle>
              <p className="text-muted">Choose a campus location from the list or on the map.</p>
            </div>
            <Field label="Campus location *">
              <Select required value={form.location_id || ''} onChange={(e) => set({ location_id: Number(e.target.value) })}>
                <option value="">Select location</option>
                {data.locations.map((l) => <option key={l.location_id} value={l.location_id}>{l.location_name}</option>)}
              </Select>
            </Field>
            <CampusMap pins={data.locations.map((l) => ({ location_id: l.location_id, name: l.location_name }))} selected={form.location_id} onSelect={(location_id) => set({ location_id })} />
            {place && <Pill tone="mint">{place.location_name} selected</Pill>}
            <Field label="Location details"><Input value={form.location_detail} maxLength={255} placeholder="e.g. Level 1, near the self-checkout area" onChange={(e) => set({ location_detail: e.target.value })} /></Field>
          </fieldset>
        </Card>
      </form>
    </>
  )
}

function Published({ lost, matches, report_id, subtitle }: { lost: boolean; matches: number; report_id: number; subtitle: string }) {
  const next = lost
    ? matches ? 'We already found something similar. Check it, and claim it if it is yours.' : 'We will notify you as soon as someone reports a similar item.'
    : matches ? 'We told the owner of a similar lost item. Please hand the item to a campus counter so staff can return it.' : 'Please hand the item to a campus counter. We will notify anyone who reports losing something similar.'
  return (
    <>
      <PageHead eyebrow="Report an item" title={lost ? 'Your report is live.' : 'Thank you for helping.'}>{subtitle}</PageHead>
      <Card className="grid max-w-2xl justify-items-start gap-4">
        <Pill tone={matches ? 'mint' : 'blue'}>{matches ? `${matches} possible ${matches === 1 ? 'match' : 'matches'}` : 'No match yet'}</Pill>
        <p className="text-[15px]">{next}</p>
        <div className="flex flex-wrap gap-2.5">
          {lost && matches > 0 && <ButtonLink to={`/matches?report=${report_id}`}>See possible matches</ButtonLink>}
          <ButtonLink look={lost && matches ? 'secondary' : 'primary'} to={`/items/${report_id}`}>View my report</ButtonLink>
          <ButtonLink look="secondary" to="/">Back to Explore</ButtonLink>
        </div>
      </Card>
    </>
  )
}
