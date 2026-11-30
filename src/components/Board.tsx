import { Chess } from 'chess.js'
import { Chessground } from 'chessground'
import type { Api } from 'chessground/api'
import type { Key } from 'chessground/types'
import { memo, useEffect, useMemo, useRef } from 'react'

interface BoardProps {
  fen: string
  orientation?: 'white' | 'black'
  viewOnly?: boolean
  lastMove?: [string, string] | null
  arrows?: { orig: string; dest: string }[]
  onMove?: (from: string, to: string) => void
  label?: string
}

function Board({
  fen,
  orientation = 'white',
  viewOnly = false,
  lastMove = null,
  arrows = [],
  onMove,
  label = 'Chess board',
}: BoardProps) {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const moveHandler = useRef(onMove)
  moveHandler.current = onMove

  const position = useMemo(() => {
    try {
      return new Chess(fen)
    } catch {
      return new Chess()
    }
  }, [fen])

  const turn = position.turn() === 'w' ? 'white' : 'black'
  const inCheck = position.isCheck()

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (viewOnly) return map
    for (const move of position.moves({ verbose: true })) {
      const from = move.from as Key
      const to = move.to as Key
      const list = map.get(from) ?? []
      if (!list.includes(to)) list.push(to)
      map.set(from, list)
    }
    return map
  }, [position, viewOnly])

  useEffect(() => {
    if (!host.current) return

    api.current = Chessground(host.current, {
      fen,
      orientation,
      turnColor: turn,
      viewOnly,
      coordinates: true,
      highlight: { lastMove: true, check: true },
      animation: { enabled: true, duration: 150 },
      draggable: { enabled: !viewOnly, showGhost: true },
      selectable: { enabled: !viewOnly },
      premovable: { enabled: false },
      predroppable: { enabled: false },
      drawable: {
        enabled: false,
        visible: true,
        brushes: {
          green: { key: 'green', color: '#8FAE96', opacity: 0.9, lineWidth: 9 },
          red: { key: 'red', color: '#D07A6B', opacity: 0.9, lineWidth: 9 },
          blue: { key: 'blue', color: '#8FA396', opacity: 0.9, lineWidth: 9 },
          yellow: { key: 'yellow', color: '#C2A268', opacity: 0.9, lineWidth: 9 },
          gold: { key: 'gold', color: '#C2A268', opacity: 0.9, lineWidth: 9 },
        },
      },
      movable: viewOnly
        ? { free: false, color: undefined }
        : {
            free: false,
            color: turn,
            dests,
            showDests: true,
            events: {
              after: (orig, dest) => moveHandler.current?.(orig, dest),
            },
          },
    })

    return () => {
      api.current?.destroy()
      api.current = null
    }
    // The board is created once; props are applied in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    api.current?.set({
      fen,
      orientation,
      turnColor: turn,
      check: inCheck,
      lastMove: lastMove ? [lastMove[0] as Key, lastMove[1] as Key] : undefined,
      movable: viewOnly
        ? { free: false, color: undefined, dests: undefined }
        : { free: false, color: turn, dests, showDests: true },
    })
  }, [fen, orientation, turn, inCheck, lastMove, dests, viewOnly])

  useEffect(() => {
    api.current?.setAutoShapes(
      arrows.map((arrow) => ({
        orig: arrow.orig as Key,
        dest: arrow.dest as Key,
        brush: 'gold',
      })),
    )
  }, [arrows])

  return <div className="board" ref={host} role="img" aria-label={label} />
}

export default memo(Board)
