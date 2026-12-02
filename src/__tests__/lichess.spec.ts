import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { createPinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import router from '../router'
import { codeChallenge, finishLogin, getToken, readNdjson, startLogin } from '../services/lichess'
import LichessGame from '../components/tools/LichessGame.vue'

// Node's own localStorage shadows jsdom's in this setup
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

/** A response whose body arrives in the given pieces, like a slow network. */
function chunked(pieces: string[]): Response {
  const encoder = new TextEncoder()
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const piece of pieces) controller.enqueue(encoder.encode(piece))
        controller.close()
      },
    }),
  )
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage())
  vi.stubGlobal('sessionStorage', memoryStorage())
})
afterEach(() => vi.unstubAllGlobals())

describe('Lichess sign-in', () => {
  it('computes the PKCE challenge as base64url(SHA-256(verifier)) without padding', async () => {
    const verifier = 'a-verifier_with.some~characters0123456789abcdefghijklmn'
    const expected = createHash('sha256').update(verifier).digest('base64url')
    expect(await codeChallenge(verifier)).toBe(expected)
  })

  it('sends the visitor to Lichess, then trades the code for a token', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', {
      ...window.location,
      assign,
      origin: 'http://localhost:5173',
      host: 'localhost:5173',
    })
    await startLogin()
    const url = new URL(assign.mock.calls[0]![0] as string)
    expect(url.origin + url.pathname).toBe('https://lichess.org/oauth')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(url.searchParams.get('scope')).toBe('board:play challenge:write')
    expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:5173/tools/lichess')

    const fetchMock = vi.fn(async () => Response.json({ access_token: 'lio_test' }))
    vi.stubGlobal('fetch', fetchMock)
    await finishLogin('the-code', url.searchParams.get('state')!)
    expect(getToken()).toBe('lio_test')
    const body = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1]
      .body as URLSearchParams
    expect(body.get('grant_type')).toBe('authorization_code')
    expect(body.get('code_verifier')).toBeTruthy()
  })

  it('refuses a code that does not answer its own request', async () => {
    sessionStorage.setItem('delta:lichess-login', JSON.stringify({ verifier: 'v', state: 'mine' }))
    await expect(finishLogin('code', 'someone-else')).rejects.toThrow(/expired/)
    expect(getToken()).toBeNull()
  })
})

describe('readNdjson', () => {
  it('reads objects split across chunks and skips keep-alive lines', async () => {
    const seen: unknown[] = []
    await readNdjson(chunked(['{"a":', '1}\n\n{"b"', ':2}\n', '\n{"c":3}']), (value) =>
      seen.push(value),
    )
    expect(seen).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }])
  })
})

describe('A Lichess game', () => {
  it('plays moves, follows the stream to mate and offers to import', async () => {
    localStorage.setItem('delta:lichess-token', 'lio_test')
    const posted: string[] = []
    let push: (line: object) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit = {}) => {
        if (url.includes('/api/board/game/stream/')) {
          return new Response(
            new ReadableStream({
              start(controller) {
                push = (line) =>
                  controller.enqueue(new TextEncoder().encode(`${JSON.stringify(line)}\n`))
              },
            }),
          )
        }
        if (init.method === 'POST') posted.push(url)
        return Response.json({ ok: true })
      }),
    )

    await router.push('/tools/lichess')
    const wrapper = mount(LichessGame, {
      props: { gameId: 'abcd1234', accountId: 'me', username: 'Me' },
      global: { plugins: [createPinia(), router] },
    })
    const status = () => wrapper.get('[data-testid="lichess-status"]').text()
    const state = { wtime: 300000, btime: 300000, winc: 0, binc: 0, status: 'started' }

    push({
      type: 'gameFull',
      id: 'abcd1234',
      white: { id: 'me', name: 'Me', rating: 1500 },
      black: { aiLevel: 3 },
      initialFen: 'startpos',
      speed: 'blitz',
      rated: false,
      state: { ...state, moves: '' },
    })
    await flushPromises()
    expect(status()).toBe('Your move.')
    expect(wrapper.text()).toContain('Lichess AI level 3')

    wrapper.findComponent({ name: 'ChessBoard' }).vm.$emit('move', 'f2', 'f3')
    await flushPromises()
    expect(posted).toEqual(['https://lichess.org/api/board/game/abcd1234/move/f2f3'])

    push({ type: 'gameState', ...state, moves: 'f2f3 e7e5' })
    await flushPromises()
    push({
      type: 'gameState',
      ...state,
      moves: 'f2f3 e7e5 g2g4 d8h4',
      status: 'mate',
      winner: 'black',
    })
    await flushPromises()

    expect(status()).toBe('Black wins by checkmate.')
    expect(wrapper.text()).toContain('Import and analyze on Delta')
    const importButton = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Import and analyze'))!
    expect(importButton.attributes('disabled')).toBeDefined() // Needs the public-game agreement first
  })
})
