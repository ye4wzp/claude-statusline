# claude-statusline

A fast, good-looking [Claude Code](https://claude.com/claude-code) statusline — model, context usage, and rate limits at a glance. Written in TypeScript, run by [Bun](https://bun.sh).

English · [中文](./README.zh-CN.md)

![statusline](./assets/hero.png)

## Why another one?

Every metric it needs already arrives on **stdin** — including your Pro/Max rate limits. So it makes **zero network calls** (the usual cause of a laggy statusline), parses the JSON **once**, and the only subprocess it ever spawns (`git`) is cached per session. Cold start is **~12 ms**, far under Claude Code's 300 ms budget.

- ⚡ **Fast** — ~12 ms cold start, no `curl`, single JSON parse, git output cached (3 s, keyed by `session_id`)
- 🎨 **Good-looking** — two-line layout, color-coded thresholds (green → yellow → red)
- 🧠 **Complete** — model, context bar, 5-hour & weekly limits with reset times, and optional git / PR / cost / badges
- 🧩 **Configurable** — flip one flag to add a segment; no build step
- 🛟 **Robust** — graceful fallback on missing fields, never hangs, always prints

## Anatomy

![anatomy](./assets/annotated.png)

Thresholds turn the bar and percentages yellow, then red, as you approach a limit:

![threshold colors](./assets/states.png)

## Requirements

- **[Bun](https://bun.sh)** — the runtime (`curl -fsSL https://bun.sh/install | bash`)
- **[jq](https://jqlang.org)** — only used by `install.sh` to edit your settings (`brew install jq`)
- **git** — optional, only for the git segment
- **Claude Code Pro/Max** — rate-limit fields (`5h` / `7d`) only appear for subscribers; everything else works on any plan

## Install

```bash
git clone https://github.com/ye4wzp/claude-statusline.git
cd claude-statusline
./install.sh
```

`install.sh` copies `statusline.ts` to `~/.claude/statusline.ts`, backs up your existing `~/.claude/settings.json`, and points `statusLine` at it. The new bar appears on your **next interaction** with Claude Code.

### Manual install

Copy `statusline.ts` to `~/.claude/`, then add to `~/.claude/settings.json` (use the absolute path to your `bun`, find it with `command -v bun`):

```json
{
  "statusLine": {
    "type": "command",
    "command": "/Users/you/.bun/bin/bun run ~/.claude/statusline.ts"
  }
}
```

## Configuration

Open `~/.claude/statusline.ts` and edit the `CFG.show` block at the top. No rebuild needed — Bun runs the TypeScript directly.

| Flag        | Default | Shows                                              |
| ----------- | :-----: | -------------------------------------------------- |
| `model`     |   on    | Current model name                                 |
| `directory` |   on    | Current working directory (leaf)                   |
| `context`   |   on    | Context-window usage with a progress bar           |
| `fiveHour`  |   on    | 5-hour rate limit + reset clock                    |
| `weekly`    |   on    | 7-day rate limit + days remaining                  |
| `git`       |   off   | Branch + staged/modified counts (cached)           |
| `pr`        |   off   | Open PR number + review state                      |
| `cost`      |   off   | Session cost in USD                                |
| `duration`  |   off   | Session wall-clock time                            |
| `lines`     |   off   | Lines added / removed                              |
| `badges`    |   off   | Reasoning effort / thinking / fast mode / style    |

Other knobs: `barWidth` (progress-bar length) and `gitCacheSec` (git refresh interval). Colors live in the `paint()` calls — standard ANSI codes.

## How it works

Claude Code pipes [session JSON](https://code.claude.com/docs/en/statusline#available-data) to the command on stdin and renders whatever it prints, debounced at 300 ms. If the script is still running when the next update fires, Claude Code **cancels** it — so speed matters. This script:

1. Reads stdin **once** and `JSON.parse`s it a single time.
2. Pulls model / context / rate-limits / cost / effort straight from the JSON — no external calls.
3. For the optional git segment, caches `git status` output to `/tmp/ccstatusline-git-<session_id>` and only re-runs it every `gitCacheSec` seconds.
4. Wraps everything in try/catch and always prints a line (or exits cleanly), so the bar never hangs or goes blank.

## Uninstall

```bash
./uninstall.sh
```

Removes the `statusLine` entry from your settings (restoring the most recent backup) and deletes `~/.claude/statusline.ts`.

## Credits

Inspired by the excellent [ccstatusline](https://github.com/sirmalloc/ccstatusline), [CCometixLine](https://github.com/Haleclipse/CCometixLine), and [nilbuild/claude-statusline](https://github.com/nilbuild/claude-statusline). This one optimizes for **stdin-only data + fast startup**.

## License

[MIT](./LICENSE)
