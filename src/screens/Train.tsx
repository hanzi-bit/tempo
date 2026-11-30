import {
  ArrowRight,
  BookOpen,
  Clock,
  Crosshair,
  Eye,
  Grid3x3,
  Lock,
  Radar,
  Sparkles,
  Swords,
  Target,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ShellContext } from '../components/AppShell'
import { demoFocus, demoSkills } from '../data/demo'

interface Mode {
  id: string
  title: string
  meta: string
  Icon: LucideIcon
  tag: string
  ready?: boolean
  to?: string
}

const modes: Mode[] = [
  {
    id: 'drill',
    title: 'Due cards',
    meta: 'Spaced repetition from your own games.',
    Icon: Target,
    tag: 'Ready',
    ready: true,
    to: '/train/drill',
  },
  {
    id: 'blunders',
    title: 'Your blunders',
    meta: 'Positions pulled from your own games.',
    Icon: TriangleAlert,
    tag: 'Needs games',
  },
  {
    id: 'predict',
    title: 'Guess the move',
    meta: 'Predict, then compare with the engine.',
    Icon: Radar,
    tag: 'Study',
    ready: true,
    to: '/games/opera',
  },
  {
    id: 'tactics',
    title: 'Forks & pins',
    meta: 'Recognition drills, not puzzle ratings.',
    Icon: Crosshair,
    tag: 'Needs games',
  },
  {
    id: 'visualize',
    title: 'Blind squares',
    meta: 'Hold the board in your head.',
    Icon: Eye,
    tag: 'Locked',
  },
  {
    id: 'endgame',
    title: 'Endgame craft',
    meta: 'Technique, not trivia.',
    Icon: Target,
    tag: 'Locked',
  },
]

export default function Train() {
  const { openCoach } = useOutletContext<ShellContext>()
  const [done, setDone] = useState<Set<string>>(new Set())

  const toggle = (id: string) =>
    setDone((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const progress = Math.round((done.size / 4) * 100)

  return (
    <div className="screen">
      <section className="session">
        <div className="label">Today’s session</div>
        <h1 className="session__title">Calculation under pressure</h1>
        <div className="session__meta">
          <Clock size={13} aria-hidden="true" />
          10 minutes
          <span className="game-row__dot" aria-hidden="true" />
          4 items
          <span className="game-row__dot" aria-hidden="true" />
          {progress}% done
        </div>
        <div className="session__actions">
          <Link to="/train/coordinates" className="btn btn--primary">
            Start session
          </Link>
          <button
            className="btn btn--ghost btn--sm"
            onClick={() => openCoach('Training')}
          >
            <Sparkles size={14} aria-hidden="true" />
            Why this?
          </button>
        </div>
        <div className="progress" aria-hidden="true">
          <div className="progress__fill" style={{ width: `${progress}%` }} />
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Session items</span>
          <span className="section__meta">4 of 4</span>
        </div>
        <div className="plan">
          {[
            {
              id: 'warmup',
              title: 'Coordinates warm-up',
              meta: '20 squares · 2 min',
              Icon: Grid3x3,
              to: '/train/coordinates',
            },
            {
              id: 'tactics',
              title: 'Forks & pins',
              meta: '5 puzzles · 3 min',
              Icon: Crosshair,
            },
            {
              id: 'blunders',
              title: 'Your blunders',
              meta: '3 positions · 4 min',
              Icon: TriangleAlert,
            },
            {
              id: 'predict',
              title: 'Guess the move',
              meta: 'Opera study · 2 min',
              Icon: Radar,
              to: '/games/opera',
            },
          ].map((item) => {
            const isDone = done.has(item.id)
            const Icon = item.Icon
            const content = (
              <>
                <span className="plan__icon" aria-hidden="true">
                  <Icon size={16} strokeWidth={1.8} />
                </span>
                <span className="plan__body">
                  <span className="plan__title">{item.title}</span>
                  <span className="plan__meta">{item.meta}</span>
                </span>
                <span className="plan__check" aria-hidden="true">
                  {isDone ? <CheckMark /> : null}
                </span>
              </>
            )
            return item.to ? (
              <Link
                key={item.id}
                to={item.to}
                className={`plan__item${isDone ? ' is-done' : ''}`}
              >
                {content}
              </Link>
            ) : (
              <button
                key={item.id}
                className={`plan__item${isDone ? ' is-done' : ''}`}
                onClick={() => toggle(item.id)}
                aria-pressed={isDone}
              >
                {content}
              </button>
            )
          })}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Drills</span>
          <span className="section__meta">teach the reason</span>
        </div>
        <div className="modes">
          {modes.map(({ id, title, meta, Icon, tag, ready, to }) => {
            const body = (
              <>
                <span className="mode__icon" aria-hidden="true">
                  <Icon size={19} strokeWidth={1.7} />
                </span>
                <span className="mode__title">{title}</span>
                <span className="mode__meta">{meta}</span>
                <span className="mode__tag">{tag}</span>
              </>
            )
            return to ? (
              <Link key={id} to={to} className="mode mode--ready">
                {body}
              </Link>
            ) : (
              <button
                key={id}
                className={`mode${ready ? ' mode--ready' : ''}`}
                disabled={!ready}
                title={ready ? undefined : 'Unlocks after games are analysed'}
              >
                {ready ? null : (
                  <Lock
                    size={11}
                    style={{ position: 'absolute', right: 11, bottom: 11 }}
                    aria-hidden="true"
                  />
                )}
                {body}
              </button>
            )
          })}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Skill focus</span>
          <span className="section__meta">~80% target</span>
        </div>
        <div className="train-focus">
          <div className="train-focus__top">
            <div>
              <div className="h3">{demoFocus.skill}</div>
              <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                Next difficulty rises after two clean sessions.
              </div>
            </div>
            <span className="chip chip--gold">Level 2.1</span>
          </div>
          <div className="skills" style={{ marginTop: 12, border: 0, padding: 0 }}>
            {demoSkills
              .filter((skill) => skill.focus)
              .map((skill) => (
                <div className="skill" key={skill.name}>
                  <span className="skill__name">{skill.name}</span>
                  <span className="skill__value">{skill.level.toFixed(1)} / 5</span>
                  <span className="skill__track">
                    <span
                      className="skill__fill skill__fill--gold"
                      style={{ width: `${(skill.level / 5) * 100}%` }}
                    />
                  </span>
                </div>
              ))}
          </div>
        </div>
      </section>

      <div className="banner" style={{ marginTop: 16 }}>
        <BookOpen className="banner__icon" size={15} aria-hidden="true" />
        <span>
          Drills unlock as analysis lands. Coordinates works now because it
          needs no games — it builds the board vision every other skill uses.
        </span>
      </div>

      <button
        className="btn btn--ghost btn--block"
        style={{ marginTop: 16 }}
        onClick={() => openCoach('Training')}
      >
        <Swords size={15} aria-hidden="true" />
        Ask the coach what to train
        <ArrowRight size={15} aria-hidden="true" />
      </button>
    </div>
  )
}

function CheckMark() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20 6 9 17l-5-5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
