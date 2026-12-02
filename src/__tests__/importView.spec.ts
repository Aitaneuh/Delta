import { beforeEach, describe, it, expect, vi } from 'vitest'
import { createPinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import ImportView from '../views/ImportView.vue'
import router from '../router'

function mountImport() {
  return mount(ImportView, { global: { plugins: [createPinia(), router] } })
}

function usernameInput(wrapper: ReturnType<typeof mountImport>) {
  return wrapper.get<HTMLInputElement>('input[aria-label="Username"]')
}

function siteButton(wrapper: ReturnType<typeof mountImport>, label: string) {
  return wrapper.findAll('button[role="radio"]').find((b) => b.text() === label)!
}

// Node's own localStorage shadows jsdom's in this setup, so each test gets a fresh in-memory one
function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  }
}

describe('Import page username', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ games: [], created: 0, duplicates: 0 }), { status: 200 }),
      ),
    )
  })

  it('remembers the last imported username and site', async () => {
    const first = mountImport()
    await siteButton(first, 'Chess.com').trigger('click')
    await usernameInput(first).setValue('  magnus  ')
    await usernameInput(first).element.form!.dispatchEvent(new Event('submit'))
    await flushPromises()
    first.unmount()

    const second = mountImport()
    expect(usernameInput(second).element.value).toBe('magnus')
    expect(siteButton(second, 'Chess.com').attributes('aria-checked')).toBe('true')
  })

  it("brings back each site's own username when switching", async () => {
    localStorage.setItem(
      'delta:import-accounts',
      JSON.stringify({ platform: 'lichess', usernames: { lichess: 'lich', chesscom: 'chess' } }),
    )
    const wrapper = mountImport()
    expect(usernameInput(wrapper).element.value).toBe('lich')

    await siteButton(wrapper, 'Chess.com').trigger('click')
    expect(usernameInput(wrapper).element.value).toBe('chess')

    await usernameInput(wrapper).setValue('someone')
    await siteButton(wrapper, 'Lichess').trigger('click')
    expect(usernameInput(wrapper).element.value).toBe('someone')
  })

  it('does not remember a username when the import fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () => new Response(JSON.stringify({ error: 'No such player.' }), { status: 404 }),
      ),
    )
    const wrapper = mountImport()
    await usernameInput(wrapper).setValue('typo')
    await usernameInput(wrapper).element.form!.dispatchEvent(new Event('submit'))
    await flushPromises()

    expect(localStorage.getItem('delta:import-accounts')).toBeNull()
  })
})
