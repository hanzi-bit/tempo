import { ChevronLeft, Sparkles } from 'lucide-react'

interface TopBarProps {
  title: string
  sub?: string
  back?: boolean
  onBack?: () => void
  coach?: boolean
  onCoach?: () => void
}

export default function TopBar({
  title,
  sub,
  back = false,
  onBack,
  coach = true,
  onCoach,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar__inner">
        {back ? (
          <button className="iconbtn" onClick={onBack} aria-label="Go back">
            <ChevronLeft size={22} />
          </button>
        ) : null}

        <div className="topbar__titles">
          <div className="topbar__title">{title}</div>
          {sub ? <div className="topbar__sub">{sub}</div> : null}
        </div>

        <div className="topbar__actions">
          {coach ? (
            <button
              className="iconbtn iconbtn--gold"
              onClick={onCoach}
              aria-label="Ask the coach"
            >
              <Sparkles size={20} />
            </button>
          ) : null}
          <div aria-hidden="true" style={{ width: 4 }} />
        </div>
      </div>
    </header>
  )
}
