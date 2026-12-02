import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import names from '../data/openingNames.json'
import { START_FEN, fenError, useBoardLine } from '../composables/useBoardLine'
import { PolyglotBook } from '../services/polyglot'
import { bookMoves, openingName, type OpeningData } from '../services/openingBook'

function book(name: string): PolyglotBook {
  const file = readFileSync(`src/data/books/${name}`)
  return new PolyglotBook(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
}

const data: OpeningData = {
  books: { gm2001: book('gm2001.bin'), titans: book('titans.bin') },
  names: new Map(
    Object.entries(names as Record<string, string[]>).map(([key, [eco, name]]) => [
      BigInt(`0x${key}`),
      { eco: eco!, name: name! },
    ]),
  ),
}

describe('useBoardLine', () => {
  it('plays moves dragged on the board and from the book', () => {
    const line = useBoardLine()
    expect(line.playBoardMove('e2', 'e4')).toBe(true)
    expect(line.playUci('c7c5')).toBe(true)
    expect(line.moves.value.map((m) => m.san)).toEqual(['e4', 'c5'])
    expect(line.turn.value).toBe('white')
  })

  it('refuses illegal moves', () => {
    const line = useBoardLine()
    expect(line.playBoardMove('e2', 'e5')).toBe(false)
    expect(line.moves.value).toEqual([])
  })

  it('keeps the rest of the line when the next move is played again, and replaces it otherwise', () => {
    const line = useBoardLine()
    for (const uci of ['e2e4', 'e7e5', 'g1f3']) line.playUci(uci)
    line.goTo(1)
    line.playUci('e7e5')
    expect(line.moves.value).toHaveLength(3)
    expect(line.index.value).toBe(2)

    line.goTo(1)
    line.playUci('c7c5')
    expect(line.moves.value.map((m) => m.san)).toEqual(['e4', 'c5'])
  })

  it('understands castling both as the king moving two squares and as king takes rook', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
    const dragged = useBoardLine(fen)
    expect(dragged.playBoardMove('e1', 'g1')).toBe(true)
    const fromBook = useBoardLine(fen)
    expect(fromBook.playUci('e1h1')).toBe(true)
    expect(dragged.moves.value[0]!.san).toBe('O-O')
    expect(fromBook.moves.value[0]!.fen).toBe(dragged.moves.value[0]!.fen)
  })

  it('loads a FEN and refuses broken ones', () => {
    const line = useBoardLine()
    line.playUci('e2e4')
    expect(line.setPosition('8/8/8/4k3/8/8/8/4K2R w K - 0 1')).toBeNull()
    expect(line.moves.value).toEqual([])
    expect(line.fen.value).toBe('8/8/8/4k3/8/8/8/4K2R w K - 0 1')

    expect(fenError('not a fen')).toBe('This is not a valid FEN.')
    expect(fenError('8/8/8/8/8/8/8/8 w - - 0 1')).toMatch(/not legal/)
    expect(fenError(START_FEN)).toBeNull()
  })
})

describe('opening books', () => {
  it('merges the moves of both books, most played first', () => {
    const moves = bookMoves(data, START_FEN)
    expect(moves.slice(0, 2).map((m) => m.san)).toEqual(['e4', 'd4'])
    const e4 = moves[0]!
    expect(e4.shares.gm2001).toBeCloseTo(10439 / 24738, 3)
    expect(e4.shares.titans).toBeGreaterThan(0.4)
    expect(e4.opening).toEqual({ eco: 'B00', name: "King's Pawn Game" })

    // Only the Titans book plays 1.a3
    const a3 = moves.find((m) => m.san === 'a3')!
    expect(a3.shares.gm2001).toBeUndefined()
    expect(a3.shares.titans).toBeGreaterThan(0)
  })

  it('shows book castling as O-O', () => {
    const italian = 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'
    expect(bookMoves(data, italian).map((m) => m.san)).toContain('O-O')
  })

  it('names positions, whatever the move order', () => {
    const line = useBoardLine()
    for (const uci of ['g1f3', 'b8c6', 'e2e4', 'e7e5', 'f1b5']) line.playUci(uci)
    expect(openingName(data, line.fen.value)?.name).toBe('Ruy Lopez')
  })
})
