import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { Chess } from 'chessops/chess'
import { parseFen } from 'chessops/fen'
import { PolyglotBook, polyglotKey } from '../services/polyglot'

const position = (fen: string) => Chess.fromSetup(parseFen(fen).unwrap()).unwrap()

function book(name: string): PolyglotBook {
  const file = readFileSync(`src/data/books/${name}`)
  return new PolyglotBook(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
}

describe('polyglotKey', () => {
  // The test positions from the Polyglot format description
  it.each([
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 0x463b96181691fc9cn],
    ['rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1', 0x823c9b50fd114196n],
    ['rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2', 0x0756b94461c50fb0n],
    ['rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3', 0x22a48b5a8e47ff78n],
    ['rnbq1bnr/ppp1pkpp/8/3pPp2/8/8/PPPPKPPP/RNBQ1BNR w - - 0 4', 0x00fdd303c946bdd9n],
  ])('matches the reference key for %s', (fen, key) => {
    expect(polyglotKey(position(fen))).toBe(key)
  })
})

describe('PolyglotBook', () => {
  it('reads the moves of the starting position, most played first', () => {
    const moves = book('gm2001.bin').find(0x463b96181691fc9cn)
    expect(moves.slice(0, 2)).toEqual([
      { uci: 'e2e4', weight: 10439 },
      { uci: 'd2d4', weight: 10366 },
    ])
    expect(moves).toHaveLength(8)
  })

  it('writes castling as the king taking its rook', () => {
    const italian = position('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4')
    const moves = book('titans.bin').find(polyglotKey(italian))
    expect(moves.map((m) => m.uci)).toEqual(['c2c3', 'b2b4', 'e1h1', 'd2d3', 'b1c3'])
  })

  it('returns nothing for a position the book does not know', () => {
    const odd = position('8/8/8/4k3/8/8/8/4K3 w - - 0 1')
    expect(book('gm2001.bin').find(polyglotKey(odd))).toEqual([])
  })
})
