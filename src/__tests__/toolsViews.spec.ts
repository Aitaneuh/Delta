import { readFileSync } from 'node:fs'
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { createPinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import router from '../router'
import OpeningExplorerView from '../views/OpeningExplorerView.vue'
import AnalysisBoardView from '../views/AnalysisBoardView.vue'

// The book files are served by Vite in the browser; here they come straight from disk
function serveBooks() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const name = String(url).includes('titans') ? 'titans.bin' : 'gm2001.bin'
      return new Response(readFileSync(`src/data/books/${name}`))
    }),
  )
}

async function settle(wrapper: { text(): string }) {
  // Loading the books and the names file takes a moment
  await vi.waitFor(
    async () => {
      await flushPromises()
      if (wrapper.text().includes('Loading the opening books')) throw new Error('Still loading')
    },
    { timeout: 5000 },
  )
}

describe('Opening explorer', () => {
  beforeEach(serveBooks)

  it('lists the book moves and follows a line with its name and guide', async () => {
    await router.push('/tools/openings')
    const wrapper = mount(OpeningExplorerView, { global: { plugins: [createPinia(), router] } })
    await settle(wrapper)

    expect(wrapper.get('[data-testid="opening-name"]').text()).toBe('Starting position')
    for (const san of ['e4', 'c5']) {
      await wrapper.get(`button[aria-label="Play ${san}"]`).trigger('click')
    }
    expect(wrapper.get('[data-testid="opening-name"]').text()).toContain('Sicilian Defense')
    expect(wrapper.text()).toContain('Key idea')
    expect(wrapper.text()).toContain('Black’s goals')
    expect(wrapper.find('button[aria-label="Play Nf3"]').exists()).toBe(true)
  })

  it('starts from a position given in the link', async () => {
    const ruy = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3'
    await router.push({ path: '/tools/openings', query: { fen: ruy } })
    const wrapper = mount(OpeningExplorerView, { global: { plugins: [createPinia(), router] } })
    await settle(wrapper)
    expect(wrapper.get('[data-testid="opening-name"]').text()).toContain('Ruy Lopez')
  })
})

describe('Analysis board', () => {
  beforeEach(serveBooks)

  it('loads a FEN and refuses a broken one', async () => {
    vi.stubGlobal('Worker', undefined) // No engine in the test browser
    await router.push('/tools/analysis')
    const wrapper = mount(AnalysisBoardView, { global: { plugins: [createPinia(), router] } })
    await flushPromises()

    const input = wrapper.get<HTMLInputElement>('#fen-input')
    await input.setValue('nonsense')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.text()).toContain('This is not a valid FEN.')

    const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'
    await input.setValue(fen)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.text()).not.toContain('This is not a valid FEN.')
    expect(input.element.value).toBe(fen)
  })
})
