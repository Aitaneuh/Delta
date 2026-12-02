<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChessBoard from '@/components/game-detail/ChessBoard.vue'
import EvalBar from '@/components/game-detail/EvalBar.vue'
import GameControls from '@/components/game-detail/GameControls.vue'
import MoveList from '@/components/game-detail/MoveList.vue'
import FenLoader from '@/components/tools/FenLoader.vue'
import ToolHeader from '@/components/tools/ToolHeader.vue'
import { fenError, START_FEN } from '@/composables/useBoardLine'
import { useAnalysisTree } from '@/composables/useAnalysisTree'
import { useBoardKeys } from '@/composables/useBoardKeys'
import { useLiveEngine } from '@/composables/useLiveEngine'
import { useOpeningInfo } from '@/composables/useOpeningInfo'
import { formatEval, whiteWinPercent } from '@/services/gameAnalysis'
import { readLine } from '@/services/lines'

const route = useRoute()
const router = useRouter()

// Other tools link here with a position, or a game's moves
const linkedFen = typeof route.query.fen === 'string' ? route.query.fen : null
const board = useAnalysisTree(linkedFen && !fenError(linkedFen) ? linkedFen : START_FEN)
if (typeof route.query.moves === 'string') {
  for (const uci of route.query.moves.split(' ').filter(Boolean)) {
    if (!board.playUci(uci)) break
  }
}
const fenMessage = ref<string | null>(null)

const orientation = ref<'white' | 'black'>('white')
const flip = () => (orientation.value = orientation.value === 'white' ? 'black' : 'white')

const engineOn = ref(true)
const { evals, thinking, error: engineError } = useLiveEngine(board.fen, engineOn)
const evaluation = computed(() => (engineOn.value ? evals.value.get(board.fen.value) : undefined))

// While the engine works on a new position, the bar keeps the last value it showed
const lastShown = ref<{ cp: number; mate: number | null } | null>(null)
watch(evaluation, (shown) => {
  if (shown) lastShown.value = shown
})
const barEval = computed(() => (engineOn.value ? (evaluation.value ?? lastShown.value) : null))

const bestLine = computed(() =>
  evaluation.value?.pv?.length ? readLine(board.fen.value, evaluation.value.pv) : null,
)

const { opening } = useOpeningInfo(board)
const openingLabel = computed(() =>
  opening.value ? `${opening.value.eco} ${opening.value.name}` : null,
)

function loadFen(fen: string) {
  fenMessage.value = board.setPosition(fen)
  if (!fenMessage.value) router.replace({ query: {} })
}

function reset() {
  fenMessage.value = null
  board.setPosition(START_FEN)
  router.replace({ query: {} })
}

useBoardKeys({
  prev: board.prev,
  next: board.next,
  start: board.goToStart,
  end: board.goToEnd,
  flip,
})
</script>

<template>
  <div class="bg-ink">
    <ToolHeader title="Analysis board" :details="[openingLabel]" />

    <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
        <!-- Left column: board, controls and the engine, like a game's page -->
        <div class="min-w-0 flex flex-col gap-2">
          <div class="min-w-0 w-full mx-auto max-w-[max(20rem,calc(100dvh-16rem))]">
            <div class="flex items-stretch gap-1.5 sm:gap-2">
              <EvalBar
                v-if="barEval"
                :white-percent="whiteWinPercent(barEval.cp)"
                :label="formatEval(barEval)"
                :flipped="orientation === 'black'"
              />
              <div class="flex-1 min-w-0">
                <ChessBoard
                  :fen="board.fen.value"
                  :orientation="orientation"
                  :last-move="board.lastMove.value"
                  :check="board.check.value"
                  :arrow="evaluation?.best ?? null"
                  :dests="board.dests.value"
                  @move="board.playBoardMove"
                />
              </div>
            </div>

            <GameControls
              :is-at-start="board.isAtStart.value"
              :is-at-end="board.isAtEnd.value"
              @go-to-start="board.goToStart"
              @prev-move="board.prev"
              @next-move="board.next"
              @go-to-end="board.goToEnd"
              @flip-board="flip"
            />
          </div>

          <section class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6">
            <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mb-4">
              <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide">Stockfish</h2>
              <label class="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
                <input v-model="engineOn" type="checkbox" class="accent-accent" />
                Engine on
              </label>
            </div>
            <p v-if="engineError" class="text-sm text-red-400">{{ engineError }}</p>
            <div v-else-if="engineOn" class="flex items-start gap-4">
              <span
                class="shrink-0 min-w-[4.5rem] font-mono text-2xl font-bold text-gray-100"
                data-testid="live-eval"
                >{{ evaluation ? formatEval(evaluation) : '…' }}</span
              >
              <div class="min-w-0 pt-1">
                <p v-if="bestLine" class="font-mono text-sm text-gray-300 leading-relaxed">
                  {{ bestLine.notation }}
                </p>
                <p v-if="thinking" class="text-xs text-gray-500">Thinking…</p>
              </div>
            </div>
            <p v-else class="text-sm text-gray-500">The engine is off.</p>
            <p class="mt-3 text-xs text-gray-500">
              Move the pieces on the board to explore lines. Playing a different move from an
              earlier position adds a variation, like on a game's page.
            </p>
          </section>
        </div>

        <!-- Right column: moves and the position, like a game's page -->
        <div class="min-w-0 flex flex-col gap-6">
          <div class="h-72 lg:h-[26rem]">
            <MoveList
              :moves="board.mainLineSan.value"
              :current-move-index="board.currentMoveIndex.value"
              :variations="board.variations.value"
              :active-variation="board.activeVariation.value"
              :start-fen="board.startFen.value"
              empty-text="Move a piece on the board to start."
              @go-to-move="board.goToMove"
              @go-to-variation-move="board.goToVariationMove"
              @remove-variation="board.removeVariation"
            />
          </div>

          <section class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6">
            <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">
              Position
            </h2>
            <div class="space-y-3 text-sm">
              <div class="pb-3 border-b border-gray-800">
                <span class="text-gray-500">Opening:</span>
                <span v-if="opening" class="ml-2 text-gray-200 font-medium"
                  >{{ opening.name }} <span class="text-gray-500">({{ opening.eco }})</span></span
                >
                <span v-else class="ml-2 text-gray-500">–</span>
              </div>
              <FenLoader
                :fen="board.fen.value"
                :error="fenMessage"
                @load="loadFen"
                @reset="reset"
              />
              <router-link
                :to="{ name: 'opening-explorer', query: { moves: board.pathUci.value.join(' '), fen: board.startFen.value } }"
                class="inline-block pt-1 text-accent hover:underline"
              >
                Open in the opening explorer →
              </router-link>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>
