import { describe, it, expect } from 'vitest'
import { materialBalance } from '../services/material'

describe('materialBalance', () => {
  it('is level at the start', () => {
    expect(materialBalance('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toEqual({
      white: { captured: [], advantage: 0 },
      black: { captured: [], advantage: 0 },
    })
  })

  it('shows a knight taken as +3 for the side that took it', () => {
    // Black's b8 knight is gone
    const balance = materialBalance('r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1')
    expect(balance.white).toEqual({ captured: ['knight'], advantage: 3 })
    expect(balance.black).toEqual({ captured: [], advantage: 0 })
  })

  it('cancels out trades and nets the points', () => {
    // White lost a pawn and a bishop, Black lost a knight and two pawns
    const balance = materialBalance('r1bqkbnr/pp1pp1pp/8/8/8/8/PPPP1PPP/RN1QKBNR w KQkq - 0 1')
    expect(balance.white).toEqual({ captured: ['knight', 'pawn'], advantage: 1 })
    expect(balance.black).toEqual({ captured: ['bishop'], advantage: 0 })
  })
})
