<script setup lang="ts">
import { BOOKS, type BookMove } from '@/services/openingBook'

const props = defineProps<{
  moves: BookMove[]
  current?: string | null // The shown position's opening name
  loading: boolean
  error: string | null
}>()

const emit = defineEmits<{ play: [uci: string] }>()

/**
 * Where a move leads, without what every row shares: "English Attack" rather than
 * "Sicilian Defense: Najdorf Variation, English Attack". Empty if it stays in the same opening.
 */
function leadsTo(name: string): string {
  const current = props.current
  if (current === name) return ''
  if (current && name.startsWith(`${current}, `)) return name.slice(current.length + 2)
  return name.split(': ').slice(1).join(': ') || name
}

const percent = (share: number | undefined) =>
  share === undefined ? '–' : share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`
</script>

<template>
  <section class="bg-surface border border-gray-800 rounded-lg p-4 sm:p-6">
    <h2 class="text-sm font-semibold text-gray-400 uppercase tracking-wide">Book moves</h2>

    <p v-if="error" class="mt-3 text-sm text-red-400">{{ error }}</p>
    <p v-else-if="loading" class="mt-3 text-sm text-gray-500">Loading the opening books…</p>
    <p v-else-if="moves.length === 0" class="mt-3 text-sm text-gray-500">
      Out of book: neither book has a move for this position.
    </p>

    <table v-else class="mt-3 w-full text-sm">
      <thead>
        <tr class="text-left text-xs text-gray-500">
          <th class="font-normal pb-2 pr-3 w-full">Move</th>
          <th
            v-for="book in BOOKS"
            :key="book.id"
            class="font-normal pb-2 text-right"
            :title="`How often the ${book.label} book (used by the ${book.usedBy}) plays it`"
          >
            {{ book.label }}
          </th>
        </tr>
      </thead>
      <!-- One body per move, so its name gets a full-width row under it -->
      <tbody
        v-for="move in moves"
        :key="move.uci"
        class="border-t border-gray-800 cursor-pointer hover:bg-gray-800/60 transition"
        @click="emit('play', move.uci)"
      >
        <tr>
          <td class="pt-1.5 pr-2" :class="move.opening && leadsTo(move.opening.name) ? '' : 'pb-1.5'">
            <button
              type="button"
              class="font-mono font-semibold text-gray-100 cursor-pointer"
              :aria-label="`Play ${move.san}`"
            >
              {{ move.san }}
            </button>
          </td>
          <td v-for="book in BOOKS" :key="book.id" class="pt-1.5 pl-2">
            <div class="flex items-center justify-end gap-2">
              <div class="hidden md:block w-12 h-1.5 rounded bg-gray-800 overflow-hidden">
                <div
                  class="h-full bg-accent"
                  :style="{ width: `${(move.shares[book.id] ?? 0) * 100}%` }"
                ></div>
              </div>
              <span class="w-9 text-right font-mono tabular-nums text-gray-300">{{
                percent(move.shares[book.id])
              }}</span>
            </div>
          </td>
        </tr>
        <tr v-if="move.opening && leadsTo(move.opening.name)">
          <td
            :colspan="BOOKS.length + 1"
            class="pb-1.5 max-w-0 truncate text-xs text-gray-500"
            :title="`${move.opening.eco} ${move.opening.name}`"
          >
            <span class="font-mono">{{ move.opening.eco }}</span> {{ leadsTo(move.opening.name) }}
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
