<script setup lang="ts">
// The result of a finished game, shown over the board. Closing it reveals the final position;
// the kings' squares stay colored and the result stays in the side panel.
import type { GameEnding } from '@/composables/useGameSounds'

defineProps<{ ending: GameEnding }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <div
    class="absolute inset-0 z-10 flex items-center justify-center bg-black/45 p-4"
    @click.self="emit('close')"
  >
    <div
      class="relative w-full max-w-xs rounded-lg border border-gray-700 bg-surface p-5 text-center shadow-2xl"
      role="dialog"
      aria-labelledby="game-result-title"
      data-testid="game-result"
    >
      <button
        type="button"
        class="absolute top-2 right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded text-gray-500 transition hover:bg-gray-800 hover:text-gray-200"
        aria-label="Close and show the board"
        @click="emit('close')"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
        </svg>
      </button>
      <p
        id="game-result-title"
        class="text-2xl font-semibold"
        :class="{
          'text-green-400': ending.outcome === 'win',
          'text-red-400': ending.outcome === 'loss',
          'text-gray-100': ending.outcome === 'draw' || !ending.outcome,
        }"
      >
        {{ ending.title }}
      </p>
      <p class="mt-1 text-sm text-gray-400">{{ ending.detail }}</p>
      <p v-if="ending.score" class="mt-3 font-mono text-lg text-gray-200">{{ ending.score }}</p>
      <div v-if="$slots.default" class="mt-5 flex flex-col gap-2">
        <slot />
      </div>
    </div>
  </div>
</template>
