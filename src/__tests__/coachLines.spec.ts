import { describe, it, expect } from 'vitest'
import { coachMove } from '../services/coach'
import { summarizePlayer, type SummaryInput } from '../services/coachSummary'
import { parsePv } from '../services/engine'
import type { PositionEval } from '../services/gameAnalysis'
import { readLine } from '../services/lines'
import { reportGame } from '../services/moveScoring'
import { extractMoveTimes, parseTimeControl } from '../services/moveTimes'
import { computePositions, parsePGN } from '../services/pgnParser'

const evalOf = (
  cp: number,
  best: string | null = null,
  bestSan: string | null = null,
  pv?: string[],
): PositionEval => ({ cp, mate: null, best, bestSan, ...(pv ? { pv } : {}) })

// White to move: Ng5 puts the knight where the queen takes it
const KNIGHT_GAME_FEN = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 2'

describe('parsePv', () => {
  it('reads the main line from an info line', () => {
    expect(
      parsePv('info depth 14 seldepth 18 multipv 1 score cp 32 nodes 100 time 5 pv e2e4 e7e5 g1f3'),
    ).toEqual(['e2e4', 'e7e5', 'g1f3'])
  })

  it('ignores bound scores, whose line is not final', () => {
    expect(parsePv('info depth 14 score cp 32 lowerbound nodes 100 pv e2e4')).toBeNull()
  })
})

describe('readLine', () => {
  it('writes a line with move numbers', () => {
    const start = computePositions('*')[0]!.fen
    expect(readLine(start, ['e2e4', 'e7e5', 'g1f3'])?.notation).toBe('1. e4 e5 2. Nf3')
  })

  it('starts a line for Black with an ellipsis', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    expect(readLine(fen, ['e7e5', 'g1f3'])?.notation).toBe('1... e5 2. Nf3')
  })

  it('reports the material a line wins', () => {
    const line = readLine(KNIGHT_GAME_FEN, ['f3g5', 'd8g5'])
    expect(line?.outcome).toEqual({ winner: 'black', points: 3, text: 'Black wins a knight.' })
  })

  it("doesn't count a capture that is simply taken back", () => {
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    expect(readLine(fen, ['e4d5'])?.outcome).toBeNull()
  })

  it('stops at the first illegal move', () => {
    expect(readLine(KNIGHT_GAME_FEN, ['f3g5', 'a1a8'])?.moves).toHaveLength(1)
  })
})

describe('coach lines', () => {
  const blunder = (afterCp: number) =>
    coachMove({
      fenBefore: KNIGHT_GAME_FEN,
      san: 'Ng5',
      before: evalOf(30, 'b1c3', 'Nc3', ['b1c3', 'b8c6']),
      after: evalOf(afterCp, 'd8g5', 'Qxg5', ['d8g5', 'd2d4']),
      grade: 'blunder',
    })!

  it('shows what happens after the move and what was better', () => {
    const comment = blunder(-300)

    expect(comment.lines.map((line) => [line.kind, line.line.notation])).toEqual([
      ['refutation', '2. Ng5 Qxg5 3. d4'],
      ['better', '2. Nc3 Nc6'],
    ])
    expect(comment.lines[0]!.line.outcome?.text).toBe('Black wins a knight.')
    expect(comment.lines[0]!.boardMoves).toEqual(['d8g5', 'd2d4'])
    expect(comment.allowed).toBe('hanging')
    // The full line replaces the bare "Better was" sentence
    expect(comment.details).not.toContain('Better was Nc3.')
  })

  it('drops a material claim the evaluation does not back up', () => {
    expect(blunder(-20).lines[0]!.line.outcome).toBeNull()
  })
})

describe('summarizePlayer', () => {
  const summaryFor = (pgn: string, evals: PositionEval[]): SummaryInput => {
    const [game] = parsePGN(pgn)
    return {
      sans: game!.moves,
      positions: computePositions(game!.pgn),
      evals,
      reports: reportGame(game!.moves, 'white', evals).moves,
      moveTimes: extractMoveTimes(game!.pgn),
      timeControl: parseTimeControl(game!.time_control),
    }
  }

  const EVALS = [
    evalOf(20, 'e2e4'),
    evalOf(30, 'e7e5'),
    evalOf(25, 'g1f3'),
    evalOf(30, 'b8c6'),
    evalOf(30, 'b1c3', 'Nc3'),
    evalOf(-300, 'd8g5', 'Qxg5'),
    evalOf(-300, 'd2d4'),
  ]

  it("names the player's mistakes and what to work on", () => {
    const input = summaryFor('1. e4 e5 2. Nf3 Nc6 3. Ng5 Qxg5 *', EVALS)
    const summary = summarizePlayer(input, 'white')!

    expect(summary.points.map((point) => point.text)).toContain(
      'Left a piece where it could simply be taken once.',
    )
    expect(summary.points[0]!.text).toMatch(/^Costliest move, losing \d+% winning chances:$/)
    expect(summary.points[0]!.plies).toEqual([5])
    expect(summary.takeaway).toBe(
      'Before each move, check which of your pieces it leaves undefended.',
    )
    expect(summarizePlayer(input, 'black')!.points[0]!.text).toBe(
      'No mistakes or blunders in this game.',
    )
  })

  it('notices a mistake made in time trouble', () => {
    const input = summaryFor(
      `[TimeControl "60"]

1. e4 {[%clk 0:00:50]} e5 {[%clk 0:00:50]} 2. Nf3 {[%clk 0:00:08]} Nc6 {[%clk 0:00:45]}
3. Ng5 {[%clk 0:00:05]} Qxg5 {[%clk 0:00:40]} *`,
      EVALS,
    )
    expect(summarizePlayer(input, 'white')!.points.map((point) => point.text)).toContain(
      'The only mistake came with under 0:10 on the clock.',
    )
  })

  it('waits for the whole game to be evaluated', () => {
    const input = summaryFor('1. e4 e5 2. Nf3 Nc6 3. Ng5 Qxg5 *', EVALS.slice(0, 3))
    expect(summarizePlayer(input, 'white')).toBeNull()
  })
})
