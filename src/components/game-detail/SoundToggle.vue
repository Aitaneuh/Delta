<script setup lang="ts">
// Turns the game sounds on and off; remembered in this browser
import { soundEnabled } from '@/services/sounds'
</script>

<template>
  <button
    type="button"
    class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded text-gray-500 transition hover:bg-gray-800 hover:text-gray-200"
    :aria-label="soundEnabled ? 'Mute the game sounds' : 'Turn the game sounds on'"
    :aria-pressed="soundEnabled"
    :title="soundEnabled ? 'Sound on' : 'Sound off'"
    @click="soundEnabled = !soundEnabled"
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path v-if="soundEnabled" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
      <path v-else d="m16 9 5 6m0-6-5 6" />
    </svg>
  </button>
</template>
