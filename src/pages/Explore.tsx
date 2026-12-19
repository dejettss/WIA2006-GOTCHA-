import { useSearchParams } from 'react-router'
import { listCategories, listLocations, listReports, type Filter } from '../services/reports'
import { CampusMap } from '../ui/CampusMap'
import { plural } from '../ui/format'
import { useData } from '../ui/hooks'
import { ListingCard, typePill } from '../ui/items'
import { Button, ButtonLink, CardTitle, Chip, ChipSelect, Empty, Field, Input, PageHead } from '../ui/kit'

const PREVIEW = 3
const DATES = [{ value: 1, label: 'Last 24 hours' }, { value: 7, label: 'Last 7 days' }, { value: 30, label: 'Last 30 days' }]

export function Explore() {
  // Filters live in the address, so the back button and shared links keep them.
  const [params, setParams] = useSearchParams()
  const get = (key: string) => params.get(key) ?? ''
  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key)
    setParams(next, { replace: true })
  }

  const location_id = Number(get('location')) || undefined
  const type = get('type') as Filter['type'] | ''
  const { data } = useData(async () => {
    const filter: Filter = { text: get('q'), type: type || undefined, category_id: Number(get('category')) || undefined, days: Number(get('days')) || undefined }
    const [all, categories, locations] = await Promise.all([listReports(filter), listCategories(), listLocations()])
    return { all, categories, locations, shown: location_id ? all.filter((r) => r.location_id === location_id) : all }
  }, [params.toString()])
  if (!data) return null

  const { all, shown, categories, locations } = data
  const place = locations.find((l) => l.location_id === location_id)
  const filtered = ['q', 'type', 'category', 'days', 'location'].some(get)
  const visible = filtered || get('all') ? shown : shown.slice(0, PREVIEW)
  const pins = locations
    .map((l) => ({ location_id: l.location_id, name: l.location_name, count: all.filter((r) => r.location_id === l.location_id).length }))
    .filter((p) => p.count > 0 || p.location_id === location_id)

  return (
    <>
      <PageHead eyebrow="Your campus. Your community." title={place?.location_name ?? 'Lost it? Let’s find it.'}>Browse reports across Universiti Malaya, or let your next good deed start here.</PageHead>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1 lg:max-w-[535px]">
          <Field label="Search campus reports"><Input type="search" value={get('q')} onChange={(e) => set({ q: e.target.value })} placeholder="Search wallet, keys, water bottle…" /></Field>
        </div>
        <ButtonLink to="/report/lost">Report lost item</ButtonLink>
        <ButtonLink look="secondary" to="/report/found">Report found item</ButtonLink>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Chip active={!type} onClick={() => set({ type: '' })}>All items</Chip>
        <Chip active={type === 'FOUND'} onClick={() => set({ type: 'FOUND' })}>Found</Chip>
        <Chip active={type === 'LOST'} onClick={() => set({ type: 'LOST' })}>Lost</Chip>
        <ChipSelect label="Category" value={get('category')} onChange={(v) => set({ category: v })} options={categories.map((c) => ({ value: c.category_id, label: c.category_name }))} />
        <ChipSelect label="Date" value={get('days')} onChange={(v) => set({ days: v })} options={DATES} />
        <ChipSelect label="Campus location" value={get('location')} onChange={(v) => set({ location: v })} options={locations.map((l) => ({ value: l.location_id, label: l.location_name }))} />
        {filtered && <button type="button" onClick={() => setParams({}, { replace: true })} className="px-2 text-xs font-semibold text-muted underline underline-offset-2">Clear filters</button>}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
        <section className="grid gap-3.5">
          <CardTitle>{place ? 'At this location' : 'Around campus'}</CardTitle>
          <p className="text-xs text-muted" role="status">{plural(shown.length, 'open report')} • Sample data</p>
          {visible.map((r) => <ListingCard key={r.report_id} item={r} />)}
          {!shown.length && <Empty title="Nothing here yet">No open report fits these filters. Try fewer filters, or post your own report.</Empty>}
          {(visible.length < shown.length || !!place) && <Button look="secondary" onClick={() => set({ location: '', all: '1' })}>View all campus reports</Button>}
        </section>
        <div className="grid gap-2.5 lg:sticky lg:top-8">
          <CampusMap pins={pins} selected={location_id} onSelect={(id) => set({ location: id === location_id ? '' : String(id) })}>
            <p className="font-semibold">{place ? `${place.location_name} • ${plural(shown.length, 'report')}` : 'Choose a pin'}</p>
            <p className="truncate text-xs text-muted">{!place ? 'See what was lost or found there' : shown[0] ? `${shown[0].item_name} • ${typePill(shown[0].report_type)[0]}` : 'No open reports here'}</p>
          </CampusMap>
          <p className="text-xs text-muted">The number in each pin is how many open reports are at that place.</p>
        </div>
      </div>
    </>
  )
}
