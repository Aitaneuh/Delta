<script setup lang="ts">
import { computed } from 'vue'
import type { MaterialRole, SideMaterial } from '@/services/material'

const props = defineProps<{
  // The side this row belongs to: it shows the opponent's pieces it has taken
  color: 'white' | 'black'
  material: SideMaterial
}>()

// Solid glyphs, forced to text so Windows doesn't draw the pawn as an emoji
const GLYPHS: Record<MaterialRole, string> = {
  queen: '♛︎',
  rook: '♜︎',
  bishop: '♝︎',
  knight: '♞︎',
  pawn: '♟︎',
}

/** Same pieces side by side, e.g. [['pawn', 2], ['knight', 1]] → grouped like on Lichess. */
const groups = computed(() => {
  const result: { role: MaterialRole; count: number }[] = []
  for (const role of props.material.captured) {
    const last = result[result.length - 1]
    if (last?.role === role) last.count++
    else result.push({ role, count: 1 })
  }
  return result
})

const label = computed(() => {
  const pieces = props.material.captured.join(', ')
  const lead = props.material.advantage ? `, up ${props.material.advantage}` : ''
  return pieces || lead ? `Captured: ${pieces || 'nothing'}${lead}` : ''
})
</script>

<template>
  <span
    v-if="groups.length || material.advantage"
    class="inline-flex items-center gap-1.5 shrink-0 leading-none"
    :aria-label="label"
    :title="label"
    data-testid="material"
  >
    <span class="inline-flex items-center gap-1" aria-hidden="true">
      <span v-for="group in groups" :key="group.role" class="inline-flex">
        <span
          v-for="n in group.count"
          :key="n"
          class="piece text-base"
          :class="[color === 'white' ? 'text-gray-900' : 'text-gray-100', n > 1 ? '-ml-1.5' : '']"
          >{{ GLYPHS[group.role] }}</span
        >
      </span>
    </span>
    <span v-if="material.advantage" class="font-mono text-xs text-gray-400"
      >+{{ material.advantage }}</span
    >
  </span>
</template>

<style scoped>
/* A thin outline keeps both colors readable on the dark background */
.piece {
  font-family: 'Segoe UI Symbol', 'DejaVu Sans', 'Noto Sans Symbols 2', serif;
  text-shadow:
    0 0 1px #9ca3af,
    0 0 1px #9ca3af;
}
</style>
