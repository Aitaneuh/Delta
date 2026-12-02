<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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
  <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
    <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h1 class="text-2xl sm:text-3xl font-light text-gray-100 tracking-wide">Play on Lichess</h1>
      <router-link to="/tools" class="text-sm text-gray-500 hover:text-gray-300">
        ← All tools
      </router-link>
    </div>

    <p v-if="error" class="mb-4 text-sm text-red-400" role="alert">{{ error }}</p>

    <!-- Not connected -->
    <div v-if="!account" class="max-w-2xl">
      <p class="text-sm text-gray-400 leading-relaxed">
        Connect your Lichess account to play real Lichess games here, then import the finished game
        and analyze it on Delta in one click.
      </p>
      <ul class="mt-4 space-y-1.5 text-sm text-gray-400">
        <li>
          – Lichess asks you to approve the connection on its own site. Delta never sees your
          password.
        </li>
        <li>
          – The access it gets lets this page play games and send challenges. It is kept in this
          browser only, never on Delta's server, and you can disconnect at any time.
        </li>
      </ul>
      <button
        type="button"
        :disabled="connecting"
        class="mt-6 cursor-pointer bg-accent hover:bg-accent-dark text-white font-bold py-2 px-6 rounded transition disabled:opacity-60"
        @click="connect"
      >
        {{ connecting ? 'Opening Lichess…' : 'Connect with Lichess' }}
      </button>
    </div>

    <!-- A game -->
    <LichessGame
      v-else-if="gameId"
      :key="gameId"
      :game-id="gameId"
      :account-id="account.id"
      :username="account.username"
      @leave="gameId = null"
    />

    <!-- Waiting for a game to start -->
    <div v-else-if="waiting" class="max-w-xl bg-surface border border-gray-800 rounded-lg p-5">
      <p class="text-gray-200" role="status">{{ waiting }}</p>
      <button
        type="button"
        class="mt-4 cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition"
        @click="cancel"
      >
        Cancel
      </button>
    </div>

    <!-- Setting up a game -->
    <div v-else class="max-w-3xl">
      <p class="text-sm text-gray-400">
        Connected as <strong class="text-gray-200">{{ account.username }}</strong
        >.
        <button
          type="button"
          class="ml-2 text-accent hover:underline cursor-pointer"
          @click="disconnect"
        >
          Disconnect
        </button>
      </p>

      <div class="mt-6 inline-flex rounded border border-gray-700 overflow-hidden" role="tablist">
        <button
          v-for="option in MODES"
          :key="option.value"
          type="button"
          role="tab"
          :aria-selected="mode === option.value"
          class="px-4 py-1.5 text-sm cursor-pointer transition"
          :class="
            mode === option.value
              ? 'bg-accent text-white font-semibold'
              : 'bg-surface text-gray-400 hover:text-gray-200'
          "
          @click="mode = option.value"
        >
          {{ option.label }}
        </button>
      </div>

      <div class="mt-6 space-y-6">
        <div v-if="mode === 'ai'">
          <h2 class="text-xs uppercase tracking-wider text-gray-500 mb-2">AI level</h2>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="level in 8"
              :key="level"
              type="button"
              class="w-10 py-1.5 rounded text-sm cursor-pointer transition"
              :class="
                aiLevel === level
                  ? 'bg-accent text-white font-semibold'
                  : 'bg-surface border border-gray-700 text-gray-400 hover:text-gray-200'
              "
              @click="aiLevel = level"
            >
              {{ level }}
            </button>
          </div>
        </div>

        <div v-if="mode === 'friend'">
          <label for="friend" class="block text-xs uppercase tracking-wider text-gray-500 mb-2">
            Lichess username
          </label>
          <input
            id="friend"
            v-model="friend"
            type="text"
            spellcheck="false"
            autocomplete="off"
            maxlength="30"
            class="w-64 max-w-full bg-surface border border-gray-700 rounded p-2 text-sm outline-none focus:border-accent"
          />
        </div>

        <div>
          <h2 class="text-xs uppercase tracking-wider text-gray-500 mb-2">Time control</h2>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="clock in mode === 'seek' ? SEEK_CLOCKS : CHALLENGE_CLOCKS"
              :key="clockLabel(clock)"
              type="button"
              class="px-3 py-1.5 rounded text-sm font-mono cursor-pointer transition"
              :class="
                clockLabel(mode === 'seek' ? seekClock : challengeClock) === clockLabel(clock)
                  ? 'bg-accent text-white font-semibold'
                  : 'bg-surface border border-gray-700 text-gray-400 hover:text-gray-200'
              "
              @click="mode === 'seek' ? (seekClock = clock) : (challengeClock = clock)"
            >
              {{ clockLabel(clock) }}
            </button>
          </div>
          <p v-if="mode === 'seek'" class="mt-1 text-xs text-gray-500">
            Lichess only lets apps look for opponents in rapid and classical. Blitz works against
            the AI or a player you challenge.
          </p>
        </div>

        <div class="flex flex-wrap gap-6">
          <div v-if="mode !== 'seek'">
            <h2 class="text-xs uppercase tracking-wider text-gray-500 mb-2">Your color</h2>
            <div class="inline-flex rounded border border-gray-700 overflow-hidden">
              <button
                v-for="option in ['white', 'random', 'black'] as const"
                :key="option"
                type="button"
                class="px-4 py-1.5 text-sm capitalize cursor-pointer transition"
                :class="
                  color === option
                    ? 'bg-accent text-white font-semibold'
                    : 'bg-surface text-gray-400 hover:text-gray-200'
                "
                @click="color = option"
              >
                {{ option }}
              </button>
            </div>
          </div>
          <label
            v-if="mode !== 'ai'"
            class="flex items-center gap-2 self-end text-sm text-gray-300 cursor-pointer"
          >
            <input v-model="rated" type="checkbox" class="accent-accent" />
            Rated
          </label>
        </div>
      </div>

      <button
        type="button"
        class="mt-8 cursor-pointer bg-accent hover:bg-accent-dark text-white font-bold py-2 px-8 rounded transition shadow-lg"
        @click="play"
      >
        Play
      </button>
    </div>
  </div>
</template>
