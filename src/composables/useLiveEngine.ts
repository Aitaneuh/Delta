/**
 * Evaluates the shown position with Stockfish as it changes. Positions already seen come from a
 * cache; while the engine works, a newer position simply waits for it to finish.
 */
import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import {
  EngineStoppedError,
  StockfishEngine,
  type EngineEval,
  type EngineLimits,
  type PositionEvaluator,
} from '@/services/engine'

export const LIVE_LIMITS: EngineLimits = { depth: 18, moveTimeMs: 2500 }

export function useLiveEngine(
  fen: Ref<string>,
  enabled: Ref<boolean>,
  createEngine: () => PositionEvaluator = () => new StockfishEngine(),
) {
  const evals = ref(new Map<string, EngineEval>())
  const thinking = ref(false)
  const error = ref<string | null>(null)
  let engine: PositionEvaluator | null = null
  let running = false

  async function run() {
    if (running) return
    running = true
    try {
      while (enabled.value && !evals.value.has(fen.value)) {
        const target = fen.value
        thinking.value = true
        engine ??= createEngine()
        const evaluation = await engine.evaluate(target, LIVE_LIMITS)
        evals.value = new Map(evals.value).set(target, evaluation)
      }
    } catch (err) {
      if (!(err instanceof EngineStoppedError)) {
        error.value = err instanceof Error ? err.message : 'Stockfish stopped working.'
      }
    } finally {
      running = false
      thinking.value = false
    }
  }

  watch([fen, enabled], () => void run(), { immediate: true })

  onBeforeUnmount(() => {
    engine?.terminate()
    engine = null
  })

  return { evals, thinking, error }
}
