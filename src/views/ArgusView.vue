<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  ARGUS_LEVELS,
  ARGUS_REPO_URL,
  ARGUS_SITE_URL,
  fetchArgusStats,
  type ArgusVersionStats,
} from '@/services/argus'

const latest = ARGUS_LEVELS[ARGUS_LEVELS.length - 1]!

// How each version does against the people who play it here
const results = ref<ArgusVersionStats[]>([])
onMounted(async () => {
  try {
    results.value = (await fetchArgusStats()).versions.filter((version) => version.games > 0)
  } catch {
    // The page reads fine without them
  }
})
const percent = (value: number) => `${Math.round(value * 100)}%`
const topElo = Math.max(...ARGUS_LEVELS.map((level) => level.elo ?? 0))

const PARTS = [
  {
    name: 'Search',
    points: [
      'Negamax alpha-beta with iterative deepening and aspiration windows',
      'Principal variation search, null move pruning and late move reductions',
      'Quiescence search with static exchange evaluation, futility pruning, check extensions',
      'A transposition table, killer moves and history to search the best moves first',
    ],
  },
  {
    name: 'Evaluation',
    points: [
      'Tapered piece-square tables that blend middlegame and endgame values',
      'Pawn structure: doubled, isolated and passed pawns',
      'Piece mobility',
      'King safety: pawn shield, open files and attacks near the king',
    ],
  },
  {
    name: 'Knowledge',
    points: [
      'The GM 2001 opening book, with some variety in its choices',
      'Syzygy endgame tablebases, through Fathom',
      'Draws by repetition, the 50-move rule and insufficient material',
      'Time management for any clock, or a fixed time or depth per move',
    ],
  },
]
</script>

<template>
  <div class="bg-ink">
    <!-- What Argus is -->
    <section class="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:pt-20 lg:pb-20">
      <div class="grid items-center gap-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
        <div>
          <p class="text-[11px] uppercase tracking-[0.25em] text-gray-500">
            Chess engine <span class="text-accent">·</span> C++17
            <span class="text-accent">·</span> open source
          </p>
          <h1 class="mt-6 text-5xl leading-[1.02] text-gray-100 sm:text-6xl lg:text-7xl">Argus</h1>
          <p
            class="mt-8 max-w-xl font-serif text-xl leading-relaxed text-gray-300 sm:text-[1.35rem]"
          >
            A chess engine written from scratch in C++, with a focus on correctness and on getting
            stronger one step at a time. Each version adds one set of ideas, from a first version
            that played random moves to one rated around {{ topElo }}.
          </p>
          <div class="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
            <router-link
              to="/tools/argus"
              class="bg-accent px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white transition-colors hover:bg-accent-dark"
            >
              Play against Argus
            </router-link>
            <a
              :href="ARGUS_REPO_URL"
              target="_blank"
              rel="noopener noreferrer"
              class="group text-xs uppercase tracking-[0.2em] text-gray-300 transition-colors hover:text-gray-100"
            >
              Source code on GitHub
              <span class="inline-block transition-transform group-hover:translate-x-1">→</span>
            </a>
            <a
              :href="ARGUS_SITE_URL"
              target="_blank"
              rel="noopener noreferrer"
              class="group text-xs uppercase tracking-[0.2em] text-gray-300 transition-colors hover:text-gray-100"
            >
              Project website
              <span class="inline-block transition-transform group-hover:translate-x-1">→</span>
            </a>
          </div>
        </div>

        <dl
          class="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-gray-800 bg-gray-800"
        >
          <div class="bg-surface p-6">
            <dt class="text-xs text-gray-500">Latest version</dt>
            <dd class="mt-2 font-serif text-3xl text-gray-100">{{ latest.version }}</dd>
          </div>
          <div class="bg-surface p-6">
            <dt class="text-xs text-gray-500">Estimated strength</dt>
            <dd class="mt-2 font-serif text-3xl text-gray-100">~{{ topElo }}</dd>
          </div>
          <div class="bg-surface p-6">
            <dt class="text-xs text-gray-500">Protocol</dt>
            <dd class="mt-2 text-gray-200">UCI, for any chess GUI</dd>
          </div>
          <div class="bg-surface p-6">
            <dt class="text-xs text-gray-500">License</dt>
            <dd class="mt-2 text-gray-200">MIT</dd>
          </div>
        </dl>
      </div>
    </section>

    <!-- How it plays -->
    <section class="border-y border-gray-800 bg-surface">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <h2 class="font-serif text-3xl text-gray-100 sm:text-4xl">How it plays</h2>
        <p class="mt-4 max-w-2xl text-sm leading-7 text-gray-400">
          Argus is a classical engine: it looks ahead through the possible moves with an alpha-beta
          search and scores the positions it reaches with a hand-written evaluation. Legal moves
          come from Disservin's chess-library.
        </p>
        <div class="mt-10 grid gap-8 md:grid-cols-3">
          <div v-for="part in PARTS" :key="part.name">
            <h3 class="text-[11px] uppercase tracking-[0.2em] text-accent">{{ part.name }}</h3>
            <ul class="mt-4 space-y-3 text-sm leading-relaxed text-gray-300">
              <li v-for="point in part.points" :key="point" class="flex gap-2">
                <span class="text-gray-600" aria-hidden="true">–</span>
                <span>{{ point }}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- Every version -->
    <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 class="font-serif text-3xl text-gray-100 sm:text-4xl">Every version</h2>
          <p class="mt-4 max-w-2xl text-sm leading-7 text-gray-400">
            Every version of Argus is kept and can be played here, in your browser. Ratings are
            rough estimates from the Strategic Test Suite (about ±150), measured on the native
            engine.
          </p>
        </div>
      </div>

      <ol class="mt-10 divide-y divide-gray-800 border-y border-gray-800">
        <li
          v-for="level in ARGUS_LEVELS"
          :key="level.version"
          class="grid items-center gap-x-6 gap-y-2 py-5 sm:grid-cols-[6rem_7rem_minmax(0,1fr)_auto]"
        >
          <span class="font-serif text-2xl text-gray-100">{{ level.version }}</span>
          <span class="font-mono text-sm" :class="level.elo ? 'text-gray-200' : 'text-gray-500'">
            {{ level.elo ? `~${level.elo}` : level.strength }}
          </span>
          <div class="min-w-0">
            <p class="text-sm text-gray-300 leading-relaxed">{{ level.features }}</p>
            <div
              v-if="level.elo"
              class="mt-2 h-1 max-w-md rounded bg-gray-800 overflow-hidden"
              aria-hidden="true"
            >
              <div class="h-full bg-accent" :style="{ width: `${(level.elo / topElo) * 100}%` }" />
            </div>
          </div>
          <router-link
            :to="{ name: 'play-argus', query: { level: level.version } }"
            class="text-xs uppercase tracking-[0.2em] text-gray-400 transition-colors hover:text-accent"
            :aria-label="`Play against Argus ${level.version}`"
          >
            Play →
          </router-link>
        </li>
      </ol>
    </section>

    <!-- Against people on Delta -->
    <section v-if="results.length" class="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:pb-20">
      <h2 class="font-serif text-3xl text-gray-100 sm:text-4xl">Against Delta's players</h2>
      <p class="mt-4 max-w-2xl text-sm leading-7 text-gray-400">
        Every finished game on the Play Argus page is counted here, anonymously. The score is
        Argus's points per game, a draw counting half.
      </p>
      <div class="mt-8 overflow-x-auto">
        <table class="w-full min-w-[32rem] text-sm" data-testid="argus-results">
          <thead>
            <tr class="text-left text-xs uppercase tracking-[0.15em] text-gray-500">
              <th class="pb-3 font-normal">Version</th>
              <th class="pb-3 font-normal text-right">Games</th>
              <th class="pb-3 font-normal text-right">Argus wins</th>
              <th class="pb-3 font-normal text-right">Draws</th>
              <th class="pb-3 font-normal text-right">Player wins</th>
              <th class="pb-3 font-normal text-right">Argus score</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-800 border-y border-gray-800">
            <tr v-for="row in results" :key="row.version">
              <td class="py-3 font-serif text-lg text-gray-100">{{ row.version }}</td>
              <td class="py-3 text-right font-mono text-gray-300">{{ row.games }}</td>
              <td class="py-3 text-right font-mono text-gray-300">{{ row.argusWins }}</td>
              <td class="py-3 text-right font-mono text-gray-300">{{ row.draws }}</td>
              <td class="py-3 text-right font-mono text-gray-300">{{ row.playerWins }}</td>
              <td class="py-3 text-right font-mono text-gray-100">
                {{ percent(row.argusScore) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Use it -->
    <section class="border-t border-gray-800 bg-surface">
      <div class="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-20">
        <div>
          <h2 class="font-serif text-3xl text-gray-100">In your own chess GUI</h2>
          <p class="mt-4 text-sm leading-7 text-gray-400">
            Argus speaks UCI, so it plugs into CuteChess, Arena or any other chess interface. Build
            it with CMake, add the program as a UCI engine and start a game at any time control. The
            repository explains how, and how to run its move generation and strength tests.
          </p>
          <a
            :href="ARGUS_REPO_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="mt-6 inline-block text-sm text-accent hover:underline"
          >
            github.com/Aitaneuh/Argus →
          </a>
        </div>
        <div>
          <h2 class="font-serif text-3xl text-gray-100">In your browser</h2>
          <p class="mt-4 text-sm leading-7 text-gray-400">
            On Delta, each version is compiled to WebAssembly and runs on your own computer: nothing
            is sent to a server. It runs a few times slower than the native engine, so it plays a
            little weaker here.
          </p>
          <router-link
            to="/tools/argus"
            class="mt-6 inline-block text-sm text-accent hover:underline"
          >
            Choose a version and play →
          </router-link>
        </div>
      </div>
    </section>
  </div>
</template>
