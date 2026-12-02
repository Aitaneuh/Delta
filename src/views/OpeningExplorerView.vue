<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import ChessBoard from '@/components/game-detail/ChessBoard.vue'
import GameControls from '@/components/game-detail/GameControls.vue'
import BookMovesTable from '@/components/tools/BookMovesTable.vue'
import LineMoves from '@/components/tools/LineMoves.vue'
import OpeningGuideCard from '@/components/tools/OpeningGuideCard.vue'
import { fenError, START_FEN, useBoardLine } from '@/composables/useBoardLine'
import { useBoardKeys } from '@/composables/useBoardKeys'
import { useOpeningInfo } from '@/composables/useOpeningInfo'

const route = useRoute()

// The analysis board links here with the position it was showing
const linkedFen = typeof route.query.fen === 'string' ? route.query.fen : null
const line = useBoardLine(linkedFen && !fenError(linkedFen) ? linkedFen : START_FEN)

const orientation = ref<'white' | 'black'>('white')
const flip = () => (orientation.value = orientation.value === 'white' ? 'black' : 'white')

const { opening, guide, moves, loading, error } = useOpeningInfo(line)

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
      <h1 class="text-2xl sm:text-3xl font-light text-gray-100 tracking-wide">Opening explorer</h1>
      <router-link to="/tools" class="text-sm text-gray-500 hover:text-gray-300">
        ← All tools
      </router-link>
    </div>
    <p class="mb-6 max-w-3xl text-sm text-gray-400 leading-relaxed">
      Every move in the two opening books our bots play from: <strong>GM 2001</strong> (the Argus
      engine) and <strong>Titans</strong> (the Python bot). The percentages show how often each book
      picks a move. Click a move or play it on the board to go deeper.
    </p>

    <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_28rem] gap-6 items-start">
      <div class="min-w-0 w-full mx-auto max-w-[max(20rem,calc(100dvh-16rem))]">
        <ChessBoard
          :fen="line.fen.value"
          :orientation="orientation"
          :last-move="line.lastMove.value"
          :check="line.check.value"
          :dests="line.dests.value"
          @move="line.playBoardMove"
        />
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
          <h2 class="text-xs uppercase tracking-wider text-gray-500">Opening</h2>
          <p class="mt-1 text-lg text-gray-100" data-testid="opening-name">
            <template v-if="opening">
              <span class="font-mono text-gray-500">{{ opening.eco }}</span> {{ opening.name }}
            </template>
            <template v-else-if="line.moves.value.length === 0">Starting position</template>
            <template v-else>Unnamed position</template>
          </p>
          <router-link
            :to="{ name: 'analysis-board', query: { fen: line.fen.value } }"
            class="mt-2 inline-block text-sm text-accent hover:underline"
          >
            Analyze this position with Stockfish →
          </router-link>
        </section>

        <BookMovesTable :moves="moves" :loading="loading" :error="error" @play="line.playUci" />

        <LineMoves :moves="line.moves.value" :index="line.index.value" @go-to="line.goTo" />
      </div>
    </div>

    <div class="mt-6">
      <OpeningGuideCard v-if="guide" :guide="guide" />
      <p
        v-else-if="opening"
        class="bg-surface border border-gray-800 rounded-lg p-4 text-sm text-gray-500"
      >
        No guide for this opening yet. The guides cover the main openings and their best-known
        lines.
      </p>
    </div>
  </div>
</template>
