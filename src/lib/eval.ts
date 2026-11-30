/** Lichess-compatible win probability from centipawns. */
export function winPercent(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)
}

export function clampCp(cp: number, limit = 600): number {
  return Math.max(-limit, Math.min(limit, cp))
}

export function formatEval(cp: number): string {
  if (Math.abs(cp) >= 1000) {
    const mateIn = cp > 0 ? '#' : '-#'
    return mateIn
  }
  const pawns = cp / 100
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`
}
