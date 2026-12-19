import type { Tables } from './schema'
import { buildSeed } from './seed'

/**
 * Local database in localStorage. Only the files in src/services may use it,
 * so it can be replaced by Supabase later without touching the screens.
 */
export type Db = { [T in keyof Tables]: Tables[T][] }

const KEY = 'gotcha-db-v1'
let db: Db
let version = 0
const listeners = new Set<() => void>()

function changed() {
  version++
  listeners.forEach((l) => l())
}

export async function initDb() {
  const saved = localStorage.getItem(KEY)
  if (saved) db = JSON.parse(saved)
  else {
    db = await buildSeed()
    localStorage.setItem(KEY, JSON.stringify(db))
  }
  // Keeps other open tabs up to date, so two users can be shown side by side.
  globalThis.addEventListener?.('storage', (e) => {
    if (e.key === KEY && e.newValue) {
      db = JSON.parse(e.newValue)
      changed()
    }
  })
}

export async function resetDb() {
  db = await buildSeed()
  localStorage.setItem(KEY, JSON.stringify(db))
  changed()
}

export const read = () => db

/** Change the database. If the change throws, nothing is saved. */
export function write<R>(change: (draft: Db) => R): R {
  const draft: Db = JSON.parse(localStorage.getItem(KEY)!)
  const result = change(draft)
  try {
    localStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    throw new Error('This browser is out of storage space. Use smaller or fewer photos.')
  }
  db = draft
  changed()
  return result
}

export function nextId(rows: object[]): number {
  return rows.reduce((max, row) => Math.max(max, Object.values(row)[0] as number), 0) + 1
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const getVersion = () => version
