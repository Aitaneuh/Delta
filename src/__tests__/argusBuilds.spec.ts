// @vitest-environment node
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { ARGUS_LEVELS } from '../services/argus'
import { START_FEN, useBoardLine } from '../composables/useBoardLine'

type Factory = (options: Record<string, unknown>) => Promise<{ callMain(args: string[]): void }>

/** Runs a browser build of Argus the way the worker does, and returns its output. */
async function runArgus(version: string, commands: string): Promise<string[]> {
  const file = pathToFileURL(resolve(`public/argus/argus-${version}.mjs`)).href
  const factory = (await import(/* @vite-ignore */ file)).default as Factory
  const input = new TextEncoder().encode(commands)
  let read = 0
  const output: string[] = []
  const engine = await factory({
    stdin: () => (read < input.length ? input[read++]! : null),
    print: (line: string) => output.push(line),
    printErr: () => {},
  })
  try {
    engine.callMain([])
  } catch (error) {
    if (!String(error).includes('ExitStatus')) throw error
  }
  return output
}

describe('Argus browser builds', () => {
  // A game where White has castled, so the moves include "e1g1"
  const line = useBoardLine()
  for (const uci of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1', 'g8f6']) {
    line.playUci(uci)
  }
  const moves = line.moves.value.map((move) => move.uci)

  it('records castling the way engines expect it', () => {
    expect(moves[6]).toBe('e1g1')
  })

  it.each(ARGUS_LEVELS.map((level) => level.version))(
    '%s answers with a legal move after a game history',
    async (version) => {
      const output = await runArgus(
        version,
        `position fen ${START_FEN} moves ${moves.join(' ')}\ngo movetime 200\nquit\n`,
      )
      const best = output.find((text) => text.startsWith('bestmove '))?.split(' ')[1]
      // playUci only accepts legal moves
      expect(line.playUci(best!)).toBe(true)
      line.prev()
    },
    30_000,
  )

  it('says there is no move when it is mated', async () => {
    const mated = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'
    const output = await runArgus('v6', `position fen ${mated}\ngo movetime 100\nquit\n`)
    expect(output).toContain('bestmove 0000')
  })
})
