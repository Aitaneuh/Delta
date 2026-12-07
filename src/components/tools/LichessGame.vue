<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import ChessBoard from '@/components/game-detail/ChessBoard.vue'
import GameControls from '@/components/game-detail/GameControls.vue'
import GameResultCard from '@/components/game-detail/GameResultCard.vue'
import SoundToggle from '@/components/game-detail/SoundToggle.vue'
import PlayerClock from '@/components/game-detail/PlayerClock.vue'
import MoveList from '@/components/game-detail/MoveList.vue'
import { useBoardKeys } from '@/composables/useBoardKeys'
import { useGameSounds, type GameEnding } from '@/composables/useGameSounds'
import { playSound } from '@/services/sounds'
import { materialBalance } from '@/services/material'
import { useLichessGame } from '@/composables/useLichessGame'
import { useGameStore } from '@/stores/gameStore'
import {
  LICHESS_URL,
  abort,
  describeEnd,
  draw,
  exportPgn,
  resign,
  type LichessPlayer,
} from '@/services/lichess'

const props = defineProps<{ gameId: string; accountId: string; username: string }>()
const emit = defineEmits<{ leave: [] }>()

const router = useRouter()
const store = useGameStore()
const game = useLichessGame(props.gameId, props.accountId)
const { line } = game
const moveSans = computed(() => line.moves.value.map((move) => move.san))

// ---- End of the game: a result card over the board, the kings colored, sounds ----
const NO_RESULT = new Set(['aborted', 'noStart'])

const ending = computed<GameEnding | null>(() => {
  const state = game.state.value
  if (!state || !game.isOver.value) return null
  const detail = describeEnd(state)
  if (NO_RESULT.has(state.status)) {
    return { winner: null, outcome: null, title: 'No result', detail }
  }
  const winner = state.winner ?? null
  const me = game.myColor.value
  const outcome = !me ? null : winner === null ? 'draw' : winner === me ? 'win' : 'loss'
  return {
    winner,
    outcome,
    title:
      outcome === 'win'
        ? 'You win'
        : outcome === 'loss'
          ? 'You lose'
          : winner
            ? 'Game over'
            : 'Draw',
    detail,
    score: winner === 'white' ? '1-0' : winner === 'black' ? '0-1' : '½-½',
  }
})
// Kings are only colored for a real result, on the final position
const boardEnding = computed(() =>
  ending.value && ending.value.title !== 'No result' && line.isAtEnd.value ? ending.value : null,
)

// Only a game seen being played here gets sounds and the card, not one opened after it ended
const live = ref(false)
watch(game.state, (state) => {
  if (!state || live.value || game.isOver.value) return
  live.value = true
  if (line.moves.value.length <= 1) playSound('start')
})
const liveEnding = computed(() => (live.value ? ending.value : null))
const showResult = ref(false)
watch(liveEnding, (now) => (showResult.value = !!now))
useGameSounds(line.moves, liveEnding)

// The pieces each side has taken, shown next to its name
const material = computed(() => materialBalance(line.fen.value))

// While the opponent is to move, a move can be made in advance (sent as soon as they've played)
const premoveColor = computed(() => {
  const state = game.state.value
  if (!state || game.isOver.value || !line.isAtEnd.value || game.myTurn.value) return null
  return game.myColor.value
})

const flipped = ref(false)
const bottom = computed(() => {
  const mine = game.myColor.value ?? 'white'
  return flipped.value ? (mine === 'white' ? 'black' : 'white') : mine
})
const top = computed(() => (bottom.value === 'white' ? 'black' : 'white'))
const flip = () => {
  flipped.value = !flipped.value
}

const playerName = (player: LichessPlayer | undefined) =>
  !player
    ? '…'
    : player.aiLevel
      ? `Lichess AI level ${player.aiLevel}`
      : `${player.name ?? 'Anonymous'}${player.rating ? ` (${player.rating})` : ''}`

const opponentOffersDraw = computed(() => {
  const state = game.state.value
  if (!state || game.isOver.value) return false
  return game.myColor.value === 'white' ? !!state.bdraw : !!state.wdraw
})
const iOfferDraw = computed(() => {
  const state = game.state.value
  return !!state && (game.myColor.value === 'white' ? !!state.wdraw : !!state.bdraw)
})
const canAbort = computed(() => line.moves.value.length < 2)

const actionError = ref<string | null>(null)
async function act(action: () => Promise<void>) {
  actionError.value = null
  try {
    await action()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Lichess refused that.'
  }
}

const status = computed(() => {
  const state = game.state.value
  if (!state) return 'Connecting to the game…'
  if (game.isOver.value) return describeEnd(state)
  if (!line.isAtEnd.value) return 'Go to the last move to play.'
  return game.myTurn.value ? 'Your move.' : 'Waiting for your opponent…'
})

// ---- After the game ----
const acceptPublic = ref(false)
const importing = ref(false)
const importError = ref<string | null>(null)

/** Imports the finished game into Delta (public and permanent) and starts its analysis. */
async function importAndAnalyze() {
  importing.value = true
  importError.value = null
  try {
    let id: string | undefined
    try {
      id = (await store.importPgn(await exportPgn(props.gameId))).games[0]?.id
    } catch {
      // Lichess may not have the export ready yet: the server fetches the account's last game
      id = (await store.importFromAccount('lichess', props.username, 1)).games[0]?.id
    }
    if (!id) throw new Error('Lichess did not return the game.')
    await router.push({ name: 'game-detail', params: { id }, query: { analyze: '1' } })
  } catch (err) {
    importError.value = err instanceof Error ? err.message : 'Could not import the game.'
  } finally {
    importing.value = false
  }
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
  <!-- Laid out like a game's page -->
  <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
    <div class="min-w-0 flex flex-col gap-2">
      <div class="min-w-0 w-full mx-auto max-w-[max(20rem,calc(100dvh-20rem))]">
        <PlayerClock
          class="mb-1.5"
          :name="playerName(game.full.value?.[top])"
          :color="top"
          :seconds="game.clocks.value?.[top] ?? null"
          :active="!game.isOver.value && line.turn.value === top"
          :material="material[top]"
        />
        <div class="relative">
          <ChessBoard
            :fen="line.fen.value"
            :orientation="bottom"
            :last-move="line.lastMove.value"
            :check="line.check.value"
            :dests="game.dests.value"
            :premove-color="premoveColor"
            :ending="boardEnding"
            @move="game.play"
          />
          <GameResultCard
            v-if="liveEnding && showResult"
            :ending="liveEnding"
            @close="showResult = false"
          >
            <button
              type="button"
              class="cursor-pointer bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-4 py-2 rounded transition"
              @click="showResult = false"
            >
              See the board
            </button>
            <button
              type="button"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition"
              @click="emit('leave')"
            >
              Play another game
            </button>
          </GameResultCard>
        </div>
        <PlayerClock
          class="mt-1.5"
          :name="playerName(game.full.value?.[bottom])"
          :color="bottom"
          :seconds="game.clocks.value?.[bottom] ?? null"
          :active="!game.isOver.value && line.turn.value === bottom"
          :material="material[bottom]"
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
            {{ game.isOver.value ? 'Game over' : 'Game' }}
          </h2>
          <SoundToggle />
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p class="text-gray-200" role="status" data-testid="lichess-status">{{ status }}</p>
            <p v-if="game.error.value || actionError" class="mt-1 text-sm text-red-400">
              {{ game.error.value ?? actionError }}
            </p>
          </div>

          <div v-if="!game.isOver.value && game.state.value" class="flex flex-wrap gap-2 shrink-0">
            <template v-if="opponentOffersDraw">
              <button
                type="button"
                class="cursor-pointer bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-4 py-2 rounded transition"
                @click="act(() => draw(gameId, true))"
              >
                Accept the draw
              </button>
              <button
                type="button"
                class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition"
                @click="act(() => draw(gameId, false))"
              >
                Decline
              </button>
            </template>
            <button
              v-else-if="!canAbort"
              type="button"
              :disabled="iOfferDraw"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition disabled:opacity-50 disabled:cursor-default"
              @click="act(() => draw(gameId, true))"
            >
              {{ iOfferDraw ? 'Draw offered' : 'Offer a draw' }}
            </button>
            <button
              v-if="canAbort"
              type="button"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition"
              @click="act(() => abort(gameId))"
            >
              Abort
            </button>
            <button
              v-else
              type="button"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition"
              @click="act(() => resign(gameId))"
            >
              Resign
            </button>
          </div>
        </div>

        <!-- After the game: bring it into Delta -->
        <div v-if="game.isOver.value" class="mt-5 pt-5 border-t border-gray-800">
          <template v-if="game.state.value?.status !== 'aborted' && line.moves.value.length > 0">
            <label class="flex items-start gap-2 text-sm text-gray-300 cursor-pointer">
              <input v-model="acceptPublic" type="checkbox" class="mt-1 accent-accent" />
              <span>
                I understand that imported games are public and
                <strong>can't be deleted</strong>, including my opponent's name.
              </span>
            </label>
            <p v-if="importError" class="mt-2 text-sm text-red-400">{{ importError }}</p>
          </template>
          <div class="mt-4 flex flex-wrap gap-2">
            <button
              v-if="game.state.value?.status !== 'aborted' && line.moves.value.length > 0"
              type="button"
              :disabled="!acceptPublic || importing"
              class="cursor-pointer bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-4 py-2 rounded transition disabled:opacity-50 disabled:cursor-not-allowed"
              @click="importAndAnalyze"
            >
              {{ importing ? 'Importing…' : 'Import and analyze on Delta' }}
            </button>
            <button
              type="button"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-4 py-2 rounded transition"
              @click="emit('leave')"
            >
              Play another game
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
          Game information
        </h2>
        <div class="space-y-3 text-sm">
          <div class="pb-3 border-b border-gray-800">
            <span class="text-gray-500">White:</span>
            <span class="ml-2 text-gray-200 font-medium">{{
              playerName(game.full.value?.white)
            }}</span>
          </div>
          <div class="pb-3 border-b border-gray-800">
            <span class="text-gray-500">Black:</span>
            <span class="ml-2 text-gray-200 font-medium">{{
              playerName(game.full.value?.black)
            }}</span>
          </div>
          <div v-if="game.full.value" class="pb-3 border-b border-gray-800">
            <span class="text-gray-500">Game:</span>
            <span class="ml-2 text-gray-200 capitalize">{{ game.full.value.speed }}</span>
            <span class="ml-1 text-gray-500"
              >· {{ game.full.value.rated ? 'rated' : 'casual' }}</span
            >
          </div>
          <a
            :href="`${LICHESS_URL}/${gameId}`"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-block text-accent hover:underline"
          >
            View on Lichess ↗
          </a>
          <p v-if="!game.isOver.value" class="pt-3 border-t border-gray-800 text-xs text-gray-500">
            Lichess forbids engine help during a game, so Delta shows no engine or opening book here
            until the game is over.
          </p>
        </div>
      </section>
    </div>
  </div>
</template>
