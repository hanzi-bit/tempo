import { ArrowRight, LoaderCircle, Send, Sparkles, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { db, getSetting } from '../db/db'
import { OPERA_MOMENTS, OPERA_PGN } from '../data/demo'

interface CoachSheetProps {
  open: boolean
  topic: string
  onClose: () => void
  gameId?: string
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const contexts = ["Today's plan", 'This game', 'Profile', 'Training', 'Openings']

const SYSTEM_PROMPT = `You are Tempo's on-device chess coach. Be concise, evidence-based and specific.

Rules:
- Only use facts present in the provided context (game PGN, engine evals, moments). Never invent moves, evaluations, or game details.
- Reference concrete moves and engine evaluations when available.
- Ask the user to think before revealing answers; do not just hand over the solution.
- If the context is insufficient, say so and ask for what is missing.
- Keep replies under ~120 words unless asked for more.`

export default function CoachSheet({ open, topic, onClose, gameId }: CoachSheetProps) {
  const navigate = useNavigate()
  const [context, setContext] = useState(topic)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [key, setKey] = useState<string | undefined>(undefined)
  const [model, setModel] = useState('openai/gpt-4o-mini')
  const [loadingSettings, setLoadingSettings] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [gameContext, setGameContext] = useState('')
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )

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

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setLoadingSettings(true)
    void (async () => {
      const [k, m] = await Promise.all([
        getSetting<string>('openrouterKey'),
        getSetting<string>('openrouterModel'),
      ])
      setKey(k)
      setModel(m || 'openai/gpt-4o-mini')
      setLoadingSettings(false)
    })()
  }, [open])

  useEffect(() => {
    if (!open || !gameId) {
      setGameContext('')
      return
    }
    let cancelled = false
    void (async () => {
      try {
        if (gameId === 'opera') {
          setGameContext(
            `Game: Paul Morphy vs Duke of Brunswick/Count Isouard (Opera, 1858). ${OPERA_MOMENTS.length} teaching moments.\nPGN:\n${OPERA_PGN}`,
          )
          return
        }
        const game = await db.games.get(gameId)
        if (!game) {
          if (!cancelled) setGameContext('')
          return
        }
        const analysis = await db.analyses.get(gameId)
        const moments = await db.moments
          .where('gameId')
          .equals(gameId)
          .sortBy('ply')
        const parts: string[] = []
        parts.push(
          `Game: ${game.white} vs ${game.black} (${game.result}), opening ${game.opening ?? 'unknown'}, ${game.timeControl}.`,
        )
        if (analysis) {
          parts.push(
            `Accuracy white ${Math.round(analysis.accuracyWhite)}, black ${Math.round(analysis.accuracyBlack)}.`,
          )
        }
        if (moments.length) {
          parts.push(
            `Key moments: ${moments
              .map(
                (m) =>
                  `${m.playedMove} (best ${m.bestMove}, swing ${m.swing.toFixed(1)})`,
              )
              .join('; ')}.`,
          )
        }
        if (game.pgn) parts.push(`PGN:\n${game.pgn.slice(0, 4000)}`)
        if (!cancelled) setGameContext(parts.join('\n'))
      } catch {
        if (!cancelled) setGameContext('')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, gameId])

  if (!open) return null

  const hasKey = Boolean(key && key.trim().length > 0)

  const send = async (event?: FormEvent) => {
    event?.preventDefault()
    const text = input.trim()
    if (!text || sending) return
    if (!online) {
      setError('Offline — coach unavailable.')
      return
    }
    if (!hasKey) return
    setInput('')
    setError(null)
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: text }]
    setMessages(nextMessages)
    setSending(true)
    try {
      const system = `${SYSTEM_PROMPT}\n\nTopic: ${context}.\n\n${gameContext || 'No game context available.'}`
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'Tempo',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: system },
            ...nextMessages.map((m) => ({ role: m.role, content: m.content })),
          ],
        }),
      })
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Invalid OpenRouter key. Check You → Coach.')
        }
        if (response.status === 429) {
          throw new Error('Rate limited. Try again shortly.')
        }
        throw new Error(`Coach request failed (${response.status}).`)
      }
      const data = await response.json()
      const content =
        (data?.choices?.[0]?.message?.content as string | undefined) ?? ''
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: content.trim() || '(no response)' },
      ])
    } catch (caught) {
      const message =
        caught instanceof Error && caught.message
          ? caught.message
          : 'Network error — coach unavailable.'
      setError(message)
    } finally {
      setSending(false)
    }
  }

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
              {hasKey ? `${model}` : 'Not connected'}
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

          {!online ? (
            <div className="banner banner--danger" role="alert" style={{ marginTop: 12 }}>
              <span>Offline — coach unavailable.</span>
            </div>
          ) : null}

          {loadingSettings ? (
            <p className="muted" style={{ marginTop: 14 }}>
              Loading settings…
            </p>
          ) : !hasKey ? (
            <div className="coachmsg">
              <div className="coachmsg__mark" aria-hidden="true">
                <Sparkles size={14} />
              </div>
              <div className="coachmsg__text">
                Add an OpenRouter key in You → Coach to enable the coach.
              </div>
            </div>
          ) : (
            <>
              {messages.length === 0 ? (
                <div className="coachmsg">
                  <div className="coachmsg__mark" aria-hidden="true">
                    <Sparkles size={14} />
                  </div>
                  <div className="coachmsg__text">
                    Ask about your games. I only answer from engine evidence stored
                    on this device.
                  </div>
                </div>
              ) : null}
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {messages.map((m, i) => (
                  <div
                    key={i}
                    className={m.role === 'assistant' ? 'coachmsg' : undefined}
                    style={
                      m.role === 'user'
                        ? {
                            alignSelf: 'flex-end',
                            background: 'var(--surface-2, #eee)',
                            padding: '8px 10px',
                            borderRadius: 10,
                            maxWidth: '85%',
                          }
                        : undefined
                    }
                  >
                    {m.role === 'assistant' ? (
                      <>
                        <div className="coachmsg__mark" aria-hidden="true">
                          <Sparkles size={14} />
                        </div>
                        <div className="coachmsg__text">{m.content}</div>
                      </>
                    ) : (
                      <span>{m.content}</span>
                    )}
                  </div>
                ))}
                {sending ? (
                  <div className="coachmsg">
                    <div className="coachmsg__mark" aria-hidden="true">
                      <LoaderCircle size={14} className="spin" />
                    </div>
                    <div className="coachmsg__text">Thinking…</div>
                  </div>
                ) : null}
              </div>
            </>
          )}

          {error ? (
            <div className="banner banner--danger" role="alert" style={{ marginTop: 12 }}>
              <span>{error}</span>
            </div>
          ) : null}

          {!hasKey && !loadingSettings ? (
            <p className="footnote" style={{ marginTop: 14, textAlign: 'left' }}>
              The live coach answers only from engine evidence already stored on
              your device.
            </p>
          ) : null}
        </div>

        <div className="composer">
          {!hasKey && !loadingSettings ? (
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
          ) : (
            <>
              <input
                type="text"
                placeholder="Ask about your games…"
                aria-label="Message the coach"
                value={input}
                disabled={!hasKey || sending || !online}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    void send()
                  }
                }}
              />
              <button
                className="btn btn--gold btn--sm"
                onClick={() => void send()}
                disabled={!hasKey || sending || !input.trim() || !online}
                aria-label="Send"
              >
                {sending ? (
                  <LoaderCircle size={14} className="spin" />
                ) : (
                  <Send size={14} />
                )}
              </button>
            </>
          )}
        </div>
      </section>
    </>
  )
}