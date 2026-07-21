#!/usr/bin/env bun
// Claude Code statusline — reads session JSON on stdin, prints 2 colored lines.
// All data comes from stdin (no network); git is the only spawn, cached per session.

// ── config ──────────────────────────────────────────────────────────────
const CFG = {
  barWidth: 8,
  gitCacheSec: 3,
  show: {
    model: true,
    directory: true,
    context: true,
    fiveHour: true,
    weekly: true,
    // flip any of these to true to enable later:
    git: false, // branch + staged/modified count
    pr: false, // PR number + review state
    cost: false, // session $ spent
    duration: false, // wall-clock session time
    lines: false, // +added / -removed
    badges: false, // effort / thinking / fast mode / output style
  },
};

// ── ansi ────────────────────────────────────────────────────────────────
const A = { rst: 0, bold: 1, dim: 2, red: 31, grn: 32, yel: 33, blu: 34, mag: 35, cyn: 36, wht: 37 };
const paint = (code: number, s: string) => `\x1b[${code}m${s}\x1b[0m`;
const pct2color = (p: number, warn: number, crit: number) => (p >= crit ? A.red : p >= warn ? A.yel : A.grn);

function progressBar(p: number, warn = 70, crit = 90): string {
  const v = Math.max(0, Math.min(100, Math.round(p)));
  const filled = Math.round((v * CFG.barWidth) / 100);
  return paint(pct2color(v, warn, crit), "█".repeat(filled)) + paint(A.dim, "░".repeat(CFG.barWidth - filled));
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const clockAt = (epoch: number) => { const d = new Date(epoch * 1000); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const daysUntil = (epoch: number) => `${Math.max(0, (epoch - Date.now() / 1000) / 86400).toFixed(1)}d`;
const fmtDur = (ms: number) => { const s = Math.floor(ms / 1000); return s >= 3600 ? `${Math.floor(s / 3600)}h${pad2(Math.floor((s % 3600) / 60))}m` : `${Math.floor(s / 60)}m${pad2(s % 60)}s`; };

// ── input ───────────────────────────────────────────────────────────────
interface Input {
  model?: { display_name?: string };
  workspace?: { current_dir?: string };
  cwd?: string;
  session_id?: string;
  context_window?: { used_percentage?: number | null };
  rate_limits?: { five_hour?: Limit; seven_day?: Limit };
  cost?: { total_cost_usd?: number; total_duration_ms?: number; total_lines_added?: number; total_lines_removed?: number };
  effort?: { level?: string };
  thinking?: { enabled?: boolean };
  fast_mode?: boolean;
  output_style?: { name?: string };
  pr?: { number?: number; review_state?: string };
}
interface Limit { used_percentage?: number; resets_at?: number }

let d: Input = {};
try { d = JSON.parse(await Bun.stdin.text()); } catch { process.exit(0); }

const cwd = d.workspace?.current_dir ?? d.cwd ?? "";

// ── git (cached, only when enabled) ──────────────────────────────────────
function gitSegment(): string | null {
  if (!cwd) return null;
  const cache = `/tmp/ccstatusline-git-${d.session_id ?? "x"}`;
  let raw = "";
  try {
    const { statSync } = require("node:fs");
    const fresh = (() => { try { return Date.now() - statSync(cache).mtimeMs < CFG.gitCacheSec * 1000; } catch { return false; } })();
    if (fresh) raw = require("node:fs").readFileSync(cache, "utf8");
    else {
      const r = Bun.spawnSync(["git", "--no-optional-locks", "-C", cwd, "status", "--porcelain=v1", "--branch"]);
      if (r.exitCode !== 0) { require("node:fs").writeFileSync(cache, ""); return null; }
      const lines = r.stdout.toString().split("\n");
      const branch = (lines[0]?.match(/^## (?:No commits yet on )?([^ .]+)/)?.[1]) ?? "";
      let staged = 0, modified = 0;
      for (const l of lines.slice(1)) { if (!l) continue; if (l[0] !== " " && l[0] !== "?") staged++; if (l[1] !== " ") modified++; }
      raw = `${branch}\t${staged}\t${modified}`;
      require("node:fs").writeFileSync(cache, raw);
    }
  } catch { return null; }
  const [branch, s, m] = raw.split("\t");
  if (!branch) return null;
  let out = paint(A.grn, `🌿 ${branch}`);
  if (+s > 0) out += " " + paint(A.grn, `+${s}`);
  if (+m > 0) out += " " + paint(A.yel, `~${m}`);
  return out;
}

// ── segments ────────────────────────────────────────────────────────────
const line1: string[] = [];
const line2: string[] = [];
const S = CFG.show;

if (S.model && d.model?.display_name) line1.push(paint(A.cyn, "🤖 ") + paint(A.bold, d.model.display_name));

if (S.badges) {
  const b: string[] = [];
  if (d.fast_mode) b.push(paint(A.mag, "⚡fast"));
  if (d.effort?.level) b.push(paint(A.blu, `🎚 ${d.effort.level}`));
  if (d.thinking?.enabled) b.push(paint(A.mag, "🧩"));
  if (d.output_style?.name && d.output_style.name !== "default") b.push(paint(A.dim, d.output_style.name));
  if (b.length) line1.push(b.join(" "));
}

if (S.directory && cwd) line1.push(paint(A.blu, "📁 " + (cwd.split("/").pop() || cwd)));
if (S.git) { const g = gitSegment(); if (g) line1.push(g); }
if (S.pr && d.pr?.number) {
  const st = d.pr.review_state;
  const col = st === "approved" ? A.grn : st === "changes_requested" ? A.red : A.yel;
  line1.push(paint(col, `⇅ #${d.pr.number}${st ? " " + st : ""}`));
}

if (S.context) {
  const p = d.context_window?.used_percentage;
  line2.push(p == null
    ? paint(A.dim, "🧠 no ctx")
    : `🧠 ${progressBar(p)} ${paint(pct2color(p, 70, 90), Math.round(p) + "%")}`);
}

function limitSeg(icon: string, lim: Limit | undefined, reset: (e: number) => string): string | null {
  if (lim?.used_percentage == null) return null;
  const p = Math.round(lim.used_percentage);
  let s = `${icon} ${paint(pct2color(p, 60, 85), p + "%")}`;
  if (lim.resets_at) s += " " + paint(A.dim, "↻" + reset(lim.resets_at));
  return s;
}
if (S.fiveHour) { const s = limitSeg("⏱️ 5h", d.rate_limits?.five_hour, clockAt); if (s) line2.push(s); }
if (S.weekly) { const s = limitSeg("📅 7d", d.rate_limits?.seven_day, daysUntil); if (s) line2.push(s); }

if (S.cost && d.cost?.total_cost_usd != null) line2.push(paint(A.yel, `💰 $${d.cost.total_cost_usd.toFixed(2)}`));
if (S.duration && d.cost?.total_duration_ms) line2.push(paint(A.dim, `⌛ ${fmtDur(d.cost.total_duration_ms)}`));
if (S.lines && d.cost && (d.cost.total_lines_added || d.cost.total_lines_removed))
  line2.push(paint(A.grn, `+${d.cost.total_lines_added ?? 0}`) + " " + paint(A.red, `-${d.cost.total_lines_removed ?? 0}`));

// ── output ──────────────────────────────────────────────────────────────
const sep = "  ";
const out = [line1.join(sep), line2.join(sep)].filter((l) => l.length).join("\n");
if (out) console.log(out);
