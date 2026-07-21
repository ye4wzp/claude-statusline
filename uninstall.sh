#!/usr/bin/env bash
# Uninstall claude-statusline: remove the statusLine entry and the script
set -euo pipefail

CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
SETTINGS="$CLAUDE_DIR/settings.json"
TARGET="$CLAUDE_DIR/statusline.ts"

if [ -f "$SETTINGS" ] && command -v jq >/dev/null; then
  LATEST_BAK="$(ls -t "$SETTINGS".bak.* 2>/dev/null | head -1 || true)"
  if [ -n "$LATEST_BAK" ]; then
    cp "$LATEST_BAK" "$SETTINGS"
    echo "✓ restored settings from $LATEST_BAK"
  else
    tmp="$(mktemp)"
    jq 'del(.statusLine)' "$SETTINGS" > "$tmp" && mv "$tmp" "$SETTINGS"
    echo "✓ removed statusLine from settings"
  fi
fi

[ -f "$TARGET" ] && rm "$TARGET" && echo "✓ removed $TARGET"
echo "→ Done."
