<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ChessBoard from '@/components/game-detail/ChessBoard.vue'
import GameControls from '@/components/game-detail/GameControls.vue'
import GameResultCard from '@/components/game-detail/GameResultCard.vue'
import SoundToggle from '@/components/game-detail/SoundToggle.vue'
import MoveList from '@/components/game-detail/MoveList.vue'
import PlayerClock from '@/components/game-detail/PlayerClock.vue'
import ToolHeader from '@/components/tools/ToolHeader.vue'
import { START_FEN, useBoardLine } from '@/composables/useBoardLine'
import { useBoardKeys } from '@/composables/useBoardKeys'
import { useGameSounds, type GameEnding } from '@/composables/useGameSounds'
import { playSound } from '@/services/sounds'
import { materialBalance } from '@/services/material'
import {
  ARGUS_LEVELS,
  ArgusEngine,
  THINKING_TIMES,
  reportArgusResult,
  type ArgusLevel,
} from '@/services/argus'

type Phase = 'setup' | 'playing' | 'over'

const phase = ref<Phase>('setup')
// A link can pick the version, e.g. /tools/argus?level=v4; the latest one otherwise
const linkedLevel = ARGUS_LEVELS.find((option) => option.version === useRoute().query.level)
const level = ref<ArgusLevel>(linkedLevel ?? ARGUS_LEVELS[ARGUS_LEVELS.length - 1]!)
const colorChoice = ref<'white' | 'black' | 'random'>('white')
const thinkingTime = ref(THINKING_TIMES[0]!)

const playerColor = ref<'white' | 'black'>('white')
const orientation = ref<'white' | 'black'>('white')
const resigned = ref(false)
const thinking = ref(false)
const engineError = ref<string | null>(null)
const lastFromBook = ref(false)

const line = useBoardLine()
// How the game ended, fixed when it ends (stepping through the moves afterwards keeps it)
const ending = ref<GameEnding | null>(null)
const showResult = ref(false)
useGameSounds(line.moves, ending)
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
// While Argus thinks, a move can be made in advance; it's played once Argus has answered
const premoveColor = computed(() =>
  phase.value === 'playing' && line.isAtEnd.value && !result.value && !yourTurn.value
    ? playerColor.value
    : null,
)

// The players above and below the board, with the pieces each has taken
const material = computed(() => materialBalance(line.fen.value))
const bottomColor = computed(() => orientation.value)
const topColor = computed(() => (orientation.value === 'white' ? 'black' : 'white'))
const sideName = (color: 'white' | 'black') =>
  color === playerColor.value ? 'You' : levelLabel.value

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
  if (!ended || phase.value !== 'playing') return
  phase.value = 'over'
  const final = line.outcome.value
  const winner = resigned.value
    ? playerColor.value === 'white'
      ? 'black'
      : 'white'
    : (final?.winner ?? null)
  const side = winner === null ? 'draw' : winner === playerColor.value ? 'win' : 'loss'
  ending.value = {
    winner,
    outcome: side,
    title: side === 'win' ? 'You win' : side === 'loss' ? `${level.value.name} wins` : 'Draw',
    detail: resigned.value ? 'You resigned.' : `By ${final?.reason ?? 'agreement'}.`,
    score: ended.score,
  }
  showResult.value = true
  // Counted in Argus's public statistics, without anything that identifies the player
  const outcome = line.outcome.value
  void reportArgusResult({
    version: level.value.version,
    winner: resigned.value
      ? 'argus'
      : !outcome?.winner
        ? 'draw'
        : outcome.winner === playerColor.value
          ? 'player'
          : 'argus',
    reason: resigned.value ? 'resignation' : (outcome?.reason ?? 'resignation'),
    playerColor: playerColor.value,
    plies: line.moves.value.length,
    moveTimeMs: level.value.usesTime ? thinkingTime.value : 0,
  })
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
  ending.value = null
  showResult.value = false
  phase.value = 'playing'
  playSound('start')
  void argusMove()
}

function playMove(orig: string, dest: string) {
  if (!yourTurn.value) return
  if (line.playBoardMove(orig, dest)) void argusMove()
}

function newGame() {
  game++
  thinking.value = false
  ending.value = null
  showResult.value = false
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

const moveSans = computed(() => line.moves.value.map((move) => move.san))

const levelLabel = computed(
  () => `${level.value.name}${level.value.elo ? ` · ~${level.value.elo}` : ''}`,
)
const headerDetails = computed(() =>
  phase.value === 'setup'
    ? []
    : [levelLabel.value, `You play ${playerColor.value === 'white' ? 'White' : 'Black'}`],
)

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
  <div class="bg-ink">
    <ToolHeader title="Play Argus" :details="headerDetails">
      <template #actions>
        <router-link
          to="/argus"
          class="hidden sm:inline-block shrink-0 text-sm text-accent hover:underline"
        >
          About Argus →
        </router-link>
      </template>
    </ToolHeader>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <!-- Setup: the levels on the left, the game's options on the right -->
      <div
        v-if="phase === 'setup'"
        class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start"
      >
        <section class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6">
          <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-2">Level</h2>
          <p class="mb-4 text-sm text-gray-400 leading-relaxed">
            Argus is our chess engine. Every version is here, from the first one that played random
            moves to the latest. It runs in your browser. Only the result of each finished game is
            counted, anonymously, in Argus's statistics.
            <router-link to="/argus" class="text-accent hover:underline"
              >More about Argus</router-link
            >.
          </p>
          <ul class="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Argus version">
            <li v-for="option in ARGUS_LEVELS" :key="option.version">
              <button
                type="button"
                role="radio"
                :aria-checked="level.version === option.version"
                class="w-full h-full text-left rounded-lg border p-4 cursor-pointer transition"
                :class="
                  level.version === option.version
                    ? 'border-accent bg-accent/10'
                    : 'border-gray-800 bg-ink hover:border-gray-600'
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
                <span class="mt-1 block text-sm text-gray-400 leading-relaxed">
                  {{ option.features }}
                </span>
              </button>
            </li>
          </ul>
          <p class="mt-4 text-xs text-gray-500 leading-relaxed">
            Ratings are rough estimates from the Strategic Test Suite in the Argus repository (about
            ±150), measured on the native engine. In the browser Argus runs a few times slower, so
            it plays a little weaker.
          </p>
        </section>

        <section class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6 lg:sticky lg:top-6">
          <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">New game</h2>
          <div class="space-y-5 text-sm">
            <div class="pb-5 border-b border-gray-800">
              <span class="text-gray-500">Opponent:</span>
              <span class="ml-2 text-gray-200 font-medium">{{ levelLabel }}</span>
            </div>
            <div>
              <h3 class="text-gray-500 mb-2">You play</h3>
              <div class="flex rounded border border-gray-700 overflow-hidden" role="radiogroup">
                <button
                  v-for="option in ['white', 'random', 'black'] as const"
                  :key="option"
                  type="button"
                  role="radio"
                  :aria-checked="colorChoice === option"
                  class="flex-1 px-4 py-2 capitalize cursor-pointer transition"
                  :class="
                    colorChoice === option
                      ? 'bg-accent text-white font-semibold'
                      : 'bg-ink text-gray-400 hover:text-gray-200'
                  "
                  @click="colorChoice = option"
                >
                  {{ option }}
                </button>
              </div>
            </div>
            <div>
              <h3 class="text-gray-500 mb-2">Argus thinks for</h3>
              <div class="flex rounded border border-gray-700 overflow-hidden" role="radiogroup">
                <button
                  v-for="time in THINKING_TIMES"
                  :key="time"
                  type="button"
                  role="radio"
                  :aria-checked="thinkingTime === time"
                  :disabled="!level.usesTime"
                  class="flex-1 px-4 py-2 cursor-pointer transition disabled:cursor-not-allowed disabled:opacity-40"
                  :class="
                    thinkingTime === time
                      ? 'bg-accent text-white font-semibold'
                      : 'bg-ink text-gray-400 hover:text-gray-200'
                  "
                  @click="thinkingTime = time"
                >
                  {{ formatTime(time) }}
                </button>
              </div>
              <p v-if="!level.usesTime" class="mt-2 text-xs text-gray-500">
                {{ level.name }} always searches to the same depth.
              </p>
            </div>
            <button
              type="button"
              class="w-full cursor-pointer bg-accent hover:bg-accent-dark text-white font-bold py-2.5 rounded transition"
              @click="start"
            >
              Play
            </button>
          </div>
        </section>
      </div>

      <!-- Game: laid out like a game's page -->
      <div v-else class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
        <div class="min-w-0 flex flex-col gap-2">
          <div class="min-w-0 w-full mx-auto max-w-[max(20rem,calc(100dvh-16rem))]">
            <PlayerClock
              class="mb-1.5"
              :name="sideName(topColor)"
              :color="topColor"
              :material="material[topColor]"
            />
            <div class="relative">
              <ChessBoard
                :fen="line.fen.value"
                :orientation="orientation"
                :last-move="line.lastMove.value"
                :check="line.check.value"
                :dests="dests"
                :premove-color="premoveColor"
                :ending="line.isAtEnd.value ? ending : null"
                @move="playMove"
              />
              <GameResultCard
                v-if="ending && showResult"
                :ending="ending"
                @close="showResult = false"
              >
                <router-link
                  :to="analysisLink"
                  class="bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-4 py-2 rounded transition"
                >
                  Analyze the game
                </router-link>
                <button
                  type="button"
                  class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition"
                  @click="start"
                >
                  Play again
                </button>
                <button
                  type="button"
                  class="cursor-pointer text-sm text-gray-400 hover:text-gray-200 py-1 transition"
                  @click="newGame"
                >
                  Change the settings
                </button>
              </GameResultCard>
            </div>
            <PlayerClock
              class="mt-1.5"
              :name="sideName(bottomColor)"
              :color="bottomColor"
              :material="material[bottomColor]"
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

          <section class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6">
            <div class="flex items-center justify-between gap-2 mb-3">
              <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide">
                {{ phase === 'over' ? 'Game over' : 'Game' }}
              </h2>
              <SoundToggle />
            </div>
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p class="text-gray-200" data-testid="play-status" role="status">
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
              </div>

              <div class="flex flex-wrap gap-2 shrink-0">
                <template v-if="phase === 'over'">
                  <router-link
                    :to="analysisLink"
                    class="bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-4 py-2 rounded transition"
                  >
                    Analyze the game
                  </router-link>
                  <button
                    type="button"
                    class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition"
                    @click="copyPgn"
                  >
                    {{ copied ? 'Copied' : 'Copy PGN' }}
                  </button>
                </template>
                <button
                  v-if="phase === 'playing'"
                  type="button"
                  class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition"
                  @click="resigned = true"
                >
                  Resign
                </button>
                <button
                  v-if="engineError && phase === 'playing'"
                  type="button"
                  class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition"
                  @click="argusMove"
                >
                  Try again
                </button>
                <button
                  type="button"
                  class="cursor-pointer text-sm px-4 py-2 rounded transition"
                  :class="
                    phase === 'over'
                      ? 'bg-gray-800 hover:bg-gray-700 text-gray-200'
                      : 'bg-accent hover:bg-accent-dark text-white font-semibold'
                  "
                  @click="newGame"
                >
                  New game
                </button>
              </div>
            </div>
          </section>
        </div>

        <div class="min-w-0 flex flex-col gap-6">
          <div class="h-72 lg:h-[26rem]">
            <MoveList
              :moves="moveSans"
              :current-move-index="line.index.value"
              empty-text="No moves yet."
              @go-to-move="line.goTo"
            />
          </div>

          <section class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6">
            <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">
              Opponent
            </h2>
            <div class="space-y-3 text-sm">
              <div class="pb-3 border-b border-gray-800">
                <span class="text-gray-500">Engine:</span>
                <span class="ml-2 text-gray-200 font-medium">{{ levelLabel }}</span>
              </div>
              <p class="pb-3 border-b border-gray-800 text-gray-400 leading-relaxed">
                {{ level.features }}
              </p>
              <div v-if="level.usesTime">
                <span class="text-gray-500">Thinks for:</span>
                <span class="ml-2 text-gray-200">{{ formatTime(thinkingTime) }} a move</span>
              </div>
              <div v-else class="text-gray-500">Searches to a fixed depth.</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>
