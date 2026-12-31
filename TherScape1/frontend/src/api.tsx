// Calls to Flask, and how their errors are shown.

/** The same line as HELPLINE_NOTE in app/models/crisis.py (a test compares them). */
export const HELPLINE_NOTE =
  'If you need support right now: Tele-MANAS 14416 or 1-800-891-4416. In an emergency, call 112.'

export const UNREACHABLE = 'Cannot reach TheraScape. Check your connection and try again.'

/** POST to Flask. Returns null on success, otherwise what to tell the user. */
export async function post(url: string, body: object = {}): Promise<string | null> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await response.json()
    return data.success ? null : data.message || 'Something went wrong. Please try again.'
  } catch {
    // No connection, or an answer that is not JSON
    return UNREACHABLE
  }
}

// The note with each number as a call link that does not break across lines
function HelplineNote() {
  const parts = HELPLINE_NOTE.split(/(14416|1-800-891-4416|112)/)
  return (
    <p>
      {parts.map((part, i) => (i % 2 ? <a key={i} className="number" href={`tel:${part.replaceAll('-', '')}`}>{part}</a> : part))}
    </p>
  )
}

export function ErrorMessage({ message }: { message: string }) {
  return (
    <div className="error" role="alert">
      <p>{message}</p>
      <HelplineNote />
    </div>
  )
}
