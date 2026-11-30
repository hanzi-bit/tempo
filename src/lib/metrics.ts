import { winLoss, classify, UNKNOWN_CP } from './analysis/score'
import type { GameRow, AnalysisRow, MomentRow, CardRow } from '../db/db'
import { demoSkills, type DemoMetric, type DemoSkill } from '../data/demo'

const MATE_THRESHOLD_CP = 100

function gameWinner(game: GameRow): 'w' | 'b' | null {
  if (game.result === '1-0') return 'w'
  if (game.result === '0-1') return 'b'
  return null
}

function gameAccuracy(game: GameRow, analysis: AnalysisRow): number {
  if (game.userSide === 'white') return analysis.accuracyWhite
  if (game.userSide === 'black') return analysis.accuracyBlack
  return (analysis.accuracyWhite + analysis.accuracyBlack) / 2
}

function evalsOf(analysis: AnalysisRow): Int16Array {
  return new Int16Array(analysis.evals)
}

interface WindowMetrics {
  gamesCount: number
  blundersPerGame: number
  mistakesPerGame: number
  inaccuraciesPerGame: number
  accuracy: number
  conversionRate: number
  blundersTotal: number
  mistakesTotal: number
  inaccuraciesTotal: number
}

function analyseWindow(
  windowGames: GameRow[],
  analysisById: Map<string, AnalysisRow>,
): WindowMetrics {
  let blundersTotal = 0
  let mistakesTotal = 0
  let inaccuraciesTotal = 0
  let accuracySum = 0
  let conversionOpps = 0
  let conversionWins = 0

  for (const game of windowGames) {
    const analysis = analysisById.get(game.id)
    if (!analysis) continue
    const evals = evalsOf(analysis)
    const winner = gameWinner(game)
    const moverSideAt = (plyIndex: number): 'w' | 'b' =>
      plyIndex % 2 === 0 ? 'w' : 'b'

    for (let i = 0; i + 1 < evals.length; i += 1) {
      const before = evals[i]
      const after = evals[i + 1]
      if (before === UNKNOWN_CP || after === UNKNOWN_CP) continue
      const mover = moverSideAt(i)
      const loss = winLoss(before, after, mover)
      const quality = classify(loss)
      if (quality === 'blunder') blundersTotal += 1
      else if (quality === 'mistake') mistakesTotal += 1
      else if (quality === 'inaccuracy') inaccuraciesTotal += 1

      const moverCp = mover === 'w' ? before : -before
      if (moverCp >= MATE_THRESHOLD_CP) {
        conversionOpps += 1
        if (winner === mover) conversionWins += 1
      }
    }

    accuracySum += gameAccuracy(game, analysis)
  }

  const n = windowGames.length || 1
  return {
    gamesCount: windowGames.length,
    blundersPerGame: blundersTotal / n,
    mistakesPerGame: mistakesTotal / n,
    inaccuraciesPerGame: inaccuraciesTotal / n,
    accuracy: accuracySum / n,
    conversionRate: conversionOpps
      ? (conversionWins / conversionOpps) * 100
      : 0,
    blundersTotal,
    mistakesTotal,
    inaccuraciesTotal,
  }
}

function fmtNumber(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0'
  return value.toFixed(decimals)
}

function pctChange(current: number, previous: number): string {
  if (previous === 0) {
    if (current === 0) return '0%'
    return 'new'
  }
  const pct = ((current - previous) / previous) * 100
  const sign = pct >= 0 ? '+' : '−'
  return `${sign}${Math.abs(Math.round(pct))}%`
}

function absDelta(current: number, previous: number, decimals = 1): string {
  const diff = current - previous
  const sign = diff >= 0 ? '+' : '−'
  return `${sign}${Math.abs(diff).toFixed(decimals)}`
}

function worseFor(metric: string, current: number, previous: number): boolean {
  const diff = current - previous
  if (metric === 'accuracy' || metric === 'conversion') return diff < 0
  if (metric === 'gamesCount') return false
  return diff > 0
}

export function computeLedger(
  games: GameRow[],
  analyses: AnalysisRow[],
): DemoMetric[] {
  const analysisById = new Map(analyses.map((a) => [a.gameId, a]))

  const analyzedGames = games
    .filter((game) => analysisById.has(game.id))
    .slice()
    .sort((a, b) => b.playedAt - a.playedAt)

  if (analyzedGames.length === 0) {
    return []
  }

  const currentGames = analyzedGames.slice(0, 30)
  const previousGames = analyzedGames.slice(30, 60)

  const current = analyseWindow(currentGames, analysisById)
  const previous = previousGames.length
    ? analyseWindow(previousGames, analysisById)
    : null

  const metrics: DemoMetric[] = []

  metrics.push({
    value: fmtNumber(current.blundersPerGame, 1),
    delta: previous
      ? pctChange(current.blundersPerGame, previous.blundersPerGame)
      : '—',
    label: 'Blunders per game',
    worse: previous
      ? worseFor('blunders', current.blundersPerGame, previous.blundersPerGame)
      : undefined,
  })

  metrics.push({
    value: fmtNumber(current.accuracy, 1),
    delta: previous
      ? absDelta(current.accuracy, previous.accuracy, 1)
      : '—',
    label: 'Accuracy, rolling 30 games',
    worse: previous
      ? worseFor('accuracy', current.accuracy, previous.accuracy)
      : undefined,
  })

  metrics.push({
    value: Math.round(current.conversionRate).toString(),
    delta: previous
      ? absDelta(current.conversionRate, previous.conversionRate, 0)
      : '—',
    label: 'Conversion, winning positions',
    worse: previous
      ? worseFor('conversion', current.conversionRate, previous.conversionRate)
      : undefined,
  })

  metrics.push({
    value: current.gamesCount.toString(),
    delta: previous
      ? absDelta(current.gamesCount, previous.gamesCount, 0)
      : '—',
    label: 'Games analyzed',
  })

  metrics.push({
    value: fmtNumber(current.mistakesPerGame, 1),
    delta: previous
      ? pctChange(current.mistakesPerGame, previous.mistakesPerGame)
      : '—',
    label: 'Mistakes per game',
    worse: previous
      ? worseFor('mistakes', current.mistakesPerGame, previous.mistakesPerGame)
      : undefined,
  })

  metrics.push({
    value: fmtNumber(current.inaccuraciesPerGame, 1),
    delta: previous
      ? pctChange(current.inaccuraciesPerGame, previous.inaccuraciesPerGame)
      : '—',
    label: 'Inaccuracies per game',
    worse: previous
      ? worseFor(
          'inaccuracies',
          current.inaccuraciesPerGame,
          previous.inaccuraciesPerGame,
        )
      : undefined,
  })

  return metrics
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function averageAccuracy(analyses: AnalysisRow[]): number {
  if (analyses.length === 0) return 70
  const sum = analyses.reduce(
    (acc, a) => acc + (a.accuracyWhite + a.accuracyBlack) / 2,
    0,
  )
  return sum / analyses.length
}

function countMomentsByTag(moments: MomentRow[], tag: string): number {
  return moments.filter((m) => (m.tags ?? []).includes(tag)).length
}

export function computeSkills(
  cards: CardRow[],
  moments: MomentRow[],
  analyses: AnalysisRow[],
): DemoSkill[] {
  if (cards.length === 0 && moments.length === 0 && analyses.length === 0) {
    return demoSkills.map((skill) => ({ ...skill }))
  }

  const accLevel = clamp(averageAccuracy(analyses) / 20, 0.5, 5)
  const totalCards = cards.length || 1
  const reps = cards.reduce((s, c) => s + (c.reps ?? 0), 0)
  const lapses = cards.reduce((s, c) => s + (c.lapses ?? 0), 0)
  const denom = reps + lapses
  const successRate = denom > 0 ? reps / denom : 0.5
  const drillLevel = clamp(1 + successRate * 3.2, 0.5, 5)
  const reviewedRatio =
    cards.filter((c) => (c.reps ?? 0) > 0).length / totalCards

  const gamesCount = Math.max(1, analyses.length)
  const errorsPerGame = moments.length / gamesCount
  const errorFactor = clamp(1 - errorsPerGame / 8, 0, 1)

  const blunders = moments.filter((m) => m.kind === 'blunder').length
  const openingErrors = countMomentsByTag(moments, 'opening')
  const endgameErrors = countMomentsByTag(moments, 'endgame')
  const middlegameErrors = countMomentsByTag(moments, 'middlegame')

  const openingSkill = clamp(
    3.2 - (openingErrors / Math.max(1, moments.length)) * 2.5,
    0.5,
    5,
  )
  const endgameSkill = clamp(
    3.0 - (endgameErrors / Math.max(1, moments.length)) * 2.5,
    0.5,
    5,
  )
  const calcSkill = clamp(4.2 - (blunders / gamesCount) * 0.6, 0.5, 5)
  const planningSkill = clamp(
    3.0 - (middlegameErrors / Math.max(1, moments.length)) * 2.0,
    0.5,
    5,
  )

  const skills: DemoSkill[] = [
    { name: 'Board vision', level: clamp(accLevel + 0.2, 0.5, 5) },
    { name: 'Tactical recognition', level: clamp(drillLevel + 0.1, 0.5, 5) },
    { name: 'Calculation', level: calcSkill, focus: true },
    { name: 'Visualization', level: clamp(accLevel - 0.1, 0.5, 5) },
    { name: 'Planning', level: planningSkill },
    {
      name: 'Prediction',
      level: clamp(accLevel + (errorFactor - 0.5) * 0.6, 0.5, 5),
    },
    { name: 'Openings', level: openingSkill },
    {
      name: 'Pawn structure',
      level: clamp(2.6 + (errorFactor - 0.5) * 0.8, 0.5, 5),
    },
    { name: 'Endgame technique', level: endgameSkill },
    { name: 'Defense', level: clamp(2.4 + errorFactor * 0.8, 0.5, 5) },
    {
      name: 'Time & focus',
      level: clamp(1.8 + reviewedRatio * 1.2, 0.5, 5),
      focus: true,
    },
    { name: 'Reflection', level: clamp(2.0 + reviewedRatio * 2.2, 0.5, 5) },
  ]

  return skills.map((skill) => ({
    ...skill,
    level: Math.round(skill.level * 10) / 10,
  }))
}
