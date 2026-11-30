/**
 * Thin wrapper around the Stockfish WASM worker.
 *
 * The engine is a single-threaded WASM build (no SharedArrayBuffer needed),
 * served from /engine. One search runs at a time; commands are serialised so
 * callers can fire and forget.
 */

export interface EngineLine {
  multipv: number
  cp?: number
  mate?: number
  pv: string[]
}

export interface EngineResult {
  bestMove: string
  lines: EngineLine[]
  depth: number
  nodes: number
  elapsed: number
  /** Score normalised to White's point of view, in centipawns. */
  fromWhite: number
  /** Mate distance in moves from White's point of view, if forced. */
  mateFromWhite?: number
}

export interface SearchOptions {
  depth: number
  movetime?: number
  multiPv?: number
  signal?: AbortSignal
}

const ENGINE_URL = `${import.meta.env?.BASE_URL ?? '/'}engine/stockfish-19-lite-single.js`

class StockfishEngine {
  private worker: Worker | null = null
  private starting: Promise<void> | null = null
  private chain: Promise<unknown> = Promise.resolve()
  private onLine: ((line: string) => void) | null = null
  private multiPv = 1
  private broken: string | null = null
  private idleTimer: ReturnType<typeof setTimeout> | null = null
  private readonly IDLE_MS = 45_000

  get unavailable(): string | null {
    return this.broken
  }

  async start(): Promise<void> {
    if (this.broken) throw new Error(this.broken)
    if (this.starting) return this.starting
    this.starting = this.boot().catch((error) => {
      this.starting = null
      this.teardown()
      this.broken = `Engine failed to start: ${String(error)}`
      throw error
    })
    return this.starting
  }

  private async boot(): Promise<void> {
    const worker = new Worker(ENGINE_URL)
    this.worker = worker
    worker.onmessage = (event: MessageEvent) => {
      const line = typeof event.data === 'string' ? event.data : String(event.data)
      this.onLine?.(line)
    }
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 20_000)
      const listener = (line: string) => {
        if (line.startsWith('uciok')) {
          clearTimeout(timer)
          this.onLine = null
          resolve()
        }
      }
      this.onLine = listener
      worker.postMessage('uci')
    })
    worker.postMessage('setoption name Threads value 1')
    worker.postMessage('setoption name Hash value 16')
    worker.postMessage('setoption name MultiPV value 1')
    await this.command('isready', 'readyok', 5_000)
  }

  private async command(send: string, expect: string, timeoutMs: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.onLine = null
        reject(new Error(`Engine did not answer ${expect}`))
      }, timeoutMs)
      this.onLine = (line) => {
        if (line.startsWith(expect)) {
          clearTimeout(timer)
          this.onLine = null
          resolve(line)
        }
      }
      this.worker?.postMessage(send)
    })
  }

  search(fen: string, options: SearchOptions): Promise<EngineResult> {
    this.clearIdle()
    return this.enqueue(() => this.doSearch(fen, options))
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.chain.then(task, task)
    this.chain = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  private doSearch(fen: string, options: SearchOptions): Promise<EngineResult> {
    const worker = this.worker
    if (!worker) return Promise.reject(new Error('Engine is not running'))
    const side = fen.split(' ')[1] === 'b' ? -1 : 1
    const multiPv = Math.max(1, options.multiPv ?? 1)
    if (multiPv !== this.multiPv) {
      this.multiPv = multiPv
      worker.postMessage(`setoption name MultiPV value ${multiPv}`)
    }

    return new Promise<EngineResult>((resolve, reject) => {
      const started = performance.now()
      const lines = new Map<number, EngineLine>()
      let maxDepth = 0
      let nodes = 0
      let timeout: ReturnType<typeof setTimeout> | null = null
      let settled = false

      const finish = (result?: EngineResult, error?: Error) => {
        if (settled) return
        settled = true
        if (timeout) clearTimeout(timeout)
        options.signal?.removeEventListener('abort', abort)
        this.onLine = null
        this.scheduleIdle()
        if (error) reject(error)
        else resolve(result!)
      }

      const abort = () => {
        worker.postMessage('stop')
        finish(undefined, new DOMException('Analysis cancelled', 'AbortError'))
      }

      if (options.signal?.aborted) {
        finish(undefined, new DOMException('Analysis cancelled', 'AbortError'))
        return
      }
      options.signal?.addEventListener('abort', abort, { once: true })

      const budget = (options.depth * 1200 + 15_000) * (multiPv > 1 ? 2 : 1)
      timeout = setTimeout(() => {
        worker.postMessage('stop')
        finish(undefined, new Error('Search timed out'))
      }, Math.min(budget, 120_000))

      this.onLine = (line) => {
        if (line.startsWith('info ') && line.includes(' depth ')) {
          const depthMatch = / depth (\d+)/.exec(line)
          const nodesMatch = / nodes (\d+)/.exec(line)
          if (depthMatch) maxDepth = Math.max(maxDepth, Number(depthMatch[1]))
          if (nodesMatch) nodes = Number(nodesMatch[1])
          if (!line.includes(' pv ')) return
          const multipv = Number(/ multipv (\d+)/.exec(line)?.[1] ?? 1)
          const score = / score (cp|mate) (-?\d+)/.exec(line)
          const pv = / pv (.+)$/.exec(line)?.[1]?.trim().split(/\s+/) ?? []
          const entry: EngineLine = { multipv, pv }
          if (score) {
            if (score[1] === 'cp') entry.cp = Number(score[2])
            else entry.mate = Number(score[2])
          }
          lines.set(multipv, entry)
          return
        }
        if (line.startsWith('bestmove')) {
          const bestMove = line.split(/\s+/)[1] ?? ''
          const sorted = [...lines.values()].sort((a, b) => a.multipv - b.multipv)
          const best = sorted[0]
          const elapsed = Math.max(1, Math.round(performance.now() - started))
          const cp = best?.cp ?? (best?.mate !== undefined ? Math.sign(best.mate) * 10_000 : 0)
          finish({
            bestMove,
            lines: sorted,
            depth: maxDepth,
            nodes,
            elapsed,
            fromWhite: cp * side,
            mateFromWhite: best?.mate !== undefined ? best.mate * side : undefined,
          })
        }
      }

      worker.postMessage(`position fen ${fen}`)
      worker.postMessage(
        options.movetime
          ? `go depth ${options.depth} movetime ${options.movetime}`
          : `go depth ${options.depth}`,
      )
    })
  }

  stop(): void {
    this.worker?.postMessage('stop')
  }

  private teardown(): void {
    this.worker?.terminate()
    this.worker = null
  }

  private scheduleIdle(): void {
    this.clearIdle()
    this.idleTimer = setTimeout(() => {
      this.teardown()
      this.starting = null
    }, this.IDLE_MS)
  }

  private clearIdle(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer)
      this.idleTimer = null
    }
  }

  destroy(): void {
    this.clearIdle()
    this.teardown()
    this.starting = null
    this.onLine = null
  }
}

export const engine = new StockfishEngine()
