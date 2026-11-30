import { useCallback, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import BottomNav from './BottomNav'
import CoachSheet from './CoachSheet'
import EngineBar from './EngineBar'
import OfflineBanner from './OfflineBanner'
import TopBar from './TopBar'
import { useRunner } from '../lib/analysis/useRunner'

export interface ShellContext {
  openCoach: (topic?: string) => void
}

export default function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const engine = useRunner()
  const [coach, setCoach] = useState({ open: false, topic: 'Profile', gameId: undefined as string | undefined })

  const path = location.pathname
  const isReview = path.startsWith('/games/')
  const isDrill = path === '/train/coordinates'
  const focus = isReview || isDrill

  const openCoach = useCallback(
    (topic?: string) => {
      const fallback = path.startsWith('/games')
        ? 'This game'
        : path === '/'
          ? "Today's plan"
          : path.startsWith('/train')
            ? 'Training'
            : path === '/openings'
              ? 'Openings'
              : 'Profile'
      const gameMatch = path.match(/^\/games\/(.+)$/)
      const gameId = gameMatch ? decodeURIComponent(gameMatch[1]) : undefined
      setCoach({ open: true, topic: topic ?? fallback, gameId })
    },
    [path],
  )

  let title = 'Tempo'
  let sub = 'Local library'
  let back = false

  if (path === '/games') {
    title = 'Games'
    sub = 'Your library'
  } else if (isReview) {
    title = 'Review'
    sub = 'Game study'
    back = true
  } else if (path === '/train') {
    title = 'Train'
    sub = '10 min session'
  } else if (isDrill) {
    title = 'Coordinates'
    sub = 'Vision drill'
    back = true
  } else if (path === '/openings') {
    title = 'Openings'
    sub = 'Repertoire preview'
  } else if (path === '/you') {
    title = 'You'
    sub = 'Local profile'
  } else if (path === '/you/accounts') {
    title = 'Accounts'
    sub = 'Import & sync'
    back = true
  } else if (path === '/you/settings') {
    title = 'Settings'
    sub = 'Engine & data'
    back = true
  }

  const goBack = () => {
    if (isReview) navigate('/games')
    else if (isDrill) navigate('/train')
    else if (path === '/you/accounts') navigate('/you')
  else if (path === '/you/settings') navigate('/you')
    else navigate(-1)
  }

  return (
    <div className="app">
      <TopBar
        title={title}
        sub={sub}
        back={back}
        onBack={goBack}
        onCoach={() => openCoach()}
      />

      <OfflineBanner />

      <main
        className={`app-main${focus ? ' app-main--focus' : ''}${
          !focus && engine.running ? ' app-main--engine' : ''
        }`}
      >
        <Outlet context={{ openCoach } satisfies ShellContext} />
      </main>

      {!focus ? <EngineBar /> : null}
      {!focus ? <BottomNav /> : null}

      <CoachSheet
        open={coach.open}
        topic={coach.topic}
        gameId={coach.gameId}
        onClose={() => setCoach((current) => ({ ...current, open: false }))}
      />
    </div>
  )
}
