import { Component, type ReactNode } from 'react'
import { HelpContent } from './Helplines'

/** If the app crashes while drawing, show the helplines instead of a blank page. */
export class CrashFallback extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false }

  static getDerivedStateFromError() {
    return { crashed: true }
  }

  render() {
    if (!this.state.crashed) return this.props.children
    return (
      <div className="fallback">
        <HelpContent />
      </div>
    )
  }
}
