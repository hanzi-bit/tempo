import { ChevronRight, Cpu, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { runner } from '../lib/analysis/runner'
import { useRunner } from '../lib/analysis/useRunner'

export default function EngineBar() {
  const state = useRunner()
  if (!state.running && !state.lastError) return null

  const percent = state.total
    ? Math.min(100, Math.round((state.ply / state.total) * 100))
    : 0

  return (
    <div className="enginebar" role="status" aria-live="polite">
      <span className="enginebar__icon" aria-hidden="true">
        <Cpu size={14} strokeWidth={1.8} />
      </span>
      <span className="enginebar__body">
        <span className="enginebar__title">
          {state.lastError
            ? 'Engine paused'
            : `Scanning ${state.gameLabel || 'your game'}`}
        </span>
        <span className="enginebar__meta">
          {state.lastError
            ? 'Open the game to retry.'
            : `${state.ply} of ${state.total} positions · depth 8`}
        </span>
        <span className="enginebar__track" aria-hidden="true">
          <span
            className="enginebar__fill"
            style={{ width: `${percent}%` }}
          />
        </span>
      </span>
      {state.running ? (
        <button
          className="iconbtn"
          style={{ width: 40, height: 40 }}
          onClick={() => runner.cancel()}
          aria-label="Stop analysis"
        >
          <X size={16} />
        </button>
      ) : null}
      {state.gameId ? (
        <Link
          to={`/games/${encodeURIComponent(state.gameId)}`}
          className="iconbtn"
          style={{ width: 40, height: 40 }}
          aria-label="Open the game being analysed"
        >
          <ChevronRight size={18} />
        </Link>
      ) : null}
    </div>
  )
}
