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
import { useOpeningInfo } from '@/composables/useOpeningInfo'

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
          <section v-else class="bg-surface border border-gray-800 rounded-lg p-4 sm:p-6">
            <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-2">
              Opening books
            </h2>
            <p class="text-sm text-gray-400 leading-relaxed">
              Every move in the two books our bots play from: <strong>GM 2001</strong> (the Argus
              engine) and <strong>Titans</strong> (the Python bot). The percentages show how often
              each book picks a move. Click a move or play it on the board to go deeper; playing
              something else from an earlier position adds a variation, like on a game's page.
            </p>
            <p v-if="opening" class="mt-3 text-xs text-gray-500">
              No guide for this opening yet. The guides cover the main openings and their
              best-known lines.
            </p>
          </section>
        </div>

        <!-- Right column: moves and the books, like a game's page -->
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

          <BookMovesTable
            :moves="moves"
            :loading="loading"
            :error="error"
            :current="opening?.name ?? null"
            @play="board.playUci"
          />
        </div>
      </div>
    </div>
  </div>
</template>
