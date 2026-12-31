import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/nunito'
import { App } from './App'
import { CrashFallback } from './CrashFallback'
import './theme.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CrashFallback>
      <BrowserRouter basename="/app">
        <App />
      </BrowserRouter>
    </CrashFallback>
  </StrictMode>,
)
