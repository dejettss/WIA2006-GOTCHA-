import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Report } from '../services/reports'
import { date, dayLabel } from './format'
import { Pill, type Tone } from './kit'

const FIGMA_PICTURES: Record<string, string> = { Wallet: './item-wallet.svg', Bag: './item-bag.svg', 'Water bottle': './item-bottle.svg' }

// Same flat style as the three Figma pictures, for the categories that have none there.
const OTHER_PICTURES: Record<string, ReactNode> = {
  Electronics: <><rect x="24" y="10" width="34" height="62" rx="8" fill="#273D5C" /><rect x="29" y="18" width="24" height="42" rx="3" fill="#B9D5DE" /><circle cx="41" cy="66" r="2.5" fill="#F4C542" /></>,
  Keys: <><circle cx="29" cy="30" r="13" stroke="#F4C542" strokeWidth="8" /><path d="M39 40 62 63M52 53l7-7M59 60l6-6" stroke="#273D5C" strokeWidth="7" strokeLinecap="round" /></>,
  'Card or ID': <><rect x="12" y="21" width="58" height="40" rx="7" fill="#638CA3" /><rect x="19" y="30" width="16" height="20" rx="4" fill="#EAF0FA" /><path d="M43 34h19M43 43h13" stroke="#EAF0FA" strokeWidth="4" strokeLinecap="round" /><rect x="36" y="15" width="10" height="8" rx="2" fill="#F4C542" /></>,
  Clothing: <><path d="M30 14 10 26l7 14 8-4v34h32V36l8 4 7-14-20-12c-3 6-19 6-22 0Z" fill="#506888" strokeLinejoin="round" /><path d="M33 52h16" stroke="#EAF0FA" strokeWidth="4" strokeLinecap="round" /></>,
  Umbrella: <><path d="M41 14C23 14 11 27 10 42c5-5 11-5 15.500 0 4-5 11-5 15.500 0 4-5 11-5 15.500 0 4-5 11-5 15.500 0C71 27 59 14 41 14Z" fill="#273D5C" /><path d="M41 42v22c0 8-11 8-11 0" stroke="#8E6248" strokeWidth="5" strokeLinecap="round" /></>,
  Other: <><path d="M14 28h54v36a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V28Z" fill="#B28667" /><path d="M10 18h62v12H10z" fill="#8E6248" /><path d="M35 18h12v22H35z" fill="#F4C542" /></>,
}

/** The item's photo, or a picture of its category. */
export function ItemImage({ item, className = '' }: { item: Pick<Report, 'category' | 'photos' | 'item_name'>; className?: string }) {
  const frame = `grid shrink-0 place-items-center overflow-hidden rounded-xl bg-blue ${className}`
  if (item.photos[0]) return <div className={frame}><img src={item.photos[0]} alt={`Photo of ${item.item_name}`} className="size-full object-cover" /></div>
  const figma = FIGMA_PICTURES[item.category]
  return (
    <div className={frame} aria-hidden>
      {figma ? <img src={figma} alt="" className="h-4/5 max-h-60 max-w-full" /> : <svg viewBox="0 0 82 82" fill="none" className="h-4/5 max-h-60 max-w-full">{OTHER_PICTURES[item.category] ?? OTHER_PICTURES.Other}</svg>}
    </div>
  )
}

export const typePill = (type: Report['report_type']): [string, Tone] => (type === 'FOUND' ? ['Found', 'mint'] : ['Lost', 'rose'])

export function statusPill(r: Pick<Report, 'report_type' | 'report_status'>): [string, Tone] {
  if (r.report_status === 'RETURNED') return ['Returned', 'mint']
  if (r.report_status === 'CLAIMED') return ['Claimed', 'blue']
  return typePill(r.report_type)
}

export function ListingCard({ item }: { item: Report }) {
  const [label, tone] = typePill(item.report_type)
  return (
    <Link to={`/items/${item.report_id}`} className="flex gap-3.5 rounded-xl border border-line bg-white p-4 transition-colors hover:border-navy/40">
      <ItemImage item={item} className="h-27 w-23" />
      <div className="grid min-w-0 content-start gap-1.5">
        <div className="flex flex-wrap gap-1.5"><Pill tone={tone}>{label}</Pill>{item.report_status === 'CLAIMED' && <Pill>Claim in review</Pill>}</div>
        <p className="truncate text-[15px] font-semibold">{item.item_name}</p>
        <p className="truncate text-xs text-muted">{[item.location, item.location_detail].filter(Boolean).join(' • ')}</p>
        <p className="text-xs text-muted">{date(item.incident_at)} • {dayLabel(item.incident_at)}</p>
      </div>
    </Link>
  )
}
