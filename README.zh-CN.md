# claude-statusline

一个又快又好看的 [Claude Code](https://claude.com/claude-code) 状态栏——模型、上下文占用、额度一目了然。TypeScript 编写,用 [Bun](https://bun.sh) 运行。

[English](./README.md) · 中文

![状态栏](./assets/hero.png)

## 为什么再造一个?

它需要的所有数据**都已经从 stdin 传进来了**——包括 Pro/Max 的额度信息。所以它**零网络请求**(这才是状态栏卡顿的真正元凶),JSON **只解析一次**,唯一会 spawn 的子进程(`git`)也按会话做了缓存。冷启动约 **12 ms**,远低于 Claude Code 的 300 ms 上限。

- ⚡ **快** —— 冷启动 ~12 ms,不用 `curl`,单次 JSON 解析,git 输出缓存(3 秒,按 `session_id` 区分)
- 🎨 **好看** —— 两行布局,按阈值变色(绿 → 黄 → 红)
- 🧠 **信息全** —— 模型、上下文进度条、5 小时 & 周额度(带重置时间),以及可选的 git / PR / 花费 / 徽章
- 🧩 **可配置** —— 改一个开关即可加一段,无需编译
- 🛟 **健壮** —— 字段缺失自动降级,永不卡死,始终有输出

## 各部分说明

![各部分说明](./assets/annotated.png)

越接近上限,进度条和百分比会先变黄、再变红:

![阈值变色](./assets/states.png)

## 依赖

- **[Bun](https://bun.sh)** —— 运行时(`curl -fsSL https://bun.sh/install | bash`)
- **[jq](https://jqlang.org)** —— 仅 `install.sh` 用来改配置(`brew install jq`)
- **git** —— 可选,仅 git 段需要
- **Claude Code Pro/Max** —— 额度字段(`5h` / `7d`)只对订阅用户显示;其余功能任何套餐都可用

## 安装

```bash
git clone https://github.com/ye4wzp/claude-statusline.git
cd claude-statusline
./install.sh
```

`install.sh` 会把 `statusline.ts` 复制到 `~/.claude/statusline.ts`,备份现有的 `~/.claude/settings.json`,并把 `statusLine` 指向它。新状态栏会在你**下一次与 Claude Code 交互**时出现。

### 手动安装

把 `statusline.ts` 复制到 `~/.claude/`,然后在 `~/.claude/settings.json` 里加上(用 `bun` 的绝对路径,`command -v bun` 查):

```json
{
  "statusLine": {
    "type": "command",
    "command": "/Users/you/.bun/bin/bun run ~/.claude/statusline.ts"
  }
}
```

## 配置

打开 `~/.claude/statusline.ts`,改顶部的 `CFG.show`。无需重新编译——Bun 直接跑 TypeScript。

| 开关        | 默认 | 显示                                    |
| ----------- | :--: | --------------------------------------- |
| `model`     |  开  | 当前模型名                              |
| `directory` |  开  | 当前工作目录(末级)                    |
| `context`   |  开  | 上下文占用 + 进度条                     |
| `fiveHour`  |  开  | 5 小时额度 + 重置时刻                   |
| `weekly`    |  开  | 7 天额度 + 剩余天数                     |
| `git`       |  关  | 分支 + 暂存/修改数(带缓存)            |
| `pr`        |  关  | 打开的 PR 编号 + 审查状态               |
| `cost`      |  关  | 本次会话花费(美元)                    |
| `duration`  |  关  | 会话时长                                |
| `lines`     |  关  | 增删行数                                |
| `badges`    |  关  | 推理档位 / 思考 / fast mode / 输出风格  |

其它可调项:`barWidth`(进度条长度)、`gitCacheSec`(git 刷新间隔)。颜色在 `paint()` 里改——标准 ANSI 码。

## 工作原理

Claude Code 把[会话 JSON](https://code.claude.com/docs/en/statusline#available-data) 通过 stdin 喂给命令,并渲染它打印的内容,300 ms debounce。若下次刷新时脚本还在跑,Claude Code 会**取消**它——所以速度很关键。本脚本:

1. 把 stdin **一次性**读入,只 `JSON.parse` 一次。
2. 模型 / 上下文 / 额度 / 花费 / 档位 全部直接取自 JSON——不发任何外部请求。
3. 可选的 git 段,把 `git status` 输出缓存到 `/tmp/ccstatusline-git-<session_id>`,每 `gitCacheSec` 秒才重跑一次。
4. 全程 try/catch,始终打印一行(或干净退出),状态栏永不卡死或空白。

## 卸载

```bash
./uninstall.sh
```

从配置里移除 `statusLine`(恢复最近一次备份),并删除 `~/.claude/statusline.ts`。

## 致谢

灵感来自优秀的 [ccstatusline](https://github.com/sirmalloc/ccstatusline)、[CCometixLine](https://github.com/Haleclipse/CCometixLine) 和 [nilbuild/claude-statusline](https://github.com/nilbuild/claude-statusline)。本项目主打**只用 stdin 数据 + 快速启动**。

## 许可证

[MIT](./LICENSE)
