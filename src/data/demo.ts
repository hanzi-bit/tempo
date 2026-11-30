export type Outcome = 'win' | 'loss' | 'draw'
export type PlanIcon = 'alert' | 'zap' | 'radar' | 'book'

export interface DemoGame {
  id: string
  white: string
  black: string
  event: string
  date: string
  timeControl: string
  opening: string
  result: '1-0' | '0-1' | '1/2-1/2'
  outcome: Outcome
  status: 'analyzed' | 'queued'
  accuracy?: { white: number; black: number }
  moments: number
  pgn?: string
}

export const OPERA_PGN = `1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5
6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7
12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`

export interface DemoMoment {
  ply: number
  san: string
  label: string
  short: string
  eval: string
  good: boolean
  note: string
  hint: string
}

export const OPERA_EVAL: number[] = [
  20, 15, 30, 25, 40, 35, 50, 45, 60, 55, 65, 70, 85, 80, 95, 90, 110, 120,
  135, 130, 150, 170, 240, 320, 280, 300, 340, 420, 500, 500, 520, 1200, 1200,
  1200,
]

export const OPERA_MOMENTS: DemoMoment[] = [
  {
    ply: 22,
    san: 'O-O-O',
    label: 'Castles into the attack',
    short: 'The rook lands on d1 before the combination starts.',
    eval: '+2.4',
    good: true,
    note: 'White castles long, putting the rook on the open d-file and moving the king away from the centre. The attack now plays itself.',
    hint: 'Look for the move that activates the last piece.',
  },
  {
    ply: 30,
    san: 'Qb8+',
    label: 'The queen sacrifice',
    short: 'Deflect the knight, clear the back rank.',
    eval: '+5.2',
    good: true,
    note: 'The queen is offered to drag the knight away from d7. After Nxb8, the d-file is clear and the bishop on g5 covers d8.',
    hint: 'A check that forces a reply, even at a heavy cost.',
  },
  {
    ply: 32,
    san: 'Rd8#',
    label: 'Mate',
    short: 'The bishop on g5 covers the escape square.',
    eval: '#',
    good: true,
    note: 'The rook lands on d8 with check. The king cannot take because the bishop on g5 defends the rook, and there is no block. Mate.',
    hint: 'The final move is a rook lift to the back rank.',
  },
]

export const demoGames: DemoGame[] = [
  {
    id: 'opera',
    white: 'Paul Morphy',
    black: 'Duke Karl / Count Isouard',
    event: 'Opera Game, Paris',
    date: '1858',
    timeControl: 'Study',
    opening: 'Italian Game',
    result: '1-0',
    outcome: 'win',
    status: 'analyzed',
    accuracy: { white: 97, black: 74 },
    moments: 3,
    pgn: OPERA_PGN,
  },
  {
    id: 'nightowl',
    white: 'You',
    black: 'NightOwl_88',
    event: 'Blitz · 3+2',
    date: 'Today',
    timeControl: 'Blitz',
    opening: 'Italian Game',
    result: '1-0',
    outcome: 'win',
    status: 'queued',
    moments: 0,
  },
  {
    id: 'pawnstorm',
    white: 'pawnstorm',
    black: 'You',
    event: 'Blitz · 5+0',
    date: 'Yesterday',
    timeControl: 'Blitz',
    opening: "Queen's Gambit",
    result: '0-1',
    outcome: 'loss',
    status: 'queued',
    moments: 0,
  },
  {
    id: 'kestrel',
    white: 'You',
    black: 'Kestrel',
    event: 'Rapid · 10+5',
    date: '3 days ago',
    timeControl: 'Rapid',
    opening: 'Caro-Kann',
    result: '1/2-1/2',
    outcome: 'draw',
    status: 'queued',
    moments: 0,
  },
]

export const demoProfile = {
  name: 'Tempo player',
  blitz: 1420,
  rapid: 1388,
  games: 61,
  joined: 'Preview',
}

export const demoFocus = {
  skill: 'Calculation',
  title: 'Calculation under pressure',
  evidence:
    '38% of your errors happen with under 30 seconds on the clock. Short forced lines beat more opening theory.',
  why: 'Your last 20 blitz games are clean for 25 moves, then the clock takes over. The plan targets calculation and time management together, not more openings.',
}

export interface DemoPlanItem {
  id: string
  title: string
  meta: string
  icon: PlanIcon
}

export const demoPlan: DemoPlanItem[] = [
  { id: 'blunders', title: 'Your blunders', meta: '3 positions · 4 min', icon: 'alert' },
  { id: 'tactics', title: 'Forks & pins', meta: '5 puzzles · 3 min', icon: 'zap' },
  { id: 'predict', title: 'Guess the move', meta: 'Opera study · 2 min', icon: 'radar' },
  { id: 'opening', title: 'Italian Game', meta: 'Line drill · 1 min', icon: 'book' },
]

export const demoTrend = [5.9, 5.6, 5.8, 5.2, 5.0, 4.9, 4.6, 4.8, 4.4, 4.5, 4.3, 4.2]

export interface DemoSkill {
  name: string
  level: number
  focus?: boolean
}

export const demoSkills: DemoSkill[] = [
  { name: 'Board vision', level: 3.1 },
  { name: 'Tactical recognition', level: 2.3 },
  { name: 'Calculation', level: 2.1, focus: true },
  { name: 'Visualization', level: 2.4 },
  { name: 'Planning', level: 2.8 },
  { name: 'Prediction', level: 2.6 },
  { name: 'Openings', level: 2.2 },
  { name: 'Pawn structure', level: 2.3 },
  { name: 'Endgame technique', level: 2.0 },
  { name: 'Defense', level: 2.2 },
  { name: 'Time & focus', level: 1.8, focus: true },
  { name: 'Reflection', level: 2.9 },
]

export interface DemoOpening {
  side: 'white' | 'black'
  name: string
  games: number
  score: number
  baseline: number
  leak: string
}

export const demoOpenings: DemoOpening[] = [
  {
    side: 'white',
    name: 'Italian Game',
    games: 34,
    score: 62,
    baseline: 58,
    leak: 'Leaves book at 6.Bg5 — scores 41% there.',
  },
  {
    side: 'white',
    name: "Queen's Gambit",
    games: 12,
    score: 55,
    baseline: 55,
    leak: 'No clear leak yet. 12 games is a small sample.',
  },
  {
    side: 'white',
    name: 'Catalan Opening',
    games: 18,
    score: 64,
    baseline: 58,
    leak: 'The c4 pawn is often left hanging after 7...Bb4+.',
  },
  {
    side: 'black',
    name: 'Caro-Kann',
    games: 21,
    score: 48,
    baseline: 52,
    leak: '4...Nf6 scores 39% across 8 games.',
  },
  {
    side: 'black',
    name: 'Queen’s Gambit Declined',
    games: 16,
    score: 51,
    baseline: 52,
    leak: 'The c5 break comes late — move 12 is the drop.',
  },
  {
    side: 'black',
    name: 'French Defence',
    games: 9,
    score: 44,
    baseline: 48,
    leak: 'The drop comes at move 7, not in the opening itself.',
  },
]

export interface DemoMetric {
  value: string
  delta: string
  label: string
  worse?: boolean
}

export const demoLedger: DemoMetric[] = [
  { value: '4.2', delta: '−18%', label: 'Blunders per 100 moves' },
  { value: '78.4', delta: '+2.1', label: 'Accuracy, rolling 30 games' },
  { value: '54', delta: '−4', label: 'Conversion, winning positions', worse: true },
  { value: '38', delta: '+6', label: 'Errors under 30 seconds', worse: true },
]
