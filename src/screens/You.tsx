import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChevronRight,
  Cpu,
  Database,
  KeyRound,
  Link2,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ShellContext } from '../components/AppShell'
import { db, storageEstimate } from '../db/db'
import { demoLedger, demoProfile, demoSkills } from '../data/demo'

export default function You() {
  const { openCoach } = useOutletContext<ShellContext>()
  const [storage, setStorage] = useState('Browser')

  const count = useLiveQuery(() => db.games.count(), [], 0)
  const settingRows = useLiveQuery(() => db.settings.toArray(), [], [])
  const lichess = settingRows.find((row) => row.key === 'lichessUsername')
    ?.value as string | undefined
  const chesscom = settingRows.find((row) => row.key === 'chesscomUsername')
    ?.value as string | undefined
  const connected = [lichess ? 'Lichess' : null, chesscom ? 'Chess.com' : null]
    .filter(Boolean)
    .join(' · ')

  useEffect(() => {
    void storageEstimate().then(setStorage)
  }, [])

  const name = lichess || chesscom || demoProfile.name
  const games = count || demoProfile.games
  const isLive = (count ?? 0) > 0

  const settings = [
    {
      id: 'accounts',
      label: 'Connected accounts',
      sub: connected ? connected : 'Lichess · Chess.com',
      value: connected || 'Not connected',
      Icon: Link2,
      to: '/you/accounts',
    },
    {
      id: 'coach',
      label: 'Coach model',
      sub: 'OpenRouter key, stored on this device',
      value: 'Off',
      Icon: KeyRound,
    },
    {
      id: 'engine',
      label: 'Engine',
      sub: 'Stockfish WASM · local worker',
      value: 'Scan',
      Icon: Cpu,
    },
    {
      id: 'storage',
      label: 'Storage',
      sub: 'Games, analysis and drills stay here',
      value: storage,
      Icon: Database,
    },
  ]

  return (
    <div className="screen">
      <div className="profile">
        <div className="avatar" aria-hidden="true">
          {name.charAt(0).toUpperCase()}
        </div>
        <div className="grow">
          <div className="profile__name">{name}</div>
          <div className="profile__meta">
            <span>{games.toLocaleString()} games</span>
            <span className="game-row__dot" aria-hidden="true" />
            <span>{isLive ? 'Local library' : 'Preview profile'}</span>
          </div>
        </div>
        <span className="chip chip--plain">{isLive ? 'Local' : 'Preview'}</span>
      </div>

      {!isLive ? (
        <Link
          to="/you/accounts"
          className="btn btn--gold btn--block"
          style={{ marginTop: 18 }}
        >
          <Link2 size={15} aria-hidden="true" />
          Connect Lichess or Chess.com
        </Link>
      ) : null}

      <section className="section">
        <div className="section__head">
          <span className="label">Improvement ledger</span>
          <span className="section__meta">
            {isLive ? 'sample until analysis runs' : 'last 30 games'}
          </span>
        </div>
        <div className="ledger">
          {demoLedger.map((metric) => (
            <div className="ledger__cell" key={metric.label}>
              <div className="ledger__value">
                {metric.value}
                <span
                  className={`ledger__delta${metric.worse ? ' is-worse' : ''}`}
                >
                  {metric.delta}
                </span>
              </div>
              <div className="ledger__label">{metric.label}</div>
            </div>
          ))}
        </div>
        <p className="muted" style={{ marginTop: 9, fontSize: 11.5, lineHeight: 1.5 }}>
          Measured from your own games. Blunders and accuracy count all moves;
          conversion only counts positions you were winning.
        </p>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Skill matrix</span>
          <span className="section__meta">12 competencies</span>
        </div>
        <div className="skills">
          {demoSkills.map((skill) => (
            <div className="skill" key={skill.name}>
              <span className="skill__name">
                {skill.name}
                {skill.focus ? (
                  <span className="gold" style={{ marginLeft: 6, fontSize: 10 }}>
                    focus
                  </span>
                ) : null}
              </span>
              <span className="skill__value">{skill.level.toFixed(1)} / 5</span>
              <span className="skill__track">
                <span
                  className={`skill__fill${skill.focus ? ' skill__fill--gold' : ''}`}
                  style={{ width: `${(skill.level / 5) * 100}%` }}
                />
              </span>
            </div>
          ))}
        </div>
        <p className="muted" style={{ marginTop: 9, fontSize: 11.5, lineHeight: 1.5 }}>
          Ratings rise when a drill is solved without hints at roughly 80%
          success. They fall slowly, so one bad session is just one session.
        </p>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Settings</span>
          <span className="section__meta">device only</span>
        </div>
        <div className="settings">
          {settings.map(({ id, label, sub, value, Icon, to }) => {
            const inner = (
              <>
                <span className="setting__icon" aria-hidden="true">
                  <Icon size={15} strokeWidth={1.8} />
                </span>
                <span className="setting__body">
                  <span className="setting__label" style={{ display: 'block' }}>
                    {label}
                  </span>
                  <span className="setting__sub" style={{ display: 'block' }}>
                    {sub}
                  </span>
                </span>
                <span className="setting__value">{value}</span>
                <ChevronRight
                  className="setting__chev"
                  size={16}
                  aria-hidden="true"
                />
              </>
            )

            return to ? (
              <Link key={id} to={to} className="setting">
                {inner}
              </Link>
            ) : (
              <button
                key={id}
                className="setting"
                onClick={() => openCoach('Profile')}
              >
                {inner}
              </button>
            )
          })}
        </div>
      </section>

      <section className="section">
        <div className="ask">
          <div className="label" style={{ marginBottom: 6 }}>
            Coach
          </div>
          <h2 className="ask__q">A coach that shows its evidence.</h2>
          <p className="ask__sub">
            The coach reads your stored engine lines and names the move, the
            evaluation and the reason. Without a key it stays quiet rather than
            inventing advice.
          </p>
          <div className="ask__actions">
            <button
              className="btn btn--gold btn--sm"
              onClick={() => openCoach('Profile')}
            >
              <Sparkles size={14} aria-hidden="true" />
              Open coach
            </button>
          </div>
        </div>
      </section>

      <div className="banner" style={{ marginTop: 16 }}>
        <ShieldCheck className="banner__icon" size={15} aria-hidden="true" />
        <span>
          Private by default. No account, no telemetry, no upload. A public
          install keeps everything in this browser&apos;s storage.
        </span>
      </div>

      <div
        className="row"
        style={{ justifyContent: 'center', marginTop: 18, color: 'var(--muted)' }}
      >
        <UserRound size={13} aria-hidden="true" />
        <span className="mono" style={{ fontSize: 10.5 }}>
          Tempo · preview build · 0.0.1
        </span>
      </div>
    </div>
  )
}
