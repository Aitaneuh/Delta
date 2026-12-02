/** Arrow keys to move through a line and F to flip the board, while the page is open. */
import { onBeforeUnmount, onMounted } from 'vue'

export interface BoardKeyActions {
  prev: () => void
  next: () => void
  start: () => void
  end: () => void
  flip: () => void
}

export function useBoardKeys(actions: BoardKeyActions) {
  const keys: Record<string, () => void> = {
    ArrowLeft: actions.prev,
    ArrowRight: actions.next,
    ArrowUp: actions.start,
    ArrowDown: actions.end,
    f: actions.flip,
    F: actions.flip,
  }

  function handleKeydown(event: KeyboardEvent) {
    const action = keys[event.key]
    if (!action || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.shiftKey && event.key.startsWith('Arrow')) return
    const target = event.target as HTMLElement | null
    if (target?.closest('input, textarea, select, [contenteditable]')) return
    event.preventDefault() // Keeps the up and down keys from scrolling the page
    action()
  }

  onMounted(() => window.addEventListener('keydown', handleKeydown))
  onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
}
