/**
 * A line of moves played on a free board, from a starting position. Going back and playing a
 * different move replaces the rest of the line, like a single-line analysis board.
 */
import { computed, ref } from 'vue'
import { normalizeMove, type Chess } from 'chessops/chess'
import { chessgroundDests, chessgroundMove } from 'chessops/compat'
import { makeFen, parseFen } from 'chessops/fen'
import { makeSan } from 'chessops/san'
import type { Color, Move, SquareName } from 'chessops/types'
import { isNormal } from 'chessops/types'
import { makeUci, parseSquare, parseUci } from 'chessops/util'
import { positionFromFen } from '@/services/openingBook'

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export interface LineMove {
  uci: string // Standard UCI, castling included ("e1g1")
  san: string
  fen: string // The position after the move
  moveNumber: number
  color: Color // The side that played it
  lastMove: SquareName[]
  check: Color | false
}

/**
 * The move in the UCI form engines expect: castling as the king moving two squares ("e1g1"),
 * where chessops writes the king taking its own rook ("e1h1").
 */
export function standardUci(position: Chess, move: Move): string {
  if (isNormal(move) && position.board.get(move.from)?.role === 'king') {
    const target = position.board.get(move.to)
    if (target?.role === 'rook' && target.color === position.turn) {
      return makeUci({ from: move.from, to: move.to > move.from ? move.from + 2 : move.from - 2 })
    }
  }
  return makeUci(move)
}

export interface GameOutcome {
  winner: Color | null // Null for a draw
  reason: string // e.g. "checkmate", "threefold repetition"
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
  /** How the game stands in the shown position: over, and why, or null while it goes on. */
  const outcome = computed<GameOutcome | null>(() => {
    const position = positionFromFen(fen.value)
    if (!position) return null
    if (position.isCheckmate())
      return { winner: position.turn === 'white' ? 'black' : 'white', reason: 'checkmate' }
    if (position.isStalemate()) return { winner: null, reason: 'stalemate' }
    if (position.isInsufficientMaterial()) return { winner: null, reason: 'insufficient material' }
    if (position.halfmoves >= 100) return { winner: null, reason: 'the fifty-move rule' }

    // Threefold repetition: same placement, side to move, castling and en passant
    const key = (shown: string) => shown.split(' ').slice(0, 4).join(' ')
    const fens = [startFen.value, ...moves.value.slice(0, index.value).map((move) => move.fen)]
    const repeats = fens.filter((shown) => key(shown) === key(fen.value)).length
    if (repeats >= 3) return { winner: null, reason: 'threefold repetition' }
    return null
  })

  const isAtStart = computed(() => index.value === 0)
  const isAtEnd = computed(() => index.value >= moves.value.length)

  /** Plays a move from the shown position. Returns false if it isn't legal. */
  function playMove(raw: Move): boolean {
    const position = positionFromFen(fen.value)
    if (!position) return false
    const move = normalizeMove(position, raw)
    if (!position.isLegal(move)) return false

    const uci = standardUci(position, move)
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
    outcome,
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
