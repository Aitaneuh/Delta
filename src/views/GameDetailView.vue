<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { EngineEval } from '../services/engine'
import { useRoute, useRouter } from 'vue-router'
import { useGameStore } from '../stores/gameStore'
import GameHeader from '../components/game-detail/GameHeader.vue'
import ChessBoard from '../components/game-detail/ChessBoard.vue'
import MoveList from '../components/game-detail/MoveList.vue'
import GameInfo from '../components/game-detail/GameInfo.vue'
import GameControls from '../components/game-detail/GameControls.vue'
import EvalBar from '../components/game-detail/EvalBar.vue'
import AnalysisPanel from '../components/game-detail/AnalysisPanel.vue'
import PlayerClock from '../components/game-detail/PlayerClock.vue'
import { formatEval, whiteWinPercent } from '../services/gameAnalysis'

const route = useRoute()
const router = useRouter()
const gameStore = useGameStore()

const gameId = computed(() => route.params.id as string)

watch(
  gameId,
  async (id) => {
    if (!id) return
    try {
      await gameStore.fetchGame(id)

      // Set by the import page's "Request a computer analysis" checkbox
      if (route.query.analyze) {
        router.replace({ query: {} })
        gameStore.startAnalysis()
      }
    } catch (error) {
      console.error('Failed to load game:', error)
      // Replace so the browser's Back button doesn't return to the broken URL
      router.replace({ name: 'not-found' })
    }
  },
  { immediate: true },
)

// Only a finished analysis has final accuracies; the report follows the "Hide analysis" toggle
const savedReport = computed(() =>
  gameStore.currentGame?.analysis ? gameStore.analysisReport : null,
)

// While the engine works on a new variation position, the bar keeps its last value instead of
// disappearing and coming back
const lastShownEval = ref<EngineEval | null>(null)
watch(
  () => gameStore.currentEval,
  (evaluation) => {
    if (evaluation) lastShownEval.value = evaluation
  },
  { immediate: true },
)
const barEval = computed(
  () => gameStore.currentEval ?? (gameStore.isEvaluatingVariation ? lastShownEval.value : null),
)

const sideToMove = computed(() => (gameStore.currentFen?.split(' ')[1] === 'b' ? 'black' : 'white'))

// Which side sits at the bottom of the board; the clocks and the eval bar follow it
const orientation = ref<'white' | 'black'>('white')
const flipBoard = () => {
  orientation.value = orientation.value === 'white' ? 'black' : 'white'
}

const topColor = computed(() => (orientation.value === 'white' ? 'black' : 'white'))
const bottomColor = computed(() => orientation.value)

const handleGoToMove = (index: number) => {
  gameStore.goToMove(index)
}

const KEY_ACTIONS: Record<string, () => void> = {
  ArrowLeft: gameStore.prevMove,
  ArrowRight: gameStore.nextMove,
  ArrowUp: gameStore.goToStart,
  ArrowDown: gameStore.goToEnd,
  f: flipBoard,
  F: flipBoard,
}

function handleKeydown(event: KeyboardEvent) {
  const action = KEY_ACTIONS[event.key]
  if (!action || !gameStore.currentGame) return
  if (event.altKey || event.ctrlKey || event.metaKey) return
  if (event.shiftKey && event.key.startsWith('Arrow')) return

  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [contenteditable]')) return

  // Stops the up and down keys from also scrolling the page
  event.preventDefault()
  action()
}

onMounted(() => window.addEventListener('keydown', handleKeydown))

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  gameStore.cancelAnalysis()
  gameStore.stopExploration()
})
</script>

<template>
  <div class="bg-ink">
    <!-- Loading State -->
    <div v-if="gameStore.loading" class="flex items-center justify-center min-h-[60dvh]">
      <div class="text-center">
        <div
          class="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"
        ></div>
        <p class="text-gray-400">Loading game...</p>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="gameStore.error" class="flex items-center justify-center min-h-[60dvh]">
      <div class="text-center">
        <p class="text-red-500 mb-4">{{ gameStore.error }}</p>
        <router-link to="/" class="text-accent hover:text-accent-dark"> Go back home </router-link>
      </div>
    </div>

    <!-- Game View -->
    <div v-else-if="gameStore.currentGame && gameStore.gameMetadata">
      <!-- Header -->
      <GameHeader
        :white="gameStore.gameMetadata.white"
        :black="gameStore.gameMetadata.black"
        :white-elo="gameStore.gameMetadata.whiteElo"
        :black-elo="gameStore.gameMetadata.blackElo"
        :eco-code="gameStore.gameMetadata.ecoCode"
        :date="gameStore.gameMetadata.date"
        :winner="gameStore.gameMetadata.winner"
        :white-accuracy="savedReport?.white.accuracy"
        :black-accuracy="savedReport?.black.accuracy"
      />

      <!-- Main Content -->
      <div>
        <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
          <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
            <!-- Left Column: Chessboard + Controls. Capped so the board and controls fit on screen. -->
            <div class="min-w-0 flex flex-col gap-2">
              <div
                class="min-w-0 w-full mx-auto"
                :class="
                  gameStore.currentClocks
                    ? 'max-w-[max(20rem,calc(100dvh-20rem))]'
                    : 'max-w-[max(20rem,calc(100dvh-16rem))]'
                "
              >
                <!-- Clocks, when the PGN records move times. They follow the board's orientation. -->
                <PlayerClock
                  v-if="gameStore.currentClocks"
                  class="mb-1.5"
                  :name="gameStore.gameMetadata[topColor]"
                  :color="topColor"
                  :seconds="gameStore.currentClocks[topColor]"
                  :active="sideToMove === topColor"
                />
                <div class="flex items-stretch gap-1.5 sm:gap-2">
                  <EvalBar
                    v-if="barEval"
                    :white-percent="whiteWinPercent(barEval.cp)"
                    :label="formatEval(barEval)"
                    :flipped="orientation === 'black'"
                  />
                  <div class="flex-1 min-w-0">
                    <ChessBoard
                      :fen="gameStore.currentFen || gameStore.currentGame.initial_fen"
                      :orientation="orientation"
                      :last-move="gameStore.currentPosition?.lastMove"
                      :check="gameStore.currentPosition?.check"
                      :arrow="gameStore.currentEval?.best"
                      :dests="gameStore.currentDests"
                      @move="gameStore.playBoardMove"
                    />
                  </div>
                </div>

                <PlayerClock
                  v-if="gameStore.currentClocks"
                  class="mt-1.5"
                  :name="gameStore.gameMetadata[bottomColor]"
                  :color="bottomColor"
                  :seconds="gameStore.currentClocks[bottomColor]"
                  :active="sideToMove === bottomColor"
                />

                <GameControls
                  :is-at-start="gameStore.isAtStart"
                  :is-at-end="gameStore.isAtEnd"
                  @go-to-start="gameStore.goToStart"
                  @prev-move="gameStore.prevMove"
                  @next-move="gameStore.nextMove"
                  @go-to-end="gameStore.goToEnd"
                  @flip-board="flipBoard"
                />
              </div>

              <AnalysisPanel />
            </div>

            <!-- Right Column: Move List + Game Info -->
            <div class="min-w-0 flex flex-col gap-6">
              <div class="h-72 lg:h-[26rem]">
                <MoveList
                  :moves="gameStore.currentGame.moves"
                  :move-times="gameStore.currentMoveTimes"
                  :current-move-index="gameStore.currentMoveIndex"
                  :reports="gameStore.analysisReport?.moves"
                  :variations="gameStore.variations"
                  :active-variation="gameStore.activeVariation"
                  :variation-grades="gameStore.variationGrades"
                  @go-to-move="handleGoToMove"
                  @go-to-variation-move="gameStore.goToVariationMove"
                  @remove-variation="gameStore.removeVariation"
                />
              </div>

              <GameInfo
                :white="gameStore.gameMetadata.white"
                :black="gameStore.gameMetadata.black"
                :white-elo="gameStore.gameMetadata.whiteElo"
                :black-elo="gameStore.gameMetadata.blackElo"
                :result="gameStore.gameMetadata.result"
                :winner="gameStore.gameMetadata.winner"
                :termination="gameStore.gameMetadata.termination"
                :time-control="gameStore.gameMetadata.timeControl"
                :game-type="gameStore.gameMetadata.gameType"
                :opening="gameStore.gameMetadata.opening"
                :eco-code="gameStore.gameMetadata.ecoCode"
                :source="gameStore.gameMetadata.source"
                :link="gameStore.gameMetadata.link"
                :date="gameStore.gameMetadata.date"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
