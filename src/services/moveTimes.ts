/**
 * Move times - Reads how long each move took and what was left on the clock from a PGN.
 *
 * Understands:
 * - [%clk 0:02:59.5]: time left after the move (Lichess, Chess.com and most GUIs)
 * - [%emt 0:00:04.8]: time spent on the move
 * - "+0.30/15 4.8s": the eval/depth/time comments written by engine tournaments (cutechess, ...)
 *
 * When only one of the two is in the PGN and the TimeControl tag is "base" or "base+increment",
 * the other is worked out from it.
 */
import { emptyHeaders, parseComment, parsePgn } from 'chessops/pgn'

export interface MoveTime {
  /** Seconds left on the mover's clock after the move */
  clock: number | null
  /** Seconds the move took */
  spent: number | null
}

export interface TimeControl {
  base: number
  increment: number
}

// "+0.30/15 4.8s", "-M3/20 1.2s", "0.00/57 0.28s"
const ENGINE_TIME = /(?:^|\s)[+-]?(?:\d+(?:\.\d+)?|M\d+)\/\d+\s+(\d+(?:\.\d+)?)s\b/

/** Reads "180", "180+2" or "60+0.6". Moves-per-session ("40/5400") and untimed games give null. */
export function parseTimeControl(timeControl: string | null | undefined): TimeControl | null {
  const match = timeControl?.trim().match(/^(\d+(?:\.\d+)?)(?:\+(\d+(?:\.\d+)?))?$/)
  if (!match) return null
  const base = parseFloat(match[1]!)
  if (base <= 0) return null
  return { base, increment: match[2] ? parseFloat(match[2]) : 0 }
}

function readComments(comments: string[] | undefined): MoveTime {
  let clock: number | null = null
  let spent: number | null = null
  for (const comment of comments ?? []) {
    const parsed = parseComment(comment)
    if (parsed.clock !== undefined) clock = parsed.clock
    if (parsed.emt !== undefined) spent = parsed.emt
    const engine = spent === null ? comment.match(ENGINE_TIME) : null
    if (engine) spent = parseFloat(engine[1]!)
  }
  return { clock, spent }
}

/** Fills each side's missing clocks or move times from the other and the time control. */
function fillGaps(times: MoveTime[], timeControl: TimeControl | null): void {
  for (const side of [0, 1]) {
    let previous: number | null = timeControl?.base ?? null
    for (let ply = side; ply < times.length; ply += 2) {
      const time = times[ply]!
      if (previous !== null && timeControl) {
        if (time.spent === null && time.clock !== null) {
          time.spent = Math.max(0, previous - time.clock + timeControl.increment)
        } else if (time.clock === null && time.spent !== null) {
          time.clock = Math.max(0, previous - time.spent + timeControl.increment)
        }
      }
      previous = time.clock
    }
  }
}

/**
 * Returns one entry per main-line move, or null when the PGN holds no timing at all.
 * The first entry is the first move played, so entry i belongs to board position i + 1.
 */
export function extractMoveTimes(pgn: string): MoveTime[] | null {
  const [game] = parsePgn(pgn, emptyHeaders)
  if (!game) return null

  const times = [...game.moves.mainlineNodes()].map((node) => readComments(node.data.comments))
  if (!times.some((time) => time.clock !== null || time.spent !== null)) return null

  fillGaps(times, parseTimeControl(game.headers.get('TimeControl')))
  return times
}

/**
 * Each side's clock in a board position: what was left after their last move, or the
 * starting time before they have moved.
 */
export function clocksAt(
  times: MoveTime[],
  positionIndex: number,
  timeControl: TimeControl | null,
): { white: number | null; black: number | null } {
  const lastClock = (side: 0 | 1): number | null => {
    for (let ply = positionIndex - 1; ply >= 0; ply--) {
      if (ply % 2 === side) return times[ply]?.clock ?? null
    }
    return timeControl?.base ?? null
  }
  return { white: lastClock(0), black: lastClock(1) }
}

/** "1:02:03", "2:59", or "0:09.4" in the last ten seconds. */
export function formatClock(seconds: number): string {
  const total = Math.max(0, seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  const twoDigits = (value: number) => String(Math.floor(value)).padStart(2, '0')

  if (hours > 0) return `${hours}:${twoDigits(minutes)}:${twoDigits(secs)}`
  if (total < 10) return `0:0${(Math.floor(secs * 10) / 10).toFixed(1)}`
  return `${minutes}:${twoDigits(secs)}`
}

/** "0.4s", "16s", "1:05". */
export function formatSpent(seconds: number): string {
  if (seconds < 10) return `${seconds.toFixed(1)}s`
  if (seconds < 60) return `${Math.round(seconds)}s`
  const rounded = Math.round(seconds)
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`
}
