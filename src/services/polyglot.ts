/**
 * Polyglot opening books: the .bin format chess engines read their book moves from.
 * Each 16-byte entry holds a position's key, a move and a weight, sorted by key.
 * See http://hgm.nubati.net/book_format.html
 */
import type { Chess } from 'chessops/chess'
import type { Role } from 'chessops/types'
import { POLYGLOT_RANDOM } from './polyglotRandom'

export interface BookEntry {
  uci: string // Castling is written as the king taking its own rook, e.g. "e1h1"
  weight: number
}

const ENTRY_SIZE = 16
const ROLE_INDEX: Record<Role, number> = {
  pawn: 0,
  knight: 1,
  bishop: 2,
  rook: 3,
  queen: 4,
  king: 5,
}
const PROMOTIONS = ['', 'n', 'b', 'r', 'q']
const FILES = 'abcdefgh'

/** The position's Polyglot key. Standard chess only. */
export function polyglotKey(position: Chess): bigint {
  let key = 0n

  for (const square of position.board.occupied) {
    const piece = position.board.get(square)!
    const kind = 2 * ROLE_INDEX[piece.role] + (piece.color === 'white' ? 1 : 0)
    key ^= POLYGLOT_RANDOM[64 * kind + square]!
  }

  // Castling rights are kept as the rooks that can still castle
  const rights = position.castles.castlingRights
  if (rights.has(7)) key ^= POLYGLOT_RANDOM[768]! // White short (h1)
  if (rights.has(0)) key ^= POLYGLOT_RANDOM[769]! // White long (a1)
  if (rights.has(63)) key ^= POLYGLOT_RANDOM[770]! // Black short (h8)
  if (rights.has(56)) key ^= POLYGLOT_RANDOM[771]! // Black long (a8)

  // The en passant file only counts when a pawn of the side to move stands next to it
  const ep = position.epSquare
  if (ep !== undefined) {
    const file = ep % 8
    const rank = position.turn === 'white' ? 4 : 3 // Where a capturing pawn would stand
    const capturers = [file - 1, file + 1].filter((f) => f >= 0 && f < 8)
    const canCapture = capturers.some((f) => {
      const piece = position.board.get(rank * 8 + f)
      return piece?.role === 'pawn' && piece.color === position.turn
    })
    if (canCapture) key ^= POLYGLOT_RANDOM[772 + file]!
  }

  if (position.turn === 'white') key ^= POLYGLOT_RANDOM[780]!
  return key
}

function decodeMove(raw: number): string {
  const square = (index: number) => FILES[index & 7]! + ((index >> 3) + 1)
  const to = raw & 0x3f
  const from = (raw >> 6) & 0x3f
  return square(from) + square(to) + (PROMOTIONS[(raw >> 12) & 7] ?? '')
}

export class PolyglotBook {
  private view: DataView
  private size: number

  constructor(data: ArrayBuffer) {
    this.view = new DataView(data)
    this.size = Math.floor(data.byteLength / ENTRY_SIZE)
  }

  get entryCount(): number {
    return this.size
  }

  private keyAt(index: number): bigint {
    return this.view.getBigUint64(index * ENTRY_SIZE)
  }

  /** The book's moves for a position, most played first. */
  find(key: bigint): BookEntry[] {
    // First entry whose key is not below the one searched for
    let low = 0
    let high = this.size
    while (low < high) {
      const middle = (low + high) >> 1
      if (this.keyAt(middle) < key) low = middle + 1
      else high = middle
    }

    const entries: BookEntry[] = []
    for (let index = low; index < this.size && this.keyAt(index) === key; index++) {
      const offset = index * ENTRY_SIZE
      entries.push({
        uci: decodeMove(this.view.getUint16(offset + 8)),
        weight: this.view.getUint16(offset + 10),
      })
    }
    return entries.sort((a, b) => b.weight - a.weight)
  }
}
