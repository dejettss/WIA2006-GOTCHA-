import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { currentUser, DEMO_ACCOUNTS, demoLogIn, logIn, logOut, register, resetPassword, updateProfile, type Me, type ProfileChanges } from '../services/auth'
import { resetDb } from '../services/store'
import { useAction } from '../ui/hooks'
import { Button, ButtonLink, Card, CardTitle, ConfirmButton, ErrorNote, Field, Input, PageHead, Pill, Select } from '../ui/kit'

function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] bg-white lg:grid-cols-[minmax(0,11fr)_minmax(0,13fr)] lg:grid-rows-1">
      <section className="on-navy grid content-start gap-4 bg-navy p-6 text-white lg:gap-7 lg:p-16">
        <p className="font-display text-4xl leading-tight font-bold lg:text-[52px]">gotcha!</p>
        <p className="text-xs font-semibold text-gold">LOST &amp; FOUND AT UNIVERSITI MALAYA</p>
        <div className="hidden gap-7 pt-10 lg:grid">
          <p className="font-display text-[44px] leading-[1.35] font-bold">Lost things.<br />Found connections.</p>
          <p className="max-w-[500px] text-[17px]">A campus that looks out for each other. Report, discover, and reunite with the things that matter.</p>
          <div className="grid h-[250px] max-w-[500px] place-items-center rounded-xl bg-blue"><img src="./item-bag.svg" alt="" className="size-[240px]" /></div>
          <p className="font-medium text-gold">Report → Match → Verify → Reunite</p>
        </div>
      </section>
      <main className="grid w-full max-w-[780px] content-start gap-5 p-6 lg:p-20">
        <p className="text-xs font-semibold text-navy">UNIVERSITI MALAYA</p>
        <div className="grid gap-2">
          <h1 className="font-display text-[26px] leading-tight font-bold sm:text-[32px]">{title}</h1>
          <p className="text-muted">{subtitle}</p>
        </div>
        {children}
        <p className="text-xs text-muted">Student project concept • Not an official UM service</p>
      </main>
    </div>
  )
}

const home = () => (currentUser()?.user_role === 'STAFF' ? '/staff' : '/')
const text = (form: FormData, name: string) => String(form.get(name) ?? '')

function useForm(action: (form: FormData) => Promise<unknown>) {
  const state = useAction()
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    state.run(() => action(form))
  }
  return { ...state, onSubmit }
}

export function Login() {
  const navigate = useNavigate()
  const [note, setNote] = useState('')
  const { onSubmit, run, busy, error } = useForm(async (f) => {
    await logIn(text(f, 'email'), text(f, 'password'), f.has('remember'))
    navigate(home())
  })
  return (
    <AuthLayout title="Welcome back." subtitle="Your next reunion starts here.">
      <form onSubmit={onSubmit} className="grid gap-5">
        <Field label="University email"><Input name="email" type="email" required autoComplete="username" placeholder="you@siswa.um.edu.my" className="min-h-13" /></Field>
        <Field label="Password"><Input name="password" type="password" required autoComplete="current-password" placeholder="Enter your password" className="min-h-13" /></Field>
        <div className="flex flex-wrap justify-between gap-3 text-muted">
          <label className="flex items-center gap-2"><input type="checkbox" name="remember" className="size-4 accent-navy" />Remember me</label>
          <Link to="/forgot-password" className="underline-offset-2 hover:underline">Forgot password?</Link>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" disabled={busy}>Log in</Button>
        <ButtonLink look="secondary" to="/register">New here? Create an account</ButtonLink>
      </form>
      <section className="grid gap-3 rounded-xl bg-blue p-4">
        <h2 className="font-semibold">Try the demo</h2>
        <p className="text-xs text-muted">Sample people and items. Open a second tab to use another account at the same time.</p>
        <div className="flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((a) => (
            <Button key={a.email} look="secondary" disabled={busy} onClick={() => run(async () => { await demoLogIn(a.email); navigate(home()) })}>{a.label}</Button>
          ))}
        </div>
        <ConfirmButton look="danger" className="w-fit" label="Reset sample data" question="Delete everything added in this browser and start again?" yes="Yes, reset" disabled={busy} onConfirm={() => run(async () => { await resetDb(); setNote('Sample data is back to the start.') })} />
        <p role="status" className="text-xs text-green empty:hidden">{note}</p>
      </section>
    </AuthLayout>
  )
}

export function Register() {
  const navigate = useNavigate()
  const { onSubmit, busy, error } = useForm(async (f) => {
    await register(text(f, 'name'), text(f, 'email'), text(f, 'password'))
    navigate('/')
  })
  return (
    <AuthLayout title="Join your campus community." subtitle="Create your Gotcha! account to get started.">
      <form onSubmit={onSubmit} className="grid gap-5">
        <Field label="Full name"><Input name="name" required autoComplete="name" placeholder="Enter your name" className="min-h-13" /></Field>
        <Field label="University email"><Input name="email" type="email" required autoComplete="username" placeholder="you@siswa.um.edu.my" className="min-h-13" /></Field>
        <Field label="Password" hint="At least 8 characters. Use one you do not use anywhere else."><Input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Create a password" className="min-h-13" /></Field>
        <label className="flex items-start gap-2 text-muted"><input type="checkbox" required className="mt-0.5 size-4 shrink-0 accent-navy" />I understand this is a student prototype and my data stays in this browser.</label>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" disabled={busy}>Create account</Button>
        <ButtonLink look="secondary" to="/login">Already registered? Log in</ButtonLink>
      </form>
    </AuthLayout>
  )
}

export function ForgotPassword() {
  const [done, setDone] = useState(false)
  const { onSubmit, busy, error } = useForm(async (f) => {
    await resetPassword(text(f, 'email'), text(f, 'password'))
    setDone(true)
  })
  return (
    <AuthLayout title="Set a new password." subtitle="The prototype has no email service yet, so you can set it here directly.">
      {done ? (
        <>
          <p role="status" className="rounded-xl bg-mint px-4 py-3 text-green">Your password was changed. You can log in now.</p>
          <ButtonLink to="/login">Log in</ButtonLink>
        </>
      ) : (
        <form onSubmit={onSubmit} className="grid gap-5">
          <Field label="University email"><Input name="email" type="email" required autoComplete="username" placeholder="you@siswa.um.edu.my" className="min-h-13" /></Field>
          <Field label="New password" hint="At least 8 characters."><Input name="password" type="password" required minLength={8} autoComplete="new-password" className="min-h-13" /></Field>
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" disabled={busy}>Change password</Button>
          <ButtonLink look="secondary" to="/login">Back to log in</ButtonLink>
        </form>
      )}
    </AuthLayout>
  )
}

const NOTIFY = [['notify_matches', 'Possible item matches'], ['notify_claims', 'Claim status updates'], ['notify_messages', 'New messages']] as const

export function Profile() {
  const navigate = useNavigate()
  const me = currentUser() as Me
  const [form, setForm] = useState<ProfileChanges>(() => {
    const { full_name, faculty_dept, contact_pref, notify_matches, notify_claims, notify_messages } = me
    return { full_name, faculty_dept, contact_pref, notify_matches, notify_claims, notify_messages }
  })
  const [saved, setSaved] = useState(false)
  const { run, busy, error } = useAction()
  const set = (change: Partial<ProfileChanges>) => {
    setSaved(false)
    setForm({ ...form, ...change })
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    run(async () => {
      await updateProfile(form)
      setSaved(true)
    })
  }
  return (
    <>
      <PageHead eyebrow="Your Gotcha! account" title={`Hello, ${me.full_name.split(' ')[0]}.`}>Manage your profile and how you hear from us.</PageHead>
      <form onSubmit={save} className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="grid gap-5">
          <Pill>{me.user_role === 'STAFF' ? 'Campus staff' : 'UM community'}</Pill>
          <Field label="Full name"><Input required autoComplete="name" value={form.full_name} onChange={(e) => set({ full_name: e.target.value })} /></Field>
          <Field label="University email" hint="Your email is your login and cannot be changed."><Input disabled value={me.email} className="bg-bg text-muted" /></Field>
          <Field label="Faculty / department"><Input value={form.faculty_dept} placeholder="e.g. Faculty of Computer Science & Information Technology" onChange={(e) => set({ faculty_dept: e.target.value })} /></Field>
          <Field label="Contact preference" hint={form.contact_pref === 'EMAIL' ? 'Email is not connected yet. Updates still appear in the app.' : undefined}>
            <Select value={form.contact_pref} onChange={(e) => set({ contact_pref: e.target.value as Me['contact_pref'] })}>
              <option value="IN_APP">In-app messages only</option>
              <option value="EMAIL">In-app and email</option>
            </Select>
          </Field>
        </Card>
        <Card className="grid gap-5">
          <CardTitle>Notifications</CardTitle>
          <fieldset className="grid gap-3">
            <legend className="sr-only">Tell me about</legend>
            {NOTIFY.map(([key, label]) => (
              <label key={key} className="flex items-center gap-2.5"><input type="checkbox" checked={form[key]} onChange={(e) => set({ [key]: e.target.checked })} className="size-4 accent-navy" />{label}</label>
            ))}
          </fieldset>
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" disabled={busy}>Save profile</Button>
          <p role="status" className="text-green empty:hidden">{saved && 'Your profile was saved.'}</p>
          <hr className="border-line" />
          {me.user_role === 'STAFF' && <ButtonLink look="secondary" to="/staff">Open staff dashboard</ButtonLink>}
          <Button look="secondary" onClick={() => { logOut(); navigate('/login') }}>Sign out</Button>
        </Card>
      </form>
    </>
  )
}
