/**
 * The GM 2001 opening book, read in the browser, and the names of the positions it leads to.
 * Loaded the first time a tool needs them.
 */
import { Chess } from 'chessops/chess'
import { makeFen, parseFen } from 'chessops/fen'
import { makeSan } from 'chessops/san'
import { parseUci } from 'chessops/util'
import gm2001Url from '@/data/books/gm2001.bin?url'
import { PolyglotBook, polyglotKey } from './polyglot'

export interface OpeningName {
  eco: string
  name: string
}

export interface BookMove {
  uci: string
  san: string
  fen: string // The position after the move
  share: number // Share of the book's weight for this position, 0 to 1
  opening: OpeningName | null // The name of the position it leads to, if it has one
}

export interface OpeningData {
  book: PolyglotBook
  names: Map<bigint, OpeningName>
}

let loading: Promise<OpeningData> | null = null

/** Loads the book and the opening names once, and shares them between pages. */
export function loadOpeningData(): Promise<OpeningData> {
  loading ??= (async () => {
    const [response, namesModule] = await Promise.all([
      fetch(gm2001Url),
      import('@/data/openingNames.json'),
    ])
    if (!response.ok) throw new Error('Could not load the opening book.')
    const book = new PolyglotBook(await response.arrayBuffer())
    const names = new Map<bigint, OpeningName>()
    for (const [key, [eco, name]] of Object.entries(
      namesModule.default as Record<string, string[]>,
    )) {
      names.set(BigInt(`0x${key}`), { eco: eco!, name: name! })
    }
    return { book, names }
  })()
  // A failed load can be tried again later
  loading.catch(() => (loading = null))
  return loading
}

export function positionFromFen(fen: string): Chess | null {
  const setup = parseFen(fen)
  if (setup.isErr) return null
  const position = Chess.fromSetup(setup.value)
  return position.isOk ? position.value : null
}

export function openingName(data: OpeningData, fen: string): OpeningName | null {
  const position = positionFromFen(fen)
  return position ? (data.names.get(polyglotKey(position)) ?? null) : null
}

/** Every move the book knows for the position, the most played first. */
export function bookMoves(data: OpeningData, fen: string): BookMove[] {
  const position = positionFromFen(fen)
  if (!position) return []
  const entries = data.book.find(polyglotKey(position))
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0)
  const moves: BookMove[] = []

  for (const entry of entries) {
    const move = parseUci(entry.uci)
    if (!move || !position.isLegal(move)) continue // A damaged entry or a key collision
    const after = position.clone()
    after.play(move)
    moves.push({
      uci: entry.uci,
      san: makeSan(position, move),
      fen: makeFen(after.toSetup()),
      // A position with only zero weights still lists its moves, as equally likely
      share: total > 0 ? entry.weight / total : 1 / entries.length,
      opening: data.names.get(polyglotKey(after)) ?? null,
    })
  }
  return moves.sort((a, b) => b.share - a.share)
}
