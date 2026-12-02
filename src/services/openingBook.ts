/**
 * The opening books our bots play from (Argus uses GM 2001, the Python bot uses Titans), read in
 * the browser, and the names of the positions they lead to. Loaded the first time a tool needs them.
 */
import { Chess } from 'chessops/chess'
import { makeFen, parseFen } from 'chessops/fen'
import { makeSan } from 'chessops/san'
import { parseUci } from 'chessops/util'
import gm2001Url from '@/data/books/gm2001.bin?url'
import titansUrl from '@/data/books/titans.bin?url'
import { PolyglotBook, polyglotKey } from './polyglot'

export type BookId = 'gm2001' | 'titans'

export const BOOKS: { id: BookId; label: string; usedBy: string; url: string }[] = [
  { id: 'gm2001', label: 'GM 2001', usedBy: 'Argus engine', url: gm2001Url },
  { id: 'titans', label: 'Titans', usedBy: 'Python chess bot', url: titansUrl },
]

export interface OpeningName {
  eco: string
  name: string
}

export interface BookMove {
  uci: string
  san: string
  fen: string // The position after the move
  // Share of the book's weight for this position, 0 to 1, for each book that plays it
  shares: Partial<Record<BookId, number>>
  opening: OpeningName | null // The name of the position it leads to, if it has one
}

export interface OpeningData {
  books: Record<BookId, PolyglotBook>
  names: Map<bigint, OpeningName>
}

let loading: Promise<OpeningData> | null = null

async function fetchBook(url: string): Promise<PolyglotBook> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load the opening books.')
  return new PolyglotBook(await response.arrayBuffer())
}

/** Loads the books and the opening names once, and shares them between pages. */
export function loadOpeningData(): Promise<OpeningData> {
  loading ??= (async () => {
    const [gm2001, titans, namesModule] = await Promise.all([
      fetchBook(BOOKS[0]!.url),
      fetchBook(BOOKS[1]!.url),
      import('@/data/openingNames.json'),
    ])
    const names = new Map<bigint, OpeningName>()
    for (const [key, [eco, name]] of Object.entries(
      namesModule.default as Record<string, string[]>,
    )) {
      names.set(BigInt(`0x${key}`), { eco: eco!, name: name! })
    }
    return { books: { gm2001, titans }, names }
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

/** Every move either book knows for the position, the most played first. */
export function bookMoves(data: OpeningData, fen: string): BookMove[] {
  const position = positionFromFen(fen)
  if (!position) return []
  const key = polyglotKey(position)
  const moves = new Map<string, BookMove>()

  for (const { id } of BOOKS) {
    const entries = data.books[id].find(key)
    const total = entries.reduce((sum, entry) => sum + entry.weight, 0)
    for (const entry of entries) {
      const move = parseUci(entry.uci)
      if (!move || !position.isLegal(move)) continue // A damaged entry or a key collision

      let bookMove = moves.get(entry.uci)
      if (!bookMove) {
        const after = position.clone()
        after.play(move)
        const fenAfter = makeFen(after.toSetup())
        bookMove = {
          uci: entry.uci,
          san: makeSan(position, move),
          fen: fenAfter,
          shares: {},
          opening: data.names.get(polyglotKey(after)) ?? null,
        }
        moves.set(entry.uci, bookMove)
      }
      // A book with only zero weights still lists its moves, as equally likely
      bookMove.shares[id] = total > 0 ? entry.weight / total : 1 / entries.length
    }
  }

  const popularity = (move: BookMove) =>
    BOOKS.reduce((sum, { id }) => sum + (move.shares[id] ?? 0), 0)
  return [...moves.values()].sort((a, b) => popularity(b) - popularity(a))
}
