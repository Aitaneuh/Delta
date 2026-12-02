import { describe, it, expect, vi } from 'vitest'
import { createPinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import router from '../router'

// Argus answers from a script instead of running in a worker
const replies: string[] = []
const requests: { version: string; moves: string[]; moveTimeMs: number }[] = []
const reported: unknown[] = []
vi.mock('@/services/argus', async (importOriginal) => {
  const original = await importOriginal<typeof import('../services/argus')>()
  class ArgusEngine {
    async bestMove(request: { version: string; moves: string[]; moveTimeMs: number }) {
      requests.push(request)
      return { bestMove: replies.shift() ?? null, fromBook: false }
    }
    terminate() {}
  }
  return {
    ...original,
    ArgusEngine,
    reportArgusResult: async (result: unknown) => void reported.push(result),
  }
})

const { default: PlayArgusView } = await import('../views/PlayArgusView.vue')

async function setup() {
  await router.push('/tools/argus')
  const wrapper = mount(PlayArgusView, { global: { plugins: [createPinia(), router] } })
  const board = () => wrapper.findComponent({ name: 'ChessBoard' })
  const status = () => wrapper.get('[data-testid="play-status"]').text()
  const move = (from: string, to: string) => board().vm.$emit('move', from, to)
  return { wrapper, status, move, board }
}

describe('Play Argus', () => {
  it('plays a game as White and sees Argus mate', async () => {
    replies.splice(0, replies.length, 'e7e5', 'd8h4')
    requests.length = 0
    const { wrapper, status, move, board } = await setup()

    await wrapper
      .findAll('button[role="radio"]')
      .find((b) => b.text().includes('Argus v4'))!
      .trigger('click')
    await wrapper
      .findAll('button[role="radio"]')
      .find((b) => b.text() === '3 s')!
      .trigger('click')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Play')!
      .trigger('click')
    await flushPromises()
    expect(status()).toBe('Your move.')
    expect(requests).toHaveLength(0) // White moves first

    move('f2', 'f3')
    await flushPromises()
    expect(requests[0]).toMatchObject({ version: 'v4', moves: ['f2f3'], moveTimeMs: 3000 })
    move('g2', 'g4')
    await flushPromises()

    expect(status()).toBe('Argus v4 wins by checkmate.')
    expect(reported).toEqual([
      {
        version: 'v4',
        winner: 'argus',
        reason: 'checkmate',
        playerColor: 'white',
        plies: 4,
        moveTimeMs: 3000,
      },
    ])
    expect(board().props('dests').size).toBe(0)
    expect(wrapper.text()).toContain('Analyze the game')
  })

  it('lets Argus open when you play Black, and ignores moves out of turn', async () => {
    replies.splice(0, replies.length, 'e2e4')
    requests.length = 0
    const { wrapper, status, move } = await setup()

    await wrapper
      .findAll('button[role="radio"]')
      .find((b) => b.text() === 'black')!
      .trigger('click')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Play')!
      .trigger('click')
    await flushPromises()

    expect(requests[0]!.moves).toEqual([])
    expect(status()).toBe('Your move.')
    move('e2', 'e4') // Not Black's piece
    await flushPromises()
    expect(wrapper.text()).toContain('e4')
    expect(requests).toHaveLength(1)
  })

  it('ends the game when you resign', async () => {
    const { wrapper, status } = await setup()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Play')!
      .trigger('click')
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Resign')!
      .trigger('click')
    expect(status()).toBe('You resigned. Argus v6 wins.')
  })
})

describe('Argus links', () => {
  it('starts on the version named in the link', async () => {
    await router.push({ path: '/tools/argus', query: { level: 'v3' } })
    const wrapper = mount(PlayArgusView, { global: { plugins: [createPinia(), router] } })
    const checked = wrapper.get('[role="radio"][aria-checked="true"]')
    expect(checked.text()).toContain('Argus v3')
  })

  it('has an about page with the repository and a way to play each version', async () => {
    const { default: ArgusView } = await import('../views/ArgusView.vue')
    await router.push('/argus')
    const wrapper = mount(ArgusView, { global: { plugins: [router] } })
    const links = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(links).toContain('https://github.com/Aitaneuh/Argus')
    expect(links).toContain('/tools/argus?level=v4')
    expect(wrapper.text()).toContain('~2560')
  })
})
