<script setup lang="ts">
// The bar under the navigation on a tool's page, the same as a game's header
defineProps<{
  title: string
  details?: (string | null | undefined)[] // Shown after the title, separated by dots
}>()
</script>

<template>
  <div class="bg-ink border-b border-gray-800 px-4 sm:px-6 py-4">
    <div class="max-w-7xl mx-auto flex items-center justify-between gap-4">
      <div class="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
        <router-link
          to="/tools"
          class="shrink-0 text-gray-400 hover:text-gray-200 transition flex items-center space-x-1"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="2"
            stroke="currentColor"
            class="w-5 h-5"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
            />
          </svg>
          <span class="text-sm font-medium">Tools</span>
        </router-link>

        <div class="hidden sm:block h-6 w-px bg-gray-700"></div>

        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          <h1 class="min-w-0 text-lg sm:text-xl font-light text-gray-100 tracking-wide">
            {{ title }}
          </h1>
          <template v-for="detail in details" :key="detail ?? ''">
            <span v-if="detail" class="text-sm text-gray-500" data-testid="tool-detail">• {{ detail }}</span>
          </template>
        </div>
      </div>

      <slot name="actions" />
    </div>
  </div>
</template>
