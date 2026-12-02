/**
 * The Argus engine levels you can play against, and a client for the worker that runs them.
 * Strength estimates come from the Argus repository's STS test (tests/sts/sts.py), measured on
 * the native engine at 0.2 s per position: rough guides (about ±150), not game ratings.
 */
import type { ArgusRequest, ArgusResponse } from '@/workers/argusWorker'
import { api } from './api'

export const ARGUS_REPO_URL = 'https://github.com/Aitaneuh/Argus'
export const ARGUS_SITE_URL = 'https://argus.aitaneuh.com'

export interface ArgusLevel {
  version: string
  name: string
  elo: number | null // STS estimate; null when STS says nothing useful
  strength: string // Shown when there is no number
  features: string
  usesTime: boolean // Whether the thinking time changes anything (earlier versions search to a fixed depth)
  book: boolean
}

export const ARGUS_LEVELS: ArgusLevel[] = [
  {
    version: 'v0',
    name: 'Argus v0',
    elo: null,
    strength: 'Random',
    features: 'Plays a random legal move.',
    usesTime: false,
    book: false,
  },
  {
    version: 'v1',
    name: 'Argus v1',
    elo: null,
    strength: 'Beginner',
    features: 'Minimax with alpha-beta to depth 6, counting material only.',
    usesTime: false,
    book: false,
  },
  {
    version: 'v2',
    name: 'Argus v2',
    elo: null,
    strength: 'Beginner',
    features: 'Adds capture ordering (MVV-LVA), a transposition table and negamax.',
    usesTime: false,
    book: false,
  },
  {
    version: 'v3',
    name: 'Argus v3',
    elo: 1140,
    strength: '',
    features: 'Adds the GM 2001 opening book. Still material only, depth 6.',
    usesTime: false,
    book: true,
  },
  {
    version: 'v4',
    name: 'Argus v4',
    elo: 2320,
    strength: '',
    features: 'Piece-square tables, quiescence search, iterative deepening, time management.',
    usesTime: true,
    book: true,
  },
  {
    version: 'v5',
    name: 'Argus v5',
    elo: 2420,
    strength: '',
    features: 'Adds pawn structure, king safety and mobility to the evaluation.',
    usesTime: true,
    book: true,
  },
  {
    version: 'v6',
    name: 'Argus v6',
    elo: 2560,
    strength: '',
    features: 'Adds aspiration windows, static exchange evaluation and futility pruning.',
    usesTime: true,
    book: true,
  },
]

export const THINKING_TIMES = [1000, 3000, 5000]

export class ArgusEngine {
  private worker = new Worker(new URL('../workers/argusWorker.ts', import.meta.url), {
    type: 'module',
  })
  private pending = new Map<number, (response: ArgusResponse) => void>()
  private nextId = 1

  constructor() {
    this.worker.onmessage = (event: MessageEvent<ArgusResponse>) => {
      this.pending.get(event.data.id)?.(event.data)
      this.pending.delete(event.data.id)
    }
  }

  /** Argus's move in standard UCI, or null if it has none (the game is over). */
  bestMove(
    request: Omit<ArgusRequest, 'id'>,
  ): Promise<{ bestMove: string | null; fromBook: boolean }> {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, (response) =>
        'error' in response ? reject(new Error(response.error)) : resolve(response),
      )
      this.worker.postMessage({ ...request, id } satisfies ArgusRequest)
    })
  }

  terminate(): void {
    this.worker.terminate()
    this.pending.clear()
  }
}

/** A finished game, reported without anything that identifies the player. */
export interface ArgusResult {
  version: string
  winner: 'argus' | 'player' | 'draw'
  reason: string
  playerColor: 'white' | 'black'
  plies: number
  moveTimeMs: number
}

export interface ArgusVersionStats {
  version: string
  games: number
  argusWins: number
  draws: number
  playerWins: number
  argusScore: number // Argus's points per game, 0 to 1
  averageMoves: number
}

export async function reportArgusResult(result: ArgusResult): Promise<void> {
  try {
    await api('/api/argus/results', { method: 'POST', body: result })
  } catch {
    // The statistics just miss this game
  }
}

export function fetchArgusStats() {
  return api<{ versions: ArgusVersionStats[]; totalGames: number }>('/api/argus/stats')
}
