#!/usr/bin/env bash
# Builds every tagged version of the Argus engine (v0 to v6) for the browser with Emscripten, into
# public/argus/argus-<tag>.mjs and .wasm. The play page runs one of them in a Web Worker.
#
# Usage: scripts/build-argus-web.sh <path to the Argus git repository>
# Needs git and Docker (it uses the emscripten/emsdk image).
#
# Changes made to the sources for the browser, nothing else:
# - From v4 on, Argus searches on a std::thread. Browser threads need cross-origin isolation
#   headers, so the search runs on the calling thread instead (argus_web_thread.h). The play page
#   always sends "go movetime", so nothing needs to stop a search early.
# - The Polyglot book (v3 on) is embedded at /gm2001.bin, where Argus looks for it (the folder it
#   runs from). Syzygy tablebases are not included.
set -euo pipefail

ARGUS_REPO=$(cd "${1:?Usage: $0 <path to the Argus repository>}" && pwd)
ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT="$ROOT/public/argus"
EMSDK_IMAGE=emscripten/emsdk:4.0.10
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$OUT"

for tag in v0 v1 v2 v3 v4 v5 v6; do
  src="$WORK/$tag"
  mkdir -p "$src"
  git -C "$ARGUS_REPO" archive "$tag" | tar -x -C "$src"

  # Run the search thread's work immediately (see above)
  if grep -q 'std::thread' "$src/src/uci/uci.cpp"; then
    cat > "$src/src/uci/argus_web_thread.h" <<'EOF'
#pragma once
#include <utility>
namespace argus_web {
// Stands in for std::thread: runs the function as soon as it is constructed
struct SyncThread {
    SyncThread() = default;
    template <class F> explicit SyncThread(F &&f) { std::forward<F>(f)(); }
    bool joinable() const { return false; }
    void join() {}
};
}
EOF
    sed -i \
      -e '1i #include "argus_web_thread.h"' \
      -e 's/static std::thread search_thread;/static argus_web::SyncThread search_thread;/' \
      -e 's/search_thread = std::thread(/search_thread = argus_web::SyncThread(/' \
      "$src/src/uci/uci.cpp"
  fi

  extra=()
  if [ -f "$src/lib/opening-book/gm2001.bin" ]; then
    extra+=(--embed-file lib/opening-book/gm2001.bin@/gm2001.bin)
  fi
  if [ -d "$src/lib/fathom/src" ]; then
    extra+=(-Ilib/fathom/src fathom.o)
  fi

  echo "Building Argus $tag"
  MSYS_NO_PATHCONV=1 docker run --rm -v "$(cygpath -w "$src" 2>/dev/null || echo "$src"):/src" -w /src "$EMSDK_IMAGE" bash -c "
    set -e
    if [ -d lib/fathom/src ]; then emcc -O3 -c lib/fathom/src/tbprobe.c -Ilib/fathom/src -o fathom.o; fi
    em++ -O3 -std=c++17 -fexceptions -Ilib/chess-library -Isrc \$(find src -name '*.cpp') ${extra[*]} \
      -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=worker,node -sINVOKE_RUN=0 -sEXIT_RUNTIME=1 \
      -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=96MB -sSTACK_SIZE=4MB \
      -sEXPORTED_RUNTIME_METHODS=callMain \
      -o argus-$tag.mjs
  "
  cp "$src/argus-$tag.mjs" "$src/argus-$tag.wasm" "$OUT/"
done

ls -la "$OUT"
