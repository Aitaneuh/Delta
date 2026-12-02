<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ChessBoard from '@/components/game-detail/ChessBoard.vue'
import GameControls from '@/components/game-detail/GameControls.vue'
import LineMoves from '@/components/tools/LineMoves.vue'
import { START_FEN, useBoardLine } from '@/composables/useBoardLine'
import { useBoardKeys } from '@/composables/useBoardKeys'
import { ARGUS_LEVELS, ArgusEngine, THINKING_TIMES, type ArgusLevel } from '@/services/argus'

type Phase = 'setup' | 'playing' | 'over'

const phase = ref<Phase>('setup')
const level = ref<ArgusLevel>(ARGUS_LEVELS[ARGUS_LEVELS.length - 1]!)
const colorChoice = ref<'white' | 'black' | 'random'>('white')
const thinkingTime = ref(THINKING_TIMES[0]!)

const playerColor = ref<'white' | 'black'>('white')
const orientation = ref<'white' | 'black'>('white')
const resigned = ref(false)
const thinking = ref(false)
const engineError = ref<string | null>(null)
const lastFromBook = ref(false)

const line = useBoardLine()
let engine: ArgusEngine | null = null
let game = 0 // Ignores Argus's answer from a game that was left

const flip = () => (orientation.value = orientation.value === 'white' ? 'black' : 'white')

const yourTurn = computed(
  () =>
    phase.value === 'playing' &&
    line.isAtEnd.value &&
    !thinking.value &&
    line.turn.value === playerColor.value,
)
// Pieces only move on your turn, on the latest position
const dests = computed(() => (yourTurn.value ? line.dests.value : new Map()))

const result = computed(() => {
  if (resigned.value) {
    return {
      text: `You resigned. ${level.value.name} wins.`,
      score: playerColor.value === 'white' ? '0-1' : '1-0',
    }
  }
  if (!line.isAtEnd.value) return null
  const outcome = line.outcome.value
  if (!outcome) return null
  if (!outcome.winner) return { text: `Draw by ${outcome.reason}.`, score: '1/2-1/2' }
  const youWon = outcome.winner === playerColor.value
  return {
    text: `${youWon ? 'You win' : `${level.value.name} wins`} by ${outcome.reason}.`,
    score: outcome.winner === 'white' ? '1-0' : '0-1',
  }
})

watch(result, (ended) => {
  if (ended && phase.value === 'playing') phase.value = 'over'
})

async function argusMove() {
  if (phase.value !== 'playing' || line.outcome.value || line.turn.value === playerColor.value) {
    return
  }
  const current = game
  thinking.value = true
  engineError.value = null
  try {
    engine ??= new ArgusEngine()
    const answer = await engine.bestMove({
      version: level.value.version,
      startFen: line.startFen.value,
      moves: line.moves.value.map((move) => move.uci),
      moveTimeMs: thinkingTime.value,
    })
    if (current !== game) return
    if (!answer.bestMove || !line.playUci(answer.bestMove)) {
      engineError.value = `${level.value.name} could not find a move.`
      return
    }
    lastFromBook.value = answer.fromBook
  } catch (error) {
    if (current === game) {
      engineError.value = error instanceof Error ? error.message : 'Argus stopped working.'
    }
  } finally {
    if (current === game) thinking.value = false
  }
}

function start() {
  game++
  playerColor.value =
    colorChoice.value === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : colorChoice.value
  orientation.value = playerColor.value
  line.setPosition(START_FEN)
  resigned.value = false
  thinking.value = false
  engineError.value = null
  lastFromBook.value = false
  phase.value = 'playing'
  void argusMove()
}

function playMove(orig: string, dest: string) {
  if (!yourTurn.value) return
  if (line.playBoardMove(orig, dest)) void argusMove()
}

function newGame() {
  game++
  thinking.value = false
  phase.value = 'setup'
}

const pgn = computed(() => {
  const white = playerColor.value === 'white' ? 'You' : level.value.name
  const black = playerColor.value === 'black' ? 'You' : level.value.name
  const score = result.value?.score ?? '*'
  const moves = line.moves.value
    .map((move) => (move.color === 'white' ? `${move.moveNumber}. ${move.san}` : move.san))
    .join(' ')
  return `[Event "Game against ${level.value.name}"]\n[White "${white}"]\n[Black "${black}"]\n[Result "${score}"]\n\n${moves} ${score}\n`
})

const copied = ref(false)
async function copyPgn() {
  try {
    await navigator.clipboard.writeText(pgn.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    // Clipboard blocked
  }
}

const analysisLink = computed(() => ({
  name: 'analysis-board',
  query: { moves: line.moves.value.map((move) => move.uci).join(' ') },
}))

const formatTime = (ms: number) => `${ms / 1000} s`

useBoardKeys({
  prev: line.prev,
  next: line.next,
  start: line.goToStart,
  end: line.goToEnd,
  flip,
})

onBeforeUnmount(() => {
  engine?.terminate()
  engine = null
})
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
    <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h1 class="text-2xl sm:text-3xl font-light text-gray-100 tracking-wide">Play Argus</h1>
      <router-link to="/tools" class="text-sm text-gray-500 hover:text-gray-300">
        ← All tools
      </router-link>
    </div>

    <!-- Setup -->
    <div v-if="phase === 'setup'" class="max-w-4xl">
      <p class="mb-6 text-sm text-gray-400 leading-relaxed">
        Argus is our chess engine. Every version is here, from the first one that played random
        moves to the latest. It runs in your browser, and nothing is saved.
      </p>

      <h2 class="text-xs uppercase tracking-wider text-gray-500 mb-3">Level</h2>
      <ul class="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Argus version">
        <li v-for="option in ARGUS_LEVELS" :key="option.version">
          <button
            type="button"
            role="radio"
            :aria-checked="level.version === option.version"
            class="w-full h-full text-left rounded-lg border p-3 cursor-pointer transition"
            :class="
              level.version === option.version
                ? 'border-accent bg-accent/10'
                : 'border-gray-800 bg-surface hover:border-gray-600'
            "
            @click="level = option"
          >
            <span class="flex items-baseline justify-between gap-3">
              <span class="font-semibold text-gray-100">{{ option.name }}</span>
              <span
                class="font-mono text-sm"
                :class="option.elo ? 'text-gray-200' : 'text-gray-500'"
              >
                {{ option.elo ? `~${option.elo}` : option.strength }}
              </span>
            </span>
            <span class="mt-1 block text-xs text-gray-400 leading-relaxed">
              {{ option.features }}
            </span>
          </button>
        </li>
      </ul>
      <p class="mt-2 text-xs text-gray-500 leading-relaxed">
        Ratings are rough estimates from the Strategic Test Suite in the Argus repository (about
        ±150), measured on the native engine. In the browser Argus runs a few times slower, so it
        plays a little weaker.
      </p>

      <div class="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 class="text-xs uppercase tracking-wider text-gray-500 mb-2">You play</h2>
          <div class="inline-flex rounded border border-gray-700 overflow-hidden" role="radiogroup">
            <button
              v-for="option in ['white', 'random', 'black'] as const"
              :key="option"
              type="button"
              role="radio"
              :aria-checked="colorChoice === option"
              class="px-4 py-1.5 text-sm capitalize cursor-pointer transition"
              :class="
                colorChoice === option
                  ? 'bg-accent text-white font-semibold'
                  : 'bg-surface text-gray-400 hover:text-gray-200'
              "
              @click="colorChoice = option"
            >
              {{ option }}
            </button>
          </div>
        </div>
        <div>
          <h2 class="text-xs uppercase tracking-wider text-gray-500 mb-2">Argus thinks for</h2>
          <div class="inline-flex rounded border border-gray-700 overflow-hidden" role="radiogroup">
            <button
              v-for="time in THINKING_TIMES"
              :key="time"
              type="button"
              role="radio"
              :aria-checked="thinkingTime === time"
              :disabled="!level.usesTime"
              class="px-4 py-1.5 text-sm cursor-pointer transition disabled:cursor-not-allowed disabled:opacity-40"
              :class="
                thinkingTime === time
                  ? 'bg-accent text-white font-semibold'
                  : 'bg-surface text-gray-400 hover:text-gray-200'
              "
              @click="thinkingTime = time"
            >
              {{ formatTime(time) }}
            </button>
          </div>
          <p v-if="!level.usesTime" class="mt-1 text-xs text-gray-500">
            {{ level.name }} always searches to the same depth.
          </p>
        </div>
      </div>

      <button
        type="button"
        class="mt-8 cursor-pointer bg-accent hover:bg-accent-dark text-white font-bold py-2 px-8 rounded transition shadow-lg"
        @click="start"
      >
        Play
      </button>
    </div>

    <!-- Game -->
    <div v-else class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
      <div class="min-w-0 w-full mx-auto max-w-[max(20rem,calc(100dvh-14rem))]">
        <ChessBoard
          :fen="line.fen.value"
          :orientation="orientation"
          :last-move="line.lastMove.value"
          :check="line.check.value"
          :dests="dests"
          @move="playMove"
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
          <h2 class="text-xs uppercase tracking-wider text-gray-500">
            {{ level.name }}
            <span v-if="level.elo" class="normal-case tracking-normal">· ~{{ level.elo }}</span>
          </h2>
          <p class="mt-2 text-gray-200" data-testid="play-status" role="status">
            <template v-if="result">{{ result.text }}</template>
            <template v-else-if="engineError"
              ><span class="text-red-400">{{ engineError }}</span></template
            >
            <template v-else-if="thinking">{{ level.name }} is thinking…</template>
            <template v-else-if="!line.isAtEnd.value">Go to the last move to play.</template>
            <template v-else>Your move.</template>
          </p>
          <p v-if="lastFromBook && !result" class="mt-1 text-xs text-gray-500">
            Argus played its last move from its opening book.
          </p>

          <div class="mt-4 flex flex-wrap gap-2">
            <button
              v-if="phase === 'playing'"
              type="button"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition"
              @click="resigned = true"
            >
              Resign
            </button>
            <button
              v-if="engineError && phase === 'playing'"
              type="button"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition"
              @click="argusMove"
            >
              Try again
            </button>
            <button
              type="button"
              class="cursor-pointer bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-3 py-2 rounded transition"
              @click="newGame"
            >
              New game
            </button>
          </div>
        </section>

        <LineMoves :moves="line.moves.value" :index="line.index.value" @go-to="line.goTo" />

        <section v-if="phase === 'over'" class="bg-surface border border-gray-800 rounded-lg p-4">
          <h2 class="text-xs uppercase tracking-wider text-gray-500">After the game</h2>
          <div class="mt-3 flex flex-wrap gap-2">
            <router-link
              :to="analysisLink"
              class="bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-3 py-2 rounded transition"
            >
              Analyze on the analysis board
            </router-link>
            <button
              type="button"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition"
              @click="copyPgn"
            >
              {{ copied ? 'Copied' : 'Copy PGN' }}
            </button>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
