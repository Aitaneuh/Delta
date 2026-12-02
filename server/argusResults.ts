/** Checking the game results the Play Argus page reports. Kept apart from the database. */

const REASONS = new Set([
  'checkmate',
  'resignation',
  'stalemate',
  'insufficient material',
  'the fifty-move rule',
  'threefold repetition',
])
const VERSION = /^v\d{1,2}$/
const WINNERS = new Set(['argus', 'player', 'draw'])
const COLORS = new Set(['white', 'black'])

interface ResultBody {
  version?: unknown
  winner?: unknown
  reason?: unknown
  playerColor?: unknown
  plies?: unknown
  moveTimeMs?: unknown
}

export interface ArgusResult {
  version: string
  winner: 'argus' | 'player' | 'draw'
  reason: string
  playerColor: 'white' | 'black'
  plies: number
  moveTimeMs: number
}

/** Checks a reported result, or returns null if it isn't a possible game result. */
export function parseArgusResult(raw: unknown): ArgusResult | null {
  const body = (raw && typeof raw === 'object' ? raw : {}) as ResultBody
  const { version, winner, reason, playerColor, plies, moveTimeMs } = body
  if (typeof version !== 'string' || !VERSION.test(version)) return null
  if (typeof winner !== 'string' || !WINNERS.has(winner)) return null
  if (typeof reason !== 'string' || !REASONS.has(reason)) return null
  if (typeof playerColor !== 'string' || !COLORS.has(playerColor)) return null
  if (typeof plies !== 'number' || !Number.isInteger(plies) || plies < 0 || plies > 2000) {
    return null
  }
  if (
    typeof moveTimeMs !== 'number' ||
    !Number.isInteger(moveTimeMs) ||
    moveTimeMs < 0 ||
    moveTimeMs > 60_000
  ) {
    return null
  }
  // A draw needs a drawing reason, a win a winning one
  if ((winner === 'draw') === (reason === 'checkmate' || reason === 'resignation')) return null
  return {
    version,
    winner: winner as ArgusResult['winner'],
    reason,
    playerColor: playerColor as ArgusResult['playerColor'],
    plies,
    moveTimeMs,
  }
}
