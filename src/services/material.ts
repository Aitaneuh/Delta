/**
 * The material balance of a position, as Lichess shows it next to each player: the pieces a side
 * has taken that the other side hasn't taken back in kind, and its lead in points.
 */
export type MaterialRole = 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn'

export const PIECE_VALUES: Record<MaterialRole, number> = {
  queen: 9,
  rook: 5,
  bishop: 3,
  knight: 3,
  pawn: 1,
}

const ROLES: MaterialRole[] = ['queen', 'rook', 'bishop', 'knight', 'pawn']
const LETTERS: Record<string, MaterialRole> = {
  q: 'queen',
  r: 'rook',
  b: 'bishop',
  n: 'knight',
  p: 'pawn',
}

export interface SideMaterial {
  /** The opponent's pieces this side is up, most valuable first, e.g. ['knight', 'pawn']. */
  captured: MaterialRole[]
  /** Points ahead (0 when level or behind). */
  advantage: number
}

export type MaterialBalance = Record<'white' | 'black', SideMaterial>

/** Counts the pieces of each side in a FEN's placement. */
function countPieces(fen: string) {
  const counts = {
    white: { queen: 0, rook: 0, bishop: 0, knight: 0, pawn: 0 },
    black: { queen: 0, rook: 0, bishop: 0, knight: 0, pawn: 0 },
  }
  for (const char of fen.split(' ')[0] ?? '') {
    const role = LETTERS[char.toLowerCase()]
    if (!role) continue
    counts[char === char.toLowerCase() ? 'black' : 'white'][role]++
  }
  return counts
}

export function materialBalance(fen: string): MaterialBalance {
  const counts = countPieces(fen)
  const balance: MaterialBalance = {
    white: { captured: [], advantage: 0 },
    black: { captured: [], advantage: 0 },
  }
  let score = 0 // White's points minus Black's
  for (const role of ROLES) {
    const diff = counts.white[role] - counts.black[role]
    score += diff * PIECE_VALUES[role]
    // White having more of a role means White took those pieces from Black (or promoted)
    const side = diff > 0 ? 'white' : 'black'
    for (let i = 0; i < Math.abs(diff); i++) balance[side].captured.push(role)
  }
  if (score > 0) balance.white.advantage = score
  if (score < 0) balance.black.advantage = -score
  return balance
}
