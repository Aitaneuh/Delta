/**
 * Engine lines: plays a line of UCI moves from a position, writes it in readable notation, and
 * works out what material it wins. Used by the coach so it can say what actually happens
 * instead of naming a single move.
 */
import { Chess, normalizeMove } from 'chessops/chess'
import { makeFen, parseFen } from 'chessops/fen'
import { makeSan } from 'chessops/san'
import { isNormal, type Color, type Role } from 'chessops/types'
import { opposite, parseUci } from 'chessops/util'

export interface LineMove {
  uci: string
  san: string
}

export interface MaterialOutcome {
  winner: Color
  points: number // Pawn = 1, knight and bishop = 3, rook = 5, queen = 9
  text: string // e.g. "Black wins a knight for a pawn."
}

export interface EngineLine {
  moves: LineMove[]
  notation: string // e.g. "26. Rxd6 Bc2 27. Ra6"
  outcome: MaterialOutcome | null // Null when material stays level
}

const VALUES: Record<Role, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 }
const ROLES: Role[] = ['queen', 'rook', 'bishop', 'knight', 'pawn']
const SIDE: Record<Color, string> = { white: 'White', black: 'Black' }
const NUMBERS = ['', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']

function positionFromFen(fen: string): Chess | null {
  const setup = parseFen(fen)
  if (setup.isErr) return null
  const position = Chess.fromSetup(setup.value)
  return position.isOk ? position.value : null
}

function countPieces(position: Chess): Record<Color, Record<Role, number>> {
  const empty = () => ({ pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0, king: 0 })
  const counts = { white: empty(), black: empty() }
  for (const square of position.board.occupied) {
    const piece = position.board.get(square)!
    counts[piece.color][piece.role]++
  }
  return counts
}

/** "a knight", "two pawns", "a rook and a pawn". */
function listPieces(roles: Role[]): string {
  const parts = ROLES.filter((role) => roles.includes(role)).map((role) => {
    const count = roles.filter((other) => other === role).length
    return `${NUMBERS[count] ?? count} ${role}${count > 1 ? 's' : ''}`
  })
  return parts.length > 1
    ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
    : parts[0]!
}

/**
 * If the line stops right after a capture, the capturing piece may simply be taken back. Counts
 * that recapture so a line cut off mid-exchange doesn't look like a win.
 */
function settleLastCapture(
  position: Chess,
  square: number,
  counts: Record<Color, Record<Role, number>>,
): void {
  const capturer = position.board.get(square)
  if (!capturer || capturer.role === 'king') return
  const taker = position.turn
  const attackers = position.kingAttackers(square, taker, position.board.occupied)
  if (attackers.isEmpty()) return

  const defended = position
    .kingAttackers(square, capturer.color, position.board.occupied.without(square))
    .nonEmpty()
  const cheapest = Math.min(
    ...[...attackers].map((from) => VALUES[position.board.get(from)!.role] || 100),
  )
  if (!defended) {
    counts[capturer.color][capturer.role]--
  } else if (cheapest < VALUES[capturer.role]) {
    // Taking back with a cheaper piece and losing it still wins the difference
    counts[capturer.color][capturer.role]--
    const cheapRole = ROLES.find((role) => VALUES[role] === cheapest)!
    counts[taker][cheapRole]--
  }
}

function describeOutcome(
  start: Record<Color, Record<Role, number>>,
  end: Record<Color, Record<Role, number>>,
): MaterialOutcome | null {
  const losses: Record<Color, Role[]> = { white: [], black: [] }
  const promoted: Record<Color, boolean> = { white: false, black: false }
  const points: Record<Color, number> = { white: 0, black: 0 }

  for (const color of ['white', 'black'] as const) {
    for (const role of ROLES) {
      const change = end[color][role] - start[color][role]
      points[color] += change * VALUES[role]
      if (change > 0) promoted[color] = true
      for (let i = 0; i < -change; i++) losses[color].push(role)
    }
  }

  const balance = points.white - points.black
  if (Math.abs(balance) < 1) return null
  const winner: Color = balance > 0 ? 'white' : 'black'
  const loser = opposite(winner)

  // A knight for a knight is a trade: only what is left over is worth mentioning
  const won = [...losses[loser]]
  const given: Role[] = []
  for (const role of losses[winner]) {
    const same = won.indexOf(role)
    if (same === -1) given.push(role)
    else won.splice(same, 1)
  }

  let text: string
  if (promoted[winner]) {
    text = `${SIDE[winner]} promotes a pawn and comes out ${Math.abs(balance)} points ahead.`
  } else if (
    won.length === 1 &&
    won[0] === 'rook' &&
    given.length === 1 &&
    VALUES[given[0]!] === 3
  ) {
    text = `${SIDE[winner]} wins the exchange (a rook for a ${given[0]}).`
  } else if (won.length > 0) {
    text = `${SIDE[winner]} wins ${listPieces(won)}${given.length ? ` for ${listPieces(given)}` : ''}.`
  } else {
    text = `${SIDE[winner]} comes out ${Math.abs(balance)} points ahead.`
  }
  return { winner, points: Math.abs(balance), text }
}

/** Plays a line from a position. Stops at the first move that isn't legal there. */
export function readLine(fen: string, uciMoves: string[]): EngineLine | null {
  const position = positionFromFen(fen)
  if (!position) return null
  const start = countPieces(position)

  const moves: LineMove[] = []
  const tokens: string[] = []
  let lastCapture: number | null = null

  for (const uci of uciMoves) {
    const parsed = parseUci(uci)
    if (!parsed || !isNormal(parsed)) break
    const move = normalizeMove(position, parsed)
    if (!isNormal(move) || !position.isLegal(move)) break

    if (position.turn === 'white') tokens.push(`${position.fullmoves}.`)
    else if (tokens.length === 0) tokens.push(`${position.fullmoves}...`)

    const san = makeSan(position, move)
    const isCapture =
      position.board.has(move.to) ||
      (position.board.get(move.from)?.role === 'pawn' && move.to === position.epSquare)
    position.play(move)
    moves.push({ uci, san })
    tokens.push(san)
    lastCapture = isCapture ? move.to : null
  }
  if (moves.length === 0) return null

  const end = countPieces(position)
  if (lastCapture !== null && !position.isCheckmate()) settleLastCapture(position, lastCapture, end)

  return { moves, notation: tokens.join(' '), outcome: describeOutcome(start, end) }
}

/** The position after one UCI move, or null if the move isn't legal there. */
export function fenAfterMove(fen: string, uci: string): string | null {
  const position = positionFromFen(fen)
  const parsed = parseUci(uci)
  if (!position || !parsed || !isNormal(parsed)) return null
  const move = normalizeMove(position, parsed)
  if (!position.isLegal(move)) return null
  position.play(move)
  return makeFen(position.toSetup())
}
