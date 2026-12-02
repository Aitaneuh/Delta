/**
 * Playing on Lichess from Delta, with the visitor's own Lichess account.
 *
 * Sign-in uses OAuth with PKCE, entirely in the browser: Lichess accepts public clients without
 * registration. The token is kept in this browser's local storage and only ever sent to Lichess,
 * never to Delta's server. Games use the Board API, where engine help is forbidden, so the play
 * page shows no engine or book while a game is on.
 * API reference: https://lichess.org/api (Board and OAuth sections).
 */
export const LICHESS_URL = 'https://lichess.org'
const TOKEN_KEY = 'delta:lichess-token'
const LOGIN_KEY = 'delta:lichess-login' // PKCE verifier and state, for the redirect back
const SCOPES = 'board:play challenge:write'

export interface LichessAccount {
  id: string
  username: string
}

export interface LichessPlayer {
  id?: string
  name?: string
  rating?: number
  aiLevel?: number
}

/** The part of a game that changes: sent first inside gameFull, then as each gameState. */
export interface LichessGameState {
  moves: string // Standard UCI moves separated by spaces
  wtime: number // Milliseconds left
  btime: number
  winc: number
  binc: number
  status: string // "started", "mate", "resign", "outoftime", "draw", "aborted"…
  winner?: 'white' | 'black'
  wdraw?: boolean // White is offering a draw
  bdraw?: boolean
}

export interface LichessGameFull {
  type: 'gameFull'
  id: string
  white: LichessPlayer
  black: LichessPlayer
  initialFen: string // "startpos" or a FEN
  speed: string
  rated: boolean
  state: LichessGameState
}

export type LichessGameEvent =
  | LichessGameFull
  | ({ type: 'gameState' } & LichessGameState)
  | { type: 'chatLine' | 'opponentGone' }

export interface LichessIncomingEvent {
  type: string // "gameStart", "gameFinish", "challenge"…
  game?: { gameId: string; color?: 'white' | 'black'; compat?: { board?: boolean } }
}

/** Clock settings in seconds, or days per move for correspondence. */
export interface TimeControl {
  limit: number
  increment: number
}

export class LichessError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
  }
}

// ---- Sign-in ----

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function randomString(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)))
}

export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}

/** Lichess shows this to the visitor when they authorize; any unique name works. */
export const clientId = () => `delta-analyzer:${window.location.host}`

export function redirectUri(): string {
  return `${window.location.origin}/tools/lichess`
}

/** Sends the visitor to Lichess to authorize; Lichess sends them back with a code. */
export async function startLogin(): Promise<void> {
  const verifier = randomString()
  const state = randomString()
  sessionStorage.setItem(LOGIN_KEY, JSON.stringify({ verifier, state }))
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId(),
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: await codeChallenge(verifier),
    scope: SCOPES,
    state,
  })
  window.location.assign(`${LICHESS_URL}/oauth?${params}`)
}

/** Exchanges the code Lichess sent back for a token, after checking it answers our request. */
export async function finishLogin(code: string, state: string): Promise<void> {
  const saved = JSON.parse(sessionStorage.getItem(LOGIN_KEY) ?? 'null') as {
    verifier: string
    state: string
  } | null
  sessionStorage.removeItem(LOGIN_KEY)
  if (!saved || saved.state !== state) {
    throw new LichessError('This sign-in link has expired. Please connect again.')
  }

  const response = await fetch(`${LICHESS_URL}/api/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      code_verifier: saved.verifier,
      redirect_uri: redirectUri(),
      client_id: clientId(),
    }),
  })
  if (!response.ok) throw new LichessError('Lichess refused the sign-in. Please try again.')
  const { access_token: token } = (await response.json()) as { access_token: string }
  localStorage.setItem(TOKEN_KEY, token)
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

/** Revokes the token on Lichess and forgets it here. */
export async function logout(): Promise<void> {
  const token = getToken()
  localStorage.removeItem(TOKEN_KEY)
  if (token) {
    await fetch(`${LICHESS_URL}/api/token`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {})
  }
}

// ---- API ----

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken()
  if (!token) throw new LichessError('Not connected to Lichess.', 401)
  const response = await fetch(`${LICHESS_URL}${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  })
  if (response.status === 401) {
    localStorage.removeItem(TOKEN_KEY) // Revoked or expired
    throw new LichessError('Your Lichess connection has expired. Please connect again.', 401)
  }
  if (response.status === 429) {
    throw new LichessError('Lichess asks to slow down. Wait a minute and try again.', 429)
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: unknown } | null
    const message = typeof body?.error === 'string' ? body.error : 'Lichess refused the request.'
    throw new LichessError(message, response.status)
  }
  return response
}

const form = (fields: Record<string, string | number | boolean | undefined>) =>
  new URLSearchParams(
    Object.entries(fields).flatMap(([key, value]) =>
      value === undefined ? [] : [[key, String(value)]],
    ),
  )

/** Calls `onLine` with each JSON object of a newline-delimited JSON body. Empty lines keep the connection alive. */
export async function readNdjson(
  response: Response,
  onLine: (value: unknown) => void,
): Promise<void> {
  if (!response.body) return
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    buffer += decoder.decode(value, { stream: !done })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) if (line.trim()) onLine(JSON.parse(line))
    if (done) break
  }
  if (buffer.trim()) onLine(JSON.parse(buffer))
}

export async function getAccount(): Promise<LichessAccount> {
  return (await (await request('/api/account')).json()) as LichessAccount
}

/** Games starting and finishing for this account, including games already in progress. */
export async function streamEvents(
  onEvent: (event: LichessIncomingEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  const response = await request('/api/stream/event', { signal })
  await readNdjson(response, (value) => onEvent(value as LichessIncomingEvent))
}

export async function streamGame(
  gameId: string,
  onEvent: (event: LichessGameEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  const response = await request(`/api/board/game/stream/${gameId}`, { signal })
  await readNdjson(response, (value) => onEvent(value as LichessGameEvent))
}

/**
 * Looks for an opponent. Lichess keeps the seek while the request stays open; aborting it
 * cancels the seek. The game itself arrives on the event stream. Rapid and slower only.
 */
export async function seek(clock: TimeControl, rated: boolean, signal: AbortSignal): Promise<void> {
  const response = await request('/api/board/seek', {
    method: 'POST',
    body: form({ time: clock.limit / 60, increment: clock.increment, rated }),
    signal,
  })
  await readNdjson(response, () => {})
}

/** A game against Lichess's own AI (Stockfish at levels 1 to 8). Blitz allowed. */
export async function challengeAi(
  level: number,
  clock: TimeControl,
  color: 'white' | 'black' | 'random',
): Promise<string> {
  const response = await request('/api/challenge/ai', {
    method: 'POST',
    body: form({ level, 'clock.limit': clock.limit, 'clock.increment': clock.increment, color }),
  })
  return ((await response.json()) as { id: string }).id
}

/** Challenges another Lichess player. Blitz allowed. They have to accept on Lichess. */
export async function challengePlayer(
  username: string,
  clock: TimeControl,
  rated: boolean,
  color: 'white' | 'black' | 'random',
): Promise<string> {
  const response = await request(`/api/challenge/${encodeURIComponent(username.trim())}`, {
    method: 'POST',
    body: form({
      rated,
      'clock.limit': clock.limit,
      'clock.increment': clock.increment,
      color,
    }),
  })
  return (
    ((await response.json()) as { id?: string; challenge?: { id: string } }).challenge?.id ?? ''
  )
}

export async function cancelChallenge(challengeId: string): Promise<void> {
  await request(`/api/challenge/${challengeId}/cancel`, { method: 'POST' }).catch(() => {})
}

export async function playMove(gameId: string, uci: string): Promise<void> {
  await request(`/api/board/game/${gameId}/move/${uci}`, { method: 'POST' })
}

export async function resign(gameId: string): Promise<void> {
  await request(`/api/board/game/${gameId}/resign`, { method: 'POST' })
}

export async function abort(gameId: string): Promise<void> {
  await request(`/api/board/game/${gameId}/abort`, { method: 'POST' })
}

/** Offers or accepts a draw (yes), or declines one (no). */
export async function draw(gameId: string, accept: boolean): Promise<void> {
  await request(`/api/board/game/${gameId}/draw/${accept ? 'yes' : 'no'}`, { method: 'POST' })
}

/** The finished game's PGN, with clock times, ready to import into Delta. */
export async function exportPgn(gameId: string): Promise<string> {
  const response = await fetch(`${LICHESS_URL}/game/export/${gameId}?clocks=true&evals=false`, {
    headers: { Accept: 'application/x-chess-pgn' },
  })
  if (!response.ok) throw new LichessError('Could not download the game from Lichess.')
  return response.text()
}

/** Plain words for the way a game ended. */
export function describeEnd(state: Pick<LichessGameState, 'status' | 'winner'>): string {
  const side = state.winner === 'white' ? 'White' : 'Black'
  switch (state.status) {
    case 'mate':
      return `${side} wins by checkmate.`
    case 'resign':
      return `${side} wins by resignation.`
    case 'outoftime':
      return state.winner ? `${side} wins on time.` : 'Draw: time ran out with too little material.'
    case 'timeout':
      return state.winner ? `${side} wins: the opponent left.` : 'Draw: a player left.'
    case 'stalemate':
      return 'Draw by stalemate.'
    case 'draw':
      return 'Draw.'
    case 'aborted':
      return 'Game aborted.'
    case 'noStart':
      return 'The game did not start.'
    default:
      return state.winner ? `${side} wins.` : 'Game over.'
  }
}

/** Speeds the Board API lets a client seek an opponent for. Blitz only works with challenges. */
export const SEEK_CLOCKS: TimeControl[] = [
  { limit: 600, increment: 0 },
  { limit: 600, increment: 5 },
  { limit: 900, increment: 10 },
  { limit: 1800, increment: 0 },
  { limit: 1800, increment: 20 },
]

export const CHALLENGE_CLOCKS: TimeControl[] = [
  { limit: 180, increment: 2 },
  { limit: 300, increment: 0 },
  { limit: 300, increment: 3 },
  ...SEEK_CLOCKS,
]

export const clockLabel = (clock: TimeControl) => `${clock.limit / 60}+${clock.increment}`
