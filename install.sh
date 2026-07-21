#!/usr/bin/env bash
# Install claude-statusline: copy the script and wire it into ~/.claude/settings.json
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
SETTINGS="$CLAUDE_DIR/settings.json"
TARGET="$CLAUDE_DIR/statusline.ts"

BUN="$(command -v bun || true)"
[ -z "$BUN" ] && { echo "✗ bun not found. Install it: curl -fsSL https://bun.sh/install | bash"; exit 1; }
command -v jq >/dev/null || { echo "✗ jq not found. Install it: brew install jq"; exit 1; }

mkdir -p "$CLAUDE_DIR"
cp "$SRC_DIR/statusline.ts" "$TARGET"
echo "✓ copied statusline.ts → $TARGET"

CMD="$BUN run $TARGET"
if [ -f "$SETTINGS" ]; then
  BAK="$SETTINGS.bak.$(date +%Y%m%d%H%M%S)"
  cp "$SETTINGS" "$BAK"
  echo "✓ backed up settings → $BAK"
else
  echo '{}' > "$SETTINGS"
fi

tmp="$(mktemp)"
jq --arg cmd "$CMD" '.statusLine = {type: "command", command: $cmd}' "$SETTINGS" > "$tmp" && mv "$tmp" "$SETTINGS"
echo "✓ statusLine configured: $CMD"
echo "→ Done. It appears on your next interaction with Claude Code."
