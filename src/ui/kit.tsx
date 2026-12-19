import { useState, type ComponentProps, type ReactNode } from 'react'
import { Link } from 'react-router'

type Look = 'primary' | 'secondary' | 'danger'
const button = 'inline-flex min-h-11 items-center justify-center rounded-xl border px-5 py-2.5 text-center text-[15px] transition-colors disabled:opacity-45'
const looks: Record<Look, string> = {
  primary: 'border-navy bg-navy text-white hover:bg-navy-soft',
  secondary: 'border-line bg-white text-navy hover:bg-blue',
  danger: 'border-line bg-white text-red hover:bg-rose',
}

export function Button({ look = 'primary', className = '', ...rest }: ComponentProps<'button'> & { look?: Look }) {
  return <button type="button" className={`${button} ${looks[look]} ${className}`} {...rest} />
}

export function ButtonLink({ look = 'primary', className = '', ...rest }: ComponentProps<typeof Link> & { look?: Look }) {
  return <Link className={`${button} ${looks[look]} ${className}`} {...rest} />
}

/** Asks once more before doing something that cannot be undone. */
export function ConfirmButton({ label, question, yes, onConfirm, look = 'primary', disabled, className = '' }: {
  label: string; question: string; yes: string; onConfirm: () => void; look?: Look; disabled?: boolean; className?: string
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <Button look={look} disabled={disabled} className={className} onClick={() => setAsking(true)}>{label}</Button>
  return (
    <div role="alertdialog" aria-label={question} className="grid w-full gap-3 rounded-xl bg-blue p-4">
      <p className="font-semibold">{question}</p>
      <div className="flex flex-wrap gap-2">
        <Button look={look} autoFocus disabled={disabled} onClick={() => { setAsking(false); onConfirm() }}>{yes}</Button>
        <Button look="secondary" onClick={() => setAsking(false)}>Cancel</Button>
      </div>
    </div>
  )
}

export type Tone = 'mint' | 'rose' | 'blue' | 'gold' | 'plain'
const tones: Record<Tone, string> = {
  mint: 'bg-mint text-green', rose: 'bg-rose text-red', blue: 'bg-blue text-navy', gold: 'bg-gold text-navy', plain: 'bg-bg text-muted',
}

export function Pill({ tone = 'blue', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex w-fit items-center rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>
}

const chip = 'rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors'

export function Chip({ active, ...rest }: ComponentProps<'button'> & { active: boolean }) {
  return <button type="button" aria-pressed={active} className={`${chip} ${active ? 'bg-mint text-green' : 'bg-white text-navy hover:bg-blue'}`} {...rest} />
}

export function ChipSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (value: string) => void; options: { value: string | number; label: string }[]
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`${chip} max-w-52 ${value ? 'bg-mint text-green' : 'bg-white text-navy hover:bg-blue'}`}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

export function Card({ className = '', ...rest }: ComponentProps<'section'>) {
  return <section className={`rounded-xl border border-line bg-white p-4 sm:p-6 ${className}`} {...rest} />
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid content-start gap-1.5">
      <span className="text-xs font-semibold">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

const control = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm placeholder:text-muted min-h-11'
export const Input = ({ className = '', ...rest }: ComponentProps<'input'>) => <input className={`${control} ${className}`} {...rest} />
export const Select = ({ className = '', ...rest }: ComponentProps<'select'>) => <select className={`${control} ${className}`} {...rest} />
export const TextArea = ({ className = '', ...rest }: ComponentProps<'textarea'>) => <textarea rows={3} className={`${control} ${className}`} {...rest} />

export function PageHead({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="grid gap-2">
      <p className="text-xs font-semibold text-muted uppercase">{eyebrow}</p>
      <h1 className="font-display text-[26px] leading-tight font-bold text-balance sm:text-[32px]">{title}</h1>
      {children && <p className="max-w-3xl text-muted">{children}</p>}
    </header>
  )
}

export const CardTitle = ({ children }: { children: ReactNode }) => <h2 className="text-xl font-bold text-balance">{children}</h2>

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="text-[15px] break-words whitespace-pre-line">{children}</dd>
    </div>
  )
}

export function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Card className="grid gap-1 sm:p-5">
      <span className="font-display text-[28px] leading-tight font-bold tabular-nums">{value}</span>
      <span className="text-xs text-muted">{label}</span>
    </Card>
  )
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-xl bg-bg px-6 py-10 text-center">
      <p className="text-base font-semibold">{title}</p>
      {children && <p className="max-w-md text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorNote({ children }: { children?: string }) {
  return children ? <p role="alert" className="rounded-xl bg-rose px-4 py-3 text-red">{children}</p> : null
}

/** Shown while a screen loads, or when it cannot be opened. */
export function Pending({ error }: { error?: string }) {
  if (!error) return <p className="py-10 text-muted" role="status">Loading…</p>
  return <Empty title="This page could not be opened" action={<ButtonLink to="/">Back to Explore</ButtonLink>}>{error}</Empty>
}
