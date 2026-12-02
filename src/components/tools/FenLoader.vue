<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{
  fen: string // The shown position
  error: string | null
}>()

const emit = defineEmits<{ load: [fen: string]; reset: [] }>()

const draft = ref(props.fen)
const copied = ref(false)

// The field follows the board, except while a new position is being typed
const editing = ref(false)
watch(
  () => props.fen,
  (fen) => {
    if (!editing.value) draft.value = fen
  },
)

function submit() {
  editing.value = false
  emit('load', draft.value)
}

function reset() {
  editing.value = false
  emit('reset')
}

async function copy() {
  try {
    await navigator.clipboard.writeText(props.fen)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    // Clipboard blocked: the FEN is still in the field to copy by hand
  }
}
</script>

<template>
  <form class="bg-surface border border-gray-800 rounded-lg p-3" @submit.prevent="submit">
    <label for="fen-input" class="block text-xs uppercase tracking-wider text-gray-500 mb-1.5">
      FEN
    </label>
    <div class="flex flex-col sm:flex-row gap-2">
      <input
        id="fen-input"
        v-model="draft"
        type="text"
        spellcheck="false"
        autocomplete="off"
        placeholder="Paste a FEN and press Load"
        class="min-w-0 flex-1 bg-ink border border-gray-700 rounded p-2 font-mono text-xs outline-none focus:border-accent"
        @input="editing = true"
      />
      <div class="flex gap-2">
        <button
          type="submit"
          class="cursor-pointer bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-3 py-2 rounded transition"
        >
          Load
        </button>
        <button
          type="button"
          class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition"
          @click="copy"
        >
          {{ copied ? 'Copied' : 'Copy' }}
        </button>
        <button
          type="button"
          class="cursor-pointer bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-2 rounded transition"
          title="Back to the starting position"
          @click="reset"
        >
          Reset
        </button>
      </div>
    </div>
    <p v-if="error" class="mt-2 text-xs text-red-400" role="alert">{{ error }}</p>
  </form>
</template>
