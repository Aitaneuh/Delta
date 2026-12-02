<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChessBoard from '@/components/game-detail/ChessBoard.vue'
import EvalBar from '@/components/game-detail/EvalBar.vue'
import GameControls from '@/components/game-detail/GameControls.vue'
import FenLoader from '@/components/tools/FenLoader.vue'
import LineMoves from '@/components/tools/LineMoves.vue'
import { fenError, START_FEN, useBoardLine } from '@/composables/useBoardLine'
import { useBoardKeys } from '@/composables/useBoardKeys'
import { useLiveEngine } from '@/composables/useLiveEngine'
import { useOpeningInfo } from '@/composables/useOpeningInfo'
import { formatEval, whiteWinPercent } from '@/services/gameAnalysis'
import { readLine } from '@/services/lines'

const route = useRoute()
const router = useRouter()

// The opening explorer links here with the position it was showing
const linkedFen = typeof route.query.fen === 'string' ? route.query.fen : null
const line = useBoardLine(linkedFen && !fenError(linkedFen) ? linkedFen : START_FEN)
// A game played against Argus arrives as its moves, so the whole game can be stepped through
if (typeof route.query.moves === 'string') {
  for (const uci of route.query.moves.split(' ').filter(Boolean)) {
    if (!line.playUci(uci)) break
  }
}
const fenMessage = ref<string | null>(null)

const orientation = ref<'white' | 'black'>('white')
const flip = () => (orientation.value = orientation.value === 'white' ? 'black' : 'white')

const engineOn = ref(true)
const { evals, thinking, error: engineError } = useLiveEngine(line.fen, engineOn)
const evaluation = computed(() => (engineOn.value ? evals.value.get(line.fen.value) : undefined))

// While the engine works on a new position, the bar keeps the last value it showed
const lastShown = ref<{ cp: number; mate: number | null } | null>(null)
watch(evaluation, (shown) => {
  if (shown) lastShown.value = shown
})
const barEval = computed(() => (engineOn.value ? (evaluation.value ?? lastShown.value) : null))

const bestLine = computed(() =>
  evaluation.value?.pv?.length ? readLine(line.fen.value, evaluation.value.pv) : null,
)

const { opening } = useOpeningInfo(line)

function loadFen(fen: string) {
  fenMessage.value = line.setPosition(fen)
  if (!fenMessage.value) router.replace({ query: {} })
}

function reset() {
  fenMessage.value = null
  line.setPosition(START_FEN)
  router.replace({ query: {} })
}

useBoardKeys({
  prev: line.prev,
  next: line.next,
  start: line.goToStart,
  end: line.goToEnd,
  flip,
})
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
    <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h1 class="text-2xl sm:text-3xl font-light text-gray-100 tracking-wide">Analysis board</h1>
      <router-link to="/tools" class="text-sm text-gray-500 hover:text-gray-300">
        ← All tools
      </router-link>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
      <div class="min-w-0 w-full mx-auto max-w-[max(20rem,calc(100dvh-14rem))]">
        <div class="flex items-stretch gap-1.5 sm:gap-2">
          <EvalBar
            v-if="barEval"
            :white-percent="whiteWinPercent(barEval.cp)"
            :label="formatEval(barEval)"
            :flipped="orientation === 'black'"
          />
          <div class="flex-1 min-w-0">
            <ChessBoard
              :fen="line.fen.value"
              :orientation="orientation"
              :last-move="line.lastMove.value"
              :check="line.check.value"
              :arrow="evaluation?.best ?? null"
              :dests="line.dests.value"
              @move="line.playBoardMove"
            />
          </div>
        </div>
        <GameControls
          :is-at-start="line.isAtStart.value"
          :is-at-end="line.isAtEnd.value"
          @go-to-start="line.goToStart"
          @prev-move="line.prev"
          @next-move="line.next"
          @go-to-end="line.goToEnd"
          @flip-board="flip"
        />
      </div>

      <div class="min-w-0 flex flex-col gap-4">
        <section class="bg-surface border border-gray-800 rounded-lg p-4">
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-xs uppercase tracking-wider text-gray-500">Stockfish</h2>
            <label class="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
              <input v-model="engineOn" type="checkbox" class="accent-accent" />
              Engine on
            </label>
          </div>
          <p v-if="engineError" class="mt-3 text-sm text-red-400">{{ engineError }}</p>
          <template v-else-if="engineOn">
            <p class="mt-3 flex items-baseline gap-3">
              <span class="font-mono text-2xl font-bold text-gray-100" data-testid="live-eval">
                {{ evaluation ? formatEval(evaluation) : '…' }}
              </span>
              <span v-if="thinking" class="text-xs text-gray-500">thinking…</span>
            </p>
            <p v-if="bestLine" class="mt-2 font-mono text-sm text-gray-300 leading-relaxed">
              {{ bestLine.notation }}
            </p>
          </template>
          <p v-else class="mt-3 text-sm text-gray-500">The engine is off.</p>
        </section>

        <section v-if="opening" class="bg-surface border border-gray-800 rounded-lg p-4">
          <h2 class="text-xs uppercase tracking-wider text-gray-500">Opening</h2>
          <p class="mt-1 text-gray-200">
            <span class="font-mono text-gray-500">{{ opening.eco }}</span> {{ opening.name }}
          </p>
          <router-link
            :to="{ name: 'opening-explorer', query: { fen: line.fen.value } }"
            class="mt-2 inline-block text-sm text-accent hover:underline"
          >
            See it in the opening explorer →
          </router-link>
        </section>

        <LineMoves :moves="line.moves.value" :index="line.index.value" @go-to="line.goTo" />

        <FenLoader :fen="line.fen.value" :error="fenMessage" @load="loadFen" @reset="reset" />
      </div>
    </div>
  </div>
</template>
