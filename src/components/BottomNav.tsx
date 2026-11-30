import { BookOpen, Swords, SunMedium, Target, UserRound } from 'lucide-react'
import { NavLink } from 'react-router-dom'

const items = [
  { to: '/', label: 'Today', Icon: SunMedium, end: true },
  { to: '/games', label: 'Games', Icon: Swords, end: false },
  { to: '/train', label: 'Train', Icon: Target, end: false },
  { to: '/openings', label: 'Openings', Icon: BookOpen, end: false },
  { to: '/you', label: 'You', Icon: UserRound, end: false },
]

export default function BottomNav() {
  return (
    <nav className="bottomnav" aria-label="Primary">
      <div className="bottomnav__inner">
        {items.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `bottomnav__item${isActive ? ' is-active' : ''}`
            }
          >
            <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
            <span className="bottomnav__label">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
