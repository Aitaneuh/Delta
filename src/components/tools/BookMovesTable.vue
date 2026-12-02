<script setup lang="ts">
import { BOOKS, type BookMove } from '@/services/openingBook'

defineProps<{
  moves: BookMove[]
  loading: boolean
  error: string | null
}>()

const emit = defineEmits<{ play: [uci: string] }>()

const percent = (share: number | undefined) =>
  share === undefined ? '–' : share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`
</script>

<template>
  <section class="bg-surface border border-gray-800 rounded-lg p-4">
    <h2 class="text-xs uppercase tracking-wider text-gray-500">Book moves</h2>

    <p v-if="error" class="mt-3 text-sm text-red-400">{{ error }}</p>
    <p v-else-if="loading" class="mt-3 text-sm text-gray-500">Loading the opening books…</p>
    <p v-else-if="moves.length === 0" class="mt-3 text-sm text-gray-500">
      Out of book: neither book has a move for this position.
    </p>

    <table v-else class="mt-3 w-full text-sm">
      <thead>
        <tr class="text-left text-xs text-gray-500">
          <th class="font-normal pb-2">Move</th>
          <th class="font-normal pb-2 hidden sm:table-cell">Leads to</th>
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
      <tbody>
        <tr
          v-for="move in moves"
          :key="move.uci"
          class="border-t border-gray-800 cursor-pointer hover:bg-gray-800/60 transition"
          @click="emit('play', move.uci)"
        >
          <td class="py-1.5">
            <button
              type="button"
              class="font-mono font-semibold text-gray-100 cursor-pointer"
              :aria-label="`Play ${move.san}`"
            >
              {{ move.san }}
            </button>
          </td>
          <td class="py-1.5 pr-2 text-gray-400 hidden sm:table-cell">
            <span v-if="move.opening" class="line-clamp-1" :title="move.opening.name">
              <span class="font-mono text-gray-500">{{ move.opening.eco }}</span>
              {{ move.opening.name }}
            </span>
          </td>
          <td v-for="book in BOOKS" :key="book.id" class="py-1.5 pl-2">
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
      </tbody>
    </table>
  </section>
</template>
