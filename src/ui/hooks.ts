import { useEffect, useState, useSyncExternalStore } from 'react'
import { getVersion, subscribe } from '../services/store'

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')

/** Load data for a screen and load it again whenever the data changes. */
export function useData<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const version = useSyncExternalStore(subscribe, getVersion)
  const [state, setState] = useState<{ data?: T; error?: string }>({})
  useEffect(() => {
    let current = true
    load().then(
      (data) => current && setState({ data }),
      (e) => current && setState({ error: message(e) }),
    )
    return () => void (current = false)
  }, [version, ...deps])
  return state
}

/** Run something the user asked for, with a busy state and a readable error. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return { run, busy, error }
}
