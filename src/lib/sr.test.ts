import { describe, expect, it } from 'vitest'
import { qualityFromResult, review } from './sr'

describe('sr', () => {
  it('first correct review schedules 1 day', () => {
    const now = 1_000_000
    const card = { interval: 0, ease: 2.5, reps: 0, lapses: 0, due: now }
    const next = review(card, 4, now)
    expect(next.interval).toBe(1)
    expect(next.reps).toBe(1)
    expect(next.due).toBe(now + 24 * 60 * 60 * 1000)
  })

  it('failure resets interval', () => {
    const now = 1_000_000
    const card = { interval: 6, ease: 2.5, reps: 3, lapses: 0, due: now }
    const next = review(card, 1, now)
    expect(next.interval).toBe(1)
    expect(next.reps).toBe(0)
    expect(next.lapses).toBe(1)
  })

  it('qualityFromResult maps correctly', () => {
    expect(qualityFromResult(false, true)).toBe(1)
    expect(qualityFromResult(true, true)).toBe(5)
    expect(qualityFromResult(true, false)).toBe(4)
  })
})
