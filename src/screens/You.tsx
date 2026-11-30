import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChevronRight,
  Cpu,
  Database,
  KeyRound,
  Link2,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ShellContext } from '../components/AppShell'
import { db, deleteSetting, getSetting, setSetting, storageEstimate } from '../db/db'
import { computeLedger, computeSkills } from '../lib/metrics'
import { demoLedger, demoProfile, demoSkills } from '../data/demo'

export default function You() {
  const { openCoach } = useOutletContext<ShellContext>()
  const [storage, setStorage] = useState('Browser')
  const [coachKey, setCoachKey] = useState('')
  const [coachModel, setCoachModel] = useState('openai/gpt-4o-mini')
  const [coachSaving, setCoachSaving] = useState(false)
  const [coachNotice, setCoachNotice] = useState<string | null>(null)
  const [coachError, setCoachError] = useState<string | null>(null)

  const count = useLiveQuery(() => db.games.count(), [], 0)
  const settingRows = useLiveQuery(() => db.settings.toArray(), [], [])
  const gameRows = useLiveQuery(
    () => db.games.orderBy('playedAt').reverse().toArray(),
    [],
    [],
  )
  const analyses = useLiveQuery(() => db.analyses.toArray(), [], [])
  const moments = useLiveQuery(() => db.moments.toArray(), [], [])
  const cards = useLiveQuery(() => db.cards.toArray(), [], [])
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

  useEffect(() => {
    void (async () => {
      const [k, m] = await Promise.all([
        getSetting<string>('openrouterKey'),
        getSetting<string>('openrouterModel'),
      ])
      if (k) setCoachKey(k)
      if (m) setCoachModel(m)
    })()
  }, [])

  const ledger = useMemo(() => {
    const hasAnalyzed = (gameRows ?? []).some((game) =>
      (analyses ?? []).some((a) => a.gameId === game.id),
    )
    if (!hasAnalyzed) return null
    return computeLedger(gameRows ?? [], analyses ?? [])
  }, [gameRows, analyses])

  const skills = useMemo(() => {
    const hasData =
      (moments ?? []).length > 0 ||
      (cards ?? []).length > 0 ||
      (analyses ?? []).length > 0
    if (!hasData) return null
    return computeSkills(cards ?? [], moments ?? [], analyses ?? [])
  }, [cards, moments, analyses])

  const isSampleLedger = !ledger || ledger.length === 0
  const displayLedger = ledger && ledger.length ? ledger : demoLedger
  const isSampleSkills = !skills
  const displaySkills = skills ?? demoSkills

  const name = lichess || chesscom || demoProfile.name
  const games = count || demoProfile.games
  const isLive = (count ?? 0) > 0

  const hasCoachKey = coachKey.trim().length > 0

  const saveCoach = async () => {
    setCoachError(null)
    setCoachNotice(null)
    setCoachSaving(true)
    try {
      const trimmed = coachKey.trim()
      if (trimmed) {
        await setSetting('openrouterKey', trimmed)
        await setSetting('openrouterModel', coachModel)
        setCoachNotice('Coach key saved on this device.')
      } else {
        await deleteSetting('openrouterKey')
        await deleteSetting('openrouterModel')
        setCoachModel('openai/gpt-4o-mini')
        setCoachNotice('Coach disabled.')
      }
    } catch (caught) {
      setCoachError(caught instanceof Error ? caught.message : 'Could not save.')
    } finally {
      setCoachSaving(false)
    }
  }

  const clearCoach = async () => {
    setCoachKey('')
    setCoachModel('openai/gpt-4o-mini')
    await deleteSetting('openrouterKey')
    await deleteSetting('openrouterModel')
    setCoachNotice('Coach disabled.')
  }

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
      value: hasCoachKey ? 'On' : 'Off',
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
    {
      id: 'settings',
      label: 'Settings & backup',
      sub: 'Scan depth, haptics, export and import',
      value: 'Manage',
      Icon: SettingsIcon,
      to: '/you/settings',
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
            {isSampleLedger ? 'sample' : 'last 30 games'}
          </span>
        </div>
        <div className="ledger">
          {displayLedger.map((metric) => (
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
        {isSampleLedger ? (
          <p className="muted" style={{ marginTop: 9, fontSize: 11.5, lineHeight: 1.5 }}>
            Not enough analyzed games yet. Showing sample metrics until your scans finish.
          </p>
        ) : (
          <p className="muted" style={{ marginTop: 9, fontSize: 11.5, lineHeight: 1.5 }}>
            Measured from your own games. Blunders and accuracy count all moves;
            conversion only counts positions you were winning.
          </p>
        )}
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Skill matrix</span>
          <span className="section__meta">
            {isSampleSkills ? 'sample' : '12 competencies'}
          </span>
        </div>
        <div className="skills">
          {displaySkills.map((skill) => (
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
        {isSampleSkills ? (
          <p className="muted" style={{ marginTop: 9, fontSize: 11.5, lineHeight: 1.5 }}>
            Not enough drill or game data yet. Showing sample ratings until analysis and drills accumulate.
          </p>
        ) : (
          <p className="muted" style={{ marginTop: 9, fontSize: 11.5, lineHeight: 1.5 }}>
            Ratings rise when a drill is solved without hints at roughly 80%
            success. They fall slowly, so one bad session is just one session.
          </p>
        )}
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Coach</span>
          <span className="section__meta">OpenRouter</span>
        </div>
        <div className="card card--pad">
          {coachNotice ? (
            <div className="banner banner--good" role="status" style={{ marginBottom: 12 }}>
              <span>{coachNotice}</span>
            </div>
          ) : null}
          {coachError ? (
            <div className="banner banner--danger" role="alert" style={{ marginBottom: 12 }}>
              <span>{coachError}</span>
            </div>
          ) : null}
          <label className="caption" style={{ display: 'block', marginBottom: 6 }}>
            OpenRouter API key (stored on this device)
          </label>
          <input
            className="input"
            type="password"
            value={coachKey}
            onChange={(event) => setCoachKey(event.target.value)}
            placeholder="sk-or-..."
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="OpenRouter API key"
            style={{ marginBottom: 10 }}
          />
          <label className="caption" style={{ display: 'block', marginBottom: 6 }}>
            Model
          </label>
          <select
            className="input"
            value={coachModel}
            onChange={(event) => setCoachModel(event.target.value)}
            aria-label="Coach model"
            style={{ marginBottom: 12 }}
          >
            <option value="openai/gpt-4o-mini">openai/gpt-4o-mini</option>
            <option value="anthropic/claude-3.5-haiku">anthropic/claude-3.5-haiku</option>
            <option value="openai/gpt-4o">openai/gpt-4o</option>
            <option value="anthropic/claude-3.5-sonnet">anthropic/claude-3.5-sonnet</option>
          </select>
          <div className="row" style={{ gap: 8 }}>
            <button
              className="btn btn--gold grow"
              onClick={() => void saveCoach()}
              disabled={coachSaving}
            >
              {coachSaving ? 'Saving…' : 'Save'}
            </button>
            <button
              className="btn btn--ghost"
              onClick={() => void clearCoach()}
              disabled={!hasCoachKey}
            >
              Clear
            </button>
          </div>
          <p className="muted" style={{ marginTop: 10, fontSize: 11.5, lineHeight: 1.5 }}>
            Key is stored locally and sent only to OpenRouter. Never logged.
          </p>
        </div>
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
