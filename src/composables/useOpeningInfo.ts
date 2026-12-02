/** The opening name, guide and book moves for the position shown in a board line. */
import { computed, onMounted, shallowRef, ref } from 'vue'
import { findGuide } from '@/data/openingGuides'
import {
  bookMoves,
  loadOpeningData,
  openingName,
  type OpeningData,
  type OpeningName,
} from '@/services/openingBook'
import type { BoardLine } from './useBoardLine'

export function useOpeningInfo(line: BoardLine) {
  const data = shallowRef<OpeningData | null>(null)
  const error = ref<string | null>(null)

  onMounted(async () => {
    try {
      data.value = await loadOpeningData()
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Could not load the opening books.'
    }
  })

  // Named positions are milestones: a line keeps the last name it passed through
  const opening = computed<OpeningName | null>(() => {
    if (!data.value) return null
    const fens = [line.startFen.value, ...line.moves.value.map((move) => move.fen)]
    for (let i = line.index.value; i >= 0; i--) {
      const name = openingName(data.value, fens[i]!)
      if (name) return name
    }
    return null
  })

  const guide = computed(() => findGuide(opening.value?.name))
  const moves = computed(() => (data.value ? bookMoves(data.value, line.fen.value) : []))
  const loading = computed(() => !data.value && !error.value)

  return { opening, guide, moves, loading, error }
}
