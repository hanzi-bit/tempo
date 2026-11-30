import { BookOpen, ChevronDown, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { ShellContext } from '../components/AppShell'
import { demoOpenings } from '../data/demo'

type Side = 'all' | 'white' | 'black'

export default function Openings() {
  const { openCoach } = useOutletContext<ShellContext>()
  const [side, setSide] = useState<Side>('all')
  const [open, setOpen] = useState<string | null>('Italian Game')

  const list = demoOpenings.filter((item) => side === 'all' || item.side === side)

  return (
    <div className="screen">
      <section className="card card--pad">
        <div className="spread">
          <div>
            <div className="label">Repertoire</div>
            <div className="h2" style={{ marginTop: 4 }}>
              Where the score leaks
            </div>
          </div>
          <div className="game-row__accuracy">
            61<span className="muted" style={{ fontSize: 10 }}>%</span>
          </div>
        </div>
        <p className="muted" style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.55 }}>
          Score is measured against your own baseline in the same time control,
          so a good opening on a bad day does not look like progress. Small
          samples are labelled, not averaged away.
        </p>
      </section>

      <div className="toolbar" style={{ marginTop: 18 }} role="group" aria-label="Opening side">
        <div className="segmented">
          {(['all', 'white', 'black'] as const).map((value) => (
            <button
              key={value}
              className={`segment${side === value ? ' is-on' : ''}`}
              onClick={() => setSide(value)}
              aria-pressed={side === value}
            >
              {value === 'all' ? 'All' : value === 'white' ? 'White' : 'Black'}
            </button>
          ))}
        </div>
        <span className="chip chip--plain">{list.length} lines</span>
      </div>

      <div className="stack">
        {list.map((item) => {
          const isOpen = open === item.name
          const delta = item.score - item.baseline
          return (
            <div className="opening" key={item.name}>
              <button
                className="opening__head"
                style={{ width: '100%', textAlign: 'left' }}
                onClick={() => setOpen(isOpen ? null : item.name)}
                aria-expanded={isOpen}
              >
                <span>
                  <span className="opening__name">{item.name}</span>
                  <span className="opening__meta" style={{ display: 'block' }}>
                    {item.side === 'white' ? 'As White' : 'As Black'} ·{' '}
                    {item.games} games
                  </span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="opening__score">
                    {item.score}
                    <span>%</span>
                  </span>
                  <ChevronDown
                    size={16}
                    className="setting__chev"
                    style={{
                      transform: isOpen ? 'rotate(180deg)' : undefined,
                      transition: 'transform 160ms ease',
                    }}
                    aria-hidden="true"
                  />
                </span>
              </button>

              <div className="meter" aria-hidden="true">
                <div
                  className="meter__fill"
                  style={{
                    width: `${item.score}%`,
                    background: delta < -3 ? 'var(--danger)' : 'var(--sage)',
                  }}
                />
              </div>

              {isOpen ? (
                <div style={{ marginTop: 12 }}>
                  <div className="opening__foot" style={{ marginTop: 0 }}>
                    <span className="opening__leak">{item.leak}</span>
                    <span
                      className="mono"
                      style={{
                        color: delta < -3 ? 'var(--danger)' : 'var(--success)',
                        flex: 'none',
                      }}
                    >
                      {delta > 0 ? '+' : ''}
                      {delta} vs base
                    </span>
                  </div>
                  <div className="opening__foot">
                    <span className="chip chip--plain">
                      {item.games < 15 ? 'Small sample' : 'Enough games'}
                    </span>
                    <button
                      className="btn btn--ghost btn--sm"
                      onClick={() => openCoach('Openings')}
                    >
                      <Sparkles size={13} aria-hidden="true" />
                      What to drill
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>

      <div className="banner" style={{ marginTop: 16 }}>
        <BookOpen className="banner__icon" size={15} aria-hidden="true" />
        <span>
          Lines are grouped from your real games, not a fixed course. The drill
          targets the first move where your results drop, then the plan behind
          it — usually the middlegame, not more theory.
        </span>
      </div>

      <p className="footnote">
        Preview data. Openings fill in from Lichess and Chess.com once sync is
        connected.
      </p>
    </div>
  )
}
