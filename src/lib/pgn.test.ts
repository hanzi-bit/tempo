import { describe, expect, it } from 'vitest'
import { gameFromPgn, parseHeaders, splitPgn } from './pgn'

describe('pgn', () => {
  const sample = `[Event "Test"]
[Site "https://example.com/g/1"]
[Date "2024.05.04"]
[White "Alice"]
[Black "Bob"]
[Result "1-0"]
[WhiteElo "1500"]
[BlackElo "1520"]
[TimeControl "180+2"]
[ECO "C50"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 1-0`

  it('parseHeaders reads fields', () => {
    const headers = parseHeaders(sample)
    expect(headers.White).toBe('Alice')
    expect(headers.Result).toBe('1-0')
    expect(headers.ECO).toBe('C50')
  })

  it('gameFromPgn derives outcome', () => {
    const game = gameFromPgn(sample, { source: 'pgn', username: 'alice' })
    expect(game).not.toBeNull()
    expect(game?.outcome).toBe('win')
    expect(game?.opening).toBe('ECO C50')
  })

  it('splitPgn handles multiple games', () => {
    const two = `${sample}\n\n${sample.replace('example.com/g/1', 'example.com/g/2')}`
    const blocks = splitPgn(two)
    expect(blocks.length).toBe(2)
  })
})
