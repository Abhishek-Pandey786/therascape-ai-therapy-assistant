// The little sprout beside the AI's replies. Drawn for this project; see ASSETS.md.
// Decoration only, so screen readers skip it.
export function Companion() {
  return (
    <svg className="companion" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 9c0-5 3-7 9-7 0 5-3 7-9 7z" fill="var(--mint)" />
      <path d="M16 9c0-3-2-5-6-5 0 3 2 5 6 5z" fill="var(--fern)" />
      <circle cx="16" cy="19.5" r="11" fill="var(--moss)" stroke="var(--fern)" strokeWidth="1.5" />
      <circle cx="12" cy="18" r="1.7" fill="var(--mist)" />
      <circle cx="20" cy="18" r="1.7" fill="var(--mist)" />
      <path d="M12.5 23q3.5 2.8 7 0" fill="none" stroke="var(--mist)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8.8" cy="21.8" r="1.5" fill="var(--amber)" opacity="0.75" />
      <circle cx="23.2" cy="21.8" r="1.5" fill="var(--amber)" opacity="0.75" />
    </svg>
  )
}
