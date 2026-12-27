#!/usr/bin/env bash
# Stop hook: typecheck, tests and build, only when app code changed. Exit 2 sends stderr back to Claude.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
input=$(cat)
# Already continuing because of this hook: do not loop.
grep -q '"stop_hook_active": *true' <<<"$input" && exit 0
[ -d node_modules ] || exit 0
[ -n "$(git status --porcelain -- app components lib tests middleware.ts '*.config.*' package.json package-lock.json tsconfig.json)" ] || exit 0

log=$(mktemp)
trap 'rm -f "$log"' EXIT
for step in typecheck test build; do
  if ! npm run --silent "$step" >"$log" 2>&1; then
    echo "$step failed:" >&2
    { grep -E '^not ok|error|Error|failed' "$log" || cat "$log"; } | head -50 >&2
    exit 2
  fi
done
