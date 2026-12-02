/**
 * Moves played on a free board, kept like on a game's page: the first line played is the main
 * line, and playing something else from an earlier position starts a variation under that move,
 * so no line is ever lost. Same rules as variations in the game store, and the same shapes, so
 * the game page's MoveList shows them.
 */
import { computed, ref } from 'vue'
import { normalizeMove } from 'chessops/chess'
import { chessgroundDests, chessgroundMove } from 'chessops/compat'
import { makeFen } from 'chessops/fen'
import { makeSan } from 'chessops/san'
import type { Color, Move, SquareName } from 'chessops/types'
import { isNormal } from 'chessops/types'
import { parseSquare, parseUci } from 'chessops/util'
import { positionFromFen } from '@/services/openingBook'
import { fenError, standardUci, START_FEN } from './useBoardLine'
import type { Variation, VariationMove } from '@/services/variations'

export interface TreeMove extends VariationMove {
  uci: string // Standard UCI, castling as "e1g1"
}

export interface TreeVariation extends Variation {
  moves: TreeMove[]
}

export function useAnalysisTree(initialFen = START_FEN) {
  const startFen = ref(initialFen)
  const mainLine = ref<TreeMove[]>([])
  const variations = ref<TreeVariation[]>([])
  const currentMoveIndex = ref(0) // Main-line moves played to reach the position (or the branch point)
  const activeVariation = ref<{ id: number; ply: number } | null>(null) // ply 1 is its first move
  let nextVariationId = 1

  const currentVariation = computed(() =>
    activeVariation.value
      ? (variations.value.find((variation) => variation.id === activeVariation.value!.id) ?? null)
      : null,
  )

  const current = computed<TreeMove | null>(() => {
    if (currentVariation.value && activeVariation.value) {
      return currentVariation.value.moves[activeVariation.value.ply - 1] ?? null
    }
    return mainLine.value[currentMoveIndex.value - 1] ?? null
  })

  const fen = computed(() => current.value?.fen ?? startFen.value)
  const lastMove = computed(() => current.value?.lastMove ?? null)
  const check = computed<Color | false>(() => {
    if (current.value) return current.value.check
    const position = positionFromFen(startFen.value)
    return position?.isCheck() ? position.turn : false
  })
  const dests = computed(() => {
    const position = positionFromFen(fen.value)
    return position ? chessgroundDests(position) : new Map<SquareName, SquareName[]>()
  })

  /** Every position from the start to the shown one, for naming the opening. */
  const pathFens = computed(() => {
    const fens = [startFen.value, ...mainLine.value.slice(0, currentMoveIndex.value).map((m) => m.fen)]
    if (currentVariation.value && activeVariation.value) {
      fens.push(...currentVariation.value.moves.slice(0, activeVariation.value.ply).map((m) => m.fen))
    }
    return fens
  })

  /** The moves from the start to the shown position, e.g. for a link to another tool. */
  const pathUci = computed(() => {
    const moves = mainLine.value.slice(0, currentMoveIndex.value).map((m) => m.uci)
    if (currentVariation.value && activeVariation.value) {
      moves.push(...currentVariation.value.moves.slice(0, activeVariation.value.ply).map((m) => m.uci))
    }
    return moves
  })

  const isAtStart = computed(() => !activeVariation.value && currentMoveIndex.value === 0)
  const isAtEnd = computed(() => {
    if (currentVariation.value && activeVariation.value) {
      return activeVariation.value.ply >= currentVariation.value.moves.length
    }
    return currentMoveIndex.value >= mainLine.value.length
  })

  function makeMove(raw: Move): TreeMove | null {
    const position = positionFromFen(fen.value)
    if (!position) return null
    const move = normalizeMove(position, raw)
    if (!position.isLegal(move)) return null
    const uci = standardUci(position, move)
    const san = makeSan(position, move)
    const color = position.turn
    const moveNumber = position.fullmoves
    position.play(move)
    return {
      uci,
      san,
      color,
      moveNumber,
      fen: makeFen(position.toSetup()),
      lastMove: chessgroundMove(move),
      check: position.isCheck() ? position.turn : false,
    }
  }

  /** Plays a move from the shown position. Returns false if it isn't legal. */
  function play(raw: Move): boolean {
    const move = makeMove(raw)
    if (!move) return false

    const variation = currentVariation.value
    const ply = activeVariation.value?.ply ?? 0
    const startIndex = variation?.startIndex ?? currentMoveIndex.value

    if (!variation) {
      // The main line's own next move just steps forward; at its end, the move extends it
      if (mainLine.value[startIndex]?.fen === move.fen) {
        currentMoveIndex.value = startIndex + 1
        return true
      }
      if (startIndex === mainLine.value.length) {
        mainLine.value = [...mainLine.value, move]
        currentMoveIndex.value = startIndex + 1
        return true
      }
    }

    const line = [...(variation?.moves.slice(0, ply) ?? []), move]
    const known = variations.value.find(
      (other) =>
        other.startIndex === startIndex &&
        line.every((lineMove, index) => other.moves[index]?.fen === lineMove.fen),
    )
    if (known) {
      currentMoveIndex.value = startIndex
      activeVariation.value = { id: known.id, ply: line.length }
      return true
    }

    // At the end of a variation the move extends it; elsewhere it starts a new one
    if (variation && ply === variation.moves.length) {
      variation.moves.push(move)
      activeVariation.value = { id: variation.id, ply: line.length }
      return true
    }

    const created: TreeVariation = { id: nextVariationId++, startIndex, moves: line }
    variations.value = [...variations.value, created]
    currentMoveIndex.value = startIndex
    activeVariation.value = { id: created.id, ply: line.length }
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
    return play({ from, to, promotion })
  }

  function playUci(uci: string): boolean {
    const move = parseUci(uci)
    return !!move && isNormal(move) && play(move)
  }

  /** Starts over from a position. Returns why the FEN was refused, or null. */
  function setPosition(newFen = START_FEN): string | null {
    const error = fenError(newFen)
    if (error) return error
    startFen.value = makeFen(positionFromFen(newFen.trim())!.toSetup())
    mainLine.value = []
    variations.value = []
    currentMoveIndex.value = 0
    activeVariation.value = null
    return null
  }

  function goToMove(index: number) {
    activeVariation.value = null
    currentMoveIndex.value = Math.max(0, Math.min(mainLine.value.length, index))
  }

  function goToVariationMove(id: number, ply: number) {
    const variation = variations.value.find((candidate) => candidate.id === id)
    if (!variation || ply < 1 || ply > variation.moves.length) return
    currentMoveIndex.value = variation.startIndex
    activeVariation.value = { id, ply }
  }

  function removeVariation(id: number) {
    if (activeVariation.value?.id === id) activeVariation.value = null
    variations.value = variations.value.filter((variation) => variation.id !== id)
  }

  function next() {
    if (currentVariation.value && activeVariation.value) {
      if (activeVariation.value.ply < currentVariation.value.moves.length) {
        activeVariation.value = { ...activeVariation.value, ply: activeVariation.value.ply + 1 }
      }
      return
    }
    if (currentMoveIndex.value < mainLine.value.length) currentMoveIndex.value++
  }

  function prev() {
    if (activeVariation.value) {
      // Stepping back from a variation's first move returns to where it branched
      if (activeVariation.value.ply > 1) {
        activeVariation.value = { ...activeVariation.value, ply: activeVariation.value.ply - 1 }
      } else activeVariation.value = null
      return
    }
    if (currentMoveIndex.value > 0) currentMoveIndex.value--
  }

  return {
    startFen,
    mainLine,
    mainLineSan: computed(() => mainLine.value.map((move) => move.san)),
    variations,
    currentMoveIndex,
    activeVariation,
    fen,
    lastMove,
    check,
    dests,
    pathFens,
    pathUci,
    isAtStart,
    isAtEnd,
    playBoardMove,
    playUci,
    setPosition,
    goToMove,
    goToVariationMove,
    removeVariation,
    next,
    prev,
    goToStart: () => goToMove(0),
    // Like on a game's page, the end is the main line's last move
    goToEnd: () => goToMove(mainLine.value.length),
  }
}

export type AnalysisTree = ReturnType<typeof useAnalysisTree>
