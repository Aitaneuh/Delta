<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import ChessBoard from '@/components/game-detail/ChessBoard.vue'
import GameControls from '@/components/game-detail/GameControls.vue'
import MoveList from '@/components/game-detail/MoveList.vue'
import BookMovesTable from '@/components/tools/BookMovesTable.vue'
import OpeningGuideCard from '@/components/tools/OpeningGuideCard.vue'
import ToolHeader from '@/components/tools/ToolHeader.vue'
import { fenError, START_FEN } from '@/composables/useBoardLine'
import { useAnalysisTree } from '@/composables/useAnalysisTree'
import { useBoardKeys } from '@/composables/useBoardKeys'
import { useLiveEngine } from '@/composables/useLiveEngine'
import { useOpeningInfo } from '@/composables/useOpeningInfo'
import { formatEval } from '@/services/gameAnalysis'
import { readLine } from '@/services/lines'

const route = useRoute()

// The analysis board links here with the line it was showing
const linkedFen = typeof route.query.fen === 'string' ? route.query.fen : null
const board = useAnalysisTree(linkedFen && !fenError(linkedFen) ? linkedFen : START_FEN)
if (typeof route.query.moves === 'string') {
  for (const uci of route.query.moves.split(' ').filter(Boolean)) {
    if (!board.playUci(uci)) break
  }
}

const orientation = ref<'white' | 'black'>('white')
const flip = () => (orientation.value = orientation.value === 'white' ? 'black' : 'white')

const { opening, guide, moves, loading, error } = useOpeningInfo(board)
const openingLabel = computed(() =>
  opening.value
    ? `${opening.value.eco} ${opening.value.name}`
    : board.isAtStart.value
      ? 'Starting position'
      : 'Unnamed position',
)

// What Stockfish would play, next to what grandmasters played
const engineOn = ref(true)
const { evals, thinking, error: engineError } = useLiveEngine(board.fen, engineOn)
const evaluation = computed(() => (engineOn.value ? evals.value.get(board.fen.value) : undefined))
const engineLine = computed(() => {
  const shown = evaluation.value
  if (!shown?.best) return null
  return readLine(board.fen.value, shown.pv?.length ? shown.pv : [shown.best])
})
const engineMove = computed(() => engineLine.value?.moves[0] ?? null)

const arrow = computed(() => evaluation.value?.best ?? null)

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
    <ToolHeader title="Opening explorer" :details="[openingLabel]">
      <template #actions>
        <router-link
          :to="{
            name: 'analysis-board',
            query: { fen: board.startFen.value, moves: board.pathUci.value.join(' ') },
          }"
          class="hidden sm:inline-block shrink-0 text-sm text-accent hover:underline"
        >
          Analyze with Stockfish →
        </router-link>
      </template>
    </ToolHeader>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
        <!-- Left column: board, controls and the guide, like a game's page -->
        <div class="min-w-0 flex flex-col gap-2">
          <div class="min-w-0 w-full mx-auto max-w-[max(20rem,calc(100dvh-16rem))]">
            <ChessBoard
              :fen="board.fen.value"
              :orientation="orientation"
              :last-move="board.lastMove.value"
              :check="board.check.value"
              :dests="board.dests.value"
              :arrow="arrow"
              @move="board.playBoardMove"
            />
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

          <OpeningGuideCard v-if="guide" :guide="guide" />

          <section class="bg-surface border border-gray-800 rounded-lg p-4 sm:p-6">
            <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-2">
              The GM 2001 book
            </h2>
            <div class="space-y-2 text-sm text-gray-400 leading-relaxed">
              <p>
                GM 2001 is an opening book built from games played by grandmasters. For each
                position it lists the moves they chose, and the percentages show how often they
                chose each one: it is a record of what strong humans actually play.
              </p>
              <p>
                That is why it doesn't always agree with Stockfish. An engine plays the single move
                its search rates best. A grandmaster picks a move they know well, that leads to
                positions they like and that is practical to play with a clock running, even when an
                engine rates another move a little higher. Comparing the two shows the human way to
                play an opening next to the engine's.
              </p>
            </div>
            <p v-if="opening && !guide" class="mt-3 text-xs text-gray-500">
              No guide for this opening yet. The guides cover the main openings and their best-known
              lines.
            </p>
          </section>
        </div>

        <!-- Right column: moves, Stockfish and the book, like a game's page -->
        <div class="min-w-0 flex flex-col gap-6">
          <div class="h-60 lg:h-[18rem]">
            <MoveList
              :moves="board.mainLineSan.value"
              :current-move-index="board.currentMoveIndex.value"
              :variations="board.variations.value"
              :active-variation="board.activeVariation.value"
              :start-fen="board.startFen.value"
              empty-text="Pick a book move or play one on the board."
              @go-to-move="board.goToMove"
              @go-to-variation-move="board.goToVariationMove"
              @remove-variation="board.removeVariation"
            />
          </div>

          <section class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6">
            <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mb-3">
              <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide">Stockfish</h2>
              <label class="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
                <input v-model="engineOn" type="checkbox" class="accent-accent" />
                Engine on
              </label>
            </div>
            <p v-if="engineError" class="text-sm text-red-400">{{ engineError }}</p>
            <p v-else-if="!engineOn" class="text-sm text-gray-500">The engine is off.</p>
            <div v-else-if="evaluation && engineMove" class="flex items-start gap-4">
              <button
                type="button"
                class="shrink-0 cursor-pointer rounded bg-gray-800 hover:bg-gray-700 px-3 py-1.5 font-mono text-lg font-semibold text-gray-100 transition"
                :aria-label="`Play Stockfish's move ${engineMove.san}`"
                data-testid="engine-move"
                @click="board.playUci(engineMove.uci)"
              >
                {{ engineMove.san }}
              </button>
              <div class="min-w-0">
                <p class="font-mono text-sm font-semibold text-gray-200">
                  {{ formatEval(evaluation) }}
                </p>
                <p class="font-mono text-xs text-gray-500 leading-relaxed">
                  {{ engineLine?.notation }}
                </p>
              </div>
            </div>
            <p v-else-if="thinking" class="text-sm text-gray-500">Thinking…</p>
          </section>

          <BookMovesTable
            :moves="moves"
            :loading="loading"
            :error="error"
            :current="opening?.name ?? null"
            :engine-san="engineOn ? (engineMove?.san ?? null) : null"
            @play="board.playUci"
          />
        </div>
      </div>
    </div>
  </div>
</template>
