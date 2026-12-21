import type { ReactNode } from 'react'
import { MAP_POSITION } from '../data/map'

export interface Pin {
  location_id: number
  name: string
  /** Number shown in the pin. Leave out for a plain dot. */
  count?: number
}

/** Campus map picture with pins. Pins can be clicked when onSelect is given. */
export function CampusMap({ pins, selected, onSelect, children }: { pins: Pin[]; selected?: number; onSelect?: (location_id: number) => void; children?: ReactNode }) {
  return (
    <figure className="rounded-xl bg-white p-2">
      <p className="px-2.5 pt-2 text-xs font-semibold text-navy">UM CAMPUS • OVERVIEW</p>
      <div className="relative">
        <img src="./campus-map.jpg" alt="Map of the Universiti Malaya campus" width={850} height={606} className="h-auto w-full" />
        {pins.filter((p) => MAP_POSITION[p.location_id]).map((p) => {
          const { x, y } = MAP_POSITION[p.location_id]
          const active = p.location_id === selected
          const size = p.count !== undefined ? 'size-7 text-xs sm:size-8 sm:text-[13px]' : active ? 'size-6' : 'size-4.5'
          const look = `absolute grid -translate-1/2 place-items-center rounded-full border-2 border-white font-bold tabular-nums shadow-sm transition-transform ${size} ${active ? 'z-10 bg-gold text-navy' : 'bg-navy text-white'}`
          const style = { left: `${x}%`, top: `${y}%` }
          if (!onSelect) return <span key={p.location_id} className={look} style={style}>{p.count}</span>
          return (
            <button key={p.location_id} type="button" aria-pressed={active} title={p.name} aria-label={p.count === undefined ? p.name : `${p.name}, ${p.count} reports`} onClick={() => onSelect(p.location_id)} className={`${look} hover:scale-115`} style={style}>
              {p.count}
            </button>
          )
        })}
      </div>
      {children && <div className="relative -mt-6 ml-3 w-70 max-w-[90%] rounded-xl border border-line bg-white px-3.5 py-2.5">{children}</div>}
      <figcaption className="px-2 py-1.5 text-[11px] text-muted">Campus map: Universiti Malaya</figcaption>
    </figure>
  )
}
