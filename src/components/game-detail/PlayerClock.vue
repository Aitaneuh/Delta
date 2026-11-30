<script setup lang="ts">
import { computed } from 'vue'
import { formatClock } from '@/services/moveTimes'

interface Props {
  name: string
  color: 'white' | 'black'
  seconds: number | null
  // The side to move in the shown position: its clock is the one running
  active: boolean
}

const props = defineProps<Props>()

const display = computed(() => (props.seconds === null ? '–' : formatClock(props.seconds)))
</script>

<template>
  <div class="flex items-center justify-between gap-3 h-8 text-sm">
    <div class="flex items-center gap-2 min-w-0">
      <span
        class="shrink-0 h-3 w-3 rounded-sm border border-gray-600"
        :class="color === 'white' ? 'bg-gray-100' : 'bg-gray-900'"
        aria-hidden="true"
      ></span>
      <span class="truncate text-gray-300">{{ name }}</span>
    </div>
    <span
      class="shrink-0 rounded px-2 py-0.5 font-mono tabular-nums transition"
      :class="active ? 'bg-accent text-white font-semibold' : 'bg-surface text-gray-400'"
      :title="`${color === 'white' ? 'White' : 'Black'}'s clock`"
    >
      {{ display }}
    </span>
  </div>
</template>
