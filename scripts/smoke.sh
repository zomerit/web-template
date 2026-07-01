#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# smoke.sh — smoke-test the web-template before tagging a release
#
# What it checks:
#   1. TypeScript compiles and Vite bundles with no errors  (npm run build)
#   2. Vite dev server starts and responds with HTTP 200    (GET /)
#
# Usage:
#   bash scripts/smoke.sh
#   PORT=5200 bash scripts/smoke.sh   # run on a custom port
# ---------------------------------------------------------------------------
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-5200}"        # use 5200 so it never clashes with the real dev server
HOST="http://localhost:${PORT}"
TIMEOUT=30                  # seconds to wait for Vite to start
SERVER_PID=""

# ── helpers ────────────────────────────────────────────────────────────────

green()  { echo -e "\033[0;32m$*\033[0m"; }
red()    { echo -e "\033[0;31m$*\033[0m"; }
bold()   { echo -e "\033[1m$*\033[0m"; }

pass() { green "  ✓ $*"; }
fail() { red   "  ✗ $*"; }

cleanup() {
  if [[ -n "$SERVER_PID" ]]; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

cd "$ROOT"

# ── step 1: typecheck + build ───────────────────────────────────────────────

bold "━━━ Step 1: Build (tsc + vite build) ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if npm run build --silent 2>&1; then
  pass "Build passed"
else
  fail "Build failed"
  exit 1
fi

# ── step 2: start the Vite dev server ──────────────────────────────────────

bold ""
bold "━━━ Step 2: Start Vite dev server (port ${PORT}) ━━━━━━━━━━━━━━━━━━━━━"

npx vite --port "$PORT" --strictPort \
  >"$ROOT/.check-server.log" 2>&1 &

SERVER_PID=$!

# Poll / until Vite responds or we time out
echo "  Waiting for server…"
ELAPSED=0
until curl -sf -o /dev/null -w "%{http_code}" "${HOST}/" 2>/dev/null | grep -q "^2"; do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    fail "Vite process exited early"
    echo ""
    echo "── server log ────────────────────────────────"
    cat "$ROOT/.check-server.log"
    rm -f "$ROOT/.check-server.log"
    exit 1
  fi
  if [[ $ELAPSED -ge $TIMEOUT ]]; then
    fail "Vite did not start within ${TIMEOUT}s"
    echo ""
    echo "── server log ────────────────────────────────"
    cat "$ROOT/.check-server.log"
    rm -f "$ROOT/.check-server.log"
    exit 1
  fi
  sleep 1
  ELAPSED=$((ELAPSED + 1))
done

pass "Dev server is up (${ELAPSED}s)"

# ── step 3: endpoint check ──────────────────────────────────────────────────

bold ""
bold "━━━ Step 3: Endpoint check ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${HOST}/")
if [[ "$STATUS" == "200" ]]; then
  pass "GET /  →  HTTP ${STATUS}"
else
  fail "GET /  returned HTTP ${STATUS} (expected 200)"
  FAILED=1
fi

# ── done ───────────────────────────────────────────────────────────────────

rm -f "$ROOT/.check-server.log"

bold ""
if [[ "${FAILED:-0}" == "1" ]]; then
  red "━━━ FAILED ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  exit 1
else
  green "━━━ ALL CHECKS PASSED ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  exit 0
fi
