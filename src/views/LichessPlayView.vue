<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ToolHeader from '@/components/tools/ToolHeader.vue'
import LichessGame from '@/components/tools/LichessGame.vue'
import {
  CHALLENGE_CLOCKS,
  SEEK_CLOCKS,
  cancelChallenge,
  challengeAi,
  challengePlayer,
  clockLabel,
  finishLogin,
  getAccount,
  getToken,
  logout,
  seek,
  startLogin,
  streamEvents,
  type LichessAccount,
  type LichessIncomingEvent,
  type TimeControl,
} from '@/services/lichess'

type Mode = 'seek' | 'ai' | 'friend'

const route = useRoute()
const router = useRouter()

const account = ref<LichessAccount | null>(null)
const connecting = ref(false)
const error = ref<string | null>(null)

const mode = ref<Mode>('ai')
const seekClock = ref<TimeControl>(SEEK_CLOCKS[1]!)
const challengeClock = ref<TimeControl>(CHALLENGE_CLOCKS[2]!)
const rated = ref(false)
const aiLevel = ref(3)
const color = ref<'white' | 'random' | 'black'>('random')
const friend = ref('')

const waiting = ref<string | null>(null) // What we are waiting for, shown to the visitor
const gameId = ref<string | null>(null)

let events: AbortController | null = null
let seeking: AbortController | null = null
let pendingChallenge: string | null = null

function handleEvent(event: LichessIncomingEvent) {
  // A game Delta can play: one started here, or one already going on this account
  if (event.type === 'gameStart' && event.game && event.game.compat?.board !== false) {
    if (gameId.value) return
    seeking?.abort()
    seeking = null
    pendingChallenge = null
    waiting.value = null
    gameId.value = event.game.gameId
  } else if (event.type === 'challengeDeclined' && waiting.value) {
    waiting.value = null
    pendingChallenge = null
    error.value = 'Your challenge was declined.'
  }
}

async function listen() {
  events?.abort()
  events = new AbortController()
  const signal = events.signal
  try {
    await streamEvents(handleEvent, signal)
  } catch (err) {
    if (!signal.aborted) {
      error.value = err instanceof Error ? err.message : 'Lost the connection to Lichess.'
      if (!getToken()) account.value = null
    }
  }
}

async function loadAccount() {
  try {
    account.value = await getAccount()
    void listen()
  } catch (err) {
    account.value = null
    error.value = err instanceof Error ? err.message : 'Could not reach Lichess.'
  }
}

async function connect() {
  connecting.value = true
  error.value = null
  try {
    await startLogin() // Leaves the page for Lichess
  } catch {
    connecting.value = false
    error.value = 'Could not start the sign-in with Lichess.'
  }
}

async function disconnect() {
  events?.abort()
  seeking?.abort()
  await logout()
  account.value = null
  gameId.value = null
}

async function play() {
  error.value = null
  try {
    if (mode.value === 'seek') {
      seeking = new AbortController()
      waiting.value = `Looking for an opponent (${clockLabel(seekClock.value)}${rated.value ? ', rated' : ''})…`
      // The game arrives on the event stream; the seek ends when it does or when cancelled
      await seek(seekClock.value, rated.value, seeking.signal).catch((err) => {
        if (!seeking?.signal.aborted) throw err
      })
    } else if (mode.value === 'ai') {
      waiting.value = 'Starting the game…'
      await challengeAi(aiLevel.value, challengeClock.value, color.value)
    } else {
      if (!friend.value.trim()) {
        error.value = 'Enter the username of the player to challenge.'
        return
      }
      waiting.value = `Waiting for ${friend.value.trim()} to accept on Lichess…`
      pendingChallenge = await challengePlayer(
        friend.value,
        challengeClock.value,
        rated.value,
        color.value,
      )
    }
  } catch (err) {
    waiting.value = null
    error.value = err instanceof Error ? err.message : 'Lichess refused the game.'
  }
}

function cancel() {
  seeking?.abort()
  seeking = null
  if (pendingChallenge) void cancelChallenge(pendingChallenge)
  pendingChallenge = null
  waiting.value = null
}

onMounted(async () => {
  // Back from Lichess's authorization page
  const { code, state, error: denied } = route.query
  if (typeof code === 'string' && typeof state === 'string') {
    await router.replace({ query: {} })
    try {
      await finishLogin(code, state)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'The sign-in failed.'
    }
  } else if (typeof denied === 'string') {
    await router.replace({ query: {} })
    error.value = 'The connection to Lichess was cancelled.'
  }
  if (getToken()) await loadAccount()
})

onBeforeUnmount(() => {
  events?.abort()
  seeking?.abort()
})

const MODES: { value: Mode; label: string }[] = [
  { value: 'ai', label: 'Lichess AI' },
  { value: 'seek', label: 'Find an opponent' },
  { value: 'friend', label: 'Challenge a player' },
]
</script>

<template>
  <div class="bg-ink">
    <ToolHeader
      title="Play on Lichess"
      :details="[account ? `Connected as ${account.username}` : null]"
    >
      <template v-if="account && !gameId" #actions>
        <button
          type="button"
          class="shrink-0 cursor-pointer text-sm text-gray-400 hover:text-gray-200"
          @click="disconnect"
        >
          Disconnect
        </button>
      </template>
    </ToolHeader>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <p v-if="error" class="mb-4 text-sm text-red-400" role="alert">{{ error }}</p>

      <!-- A game -->
      <LichessGame
        v-if="account && gameId"
        :key="gameId"
        :game-id="gameId"
        :account-id="account.id"
        :username="account.username"
        @leave="gameId = null"
      />

      <div v-else class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
        <!-- Not connected: what connecting does -->
        <section v-if="!account" class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6">
          <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">
            How it works
          </h2>
          <p class="text-sm text-gray-300 leading-relaxed">
            Connect your Lichess account to play real Lichess games here, then import the finished
            game and analyze it on Delta in one click.
          </p>
          <ul class="mt-4 space-y-2 text-sm text-gray-400 leading-relaxed">
            <li class="flex gap-2">
              <span class="text-gray-600" aria-hidden="true">–</span>
              <span
                >Lichess asks you to approve the connection on its own site. Delta never sees your
                password.</span
              >
            </li>
            <li class="flex gap-2">
              <span class="text-gray-600" aria-hidden="true">–</span>
              <span
                >The access it gets lets this page play games and send challenges. It is kept in
                this browser only, never on Delta's server, and you can disconnect at any
                time.</span
              >
            </li>
            <li class="flex gap-2">
              <span class="text-gray-600" aria-hidden="true">–</span>
              <span
                >Lichess forbids engine help during a game, so Delta shows no engine or opening book
                while you play.</span
              >
            </li>
          </ul>
        </section>

        <!-- Connected: the kind of game -->
        <section v-else class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6">
          <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Opponent</h2>
          <div class="flex rounded border border-gray-700 overflow-hidden" role="tablist">
            <button
              v-for="option in MODES"
              :key="option.value"
              type="button"
              role="tab"
              :aria-selected="mode === option.value"
              class="flex-1 px-4 py-2 text-sm cursor-pointer transition"
              :class="
                mode === option.value
                  ? 'bg-accent text-white font-semibold'
                  : 'bg-ink text-gray-400 hover:text-gray-200'
              "
              @click="mode = option.value"
            >
              {{ option.label }}
            </button>
          </div>

          <div class="mt-6 space-y-6">
            <div v-if="mode === 'ai'">
              <h3 class="text-sm text-gray-500 mb-2">AI level</h3>
              <div class="grid grid-cols-8 gap-2">
                <button
                  v-for="level in 8"
                  :key="level"
                  type="button"
                  class="py-2 rounded text-sm cursor-pointer transition"
                  :class="
                    aiLevel === level
                      ? 'bg-accent text-white font-semibold'
                      : 'bg-ink border border-gray-700 text-gray-400 hover:text-gray-200'
                  "
                  @click="aiLevel = level"
                >
                  {{ level }}
                </button>
              </div>
            </div>

            <div v-if="mode === 'friend'">
              <label for="friend" class="block text-sm text-gray-500 mb-2">Lichess username</label>
              <input
                id="friend"
                v-model="friend"
                type="text"
                spellcheck="false"
                autocomplete="off"
                maxlength="30"
                class="w-full max-w-sm bg-ink border border-gray-700 rounded p-2 text-sm outline-none focus:border-accent"
              />
            </div>

            <div>
              <h3 class="text-sm text-gray-500 mb-2">Time control</h3>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="clock in mode === 'seek' ? SEEK_CLOCKS : CHALLENGE_CLOCKS"
                  :key="clockLabel(clock)"
                  type="button"
                  class="min-w-[4.5rem] px-3 py-2 rounded text-sm font-mono cursor-pointer transition"
                  :class="
                    clockLabel(mode === 'seek' ? seekClock : challengeClock) === clockLabel(clock)
                      ? 'bg-accent text-white font-semibold'
                      : 'bg-ink border border-gray-700 text-gray-400 hover:text-gray-200'
                  "
                  @click="mode === 'seek' ? (seekClock = clock) : (challengeClock = clock)"
                >
                  {{ clockLabel(clock) }}
                </button>
              </div>
              <p v-if="mode === 'seek'" class="mt-2 text-xs text-gray-500">
                Lichess only lets apps look for opponents in rapid and classical. Blitz works
                against the AI or a player you challenge.
              </p>
            </div>
          </div>
        </section>

        <!-- Right: connect, start the game, or wait for it -->
        <section class="bg-surface rounded-lg border border-gray-800 p-4 sm:p-6 lg:sticky lg:top-6">
          <template v-if="!account">
            <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">
              Lichess account
            </h2>
            <button
              type="button"
              :disabled="connecting"
              class="w-full cursor-pointer bg-accent hover:bg-accent-dark text-white font-bold py-2.5 rounded transition disabled:opacity-60"
              @click="connect"
            >
              {{ connecting ? 'Opening Lichess…' : 'Connect with Lichess' }}
            </button>
          </template>

          <template v-else-if="waiting">
            <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">
              Starting
            </h2>
            <p class="text-gray-200" role="status">{{ waiting }}</p>
            <button
              type="button"
              class="mt-4 w-full cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm py-2 rounded transition"
              @click="cancel"
            >
              Cancel
            </button>
          </template>

          <template v-else>
            <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">
              New game
            </h2>
            <div class="space-y-5 text-sm">
              <div v-if="mode !== 'seek'">
                <h3 class="text-gray-500 mb-2">Your color</h3>
                <div class="flex rounded border border-gray-700 overflow-hidden">
                  <button
                    v-for="option in ['white', 'random', 'black'] as const"
                    :key="option"
                    type="button"
                    class="flex-1 px-4 py-2 capitalize cursor-pointer transition"
                    :class="
                      color === option
                        ? 'bg-accent text-white font-semibold'
                        : 'bg-ink text-gray-400 hover:text-gray-200'
                    "
                    @click="color = option"
                  >
                    {{ option }}
                  </button>
                </div>
              </div>
              <label
                v-if="mode !== 'ai'"
                class="flex items-center gap-2 text-gray-300 cursor-pointer"
              >
                <input v-model="rated" type="checkbox" class="accent-accent" />
                Rated
              </label>
              <button
                type="button"
                class="w-full cursor-pointer bg-accent hover:bg-accent-dark text-white font-bold py-2.5 rounded transition"
                @click="play"
              >
                Play
              </button>
            </div>
          </template>
        </section>
      </div>
    </div>
  </div>
</template>
