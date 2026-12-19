import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

// "Watch AI do your job" prototype lives at /watch and /watch/:job, apart from the main app
const WatchPage = lazy(() => import('./watch/WatchPage.jsx'))
const isWatch = /^\/watch(\/|$)/.test(window.location.pathname)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      {isWatch ? <Suspense fallback={null}><WatchPage /></Suspense> : <App />}
    </ErrorBoundary>
  </StrictMode>,
)
