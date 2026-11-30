import { winPercent } from '../eval'
export { winPercent } from '../eval'

export type MoveQuality =
  | 'best'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'

/** Win-probability points lost by a move, from the mover's point of view. */
export function winLoss(cpBefore: number, cpAfter: number, mover: 'w' | 'b'): number {
  const sign = mover === 'w' ? 1 : -1
  const before = winPercent(cpBefore * sign)
  const after = winPercent(cpAfter * sign)
  return Math.max(0, before - after)
}

/**
 * Single-move accuracy, adapted from the Lichess formula. A move that loses
 * half a win-probability point is essentially perfect; a blunder drops fast.
 */
export function moveAccuracy(loss: number): number {
  const value = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669
  return Math.max(0, Math.min(100, value))
}

export function classify(loss: number): MoveQuality {
  if (loss >= 20) return 'blunder'
  if (loss >= 10) return 'mistake'
  if (loss >= 5) return 'inaccuracy'
  if (loss < 2) return 'best'
  return 'good'
}

export function qualityLabel(quality: MoveQuality): string {
  switch (quality) {
    case 'best':
      return 'Best'
    case 'good':
      return 'Good'
    case 'inaccuracy':
      return 'Inaccuracy'
    case 'mistake':
      return 'Mistake'
    case 'blunder':
      return 'Blunder'
  }
}

/** Mate scores are stored as ±10_000 centipawns so the graph keeps its shape. */
export const MATE_CP = 10_000

/** Sentinel used while a position has not been evaluated yet. */
export const UNKNOWN_CP = 32_767

export function terminalCp(fen: string): number | null {
  const parts = fen.split(' ')
  if (!parts.length) return null
  // Full terminal detection needs a board; callers use chess.js and only reach
  // here for known mates, so read the side to move for the sign.
  return parts[1] === 'w' ? -MATE_CP : MATE_CP
}

export interface AccuracySummary {
  white: number
  black: number
  counted: { white: number; black: number }
}

/**
 * Average of per-move accuracy. Positions with no evaluation yet are skipped,
 * so a partially scanned game still shows a meaningful number.
 */
export function summariseAccuracy(
  evals: Int16Array | null,
  moves: Array<'w' | 'b'>,
): AccuracySummary {
  let wSum = 0
  let bSum = 0
  let wCount = 0
  let bCount = 0
  if (evals) {
    for (let i = 0; i < moves.length; i += 1) {
      const before = evals[i]
      const after = evals[i + 1]
      if (before === UNKNOWN_CP || after === UNKNOWN_CP) continue
      const loss = winLoss(before, after, moves[i])
      const value = moveAccuracy(loss)
      if (moves[i] === 'w') {
        wSum += value
        wCount += 1
      } else {
        bSum += value
        bCount += 1
      }
    }
  }
  return {
    white: wCount ? Math.round((wSum / wCount) * 10) / 10 : 0,
    black: bCount ? Math.round((bSum / bCount) * 10) / 10 : 0,
    counted: { white: wCount, black: bCount },
  }
}

/** Index of the first non-zero evaluation, or -1 when nothing is scanned. */
export function firstKnown(evals: Int16Array | null): number {
  if (!evals) return -1
  return evals.findIndex((value) => value !== 0)
}
