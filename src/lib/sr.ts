/** Minimal SM-2 spaced repetition scheduler. */

export interface CardLike {
  interval: number
  ease: number
  reps: number
  lapses: number
  due: number
}

/** Quality 0..5 (SM-2). 0-2 = fail, 3 = hard, 4 = good, 5 = easy. */
export function review(card: CardLike, quality: number, now = Date.now()): CardLike {
  const q = Math.max(0, Math.min(5, Math.round(quality)))
  let { interval, ease, reps, lapses } = card

  if (q < 3) {
    reps = 0
    lapses += 1
    interval = 1
  } else {
    if (reps === 0) interval = 1
    else if (reps === 1) interval = 6
    else interval = Math.round(interval * ease)
    reps += 1
    ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
  }

  const due = now + interval * 24 * 60 * 60 * 1000
  return { interval, ease, reps, lapses, due }
}

export function isDue(card: { due: number }, now = Date.now()): boolean {
  return card.due <= now
}

export function qualityFromResult(correct: boolean, fast: boolean): number {
  if (!correct) return 1
  return fast ? 5 : 4
}
