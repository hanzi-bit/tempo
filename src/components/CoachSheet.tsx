import { ArrowRight, Sparkles, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

interface CoachSheetProps {
  open: boolean
  topic: string
  onClose: () => void
}

const contexts = ["Today's plan", 'This game', 'Profile']

const responses: Record<string, ReactNode> = {
  "Today's plan": (
    <>
      Today is built around <strong>calculation under pressure</strong>. The three
      blunder positions are yours, not a generic set, and the fork/pin puzzles are
      picked because that is where the errors cluster.
    </>
  ),
  'This game': (
    <>
      The Opera study has three teaching moments. The first is{' '}
      <strong>12.O-O-O</strong>: the rook joins the attack before the combination
      starts. Ask yourself what the last undeveloped piece is doing in your own
      games.
    </>
  ),
  Profile: (
    <>
      Your ledger points at <strong>time pressure</strong>, not opening knowledge.
      Accuracy is improving, but conversion is down four points. That is a pacing
      problem worth fixing before adding repertoire.
    </>
  ),
  Training: (
    <>
      Start with <strong>coordinates</strong>: it is the only drill that works
      without analysed games, and board vision compounds into every other skill.
      The rest of the plan unlocks as games are analysed.
    </>
  ),
  Openings: (
    <>
      The Italian is healthy. The leak is at <strong>6.Bg5</strong>, where your
      score drops to 41%. Drill the resulting middlegame plans rather than more
      moves of theory.
    </>
  ),
}

export default function CoachSheet({ open, topic, onClose }: CoachSheetProps) {
  const navigate = useNavigate()
  const [context, setContext] = useState(topic)

  useEffect(() => {
    if (open) setContext(topic)
  }, [open, topic])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  const content = responses[context] ?? responses.Profile

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Coach"
      >
        <div className="sheet__grab" aria-hidden="true" />
        <div className="sheet__head">
          <div>
            <div className="sheet__title">Coach</div>
            <div className="label" style={{ marginTop: 3 }}>
              Preview · not connected
            </div>
          </div>
          <button className="iconbtn" onClick={onClose} aria-label="Close coach">
            <X size={20} />
          </button>
        </div>

        <div className="sheet__body">
          <div className="ctx" role="tablist" aria-label="Coach context">
            {contexts.map((item) => (
              <button
                key={item}
                role="tab"
                aria-selected={context === item}
                className={`ctx__pill${context === item ? ' is-on' : ''}`}
                onClick={() => setContext(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="coachmsg">
            <div className="coachmsg__mark" aria-hidden="true">
              <Sparkles size={14} />
            </div>
            <div className="coachmsg__text">{content}</div>
          </div>

          <p className="footnote" style={{ marginTop: 14, textAlign: 'left' }}>
            This is a sample response. The live coach answers only from engine
            evidence already stored on your device.
          </p>
        </div>

        <div className="composer">
          <input
            type="text"
            placeholder="Ask about your games…"
            aria-label="Message the coach"
            disabled
          />
          <button
            className="btn btn--gold btn--sm"
            onClick={() => {
              onClose()
              navigate('/you')
            }}
          >
            Add key
            <ArrowRight size={14} />
          </button>
        </div>
      </section>
    </>
  )
}
