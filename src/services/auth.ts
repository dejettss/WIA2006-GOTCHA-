import { nextId, read, write } from '../data/db'
import type { User } from '../data/schema'
import { DEMO_PASSWORD } from '../data/seed'
import { hashPassword } from './password'

/** The signed-in user without the password. */
export type Me = Omit<User, 'password_hash'>

const SESSION = 'gotcha-user'

// "Remember me" keeps the session after the browser closes. Otherwise each tab has its own user.
const sessionId = () => Number(sessionStorage.getItem(SESSION) ?? localStorage.getItem(SESSION))

const withoutPassword = ({ password_hash: _, ...user }: User): Me => user

export function currentUser(): Me | null {
  const user = read().USER.find((u) => u.user_id === sessionId())
  return user ? withoutPassword(user) : null
}

export function requireUser(): Me {
  const user = currentUser()
  if (!user) throw new Error('Please log in first.')
  return user
}

export function requireStaff(): Me {
  const user = requireUser()
  if (user.user_role !== 'STAFF') throw new Error('Only campus staff can do this.')
  return user
}

const isUniversityEmail = (email: string) => /^[^\s@]+@(siswa\.)?um\.edu\.my$/.test(email)

export async function logIn(email: string, password: string, remember: boolean) {
  const hash = await hashPassword(password)
  const user = read().USER.find((u) => u.email === email.trim().toLowerCase())
  if (!user || user.password_hash !== hash) throw new Error('The email or password is not correct.')
  sessionStorage.setItem(SESSION, String(user.user_id))
  if (remember) localStorage.setItem(SESSION, String(user.user_id))
  else localStorage.removeItem(SESSION)
}

/** One-click accounts for showing the prototype. They exist only in the sample data. */
export const DEMO_ACCOUNTS = [
  { email: 'sutrisno@siswa.um.edu.my', label: 'Sutrisno, lost a wallet' },
  { email: 'suparto@siswa.um.edu.my', label: 'Suparto, found a wallet' },
  { email: 'office@um.edu.my', label: 'FCSIT office staff' },
]
export const demoLogIn = (email: string) => logIn(email, DEMO_PASSWORD, false)

export async function register(full_name: string, email: string, password: string) {
  const name = full_name.trim()
  const mail = email.trim().toLowerCase()
  if (!name) throw new Error('Enter your full name.')
  if (!isUniversityEmail(mail)) throw new Error('Use your university email, for example you@siswa.um.edu.my.')
  if (password.length < 8) throw new Error('The password needs at least 8 characters.')
  const password_hash = await hashPassword(password)
  write((db) => {
    if (db.USER.some((u) => u.email === mail)) throw new Error('This email already has an account. Log in instead.')
    db.USER.push({
      user_id: nextId(db.USER), full_name: name, email: mail, password_hash, faculty_dept: '', user_role: 'MEMBER', contact_pref: 'IN_APP',
      notify_matches: true, notify_claims: true, notify_messages: true, created_at: new Date().toISOString(),
    })
  })
  await logIn(mail, password, false)
}

/** Prototype only: there is no email service yet, so the new password is set straight away. */
export async function resetPassword(email: string, password: string) {
  if (password.length < 8) throw new Error('The password needs at least 8 characters.')
  const password_hash = await hashPassword(password)
  write((db) => {
    const user = db.USER.find((u) => u.email === email.trim().toLowerCase())
    if (!user) throw new Error('There is no account with this email.')
    user.password_hash = password_hash
  })
}

export function logOut() {
  sessionStorage.removeItem(SESSION)
  localStorage.removeItem(SESSION)
}

export type ProfileChanges = Pick<User, 'full_name' | 'faculty_dept' | 'contact_pref' | 'notify_matches' | 'notify_claims' | 'notify_messages'>

export async function updateProfile(changes: ProfileChanges) {
  const me = requireUser()
  if (!changes.full_name.trim()) throw new Error('Enter your full name.')
  write((db) => {
    Object.assign(db.USER.find((u) => u.user_id === me.user_id)!, changes, { full_name: changes.full_name.trim() })
  })
}
