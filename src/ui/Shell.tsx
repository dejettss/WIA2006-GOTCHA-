import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { currentUser } from '../services/auth'
import { unreadCounts } from '../services/notifications'
import { useData } from './hooks'

const MEMBER_NAV = [['/', 'Explore'], ['/reports', 'My reports'], ['/matches', 'Matches'], ['/messages', 'Messages'], ['/notifications', 'Notifications'], ['/profile', 'Profile']]
const STAFF_NAV = [['/staff', 'Dashboard'], ['/staff/items', 'Held items'], ['/', 'Explore'], ['/messages', 'Messages'], ['/notifications', 'Notifications'], ['/profile', 'Profile']]

/** Which menu item stays highlighted on pages that are not in the menu. */
function section(path: string, staff: boolean) {
  if (path.startsWith('/staff/items')) return '/staff/items'
  if (path.startsWith('/staff')) return '/staff'
  if (path.startsWith('/claims')) return staff ? '/staff' : '/reports'
  return ['/reports', '/matches', '/messages', '/notifications', '/profile'].find((p) => path.startsWith(p)) ?? '/'
}

export function Shell() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const me = currentUser()
  const { data: unread } = useData(async () => (me ? unreadCounts() : undefined), [me?.user_id])
  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  if (!me) return <Navigate to="/login" replace />
  const staff = me.user_role === 'STAFF'
  if (pathname.startsWith('/staff') && !staff) return <Navigate to="/" replace />
  const badge: Record<string, number | undefined> = { '/messages': unread?.messages, '/notifications': unread?.notifications }
  const initials = me.full_name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const active = section(pathname, staff)

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="on-navy bg-navy text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:p-6">
        <div className="flex items-center justify-between p-4 lg:grid lg:justify-items-start lg:gap-3 lg:p-0">
          <Link to={staff ? '/staff' : '/'} className="font-display text-2xl leading-tight font-bold lg:text-[34px]">gotcha!</Link>
          <p className="hidden text-[11px] font-semibold text-gold lg:block">LOST &amp; FOUND AT UM</p>
          <p className="hidden text-xs lg:block">Universiti Malaya</p>
          <button type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className="rounded-xl border border-white/30 px-4 py-2 lg:hidden">{open ? 'Close' : 'Menu'}</button>
        </div>
        <nav id="menu" aria-label="Main" className={`${open ? 'grid' : 'hidden'} gap-1.5 px-4 pb-4 lg:mt-9 lg:grid lg:gap-3 lg:p-0`}>
          {(staff ? STAFF_NAV : MEMBER_NAV).map(([to, label]) => (
            <Link key={to} to={to} aria-current={active === to ? 'page' : undefined} className={`flex min-h-11 items-center justify-between rounded-xl px-3 ${active === to ? 'bg-white font-semibold text-navy' : 'hover:bg-white/10'}`}>
              {label}
              {!!badge[to] && <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-navy tabular-nums">{badge[to]}<span className="sr-only"> unread</span></span>}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden gap-3 pt-8 lg:grid">
          <p className="text-[19px] leading-snug font-bold">A little help.<br />A happy reunion.</p>
          <p className="text-[11px] text-gold">UM community • Kuala Lumpur</p>
          <img src="./um-logo.png" alt="Universiti Malaya" className="w-full rounded-lg bg-white p-2" />
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:p-8">
        <div className="mx-auto grid max-w-[1240px] gap-6">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs font-semibold text-muted">UNIVERSITI MALAYA&nbsp; /&nbsp; GOTCHA!</p>
            <Link to="/profile" className="rounded-xl bg-blue px-3 py-1.5 text-xs font-semibold text-navy">{initials} • {staff ? 'Campus staff' : me.full_name.split(' ')[0]}</Link>
          </div>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
