import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { LineMove } from '@/composables/useBoardLine'
import { useGameSounds, type GameEnding } from '@/composables/useGameSounds'
import GameResultCard from '@/components/game-detail/GameResultCard.vue'

const play = vi.fn<(sound: string) => void>()
vi.mock('@/services/sounds', async (original) => ({
  ...(await original<typeof import('@/services/sounds')>()),
  playSound: (sound: string) => play(sound),
}))

const { moveSound } = await import('@/services/sounds')

const move = (san: string) => ({ san }) as LineMove

describe('moveSound', () => {
  it('tells moves, captures and checks apart', () => {
    expect(moveSound('e4')).toBe('move')
    expect(moveSound('O-O')).toBe('move')
    expect(moveSound('Nxe5')).toBe('capture')
    expect(moveSound('exd6')).toBe('capture')
    expect(moveSound('Qh5+')).toBe('check')
    expect(moveSound('Qxf7#')).toBe('check')
  })
})

describe('useGameSounds', () => {
  beforeEach(() => {
    play.mockClear()
    vi.useFakeTimers()
  })

  it('plays one sound per new move, and none when a whole game is loaded at once', async () => {
    const moves = ref<LineMove[]>([])
    useGameSounds(moves, ref(null))

    moves.value = [move('e4')]
    await nextTick()
    moves.value = [move('e4'), move('d5')]
    await nextTick()
    moves.value = [move('e4'), move('d5'), move('exd5')]
    await nextTick()
    expect(play.mock.calls.map(([sound]) => sound)).toEqual(['move', 'move', 'capture'])

    // A new game, then one that arrives with its moves already played
    play.mockClear()
    moves.value = []
    await nextTick()
    moves.value = [move('e4'), move('e5'), move('Nf3'), move('Nc6')]
    await nextTick()
    expect(play).not.toHaveBeenCalled()
  })

  it('plays the result once when the game ends, but not for an aborted game', async () => {
    const ending = ref<GameEnding | null>(null)
    useGameSounds(ref([]), ending)

    ending.value = { winner: 'white', outcome: 'win', title: 'You win', detail: 'By checkmate.' }
    await nextTick()
    vi.runAllTimers()
    expect(play).toHaveBeenCalledWith('win')

    play.mockClear()
    ending.value = null
    await nextTick()
    ending.value = { winner: null, outcome: null, title: 'No result', detail: 'Game aborted.' }
    await nextTick()
    vi.runAllTimers()
    expect(play).not.toHaveBeenCalled()
  })
})

describe('GameResultCard', () => {
  it('shows the result and closes', async () => {
    const wrapper = mount(GameResultCard, {
      props: {
        ending: {
          winner: 'black',
          outcome: 'loss',
          title: 'Argus v6 wins',
          detail: 'By checkmate.',
          score: '0-1',
        },
      },
    })
    expect(wrapper.text()).toContain('Argus v6 wins')
    expect(wrapper.text()).toContain('0-1')
    await wrapper.get('button[aria-label="Close and show the board"]').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
