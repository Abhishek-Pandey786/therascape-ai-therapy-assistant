// Drawn for this project; see ASSETS.md
import type { ReactNode } from 'react'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export const ChatIcon = () => (
  <Icon><path d="M4 5h16v11H10l-5 4v-4H4z" /><path d="M8 9h8M8 12h5" /></Icon>
)
export const MoodIcon = () => (
  <Icon><path d="M4 4v16h16" /><path d="M7 15l4-5 3 3 5-6" /></Icon>
)
export const CalmIcon = () => (
  <Icon><path d="M12 3l5 7h-3l4 6H6l4-6H7z" /><path d="M12 16v5" /></Icon>
)
export const HelpIcon = () => (
  <Icon><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.5" />
    <path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9" /></Icon>
)
export const PauseIcon = () => <Icon><path d="M9 6v12M15 6v12" /></Icon>
export const PlayIcon = () => <Icon><path d="M8 5l11 7-11 7z" /></Icon>
export const MicIcon = () => (
  <Icon><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></Icon>
)
export const SoundIcon = () => (
  <Icon><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" /></Icon>
)
export const SoundOffIcon = () => (
  <Icon><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M17 9.5l5 5M22 9.5l-5 5" /></Icon>
)
export const SendIcon = () => <Icon><path d="M4 12l16-8-6 16-3-6z" /><path d="M11 14l9-10" /></Icon>
