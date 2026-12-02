import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { useAnalysisTree } from '../composables/useAnalysisTree'
import MoveList from '../components/game-detail/MoveList.vue'

describe('useAnalysisTree', () => {
  it('keeps the first line as the main line and other moves as variations', () => {
    const tree = useAnalysisTree()
    for (const uci of ['e2e4', 'e7e5', 'g1f3']) expect(tree.playUci(uci)).toBe(true)
    expect(tree.mainLineSan.value).toEqual(['e4', 'e5', 'Nf3'])

    // Back to 1...e5 and play something else: a variation, the main line stays
    tree.goToMove(2)
    tree.playBoardMove('f2', 'f4')
    expect(tree.mainLineSan.value).toEqual(['e4', 'e5', 'Nf3'])
    expect(tree.variations.value).toHaveLength(1)
    expect(tree.variations.value[0]!.startIndex).toBe(2)
    expect(tree.activeVariation.value).toEqual({ id: 1, ply: 1 })
    expect(tree.pathUci.value).toEqual(['e2e4', 'e7e5', 'f2f4'])

    // Moves at the end of a variation extend it
    tree.playUci('e5f4')
    expect(tree.variations.value[0]!.moves.map((m) => m.san)).toEqual(['f4', 'exf4'])

    // Replaying the main line's move just steps along it
    tree.goToMove(2)
    tree.playUci('g1f3')
    expect(tree.activeVariation.value).toBeNull()
    expect(tree.currentMoveIndex.value).toBe(3)
    expect(tree.variations.value).toHaveLength(1)

    // Stepping back from a variation's first move returns to where it branched
    tree.goToVariationMove(1, 1)
    tree.prev()
    expect(tree.activeVariation.value).toBeNull()
    expect(tree.currentMoveIndex.value).toBe(2)

    tree.removeVariation(1)
    expect(tree.variations.value).toHaveLength(0)
  })

  it('clears every line when a new position is set', () => {
    const tree = useAnalysisTree()
    tree.playUci('d2d4')
    expect(tree.setPosition('not a fen')).not.toBeNull()
    expect(tree.mainLineSan.value).toEqual(['d4'])
    expect(tree.setPosition('4k3/8/8/8/8/8/8/4K2R w K - 0 1')).toBeNull()
    expect(tree.mainLineSan.value).toEqual([])
    expect(tree.isAtStart.value).toBe(true)
  })
})

describe('MoveList from a set-up position', () => {
  it('numbers moves from the FEN and leaves White’s half empty when Black starts', () => {
    const tree = useAnalysisTree('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 12')
    tree.playUci('e7e5')
    tree.playUci('g1f3')
    const wrapper = mount(MoveList, {
      props: {
        moves: tree.mainLineSan.value,
        currentMoveIndex: tree.currentMoveIndex.value,
        startFen: tree.startFen.value,
      },
    })
    const text = wrapper.text().replace(/\s+/g, ' ')
    expect(text).toContain('12. …e5')
    expect(text).toContain('13. Nf3')
  })
})
