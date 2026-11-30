import { describe, expect, it } from 'vitest'
import { classify, moveAccuracy, summariseAccuracy, winLoss } from './score'

describe('score', () => {
  it('winLoss is non-negative', () => {
    expect(winLoss(0, 0, 'w')).toBe(0)
    expect(winLoss(200, -200, 'w')).toBeGreaterThan(0)
  })

  it('moveAccuracy is 100 for no loss', () => {
    expect(moveAccuracy(0)).toBeCloseTo(100, 0)
  })

  it('moveAccuracy drops for blunders', () => {
    expect(moveAccuracy(30)).toBeLessThan(50)
  })

  it('classify thresholds', () => {
    expect(classify(0)).toBe('best')
    expect(classify(3)).toBe('good')
    expect(classify(7)).toBe('inaccuracy')
    expect(classify(12)).toBe('mistake')
    expect(classify(25)).toBe('blunder')
  })

  it('summariseAccuracy skips unknown', () => {
    const evals = new Int16Array([100, 32767, 50])
    const summary = summariseAccuracy(evals, ['w', 'b'])
    expect(summary.counted.white).toBe(0)
  })
})
