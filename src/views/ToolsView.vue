<script setup lang="ts">
const TOOLS = [
  {
    to: '/tools/analysis',
    name: 'Analysis board',
    text: 'A free board with Stockfish running in your browser. Start from the beginning or paste a FEN, play any line and see the evaluation and the best continuation.',
  },
  {
    to: '/tools/openings',
    name: 'Opening explorer',
    text: 'Compare what grandmasters played in each position with what Stockfish would play, see what each line is called, and read the key ideas, plans and traps of the main openings.',
  },
  {
    to: '/tools/argus',
    name: 'Play Argus',
    text: 'Play a game against Argus, our own chess engine, from the version that moves at random to the latest one, then step through the game on the analysis board.',
  },
  {
    to: '/tools/lichess',
    name: 'Play on Lichess',
    text: 'Connect your Lichess account, play a real game against a player or the Lichess AI, then import it and analyze it here in one click.',
  },
]
</script>

<template>
  <div class="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
    <p class="text-[11px] uppercase tracking-[0.25em] text-gray-500">Tools</p>
    <h1 class="mt-3 text-4xl sm:text-5xl text-gray-100">Study without a game.</h1>
    <p class="mt-4 max-w-2xl font-serif text-lg text-gray-400 leading-relaxed">
      Everything runs in your browser and nothing you do here is saved.
    </p>

    <ul class="mt-10 grid gap-4 sm:grid-cols-2">
      <li v-for="tool in TOOLS" :key="tool.to">
        <router-link
          :to="tool.to"
          class="group block h-full bg-surface border border-gray-800 rounded-lg p-5 transition hover:border-accent"
        >
          <h2 class="text-xl text-gray-100 group-hover:text-accent transition">
            {{ tool.name }} <span aria-hidden="true">→</span>
          </h2>
          <p class="mt-2 text-sm text-gray-400 leading-relaxed">{{ tool.text }}</p>
        </router-link>
      </li>
    </ul>
  </div>
</template>
