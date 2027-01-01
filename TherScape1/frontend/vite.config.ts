import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { noLoadHelplines } from './src/noLoadHelplines'

// Flask serves the build at / and the API from the same origin. In
// development Vite passes API calls on, so there is no CORS in either case.
const FLASK = 'http://127.0.0.1:5000'
const FLASK_PATHS = [
  '/api', '/chat', '/get_mood_data', '/get_conversation_history',
  '/check_previous_conversation', '/clear_conversation',
]

export default defineConfig({
  plugins: [react(), noLoadHelplines()],
  server: {
    proxy: Object.fromEntries(FLASK_PATHS.map((path) => [path, {
      target: FLASK,
      // /chat is also the chat screen: only its API calls go to Flask
      bypass: (request) => (request.method === 'GET' && request.url === '/chat' ? '/index.html' : undefined),
    }])),
  },
  test: {
    environment: 'jsdom',
    css: true, // theme.test.ts reads the stylesheet
  },
})
