/**
 * Follows one Lichess game through the Board API stream: rebuilds the board from the moves
 * Lichess sends, runs the clocks between updates and sends the visitor's moves.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { START_FEN, useBoardLine } from './useBoardLine'
import {
  playMove as sendMove,
  streamGame,
  type LichessGameEvent,
  type LichessGameFull,
  type LichessGameState,
} from '@/services/lichess'

const PLAYING = new Set(['created', 'started'])

export function useLichessGame(gameId: string, accountId: string) {
  const line = useBoardLine()
  const full = shallowRef<LichessGameFull | null>(null)
  const state = shallowRef<LichessGameState | null>(null)
  const error = ref<string | null>(null)
  const sending = ref(false)

  // Clocks run locally between updates, from the time Lichess last reported
  const receivedAt = ref(Date.now())
  const now = ref(Date.now())
  let ticker: ReturnType<typeof setInterval> | null = null

  const controller = new AbortController()

  const myColor = computed<'white' | 'black' | null>(() => {
    if (!full.value) return null
    if (full.value.white.id === accountId) return 'white'
    if (full.value.black.id === accountId) return 'black'
    return null
  })
  const isOver = computed(() => !!state.value && !PLAYING.has(state.value.status))
  const myTurn = computed(
    () =>
      !isOver.value && !sending.value && line.isAtEnd.value && line.turn.value === myColor.value,
  )
  const dests = computed(() => (myTurn.value ? line.dests.value : new Map()))

  const clocks = computed(() => {
    if (!state.value) return null
    const running = state.value.status === 'started' && line.moves.value.length >= 2
    const elapsed = running ? now.value - receivedAt.value : 0
    const turn = line.turn.value
    return {
      white: Math.max(0, state.value.wtime - (turn === 'white' ? elapsed : 0)) / 1000,
      black: Math.max(0, state.value.btime - (turn === 'black' ? elapsed : 0)) / 1000,
    }
  })

  // Rebuilds the line from Lichess's move list, keeping the visitor's place when nothing changed
  function applyState(next: LichessGameState) {
    const moves = next.moves ? next.moves.split(' ') : []
    const known = line.moves.value.map((move) => move.uci)
    const followed = line.isAtEnd.value
    const samePrefix = known.every((uci, i) => moves[i] === uci) && known.length <= moves.length

    if (!samePrefix) {
      line.setPosition(line.startFen.value)
    }
    const playedFrom = samePrefix ? known.length : 0
    const viewing = line.index.value
    line.goToEnd()
    for (const uci of moves.slice(playedFrom)) {
      if (!line.playUci(uci)) {
        error.value = 'The board is out of sync with Lichess. Reload the page.'
        break
      }
    }
    if (!followed && samePrefix) line.goTo(viewing)

    state.value = next
    receivedAt.value = Date.now()
  }

  function handle(event: LichessGameEvent) {
    if (event.type === 'gameFull') {
      full.value = event
      line.setPosition(event.initialFen === 'startpos' ? START_FEN : event.initialFen)
      applyState(event.state)
    } else if (event.type === 'gameState') {
      applyState(event)
    }
  }

  /** A move dragged on the board: shown at once, then sent; Lichess's answer is the truth. */
  async function play(orig: string, dest: string) {
    if (!myTurn.value || !line.playBoardMove(orig, dest)) return
    const uci = line.moves.value[line.moves.value.length - 1]!.uci
    sending.value = true
    try {
      await sendMove(gameId, uci)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Lichess refused the move.'
      // Puts the board back to what Lichess knows
      if (state.value) {
        line.setPosition(line.startFen.value)
        applyState(state.value)
      }
    } finally {
      sending.value = false
    }
  }

  onMounted(() => {
    ticker = setInterval(() => (now.value = Date.now()), 250)
    streamGame(gameId, handle, controller.signal).catch((err) => {
      if (!controller.signal.aborted) {
        error.value = err instanceof Error ? err.message : 'Lost the connection to Lichess.'
      }
    })
  })

  onBeforeUnmount(() => {
    controller.abort()
    if (ticker) clearInterval(ticker)
  })

  return { line, full, state, myColor, myTurn, isOver, dests, clocks, error, play }
}
