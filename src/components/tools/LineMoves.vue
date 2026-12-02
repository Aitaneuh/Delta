<script setup lang="ts">
import { computed } from 'vue'
import type { LineMove } from '@/composables/useBoardLine'

const props = defineProps<{
  moves: LineMove[]
  index: number // Moves played to reach the shown position
}>()

const emit = defineEmits<{ goTo: [index: number] }>()

const SIDES = ['white', 'black'] as const

// Grouped by move number; a line that starts with Black's move shows "1. … e5"
const rows = computed(() => {
  const result: { number: number; white?: number; black?: number }[] = []
  props.moves.forEach((move, i) => {
    const last = result[result.length - 1]
    if (move.color === 'white' || !last || last.number !== move.moveNumber) {
      result.push({ number: move.moveNumber })
    }
    result[result.length - 1]![move.color] = i + 1
  })
  return result
})
</script>

<template>
  <div class="bg-surface border border-gray-800 rounded-lg p-3 text-sm max-h-64 overflow-y-auto">
    <p v-if="moves.length === 0" class="text-gray-500 italic">
      Drag a piece on the board to start a line.
    </p>
    <ol v-else class="grid grid-cols-[2.5rem_1fr_1fr] gap-y-0.5 font-mono">
      <li v-for="row in rows" :key="row.number" class="contents">
        <span class="py-0.5 text-gray-600">{{ row.number }}.</span>
        <template v-for="side in SIDES" :key="side">
          <button
            v-if="row[side]"
            type="button"
            class="text-left rounded px-1.5 py-0.5 cursor-pointer transition"
            :class="
              row[side] === index
                ? 'bg-accent text-white font-semibold'
                : 'text-gray-300 hover:bg-gray-800'
            "
            @click="emit('goTo', row[side]!)"
          >
            {{ moves[row[side]! - 1]!.san }}
          </button>
          <span v-else class="px-1.5 py-0.5 text-gray-600">{{ side === 'white' ? '…' : '' }}</span>
        </template>
      </li>
    </ol>
  </div>
</template>
