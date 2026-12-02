<script setup lang="ts">
import type { OpeningGuide } from '@/data/openingGuides'

defineProps<{ guide: OpeningGuide }>()

const SECTIONS = [
  { key: 'white', title: 'White’s goals' },
  { key: 'black', title: 'Black’s goals' },
  { key: 'watchOut', title: 'Watch out for' },
] as const
</script>

<template>
  <section class="bg-surface border border-gray-800 rounded-lg p-4 sm:p-6">
    <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide">Key idea</h2>
    <p class="mt-2 font-serif text-lg leading-relaxed text-gray-200">{{ guide.idea }}</p>

    <div class="mt-4 grid gap-4 sm:grid-cols-3">
      <div v-for="section in SECTIONS" :key="section.key">
        <h3
          class="text-xs uppercase tracking-wider mb-2"
          :class="section.key === 'watchOut' ? 'text-accent' : 'text-gray-500'"
        >
          {{ section.title }}
        </h3>
        <ul class="space-y-1.5 text-sm text-gray-300 leading-relaxed">
          <li v-for="point in guide[section.key]" :key="point" class="flex gap-2">
            <span class="text-gray-600" aria-hidden="true">–</span>
            <span>{{ point }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
