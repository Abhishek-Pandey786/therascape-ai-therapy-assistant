import { useCallback, useEffect, useState } from 'react'

export type Session = { mode: 'none' | 'demo' | 'user'; name: string | null }

/** Who is using the app (null while loading), and a way to read it again. */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null)

  const refresh = useCallback(
    () =>
      fetch('/api/session')
        .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
        .catch((): Session => ({ mode: 'none', name: null }))
        .then(setSession),
    [],
  )

  useEffect(() => {
    refresh()
  }, [refresh])

  return [session, refresh] as const
}
