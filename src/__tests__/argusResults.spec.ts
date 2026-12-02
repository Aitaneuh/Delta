import { describe, it, expect } from 'vitest'
import { parseArgusResult } from '../../server/argusResults'

const valid = {
  version: 'v6',
  winner: 'argus',
  reason: 'checkmate',
  playerColor: 'white',
  plies: 42,
  moveTimeMs: 1000,
}

describe('parseArgusResult', () => {
  it('accepts a finished game', () => {
    expect(parseArgusResult(valid)).toEqual(valid)
    expect(parseArgusResult({ ...valid, winner: 'draw', reason: 'stalemate' })).not.toBeNull()
    expect(parseArgusResult({ ...valid, winner: 'player', reason: 'resignation' })).not.toBeNull()
  })

  it('refuses anything that is not a possible result', () => {
    for (const broken of [
      null,
      'v6',
      { ...valid, version: 'stockfish' },
      { ...valid, winner: 'nobody' },
      { ...valid, reason: 'timeout' },
      { ...valid, playerColor: 'red' },
      { ...valid, plies: -1 },
      { ...valid, plies: '42' },
      { ...valid, moveTimeMs: 1e9 },
      { ...valid, winner: 'draw' }, // A draw by checkmate
      { ...valid, reason: 'stalemate' }, // A win by stalemate
    ]) {
      expect(parseArgusResult(broken)).toBeNull()
    }
  })

  it('keeps only the known fields', () => {
    expect(parseArgusResult({ ...valid, ip: '1.2.3.4' })).not.toHaveProperty('ip')
  })
})
