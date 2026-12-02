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

describe('Import page Terms of Service', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
  })

  const termsBox = (wrapper: ReturnType<typeof mountImport>) =>
    wrapper.get<HTMLInputElement>('input[type="checkbox"]')
  const button = (wrapper: ReturnType<typeof mountImport>, label: string) =>
    wrapper.findAll('button').find((b) => b.text() === label)

  it('offers to remember the agreement and skips the box next time', async () => {
    const first = mountImport()
    expect(button(first, 'Remember')).toBeUndefined()
    await termsBox(first).setValue(true)
    await button(first, 'Remember')!.trigger('click')
    first.unmount()

    const second = mountImport()
    expect(second.find('[data-testid="terms-remembered"]').exists()).toBe(true)
    expect(button(second, 'Import games')!.attributes('disabled')).toBeUndefined()

    // Forgetting brings the box back, unticked
    await button(second, 'Forget')!.trigger('click')
    expect(termsBox(second).element.checked).toBe(false)
    expect(button(second, 'Import games')!.attributes('disabled')).toBeDefined()
    expect(localStorage.getItem('delta:import-terms')).toBeNull()
  })

  it('asks again next time when the visitor accepts only this time', async () => {
    const first = mountImport()
    await termsBox(first).setValue(true)
    await button(first, 'Just this time')!.trigger('click')
    expect(button(first, 'Remember')).toBeUndefined()
    expect(button(first, 'Import games')!.attributes('disabled')).toBeUndefined()
    first.unmount()

    const second = mountImport()
    expect(termsBox(second).element.checked).toBe(false)
  })

  it('asks again when the Terms have changed since', async () => {
    localStorage.setItem('delta:import-terms', JSON.stringify({ version: 0 }))
    const wrapper = mountImport()
    expect(termsBox(wrapper).element.checked).toBe(false)
  })
})
