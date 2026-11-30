import { describe, it, expect } from 'vitest'
import {
  clocksAt,
  extractMoveTimes,
  formatClock,
  formatSpent,
  parseTimeControl,
} from '../services/moveTimes'
import { computePositions, parsePGN } from '../services/pgnParser'

// The start of a cutechess engine game: eval/depth and time spent in each comment
const ENGINE_GAME = `[Event "?"]
[Site "?"]
[Date "2026.11.30"]
[White "Argus v6"]
[Black "Leela Chess Zero v0.32.1"]
[Result "*"]
[GameStartTime "2026-11-30T12:54:04.126 Europe de l'Ouest"]
[TimeControl "180"]

1. e4 {+0.30/15 4.8s} e5 {-0.20/8 8.6s} 2. Nf3 {+0.45/16 6.5s}
Nf6 {-0.22/10 4.0s} 3. Nxe5 {+0.37/15 6.2s} d6 {-0.17/1 0.002s, Draw by insufficient mating material} *
`

const CLOCK_GAME = `[TimeControl "60+1"]

1. e4 {[%clk 0:01:00]} e5 {[%clk 0:00:58.5]} 2. Nf3 {[%clk 0:00:57]} Nc6 {[%clk 0:00:59.5]} *
`

describe('extractMoveTimes', () => {
  it('reads engine-tournament times and works out the clocks', () => {
    const times = extractMoveTimes(ENGINE_GAME)!

    expect(times.map((time) => time.spent)).toEqual([4.8, 8.6, 6.5, 4.0, 6.2, 0.002])
    expect(times[0]!.clock).toBeCloseTo(175.2)
    expect(times[2]!.clock).toBeCloseTo(168.7) // 180 - 4.8 - 6.5
    expect(times[5]!.clock).toBeCloseTo(167.398) // 180 - 8.6 - 4.0 - 0.002
  })

  it('reads clocks and works out the time spent, counting the increment', () => {
    const times = extractMoveTimes(CLOCK_GAME)!

    expect(times.map((time) => time.clock)).toEqual([60, 58.5, 57, 59.5])
    expect(times.map((time) => time.spent)).toEqual([1, 2.5, 4, 0])
  })

  it('keeps the times after a game is imported and stored', () => {
    const [game] = parsePGN(ENGINE_GAME)
    expect(extractMoveTimes(game!.pgn)?.[1]?.spent).toBe(8.6)
    expect(game!.played_date).toBe('2026-11-30')
  })

  it('returns null when the PGN has no times', () => {
    expect(extractMoveTimes('1. e4 {Best by test} e5 *')).toBeNull()
  })

  it('leaves clocks unknown without a usable time control', () => {
    const times = extractMoveTimes('[TimeControl "40/5400"]\n\n1. e4 {+0.30/15 4.8s} *')!
    expect(times[0]).toEqual({ clock: null, spent: 4.8 })
  })
})

describe('parsePGN dates', () => {
  it('falls back to GameStartTime when the Date tag is missing', () => {
    const [game] = parsePGN(ENGINE_GAME.replace('[Date "2026.11.30"]\n', ''))
    expect(game!.played_date).toBe('2026-11-30')
  })
})

describe('clocksAt', () => {
  const times = extractMoveTimes(CLOCK_GAME)!
  const timeControl = parseTimeControl('60+1')

  it('shows the starting time before a side has moved', () => {
    expect(clocksAt(times, 0, timeControl)).toEqual({ white: 60, black: 60 })
    expect(clocksAt(times, 1, timeControl)).toEqual({ white: 60, black: 60 })
  })

  it("shows each side's clock after their last move", () => {
    expect(clocksAt(times, 3, timeControl)).toEqual({ white: 57, black: 58.5 })
    expect(clocksAt(times, computePositions(CLOCK_GAME).length - 1, timeControl)).toEqual({
      white: 57,
      black: 59.5,
    })
  })
})

describe('parseTimeControl', () => {
  it('reads base and increment', () => {
    expect(parseTimeControl('180')).toEqual({ base: 180, increment: 0 })
    expect(parseTimeControl('180+2')).toEqual({ base: 180, increment: 2 })
    expect(parseTimeControl('60+0.6')).toEqual({ base: 60, increment: 0.6 })
  })

  it('ignores formats it cannot turn into a clock', () => {
    expect(parseTimeControl('40/5400')).toBeNull()
    expect(parseTimeControl('-')).toBeNull()
    expect(parseTimeControl(null)).toBeNull()
  })
})

describe('formatting', () => {
  it('formats clocks', () => {
    expect(formatClock(175.2)).toBe('2:55')
    expect(formatClock(3723)).toBe('1:02:03')
    expect(formatClock(9.46)).toBe('0:09.4')
    expect(formatClock(-1)).toBe('0:00.0')
  })

  it('formats time spent', () => {
    expect(formatSpent(4.8)).toBe('4.8s')
    expect(formatSpent(0.002)).toBe('0.0s')
    expect(formatSpent(16)).toBe('16s')
    expect(formatSpent(65)).toBe('1:05')
  })
})
