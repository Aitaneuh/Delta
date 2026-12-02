/**
 * The coach's game summary: what each player kept getting wrong in this game, from the move
 * grades, the coach's reading of each mistake and, when the PGN has them, the clocks. Every
 * sentence points at the moves it is based on.
 */
import { coachMove, type AllowedMotif, type MissedMotif } from './coach'
import type { MoveReport, PositionEval } from './moveScoring'
import { whiteWinPercent } from './moveScoring'
import { clocksAt, formatClock, formatSpent, type MoveTime, type TimeControl } from './moveTimes'
import type { BoardPosition } from './pgnParser'

export type Side = 'white' | 'black'
export type Phase = 'opening' | 'middlegame' | 'endgame'

export interface SummaryPoint {
  text: string
  plies: number[] // Board positions after each move it refers to, for links
}

export interface PlayerSummary {
  points: SummaryPoint[]
  takeaway: string | null
}

export interface SummaryInput {
  sans: string[]
  positions: BoardPosition[] // One more than sans: index 0 is the starting position
  evals: PositionEval[]
  reports: MoveReport[]
  moveTimes: MoveTime[] | null
  timeControl: TimeControl | null
}

interface PlayerError {
  ply: number // Index of the move in sans
  phase: Phase
  allowed: AllowedMotif | null
  missed: MissedMotif | null
  winDrop: number // Winning chances lost, 0 to 100
  clock: number | null // Seconds left before the move
  spent: number | null
}

const PIECE_VALUES: Record<string, number> = { q: 9, r: 5, b: 3, n: 3 }
const PHASE_NAMES: Record<Phase, string> = {
  opening: 'opening',
  middlegame: 'middlegame',
  endgame: 'endgame',
}

/** Opening for the first 10 moves each unless pieces are already off; endgame once few remain. */
export function gamePhase(fen: string, ply: number): Phase {
  let material = 0
  for (const char of fen.split(' ')[0]!.toLowerCase()) material += PIECE_VALUES[char] ?? 0
  if (material <= 26) return 'endgame'
  return ply < 20 && material >= 54 ? 'opening' : 'middlegame'
}

/** "14. Rxd6" or "14... Bc2". */
function moveLabel(fen: string, san: string): string {
  const [, turn, , , , fullmove] = fen.split(' ')
  return `${fullmove ?? '?'}${turn === 'b' ? '...' : '.'} ${san}`
}

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

const errorWord = (count: number) => (count === 1 ? 'mistake' : 'mistakes')

/** "2 of 3 mistakes", or "The only mistake" when there was one. */
function share(count: number, total: number): string {
  if (total === 1) return 'The only mistake'
  if (count === total) return total === 2 ? 'Both mistakes' : `All ${total} mistakes`
  return `${count} of ${total} ${errorWord(total)}`
}

function collectErrors(input: SummaryInput, side: Side): PlayerError[] {
  const errors: PlayerError[] = []
  input.reports.forEach((report, ply) => {
    if (report.color !== side) return
    if (report.grade !== 'mistake' && report.grade !== 'blunder') return
    const before = input.evals[ply]
    const after = input.evals[ply + 1]
    const position = input.positions[ply]
    if (!before || !after || !position) return

    const comment = coachMove({
      fenBefore: position.fen,
      san: input.sans[ply]!,
      before,
      after,
      grade: report.grade,
    })
    const winBefore = whiteWinPercent(before.cp)
    const winAfter = whiteWinPercent(after.cp)
    const clocks = input.moveTimes ? clocksAt(input.moveTimes, ply, input.timeControl) : null

    errors.push({
      ply,
      phase: gamePhase(position.fen, ply),
      allowed: comment?.allowed ?? null,
      missed: comment?.missed ?? null,
      winDrop: side === 'white' ? winBefore - winAfter : winAfter - winBefore,
      clock: clocks?.[side] ?? null,
      spent: input.moveTimes?.[ply]?.spent ?? null,
    })
  })
  return errors
}

const ALLOWED_TEXT: Record<AllowedMotif, (count: number) => string> = {
  hanging: (n) => `Left a piece where it could simply be taken ${n === 1 ? 'once' : `${n} times`}`,
  fork: (n) => `Walked into a fork ${n === 1 ? 'once' : `${n} times`}`,
  mate: (n) => `Allowed a forced mate ${n === 1 ? 'once' : `${n} times`}`,
  material: (n) => `Lost material to a forcing line ${n === 1 ? 'once' : `${n} times`}`,
}

const MISSED_TEXT: Record<MissedMotif, (count: number) => string> = {
  mate: (n) => `Missed a forced mate ${n === 1 ? 'once' : `${n} times`}`,
  material: (n) => `Missed a chance to win material ${n === 1 ? 'once' : `${n} times`}`,
  fork: (n) => `Missed a fork ${n === 1 ? 'once' : `${n} times`}`,
}

/** Summarizes one player's game. Returns null until every move has been evaluated. */
export function summarizePlayer(input: SummaryInput, side: Side): PlayerSummary | null {
  if (input.evals.length < input.positions.length) return null
  const errors = collectErrors(input, side)
  const toPly = (error: PlayerError) => error.ply + 1

  if (errors.length === 0) {
    return {
      points: [{ text: 'No mistakes or blunders in this game.', plies: [] }],
      takeaway: null,
    }
  }

  const points: SummaryPoint[] = []
  const reasons: { count: number; takeaway: string }[] = []

  // The move that cost the most
  const worst = errors.reduce((a, b) => (b.winDrop > a.winDrop ? b : a))
  if (worst.winDrop >= 20) {
    points.push({
      text: `Costliest move, losing ${Math.round(worst.winDrop)}% winning chances:`,
      plies: [toPly(worst)],
    })
  }

  // What kept going wrong
  for (const motif of ['mate', 'hanging', 'fork', 'material'] as const) {
    const matching = errors.filter((error) => error.allowed === motif)
    if (matching.length)
      points.push({ text: `${ALLOWED_TEXT[motif](matching.length)}.`, plies: matching.map(toPly) })
  }
  for (const motif of ['mate', 'material', 'fork'] as const) {
    const matching = errors.filter((error) => error.missed === motif)
    if (matching.length)
      points.push({ text: `${MISSED_TEXT[motif](matching.length)}.`, plies: matching.map(toPly) })
  }

  const allowedTactics = errors.filter((error) => error.allowed === 'hanging')
  const allowedForcing = errors.filter((error) => error.allowed && error.allowed !== 'hanging')
  const missedChances = errors.filter((error) => error.missed)
  reasons.push(
    {
      count: allowedTactics.length,
      takeaway: 'Before each move, check which of your pieces it leaves undefended.',
    },
    {
      count: allowedForcing.length,
      takeaway: "Before each move, look at your opponent's checks, captures and forks in reply.",
    },
    {
      count: missedChances.length,
      takeaway: 'On every move, look at your own checks and captures first: chances were missed.',
    },
  )

  // When the mistakes came
  if (errors.length >= 2) {
    for (const phase of ['opening', 'middlegame', 'endgame'] as const) {
      const inPhase = errors.filter((error) => error.phase === phase)
      if (inPhase.length >= 2 && inPhase.length / errors.length >= 2 / 3) {
        points.push({
          text: `${share(inPhase.length, errors.length)} came in the ${PHASE_NAMES[phase]}.`,
          plies: inPhase.map(toPly),
        })
        reasons.push({
          count: inPhase.length - 1,
          takeaway: `Most errors came in the ${PHASE_NAMES[phase]}: that phase is worth studying.`,
        })
      }
    }
  }

  // Time trouble and rushed moves, when the PGN has clocks or move times
  if (input.moveTimes) {
    const base = input.timeControl?.base
    const lowClock = base ? Math.max(10, base * 0.1) : 30
    const inTimeTrouble = errors.filter((error) => error.clock !== null && error.clock < lowClock)
    if (inTimeTrouble.length && inTimeTrouble.length / errors.length >= 0.5) {
      points.push({
        text: `${share(inTimeTrouble.length, errors.length)} came with under ${formatClock(lowClock)} on the clock.`,
        plies: inTimeTrouble.map(toPly),
      })
      reasons.push({
        count: inTimeTrouble.length,
        takeaway: 'Spend less time early on, so there is time left for the hard positions.',
      })
    }

    // Moves after the opening, so instant book moves don't lower the usual pace
    const usual = median(
      input.moveTimes
        .filter((_, ply) => ply >= 16 && input.reports[ply]?.color === side)
        .map((time) => time.spent)
        .filter((spent): spent is number => spent !== null),
    )
    if (usual !== null && usual >= 1) {
      const rushed = errors.filter(
        (error) =>
          error.spent !== null && error.spent < usual * 0.4 && !inTimeTrouble.includes(error),
      )
      if (rushed.length && rushed.length / errors.length >= 0.5) {
        points.push({
          text: `${share(rushed.length, errors.length)} ${rushed.length === 1 && errors.length === 1 ? 'was' : 'were'} played quickly, much faster than the usual ${formatSpent(usual)} per move.`,
          plies: rushed.map(toPly),
        })
        reasons.push({
          count: rushed.length,
          takeaway: 'Slow down when the position is sharp: the errors came on quick moves.',
        })
      }
    }
  }

  const top = reasons.reduce<{ count: number; takeaway: string } | null>(
    (best, reason) => (reason.count > (best?.count ?? 0) ? reason : best),
    null,
  )
  return { points, takeaway: top?.takeaway ?? null }
}

export function moveLabelAt(input: Pick<SummaryInput, 'positions' | 'sans'>, ply: number): string {
  return moveLabel(input.positions[ply - 1]!.fen, input.sans[ply - 1]!)
}
