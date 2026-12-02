<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import ChessBoard from '@/components/game-detail/ChessBoard.vue'
import GameControls from '@/components/game-detail/GameControls.vue'
import PlayerClock from '@/components/game-detail/PlayerClock.vue'
import LineMoves from './LineMoves.vue'
import { useBoardKeys } from '@/composables/useBoardKeys'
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
  <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
    <div class="min-w-0 w-full mx-auto max-w-[max(20rem,calc(100dvh-18rem))]">
      <PlayerClock
        class="mb-1.5"
        :name="playerName(game.full.value?.[top])"
        :color="top"
        :seconds="game.clocks.value?.[top] ?? null"
        :active="!game.isOver.value && line.turn.value === top"
      />
      <ChessBoard
        :fen="line.fen.value"
        :orientation="bottom"
        :last-move="line.lastMove.value"
        :check="line.check.value"
        :dests="game.dests.value"
        @move="game.play"
      />
      <PlayerClock
        class="mt-1.5"
        :name="playerName(game.full.value?.[bottom])"
        :color="bottom"
        :seconds="game.clocks.value?.[bottom] ?? null"
        :active="!game.isOver.value && line.turn.value === bottom"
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
          Lichess game
          <a
            :href="`${LICHESS_URL}/${gameId}`"
            target="_blank"
            rel="noopener noreferrer"
            class="normal-case tracking-normal text-accent hover:underline"
            >{{ gameId }} ↗</a
          >
        </h2>
        <p class="mt-2 text-gray-200" role="status" data-testid="lichess-status">{{ status }}</p>
        <p v-if="game.error.value || actionError" class="mt-2 text-sm text-red-400">
          {{ game.error.value ?? actionError }}
        </p>

        <div v-if="!game.isOver.value && game.state.value" class="mt-4 flex flex-wrap gap-2">
          <template v-if="opponentOffersDraw">
            <button
              type="button"
              class="cursor-pointer bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-3 py-2 rounded transition"
              @click="act(() => draw(gameId, true))"
            >
              Accept the draw
            </button>
            <button
              type="button"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition"
              @click="act(() => draw(gameId, false))"
            >
              Decline
            </button>
          </template>
          <button
            v-else-if="!canAbort"
            type="button"
            :disabled="iOfferDraw"
            class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition disabled:opacity-50 disabled:cursor-default"
            @click="act(() => draw(gameId, true))"
          >
            {{ iOfferDraw ? 'Draw offered' : 'Offer a draw' }}
          </button>
          <button
            v-if="canAbort"
            type="button"
            class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition"
            @click="act(() => abort(gameId))"
          >
            Abort
          </button>
          <button
            v-else
            type="button"
            class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition"
            @click="act(() => resign(gameId))"
          >
            Resign
          </button>
        </div>
        <p v-if="!game.isOver.value" class="mt-3 text-xs text-gray-500">
          Lichess forbids engine help during a game, so Delta shows no engine or opening book here
          until the game is over.
        </p>
      </section>

      <LineMoves :moves="line.moves.value" :index="line.index.value" @go-to="line.goTo" />

      <section v-if="game.isOver.value" class="bg-surface border border-gray-800 rounded-lg p-4">
        <h2 class="text-xs uppercase tracking-wider text-gray-500">After the game</h2>
        <template v-if="game.state.value?.status !== 'aborted' && line.moves.value.length > 0">
          <label class="mt-3 flex items-start gap-2 text-sm text-gray-300 cursor-pointer">
            <input v-model="acceptPublic" type="checkbox" class="mt-1 accent-accent" />
            <span>
              I understand that imported games are public and
              <strong>can't be deleted</strong>, including my opponent's name.
            </span>
          </label>
          <button
            type="button"
            :disabled="!acceptPublic || importing"
            class="mt-3 cursor-pointer bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-3 py-2 rounded transition disabled:opacity-50 disabled:cursor-not-allowed"
            @click="importAndAnalyze"
          >
            {{ importing ? 'Importing…' : 'Import and analyze on Delta' }}
          </button>
          <p v-if="importError" class="mt-2 text-sm text-red-400">{{ importError }}</p>
        </template>
        <button
          type="button"
          class="mt-3 block cursor-pointer text-sm text-gray-400 hover:text-gray-200"
          @click="emit('leave')"
        >
          ← Play another game
        </button>
      </section>
    </div>
  </div>
</template>
