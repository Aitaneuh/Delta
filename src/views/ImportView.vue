<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ACCOUNT_IMPORT_SIZES,
  MAX_ACCOUNT_IMPORT,
  useGameStore,
  type ImportPlatform,
  type ImportResult,
} from '@/stores/gameStore'

const PLATFORMS: { value: ImportPlatform; label: string }[] = [
  { value: 'lichess', label: 'Lichess' },
  { value: 'chesscom', label: 'Chess.com' },
]

const pgnText = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const selectedFileName = ref('No file selected.')
const importError = ref<string | null>(null)
const requestAnalysis = ref(false)
const isSubmitting = ref(false)

// Agreeing to the Terms can be remembered in this browser. Raise the version when the Terms
// change, so everyone is asked again.
const TERMS_KEY = 'delta:import-terms'
const TERMS_VERSION = 1

function loadRememberedTerms(): boolean {
  try {
    return JSON.parse(localStorage.getItem(TERMS_KEY) ?? 'null')?.version === TERMS_VERSION
  } catch {
    return false
  }
}

const rememberedTerms = ref(loadRememberedTerms())
const acceptedPermanent = ref(rememberedTerms.value)
const askToRemember = ref(false)

// Ticking the box offers to remember it; unticking takes the offer back
watch(acceptedPermanent, (accepted) => {
  askToRemember.value = accepted && !rememberedTerms.value
})

function rememberTerms() {
  try {
    localStorage.setItem(TERMS_KEY, JSON.stringify({ version: TERMS_VERSION }))
    rememberedTerms.value = true
  } catch {
    // Storage blocked or full: the box just has to be ticked next time
  }
  askToRemember.value = false
}

function forgetTerms() {
  try {
    localStorage.removeItem(TERMS_KEY)
  } catch {
    // Storage blocked: nothing was remembered anyway
  }
  rememberedTerms.value = false
  acceptedPermanent.value = false
}
// The last username imported on each site, kept in this browser only
const SAVED_ACCOUNTS_KEY = 'delta:import-accounts'

interface SavedAccounts {
  platform: ImportPlatform
  usernames: Partial<Record<ImportPlatform, string>>
}

function loadSavedAccounts(): SavedAccounts {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_ACCOUNTS_KEY) ?? 'null')
    if (saved && PLATFORMS.some((p) => p.value === saved.platform)) {
      return { platform: saved.platform, usernames: saved.usernames ?? {} }
    }
  } catch {
    // Storage blocked or unreadable: start empty
  }
  return { platform: 'lichess', usernames: {} }
}

function saveAccount(site: ImportPlatform, name: string) {
  savedAccounts.platform = site
  savedAccounts.usernames[site] = name
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(savedAccounts))
  } catch {
    // Storage blocked or full: the name just isn't remembered
  }
}

const savedAccounts = loadSavedAccounts()
const platform = ref<ImportPlatform>(savedAccounts.platform)
const username = ref(savedAccounts.usernames[savedAccounts.platform] ?? '')

// Switching site brings back the name used there, unless one is being typed
watch(platform, (site, previous) => {
  const current = username.value.trim()
  if (!current || current === savedAccounts.usernames[previous]) {
    username.value = savedAccounts.usernames[site] ?? ''
  }
})
const accountCount = ref(25)
const accountResult = ref<ImportResult | null>(null)

const router = useRouter()
const store = useGameStore()

function countLabel(count: number): string {
  if (count === MAX_ACCOUNT_IMPORT) return `As many as possible (up to ${count})`
  return count === 1 ? 'Last game' : `Last ${count} games`
}

// Handle raw file upload
const handleFileUpload = (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  importError.value = null

  if (!file) {
    selectedFileName.value = 'No file selected.'
    return
  }

  selectedFileName.value = file.name

  const reader = new FileReader()
  reader.onload = () => {
    pgnText.value = reader.result as string
  }
  reader.onerror = () => {
    importError.value = `Could not read ${file.name}.`
  }
  reader.readAsText(file)

  // Lets the same file be picked again after editing it on disk
  target.value = ''
}

// Upload the PGN, then open the result
const handleSubmit = async () => {
  importError.value = null
  accountResult.value = null

  if (!pgnText.value.trim()) {
    importError.value = 'Please paste a PGN or import a file.'
    return
  }

  isSubmitting.value = true

  try {
    const { games } = await store.importPgn(pgnText.value)

    if (games.length === 1) {
      router.push({
        name: 'game-detail',
        params: { id: games[0]!.id },
        query: requestAnalysis.value ? { analyze: '1' } : {},
      })
    } else {
      router.push({ name: 'explore' })
    }
  } catch (error) {
    importError.value = error instanceof Error ? error.message : 'Failed to import this PGN.'
  } finally {
    isSubmitting.value = false
  }
}

const handleAccountImport = async () => {
  importError.value = null
  accountResult.value = null

  if (!username.value.trim()) {
    importError.value = 'Please enter a username.'
    return
  }

  isSubmitting.value = true

  try {
    accountResult.value = await store.importFromAccount(
      platform.value,
      username.value,
      accountCount.value,
    )
    saveAccount(platform.value, username.value.trim())
  } catch (error) {
    importError.value = error instanceof Error ? error.message : 'Failed to import the games.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="mx-auto container max-w-4xl px-4 sm:px-6 pb-12 pt-4">
    <div class="bg-ink border border-gray-800 rounded-lg p-4 sm:p-8 shadow-xl text-gray-300">
      <h1 class="text-2xl sm:text-3xl font-light text-gray-100 mb-4 tracking-wide">
        Import a game
      </h1>

      <p class="text-sm text-gray-400 mb-4 leading-relaxed">
        When you import a game, you can replay it move by move, analyze it with Stockfish and share
        its link. A PGN file with several games imports all of them.
      </p>

      <div class="bg-accent/10 border-l-2 border-accent p-3 rounded text-sm text-accent mb-6">
        Imported games are public. <strong>Once a game is uploaded, it can't be deleted.</strong>
      </div>

      <p
        v-if="rememberedTerms"
        class="flex flex-wrap items-center gap-x-3 gap-y-1 mb-8 text-sm text-gray-400"
        data-testid="terms-remembered"
      >
        <span>
          <span class="text-accent" aria-hidden="true">✓</span>
          You accepted the
          <router-link to="/terms" class="text-accent hover:underline">Terms of Service</router-link>
          on this browser: games you upload are public and can't be deleted.
        </span>
        <button
          type="button"
          class="cursor-pointer text-xs text-gray-500 underline hover:text-gray-300"
          @click="forgetTerms"
        >
          Forget
        </button>
      </p>

      <div v-else class="mb-8">
        <label class="flex items-start gap-3 cursor-pointer select-none">
          <input
            v-model="acceptedPermanent"
            type="checkbox"
            class="mt-0.5 w-4 h-4 shrink-0 rounded accent-accent"
          />
          <span class="text-sm font-medium text-gray-300">
            I understand that games I upload are public and can't be deleted, and I accept the
            <router-link to="/terms" class="text-accent hover:underline"
              >Terms of Service</router-link
            >.
          </span>
        </label>

        <!-- Offered once the box is ticked, so it never has to be ticked again here -->
        <div
          v-if="askToRemember"
          role="group"
          aria-label="Remember this choice"
          class="mt-3 ml-7 flex flex-col sm:flex-row sm:items-center gap-3 rounded border border-gray-700 bg-surface p-3 text-sm"
        >
          <p class="flex-1 text-gray-300">
            Remember this on this browser? You won't have to tick the box again.
          </p>
          <div class="flex gap-2">
            <button
              type="button"
              class="cursor-pointer bg-accent hover:bg-accent-dark text-white font-semibold px-3 py-1.5 rounded transition"
              @click="rememberTerms"
            >
              Remember
            </button>
            <button
              type="button"
              class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 px-3 py-1.5 rounded transition"
              @click="askToRemember = false"
            >
              Just this time
            </button>
          </div>
        </div>
      </div>

      <!-- From a Lichess or Chess.com player -->
      <form class="mb-8" @submit.prevent="handleAccountImport">
        <h2 class="text-sm font-semibold text-gray-300 mb-1">Import a player's games</h2>
        <p class="text-sm text-gray-500 mb-3">
          Imports the most recent finished standard-chess games of any Lichess or Chess.com player.
          Games already on the site are skipped.
        </p>

        <div
          role="radiogroup"
          aria-label="Site"
          class="inline-flex rounded border border-gray-700 mb-3 overflow-hidden"
        >
          <button
            v-for="option in PLATFORMS"
            :key="option.value"
            type="button"
            role="radio"
            :aria-checked="platform === option.value"
            class="cursor-pointer px-4 py-1.5 text-sm transition"
            :class="
              platform === option.value
                ? 'bg-accent text-white font-semibold'
                : 'bg-surface text-gray-400 hover:text-gray-200'
            "
            @click="platform = option.value"
          >
            {{ option.label }}
          </button>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            v-model="username"
            type="text"
            autocomplete="off"
            spellcheck="false"
            maxlength="30"
            :placeholder="`${platform === 'lichess' ? 'Lichess' : 'Chess.com'} username`"
            aria-label="Username"
            class="min-w-0 sm:flex-1 bg-surface border border-gray-700 rounded p-2 text-sm outline-none focus:border-accent"
          />
          <select
            v-model.number="accountCount"
            aria-label="Number of games to import"
            class="bg-surface border border-gray-700 rounded p-2 text-sm outline-none focus:border-accent"
          >
            <option v-for="count in ACCOUNT_IMPORT_SIZES" :key="count" :value="count">
              {{ countLabel(count) }}
            </option>
          </select>
          <button
            type="submit"
            :disabled="isSubmitting || !acceptedPermanent"
            class="cursor-pointer disabled:cursor-not-allowed bg-accent hover:bg-accent-dark disabled:bg-gray-700 text-white font-bold py-2 px-6 rounded shadow transition text-sm whitespace-nowrap"
          >
            {{ isSubmitting ? 'Importing...' : 'Import games' }}
          </button>
        </div>
        <p v-if="isSubmitting && accountCount > 100" class="mt-3 text-sm text-gray-500">
          Downloading many games can take a minute.
        </p>
        <p v-if="accountResult" role="status" class="mt-3 text-sm text-gray-100">
          Imported {{ accountResult.created }} new
          {{ accountResult.created === 1 ? 'game' : 'games'
          }}<template v-if="accountResult.duplicates"
            >, {{ accountResult.duplicates }} already on the site</template
          >.
          <router-link to="/explore" class="underline">View games</router-link>
        </p>
      </form>

      <div class="border-b border-gray-800 my-6"></div>

      <!-- From a PGN -->
      <h2 class="text-sm font-semibold text-gray-300 mb-3">Upload a PGN</h2>
      <div class="mb-6">
        <label for="pgn-input" class="block text-sm font-semibold text-gray-400 mb-2">
          Paste PGN here
        </label>
        <textarea
          id="pgn-input"
          v-model="pgnText"
          rows="8"
          placeholder='[Event "Live Chess"]...'
          class="w-full bg-surface border border-gray-700 rounded p-3 text-sm font-mono text-gray-200 outline-none focus:border-accent resize-y transition"
        ></textarea>
      </div>

      <div
        class="mb-6 flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-4"
      >
        <span class="text-sm font-semibold text-gray-400"> Or import a PGN file </span>

        <div
          class="flex min-w-0 items-center space-x-2 bg-surface border border-gray-700 rounded px-3 py-1.5 text-sm"
        >
          <button
            type="button"
            class="shrink-0 cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs px-3 py-1 rounded transition border border-gray-600"
            @click="fileInput?.click()"
          >
            Browse...
          </button>
          <span class="min-w-0 text-xs text-gray-500 truncate max-w-50">
            {{ selectedFileName }}
          </span>
          <input
            ref="fileInput"
            type="file"
            accept=".pgn"
            class="hidden"
            @change="handleFileUpload"
          />
        </div>
      </div>

      <div class="mb-6">
        <label class="flex items-center space-x-3 cursor-pointer group select-none">
          <input
            v-model="requestAnalysis"
            type="checkbox"
            class="w-4 h-4 rounded accent-accent bg-surface border-gray-700"
          />
          <span class="text-sm font-medium text-gray-400 group-hover:text-gray-200 transition">
            Request a computer analysis (single-game imports)
          </span>
        </label>
      </div>

      <div class="flex justify-center">
        <button
          :disabled="isSubmitting || !acceptedPermanent"
          class="cursor-pointer disabled:cursor-not-allowed w-full sm:w-auto justify-center flex items-center space-x-2 bg-accent hover:bg-accent-dark disabled:bg-gray-700 text-white font-bold py-2.5 px-6 rounded shadow transition text-sm tracking-wide"
          @click="handleSubmit"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="2.5"
            stroke="currentColor"
            class="w-4 h-4"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z"
            />
          </svg>
          <span>{{ isSubmitting ? 'IMPORTING...' : 'IMPORT A GAME' }}</span>
        </button>
      </div>

      <p
        v-if="importError"
        role="alert"
        class="mt-4 text-sm text-red-400 wrap-anywhere text-center"
      >
        {{ importError }}
      </p>
    </div>
  </div>
</template>
