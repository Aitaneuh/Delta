/**
 * Plays the sounds of a game being played: a sound for each new move (move, capture or check),
 * and one when the game ends. Stepping back and forth through the moves stays silent, and so
 * does loading a game that already has moves (only a single new move makes a sound).
 */
import { watch, type Ref } from 'vue'
import type { Color } from 'chessops/types'
import type { LineMove } from './useBoardLine'
import { moveSound, playSound } from '@/services/sounds'

/** How a game ended, seen from the visitor's side. */
export interface GameEnding {
  winner: Color | null // Null for a draw, or a game that never really started
  outcome: 'win' | 'loss' | 'draw' | null // Null when the visitor did not play (an aborted game)
  title: string // "You win", "Draw"…
  detail: string // "by checkmate", "Black resigned"…
  score?: string // "1-0"
}

export function useGameSounds(moves: Ref<LineMove[]>, ending: Ref<GameEnding | null>) {
  watch(
    () => moves.value.length,
    (count, previous) => {
      if (count !== previous + 1) return
      const last = moves.value[count - 1]
      if (last) playSound(moveSound(last.san))
    },
  )

  watch(ending, (now, before) => {
    if (!now || before || !now.outcome) return
    // After the sound of the last move
    const outcome = now.outcome
    setTimeout(() => playSound(outcome), 250)
  })
}
