/**
 * Runs a browser build of the Argus engine (public/argus, made by scripts/build-argus-web.sh).
 * Each move starts the engine afresh with the game so far on its standard input, the way a GUI
 * would send it, and reads back "bestmove". The compiled WebAssembly is kept between moves.
 */
export interface ArgusRequest {
  id: number
  version: string // "v0" to "v6"
  startFen: string
  moves: string[] // Standard UCI moves played from startFen
  moveTimeMs: number
}

export type ArgusResponse =
  | { id: number; bestMove: string | null; fromBook: boolean }
  | { id: number; error: string }

interface EmscriptenModule {
  callMain(args: string[]): void
}

type ArgusFactory = (options: Record<string, unknown>) => Promise<EmscriptenModule>

const builds = new Map<string, Promise<{ factory: ArgusFactory; wasm: WebAssembly.Module }>>()

function loadBuild(version: string) {
  let build = builds.get(version)
  if (!build) {
    const base = `${import.meta.env.BASE_URL}argus/argus-${version}`
    build = Promise.all([
      import(/* @vite-ignore */ `${base}.mjs`).then((module) => module.default as ArgusFactory),
      WebAssembly.compileStreaming(fetch(`${base}.wasm`)),
    ]).then(([factory, wasm]) => ({ factory, wasm }))
    build.catch(() => builds.delete(version))
    builds.set(version, build)
  }
  return build
}

async function bestMove(request: ArgusRequest) {
  const { factory, wasm } = await loadBuild(request.version)
  const moves = request.moves.length ? ` moves ${request.moves.join(' ')}` : ''
  const input = new TextEncoder().encode(
    `position fen ${request.startFen}${moves}\ngo movetime ${request.moveTimeMs}\nquit\n`,
  )
  let read = 0
  const output: string[] = []

  const engine = await factory({
    stdin: () => (read < input.length ? input[read++]! : null),
    print: (line: string) => output.push(line),
    printErr: () => {},
    instantiateWasm(
      imports: WebAssembly.Imports,
      done: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void,
    ) {
      void WebAssembly.instantiate(wasm, imports).then((instance) => done(instance, wasm))
      return {}
    },
  })
  try {
    engine.callMain([])
  } catch (error) {
    // The engine exits after "quit"; anything else is a real failure
    if (
      !(error instanceof Error && error.name === 'ExitStatus') &&
      !String(error).includes('ExitStatus')
    ) {
      throw error
    }
  }

  const answer = output.find((line) => line.startsWith('bestmove '))?.split(' ')[1]
  return {
    bestMove: answer && answer !== '0000' && answer !== '(none)' ? answer : null,
    fromBook: output.some((line) => line === 'info string book move'),
  }
}

self.onmessage = async (event: MessageEvent<ArgusRequest>) => {
  const request = event.data
  try {
    const result = await bestMove(request)
    self.postMessage({ id: request.id, ...result } satisfies ArgusResponse)
  } catch (error) {
    self.postMessage({
      id: request.id,
      error: error instanceof Error ? error.message : 'Argus stopped working.',
    } satisfies ArgusResponse)
  }
}
