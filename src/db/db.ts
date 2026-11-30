import Dexie, { type Table } from 'dexie'

export interface SettingRow {
  key: string
  value: unknown
}

export interface AccountRow {
  id?: number
  source: 'lichess' | 'chesscom'
  username: string
  lastSyncAt?: number
}

export interface GameRow {
  id: string
  source: string
  externalId?: string
  white: string
  black: string
  whiteRating?: number
  blackRating?: number
  result: string
  outcome?: 'win' | 'loss' | 'draw'
  userSide?: 'white' | 'black'
  playedAt: number
  timeControl: string
  speed?: string
  opening?: string
  event?: string
  sourceUrl?: string
  pgn: string
  analysisState: 'new' | 'queued' | 'scanning' | 'focused' | 'done'
}

export interface AnalysisRow {
  gameId: string
  depth: number
  accuracyWhite: number
  accuracyBlack: number
  /** Packed Int16 centipawn values, one per position from the start. */
  evals: ArrayBuffer
  /** Engine's preferred move (UCI) for each position. */
  bestMoves?: string[]
  /** How many positions have been evaluated so far. */
  scanned?: number
  updatedAt: number
}

export interface MomentRow {
  id?: number
  gameId: string
  ply: number
  kind: string
  swing: number
  bestMove: string
  playedMove: string
  tags: string[]
  color?: 'w' | 'b'
  moveNumber?: number
  cpBefore?: number
  cpAfter?: number
}

export interface CardRow {
  id?: number
  kind: 'blunder' | 'puzzle' | 'opening'
  ref: string
  due: number
  interval: number
  ease: number
  reps: number
  lapses: number
}

export interface PuzzleRow {
  id: string
  fen: string
  moves: string[]
  rating: number
  themes: string[]
}

export interface PlanRow {
  date: string
  items: string[]
  completed: string[]
}

export interface ChatRow {
  id?: number
  createdAt: number
  role: 'user' | 'assistant'
  content: string
}

class TempoDB extends Dexie {
  settings!: Table<SettingRow, string>
  accounts!: Table<AccountRow, number>
  games!: Table<GameRow, string>
  analyses!: Table<AnalysisRow, string>
  moments!: Table<MomentRow, number>
  cards!: Table<CardRow, number>
  puzzles!: Table<PuzzleRow, string>
  plans!: Table<PlanRow, string>
  chats!: Table<ChatRow, number>

  constructor() {
    super('tempo')
    this.version(1).stores({
      settings: 'key',
      accounts: '++id, source, username',
      games: 'id, source, playedAt, analysisState',
      analyses: 'gameId',
      moments: '++id, gameId, ply, kind',
      cards: '++id, due, kind',
      puzzles: 'id, rating, *themes',
      plans: 'date',
      chats: '++id, createdAt',
    })
  }
}

export const db = new TempoDB()

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const row = await db.settings.get(key)
  return row?.value as T | undefined
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value })
}

export async function deleteSetting(key: string): Promise<void> {
  await db.settings.delete(key)
}

export async function initStorage(): Promise<void> {
  try {
    await db.open()
    if (navigator.storage?.persist) {
      await navigator.storage.persist()
    }
  } catch (error) {
    console.warn('Tempo storage unavailable', error)
  }
}

export async function storageEstimate(): Promise<string> {
  if (!navigator.storage?.estimate) return 'Unavailable'
  const { usage = 0, quota = 0 } = await navigator.storage.estimate()
  if (!quota) return 'Unavailable'
  const used = usage / 1024 / 1024
  return `${used < 10 ? used.toFixed(1) : Math.round(used)} MB`
}
