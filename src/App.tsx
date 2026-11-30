import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'

const Today = lazy(() => import('./screens/Today'))
const Games = lazy(() => import('./screens/Games'))
const Review = lazy(() => import('./screens/Review'))
const Train = lazy(() => import('./screens/Train'))
const Drill = lazy(() => import('./screens/Drill'))
const Openings = lazy(() => import('./screens/Openings'))
const You = lazy(() => import('./screens/You'))
const Accounts = lazy(() => import('./screens/Accounts'))
const Settings = lazy(() => import('./screens/Settings'))

function ScreenFallback() {
  return (
    <div className="screen" aria-busy="true">
      <div className="empty" style={{ border: 0, background: 'transparent' }}>
        <div className="empty__icon">
          <span className="spin" style={{ display: 'inline-block' }}>♟</span>
        </div>
        <div className="empty__title">Loading…</div>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route
          index
          element={
            <Suspense fallback={<ScreenFallback />}>
              <Today />
            </Suspense>
          }
        />
        <Route
          path="games"
          element={
            <Suspense fallback={<ScreenFallback />}>
              <Games />
            </Suspense>
          }
        />
        <Route
          path="games/:gameId"
          element={
            <Suspense fallback={<ScreenFallback />}>
              <Review />
            </Suspense>
          }
        />
        <Route
          path="train"
          element={
            <Suspense fallback={<ScreenFallback />}>
              <Train />
            </Suspense>
          }
        />
        <Route
          path="train/drill"
          element={
            <Suspense fallback={<ScreenFallback />}>
              <Drill />
            </Suspense>
          }
        />
        <Route
          path="openings"
          element={
            <Suspense fallback={<ScreenFallback />}>
              <Openings />
            </Suspense>
          }
        />
        <Route
          path="you"
          element={
            <Suspense fallback={<ScreenFallback />}>
              <You />
            </Suspense>
          }
        />
        <Route
          path="you/accounts"
          element={
            <Suspense fallback={<ScreenFallback />}>
              <Accounts />
            </Suspense>
          }
        />
        <Route
          path="you/settings"
          element={
            <Suspense fallback={<ScreenFallback />}>
              <Settings />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
