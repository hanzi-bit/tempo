import { Chess } from 'chess.js'
import { db, getSetting, type GameRow, type MomentRow } from '../../db/db'
import { engine } from '../engine/stockfish'
import {
  classify,
  MATE_CP,
  summariseAccuracy,
  UNKNOWN_CP,
  winLoss,
} from './score'

/**
 * Local analysis queue.
 *
 * Scan: depth 8 on every position (bounded by a small time budget). It is fast
 * enough to run on a phone while keeping the UI responsive, and honest about
 * its limits: the numbers are approximate, the biggest swings are exact enough
 * to train on.
 */

const SCAN_MOVETIME = 280
const WRITE_EVERY = 4

export interface RunnerSnapshot {
  running: boolean
  gameId: string | null
  gameLabel: string
  ply: number
  total: number
  queued: number
  lastError: string | null
  lastFinished: string | null
}

type Listener = () => void

interface BuiltGame {
  fens: string[]
  moves: Array<{ san: string; from: string; to: string; color: 'w' | 'b' }>
  terminal: boolean[]
}

function buildGame(pgn: string): BuiltGame | null {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    return null
  }
  const history = chess.history({ verbose: true })
  if (history.length === 0) return null
  const fenHeader = /\[FEN\s+"([^"]+)"\]/i.exec(pgn)?.[1]
  const startFen = fenHeader ?? new Chess().fen()
  const fens: string[] = [startFen]
  const moves: BuiltGame['moves'] = []
  const terminal: boolean[] = []
  const cursor = new Chess(startFen)

  terminal.push(
    cursor.isCheckmate()
      ? true
      : cursor.isStalemate() || cursor.isDraw() || cursor.isThreefoldRepetition(),
  )

  for (const move of history) {
    try {
      cursor.move(move.san)
    } catch {
      return null
    }
    fens.push(cursor.fen())
    moves.push({ san: move.san, from: move.from, to: move.to, color: move.color })
    terminal.push(
      cursor.isCheckmate()
        ? true
        : cursor.isStalemate() || cursor.isDraw() || cursor.isThreefoldRepetition(),
    )
  }
  return { fens, moves, terminal }
}

function terminalScore(fen: string, isMate: boolean): number {
  if (!isMate) return 0
  // Side to move is the one that is mated.
  return fen.split(' ')[1] === 'w' ? -MATE_CP : MATE_CP
}

function toSan(fen: string, uci: string): string {
  if (!uci || uci === '(none)') return ''
  const chess = new Chess(fen)
  try {
    const move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    })
    return move.san
  } catch {
    return uci
  }
}

function materialCount(fen: string): number {
  const pieces = fen.split(' ')[0]
  let count = 0
  for (const char of pieces) {
    if (/[pnbrqk]/i.test(char)) count += 1
  }
  return count
}

function phaseTags(fen: string, ply: number): string[] {
  const tags: string[] = []
  if (ply <= 16) tags.push('opening')
  else if (materialCount(fen) <= 12) tags.push('endgame')
  else tags.push('middlegame')
  return tags
}

function buildMoments(
  gameId: string,
  built: BuiltGame,
  evals: Int16Array,
  bestMoves: string[],
): MomentRow[] {
  const found: MomentRow[] = []
  for (let i = 0; i < built.moves.length; i += 1) {
    const before = evals[i]
    const after = evals[i + 1]
    if (before === UNKNOWN_CP || after === UNKNOWN_CP) continue
    const move = built.moves[i]
    const loss = winLoss(before, after, move.color)
    if (loss < 8) continue
    const kind = classify(loss)
    const bestUci = bestMoves[i]
    const bestSan = bestUci ? toSan(built.fens[i], bestUci) : ''
    found.push({
      gameId,
      ply: i + 1,
      kind,
      swing: Math.round(loss * 10) / 10,
      bestMove: bestSan || bestUci || '',
      playedMove: move.san,
      tags: phaseTags(built.fens[i], i + 1),
      color: move.color,
      moveNumber: Math.floor(i / 2) + 1,
      cpBefore: before === UNKNOWN_CP ? undefined : before,
      cpAfter: after === UNKNOWN_CP ? undefined : after,
    })
  }
  return found
    .sort((a, b) => b.swing - a.swing)
    .slice(0, 8)
    .sort((a, b) => a.ply - b.ply)
}

class AnalysisRunner {
  private snapshot: RunnerSnapshot = {
    running: false,
    gameId: null,
    gameLabel: '',
    ply: 0,
    total: 0,
    queued: 0,
    lastError: null,
    lastFinished: null,
  }

  private listeners = new Set<Listener>()
  private initialised = false
  private booting: Promise<void> | null = null
  private busy = false
  private cancelRequested = false
  private controller: AbortController | null = null
  private lastNotify = 0
  private gameCache = new Map<string, BuiltGame>()

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): RunnerSnapshot => this.snapshot

  private patch(next: Partial<RunnerSnapshot>): void {
    const changed = (Object.keys(next) as Array<keyof RunnerSnapshot>).some(
      (key) => this.snapshot[key] !== next[key],
    )
    if (!changed) return
    this.snapshot = { ...this.snapshot, ...next }
    for (const listener of this.listeners) listener()
  }

  private notifyThrottled(extra: Partial<RunnerSnapshot>): void {
    const now = Date.now()
    if (now - this.lastNotify < 220) return
    this.lastNotify = now
    this.patch(extra)
  }

  async init(): Promise<void> {
    if (this.initialised) return
    if (this.booting) return this.booting
    this.booting = (async () => {
      try {
        // A scan interrupted by the app closing goes back into the queue.
        const stuck = await db.games.where('analysisState').equals('scanning').toArray()
        if (stuck.length) {
          await db.games.bulkUpdate(
            stuck.map((game) => ({ key: game.id, changes: { analysisState: 'queued' } })),
          )
        }
        const queued = await db.games.where('analysisState').equals('queued').count()
        this.patch({ queued })
      } catch {
        /* storage unavailable */
      }
      this.initialised = true
      void this.pump()
    })()
    return this.booting
  }

  async enqueue(gameId: string): Promise<void> {
    await db.games.update(gameId, { analysisState: 'queued' })
    this.patch({ lastError: null })
    await this.refreshQueue()
  }

  /** Queue the newest games that have never been scanned. */
  async autoQueue(limit: number): Promise<number> {
    const recent = await db.games.orderBy('playedAt').reverse().limit(limit * 3).toArray()
    const picks = recent.filter((game) => game.analysisState === 'new').slice(0, limit)
    if (!picks.length) return 0
    await db.games.bulkUpdate(
      picks.map((game) => ({ key: game.id, changes: { analysisState: 'queued' } })),
    )
    await this.refreshQueue()
    return picks.length
  }

  async refreshQueue(): Promise<void> {
    const queued = await db.games.where('analysisState').equals('queued').count()
    this.patch({ queued })
    void this.pump()
  }

  cancel(): void {
    this.cancelRequested = true
    this.controller?.abort()
    engine.stop()
    void this.refreshQueue()
  }

  private async pump(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      for (;;) {
        if (this.cancelRequested) break
        const queued = await db.games.where('analysisState').equals('queued').toArray()
        if (!queued.length) break
        queued.sort((a, b) => b.playedAt - a.playedAt)
        await this.scan(queued[0])
        if (this.cancelRequested) break
      }
    } finally {
      this.busy = false
      this.cancelRequested = false
      this.controller = null
      const queued = await db.games.where('analysisState').equals('queued').count()
      this.patch({ running: false, gameId: null, ply: 0, total: 0, queued })
    }
  }

  private async scan(game: GameRow): Promise<void> {
    const built = this.gameCache.get(game.id) ?? buildGame(game.pgn)
    if (!built) {
      this.patch({ lastError: 'That game could not be read as standard chess.' })
      await db.games.update(game.id, { analysisState: 'new' })
      return
    }
    this.gameCache.set(game.id, built)

    const label = `${game.white} — ${game.black}`
    this.patch({
      running: true,
      gameId: game.id,
      gameLabel: label,
      ply: 0,
      total: built.fens.length,
      lastError: null,
    })
    await db.games.update(game.id, { analysisState: 'scanning' })
    this.controller = new AbortController()

    let wakeLock: WakeLockSentinel | null = null
    try {
      if ('wakeLock' in navigator) {
        wakeLock = await (navigator as Navigator & { wakeLock: { request: (t: string) => Promise<WakeLockSentinel> } }).wakeLock.request('screen')
      }
    } catch {
      wakeLock = null
    }

    const scanDepthSetting = await getSetting<number>('scanDepth')
    const scanDepth =
      typeof scanDepthSetting === 'number' ? scanDepthSetting : 8

    const evals = new Int16Array(built.fens.length)
    evals.fill(UNKNOWN_CP)
    const bestMoves: string[] = new Array(built.fens.length).fill('')
    let lastWrite = 0

    const persist = async (final: boolean): Promise<void> => {
      const summary = summariseAccuracy(evals, built.moves.map((move) => move.color))
      const scanned = evals.reduce(
        (count, value) => (value === UNKNOWN_CP ? count : count + 1),
        0,
      )
      await db.analyses.put({
        gameId: game.id,
        depth: scanDepth,
        accuracyWhite: summary.white,
        accuracyBlack: summary.black,
        evals: evals.buffer,
        bestMoves,
        scanned,
        updatedAt: Date.now(),
      })
      if (final) {
        await db.moments.where('gameId').equals(game.id).delete()
        const moments = buildMoments(game.id, built, evals, bestMoves)
        if (moments.length) {
          await db.moments.bulkPut(moments)
          const saved = await db.moments.where('gameId').equals(game.id).toArray()
          const cards = saved.map((row) => ({
            kind: 'puzzle' as const,
            ref: `moment:${row.id}`,
            due: Date.now(),
            interval: 1,
            ease: 2.5,
            reps: 0,
            lapses: 0,
          }))
          await db.cards.bulkPut(cards)
        }
        await db.games.update(game.id, { analysisState: 'done' })
        this.patch({ lastFinished: label })
      }
    }

    try {
      await engine.start()
      for (let index = 0; index < built.fens.length; index += 1) {
        if (this.cancelRequested) throw new DOMException('Cancelled', 'AbortError')
        const fen = built.fens[index]
        if (built.terminal[index]) {
          const chess = new Chess(fen)
          evals[index] = chess.isCheckmate() ? terminalScore(fen, true) : 0
        } else {
          const result = await engine.search(fen, {
            depth: scanDepth,
            movetime: SCAN_MOVETIME,
            signal: this.controller.signal,
          })
          evals[index] = Math.max(-30_000, Math.min(30_000, result.fromWhite))
          bestMoves[index] = result.bestMove
        }
        this.notifyThrottled({ ply: index + 1 })
        if (index - lastWrite >= WRITE_EVERY) {
          lastWrite = index
          await persist(false)
        }
      }
      await persist(true)
      this.patch({ ply: built.fens.length })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        this.patch({ lastError: null })
      } else {
        this.patch({ lastError: `Engine stopped: ${String(error)}` })
      }
      const current = await db.games.get(game.id)
      if (current?.analysisState === 'scanning') {
        await db.games.update(game.id, { analysisState: 'new' })
      }
    } finally {
      this.controller = null
      void wakeLock?.release()
    }
  }
}

export const runner = new AnalysisRunner()
