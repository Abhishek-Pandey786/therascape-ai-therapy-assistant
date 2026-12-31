import { useEffect, useState } from 'react'

export type Session = { mode: 'none' | 'demo' | 'user'; name: string | null }

/** Who is using the app; null while loading. */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    fetch('/api/session')
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then(setSession)
      .catch(() => setSession({ mode: 'none', name: null }))
  }, [])

  return session
}
