/**
 * The coach: explains a move in plain words, from the engine's evaluations before and after it.
 * It runs entirely in the browser with simple board checks (hanging pieces, forks, mates, missed
 * captures) and the engine's own lines, so it needs no outside service. Everything it says comes
 * from Stockfish's moves and the board: a material claim is only made when the line actually
 * wins that material and the evaluation agrees.
 */
import { attacks } from 'chessops/attacks'
import { Chess, normalizeMove } from 'chessops/chess'
import { parseFen } from 'chessops/fen'
import { parseSan } from 'chessops/san'
import { isNormal, type Color, type NormalMove, type Role } from 'chessops/types'
import { makeSquare, opposite, parseUci } from 'chessops/util'
import { formatEval } from './gameAnalysis'
import { readLine, type EngineLine } from './lines'
import { whiteWinPercent, type MoveGrade, type PositionEval } from './moveScoring'

export interface CoachInput {
  fenBefore: string
  san: string // The move played
  before: PositionEval // Evaluation of fenBefore; its best move is the engine's choice there
  after: PositionEval // Evaluation after the move; its best move is the opponent's best reply
  grade: MoveGrade | null
  previousGrade?: MoveGrade | null // The grade of the opponent's move just before
}

export type CoachTone = 'best' | 'good' | MoveGrade

/** A kind of error, used to spot what a player keeps getting wrong over a game. */
export type AllowedMotif = 'mate' | 'hanging' | 'fork' | 'material'
export type MissedMotif = 'mate' | 'material' | 'fork'

/** An engine line the coach shows, which can be played out on the board. */
export interface CoachLine {
  kind: 'refutation' | 'better'
  line: EngineLine // As written: a refutation starts with the move that was played
  // What to play on the board, and from where: a refutation starts after the move played
  boardMoves: string[]
  from: 'before' | 'after'
}

export interface CoachComment {
  tone: CoachTone
  headline: string
  details: string[]
  lines: CoachLine[]
  allowed: AllowedMotif | null
  missed: MissedMotif | null
}

const VALUES: Record<Role, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 100 }

const SIDE: Record<Color, string> = { white: 'White', black: 'Black' }

const bare = (san: string | null | undefined) => san?.replace(/[+#!?]/g, '') ?? null

function positionFromFen(fen: string): Chess | null {
  const setup = parseFen(fen)
  if (setup.isErr) return null
  const position = Chess.fromSetup(setup.value)
  return position.isOk ? position.value : null
}

/** A UCI or SAN move as a normal (non-drop) move in this position, castling normalized. */
function toMove(position: Chess, move: string, notation: 'uci' | 'san'): NormalMove | null {
  const parsed = notation === 'uci' ? parseUci(move) : parseSan(position, move)
  if (!parsed || !isNormal(parsed)) return null
  const normal = normalizeMove(position, parsed)
  return isNormal(normal) && position.isLegal(normal) ? normal : null
}

/** The winning chances of `color`, 0 to 100. */
function winPercentFor(color: Color, evaluation: PositionEval): number {
  const white = whiteWinPercent(evaluation.cp)
  return color === 'white' ? white : 100 - white
}

function describeStanding(winPercent: number): string {
  if (winPercent >= 85) return 'winning'
  if (winPercent >= 65) return 'clearly better'
  if (winPercent >= 55) return 'slightly better'
  if (winPercent > 45) return 'about equal'
  if (winPercent > 35) return 'slightly worse'
  if (winPercent > 15) return 'clearly worse'
  return 'losing'
}

/** Moves to mate for `color`, or null if `color` has no forced mate. */
function mateFor(color: Color, evaluation: PositionEval): number | null {
  if (evaluation.mate === null || evaluation.mate === 0) return null
  const whiteMates = evaluation.mate > 0
  return whiteMates === (color === 'white') ? Math.abs(evaluation.mate) : null
}

const isDefended = (position: Chess, square: number, by: Color) =>
  position.kingAttackers(square, by, position.board.occupied).nonEmpty()

interface Capture {
  role: Role // The piece taken
  square: string
  capturer: Role
  wins: boolean // Undefended, or worth more than the piece that takes it
}

/** What a move captures, and whether it simply wins that piece. */
function describeCapture(position: Chess, move: NormalMove): Capture | null {
  const victim = position.board.get(move.to)
  const capturer = position.board.get(move.from)
  if (!victim || !capturer || victim.color === capturer.color) return null

  const after = position.clone()
  after.play(move)
  const recapturable = isDefended(after, move.to, victim.color)
  return {
    role: victim.role,
    square: makeSquare(move.to),
    capturer: capturer.role,
    wins: !recapturable || VALUES[victim.role] > VALUES[capturer.role],
  }
}

/** The pieces a move attacks at once: two or more valuable targets make a fork. */
function describeFork(position: Chess, move: NormalMove): Role[] | null {
  const piece = position.board.get(move.from)
  if (!piece) return null

  const after = position.clone()
  after.play(move)
  if (after.isCheckmate()) return null

  const enemy = opposite(piece.color)
  const targets = attacks(piece, move.to, after.board.occupied).intersect(after.board[enemy])
  // The forking piece must survive long enough to take something
  const safe = !isDefended(after, move.to, enemy) || VALUES[piece.role] <= 1

  const valuable: Role[] = []
  for (const square of targets) {
    const target = after.board.get(square)!
    if (target.role === 'pawn') continue
    if (
      target.role === 'king' ||
      VALUES[target.role] > VALUES[piece.role] ||
      !isDefended(after, square, enemy)
    ) {
      valuable.push(target.role)
    }
  }
  return valuable.length >= 2 && (safe || valuable.includes('king')) ? valuable : null
}

const listRoles = (roles: Role[]) => {
  const names = [...roles].sort((a, b) => (a === 'king' ? -1 : b === 'king' ? 1 : 0))
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
    : names[0]!
}

const article = (word: string) => (/^[aeiou]/.test(word) ? `an ${word}` : `a ${word}`)

function gradeHeadline(san: string, grade: MoveGrade): string {
  if (grade === 'blunder') return `${san} is a blunder.`
  if (grade === 'mistake') return `${san} is a mistake.`
  return `${san} is an inaccuracy.`
}

/** Why a bad move was bad: what the opponent can now do. */
function explainThreat(
  input: CoachInput,
  mover: Color,
  played: NormalMove,
): { details: string[]; motif: AllowedMotif | null } {
  const details: string[] = []
  const opponent = opposite(mover)
  const position = positionFromFen(input.fenBefore)
  if (!position) return { details, motif: null }
  const afterMove = position.clone()
  afterMove.play(played)

  const mateAgainst = mateFor(opponent, input.after)
  if (mateAgainst !== null) {
    const start = input.after.bestSan ? `, starting with ${input.after.bestSan}` : ''
    details.push(
      mateAgainst === 1
        ? `It allows ${input.after.bestSan ?? 'mate'}, checkmate.`
        : `It allows ${SIDE[opponent]} a forced mate in ${mateAgainst}${start}.`,
    )
    return { details, motif: 'mate' }
  }

  const reply = input.after.best ? toMove(afterMove, input.after.best, 'uci') : null
  if (!reply) return { details, motif: null }
  const replySan = input.after.bestSan ?? makeSquare(reply.to)

  // Taking back on the square the move just captured on is a trade, not a loss, unless the piece
  // given up is worth more
  const gained = position.board.get(played.to)
  const capture = describeCapture(afterMove, reply)
  const isTrade =
    !!capture &&
    !!gained &&
    gained.color !== mover &&
    reply.to === played.to &&
    VALUES[capture.role] <= VALUES[gained.role]
  if (capture?.wins && !isTrade) {
    const movedHere = reply.to === played.to
    const where = `${capture.role} on ${capture.square}`
    if (movedHere) {
      details.push(
        isDefended(afterMove, reply.to, mover)
          ? `The ${where} can be taken by a cheaper piece: ${replySan} wins material.`
          : `It puts the ${where} where it can simply be taken: ${replySan}.`,
      )
    } else {
      const wasSafe = (() => {
        const threatened = position.clone()
        // Was the piece already hanging before the move? Check by giving the opponent the move.
        threatened.turn = opponent
        threatened.epSquare = undefined
        const sameReply = toMove(threatened, input.after.best!, 'uci')
        return !sameReply || !describeCapture(threatened, sameReply)?.wins
      })()
      details.push(
        wasSafe
          ? `It leaves the ${where} unprotected, and ${SIDE[opponent]} takes it with ${replySan}.`
          : `The ${where} was under attack and still is: ${SIDE[opponent]} takes it with ${replySan}.`,
      )
    }
    // A pawn left en prise is lost material, not a hanging piece
    return { details, motif: capture.role === 'pawn' ? null : 'hanging' }
  }

  const fork = describeFork(afterMove, reply)
  if (fork) {
    const forker = afterMove.board.get(reply.from)!.role
    details.push(
      `It allows ${replySan}, ${article(forker)} fork that attacks the ${listRoles(fork)} at once.`,
    )
    return { details, motif: 'fork' }
  }

  // Without a simple tactic, the engine's line shows what happens. Only when there is no line
  // does the coach fall back to naming the reply.
  if (!input.after.pv || input.after.pv.length < 2) {
    const check = afterMove.clone()
    check.play(reply)
    details.push(
      check.isCheck()
        ? `${SIDE[opponent]} answers with ${replySan}, a strong check.`
        : `${SIDE[opponent]}'s best reply is ${replySan}.`,
    )
  }
  return { details, motif: null }
}

/** What the player could have done instead. */
function explainMissed(
  input: CoachInput,
  mover: Color,
): { details: string[]; motif: MissedMotif | null } {
  const position = positionFromFen(input.fenBefore)
  const best = input.before.best && position ? toMove(position, input.before.best, 'uci') : null
  const bestSan = input.before.bestSan
  if (!position || !best || !bestSan) return { details: [], motif: null }

  const mate = mateFor(mover, input.before)
  if (mate !== null) {
    return {
      details: [
        mate === 1
          ? `${bestSan} was checkmate.`
          : `${SIDE[mover]} had a forced mate in ${mate}, starting with ${bestSan}.`,
      ],
      motif: 'mate',
    }
  }

  const capture = describeCapture(position, best)
  if (capture?.wins) {
    return {
      details: [`${SIDE[mover]} missed ${bestSan}, which wins the ${capture.role}.`],
      motif: 'material',
    }
  }

  const fork = describeFork(position, best)
  if (fork) {
    const forker = position.board.get(best.from)!.role
    return {
      details: [
        `${SIDE[mover]} missed ${bestSan}, ${article(forker)} fork of the ${listRoles(fork)}.`,
      ],
      motif: 'fork',
    }
  }

  // The better move's full line is shown instead, when there is one
  if (input.before.pv && input.before.pv.length >= 2) return { details: [], motif: null }
  return { details: [`Better was ${bestSan}.`], motif: null }
}

/**
 * Keeps a line's material claim only when the evaluation backs it up, so a line cut off in the
 * middle of an exchange, or a plain recapture, is never sold as winning material.
 */
function trustedLine(line: EngineLine | null, evaluation: PositionEval): EngineLine | null {
  if (!line?.outcome) return line
  const winnerMates = mateFor(line.outcome.winner, evaluation) !== null
  const winnerCp = line.outcome.winner === 'white' ? evaluation.cp : -evaluation.cp
  const needed = Math.min(400, 50 * line.outcome.points)
  return winnerMates || winnerCp >= needed ? line : { ...line, outcome: null }
}

const toUci = (move: NormalMove) =>
  `${makeSquare(move.from)}${makeSquare(move.to)}${move.promotion?.[0] ?? ''}`

/** The engine's lines for a bad move: what the opponent does now, and what was better. */
function buildLines(input: CoachInput, mover: Color, played: NormalMove): CoachLine[] {
  const lines: CoachLine[] = []

  // The played move starts the line, so whatever it captured is counted too
  const afterPv = input.after.pv ?? []
  if (afterPv.length > 0) {
    const line = trustedLine(readLine(input.fenBefore, [toUci(played), ...afterPv]), input.after)
    if (line && line.moves.length > 1) {
      // A refutation only reports material the opponent wins
      const outcome = line.outcome?.winner === mover ? null : line.outcome
      lines.push({
        kind: 'refutation',
        line: { ...line, outcome },
        boardMoves: afterPv,
        from: 'after',
      })
    }
  }

  const beforePv = input.before.pv ?? []
  if (beforePv.length > 0 && bare(input.san) !== bare(input.before.bestSan)) {
    const line = trustedLine(readLine(input.fenBefore, beforePv), input.before)
    if (line) {
      const outcome = line.outcome?.winner === mover ? line.outcome : null
      lines.push({
        kind: 'better',
        line: { ...line, outcome },
        boardMoves: beforePv,
        from: 'before',
      })
    }
  }
  return lines
}

function describeSwing(mover: Color, input: CoachInput): string {
  const before = describeStanding(winPercentFor(mover, input.before))
  const after = describeStanding(winPercentFor(mover, input.after))
  const scores = `(${formatEval(input.before)} → ${formatEval(input.after)})`
  if (before === after) return `${SIDE[mover]} is still ${after}, but with less margin ${scores}.`
  return `${SIDE[mover]} goes from ${before} to ${after} ${scores}.`
}

/** Explains the move. Returns null when the move can't be read in this position. */
export function coachMove(input: CoachInput): CoachComment | null {
  const position = positionFromFen(input.fenBefore)
  if (!position) return null
  const mover = position.turn
  const played = toMove(position, input.san, 'san')
  if (!played) return null

  const isBest = bare(input.san) === bare(input.before.bestSan)
  const opponentErred = input.previousGrade === 'mistake' || input.previousGrade === 'blunder'

  if (input.after.mate === 0) {
    return {
      tone: 'best',
      headline: `${input.san} is checkmate.`,
      details: [],
      lines: [],
      allowed: null,
      missed: null,
    }
  }

  if (!input.grade) {
    const details: string[] = []
    const capture = describeCapture(position, played)
    const fork = describeFork(position, played)
    const mate = mateFor(mover, input.after)
    if (mate !== null) {
      details.push(`${SIDE[mover]} now has a forced mate in ${mate}.`)
    } else if (fork) {
      details.push(`It forks the ${listRoles(fork)}.`)
    } else if (capture?.wins) {
      details.push(`It wins the ${capture.role} on ${capture.square}.`)
    }
    if (opponentErred) details.push(`It makes the most of ${SIDE[opposite(mover)]}'s last move.`)
    if (!isBest && input.before.bestSan) {
      details.push(`The engine slightly preferred ${input.before.bestSan}.`)
    }
    return {
      tone: isBest ? 'best' : 'good',
      headline: isBest ? `${input.san} is the best move.` : `${input.san} is a good move.`,
      details,
      lines: [],
      allowed: null,
      missed: null,
    }
  }

  const threat = explainThreat(input, mover, played)
  const missed = explainMissed(input, mover)
  const lines = buildLines(input, mover, played)

  const details = [...threat.details]
  if (opponentErred) {
    details.push(
      `${SIDE[opposite(mover)]}'s last move was a mistake, and this lets the chance slip.`,
    )
  }
  details.push(...missed.details)
  // Once the move allows mate, the swing in numbers says nothing more
  if (threat.motif !== 'mate') details.push(describeSwing(mover, input))

  const refutation = lines.find((line) => line.kind === 'refutation')?.line.outcome
  const better = lines.find((line) => line.kind === 'better')?.line.outcome
  return {
    tone: input.grade,
    headline: gradeHeadline(input.san, input.grade),
    details,
    lines,
    allowed: threat.motif ?? (refutation ? 'material' : null),
    missed: missed.motif ?? (better ? 'material' : null),
  }
}
