/**
 * Results of games against Argus, the engine on the Play Argus page. The page reports each
 * finished game anonymously; the totals per version are public, for Delta's About Argus page and
 * for the Argus project's own website.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { config } from './config.ts'
import { parseArgusResult } from './argusResults.ts'
import { pool } from './db.ts'

export interface ArgusVersionStats {
  version: string
  games: number
  argusWins: number
  draws: number
  playerWins: number
  argusScore: number // Argus's points per game, 0 to 1 (a draw is half a point)
  averageMoves: number // Full moves per game
}

/** Lets the Argus website read the statistics from the browser. */
function allowArgusSite(request: FastifyRequest, reply: FastifyReply): void {
  const origin = request.headers.origin
  if (origin && config.argusSiteOrigins.includes(origin)) {
    reply.header('Access-Control-Allow-Origin', origin)
    reply.header('Vary', 'Origin')
  }
  reply.header('Cross-Origin-Resource-Policy', 'cross-origin')
}

export async function argusStats(): Promise<{
  versions: ArgusVersionStats[]
  totalGames: number
}> {
  const { rows } = await pool.query<{
    version: string
    games: string
    argus_wins: string
    draws: string
    player_wins: string
    average_plies: string
  }>(`
    SELECT version,
           count(*) AS games,
           count(*) FILTER (WHERE winner = 'argus') AS argus_wins,
           count(*) FILTER (WHERE winner = 'draw') AS draws,
           count(*) FILTER (WHERE winner = 'player') AS player_wins,
           avg(plies) AS average_plies
    FROM argus_results
    GROUP BY version
    -- v10 after v9
    ORDER BY length(version), version
  `)
  const versions = rows.map((row) => {
    const games = Number(row.games)
    const argusWins = Number(row.argus_wins)
    const draws = Number(row.draws)
    return {
      version: row.version,
      games,
      argusWins,
      draws,
      playerWins: Number(row.player_wins),
      argusScore: games ? (argusWins + draws / 2) / games : 0,
      averageMoves: Math.round(Number(row.average_plies) / 2),
    }
  })
  return { versions, totalGames: versions.reduce((sum, version) => sum + version.games, 0) }
}

export function registerArgus(app: FastifyInstance): void {
  app.post(
    '/api/argus/results',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const result = parseArgusResult(request.body)
      if (!result) return reply.code(400).send({ error: 'This is not a game result.' })

      await pool.query(
        `INSERT INTO argus_results (version, winner, reason, player_color, plies, move_time_ms)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          result.version,
          result.winner,
          result.reason,
          result.playerColor,
          result.plies,
          result.moveTimeMs,
        ],
      )
      return reply.code(201).send({ ok: true })
    },
  )

  app.get('/api/argus/stats', async (request, reply) => {
    allowArgusSite(request, reply)
    reply.header('Cache-Control', 'public, max-age=60')
    return argusStats()
  })
}
