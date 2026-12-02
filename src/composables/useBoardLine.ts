/**
 * A line of moves played on a free board, from a starting position. Going back and playing a
 * different move replaces the rest of the line, like a single-line analysis board.
 */
import { computed, ref } from 'vue'
import { normalizeMove } from 'chessops/chess'
import { chessgroundDests, chessgroundMove } from 'chessops/compat'
import { makeFen, parseFen } from 'chessops/fen'
import { makeSan } from 'chessops/san'
import type { Color, Move, SquareName } from 'chessops/types'
import { isNormal } from 'chessops/types'
import { makeUci, parseSquare, parseUci } from 'chessops/util'
import { positionFromFen } from '@/services/openingBook'

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export interface LineMove {
  uci: string
  san: string
  fen: string // The position after the move
  moveNumber: number
  color: Color // The side that played it
  lastMove: SquareName[]
  check: Color | false
}

/** Why a FEN can't be used, or null if it can. */
export function fenError(fen: string): string | null {
  const setup = parseFen(fen.trim())
  if (setup.isErr) return 'This is not a valid FEN.'
  const position = positionFromFen(fen.trim())
  if (!position) return 'This position is not legal (check the kings, pawns and castling rights).'
  return null
}

export function useBoardLine(initialFen = START_FEN) {
  const startFen = ref(initialFen)
  const moves = ref<LineMove[]>([])
  const index = ref(0) // Moves played to reach the shown position; 0 is the start

  const current = computed(() => moves.value[index.value - 1] ?? null)
  const fen = computed(() => current.value?.fen ?? startFen.value)
  const lastMove = computed(() => current.value?.lastMove ?? null)
  const check = computed<Color | false>(() => {
    if (current.value) return current.value.check
    const position = positionFromFen(startFen.value)
    return position?.isCheck() ? position.turn : false
  })
  const turn = computed<Color>(() => (fen.value.split(' ')[1] === 'b' ? 'black' : 'white'))
  const dests = computed(() => {
    const position = positionFromFen(fen.value)
    return position ? chessgroundDests(position) : new Map<SquareName, SquareName[]>()
  })
  const isAtStart = computed(() => index.value === 0)
  const isAtEnd = computed(() => index.value >= moves.value.length)

  /** Plays a move from the shown position. Returns false if it isn't legal. */
  function playMove(raw: Move): boolean {
    const position = positionFromFen(fen.value)
    if (!position) return false
    const move = normalizeMove(position, raw)
    if (!position.isLegal(move)) return false

    const uci = makeUci(move)
    // Playing the move that already follows keeps the rest of the line
    if (moves.value[index.value]?.uci === uci) {
      index.value++
      return true
    }

    const color = position.turn
    const moveNumber = position.fullmoves
    const san = makeSan(position, move)
    position.play(move)
    moves.value = [
      ...moves.value.slice(0, index.value),
      {
        uci,
        san,
        fen: makeFen(position.toSetup()),
        moveNumber,
        color,
        lastMove: chessgroundMove(move),
        check: position.isCheck() ? position.turn : false,
      },
    ]
    index.value++
    return true
  }

  /** A move dragged on the board. Pawns reaching the last rank become queens. */
  function playBoardMove(orig: string, dest: string): boolean {
    const from = parseSquare(orig)
    const to = parseSquare(dest)
    const position = positionFromFen(fen.value)
    if (from === undefined || to === undefined || !position) return false
    const piece = position.board.get(from)
    const lastRank = position.turn === 'white' ? 7 : 0
    const promotion =
      piece?.role === 'pawn' && Math.floor(to / 8) === lastRank ? ('queen' as const) : undefined
    return playMove({ from, to, promotion })
  }

  function playUci(uci: string): boolean {
    const move = parseUci(uci)
    return !!move && isNormal(move) && playMove(move)
  }

  /** Starts over from a position. Returns why the FEN was refused, or null. */
  function setPosition(newFen = START_FEN): string | null {
    const error = fenError(newFen)
    if (error) return error
    startFen.value = makeFen(positionFromFen(newFen.trim())!.toSetup())
    moves.value = []
    index.value = 0
    return null
  }

  const goTo = (target: number) => {
    index.value = Math.max(0, Math.min(moves.value.length, target))
  }

  return {
    startFen,
    moves,
    index,
    fen,
    lastMove,
    check,
    turn,
    dests,
    isAtStart,
    isAtEnd,
    playBoardMove,
    playUci,
    setPosition,
    goTo,
    goToStart: () => goTo(0),
    goToEnd: () => goTo(moves.value.length),
    prev: () => goTo(index.value - 1),
    next: () => goTo(index.value + 1),
  }
}

export type BoardLine = ReturnType<typeof useBoardLine>
