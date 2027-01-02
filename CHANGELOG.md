# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.12.0]

### Added

- `readyLabel` can now be `false`, in the global or the project config. PR Monitor then keeps reporting CI, reviews and
  comments, but never adds, removes or creates a label. `mark_ready` and `unmark_ready` are unavailable, and auto-merge
  can't run, even if it is turned on elsewhere. Thanks to @junghoon-vans, who proposed and built it. (#61)

### Fixed

- Formatting at the start of an agent's reply now shows correctly on GitHub. The hidden marker sat right in front of the
  text, so a heading or list there was shown as plain text. (#60)

## [0.11.0]

### Added

- `waitForReviewers` setting: a list of GitHub logins, empty by default. While a review requested from one of them is
  pending, the monitor holds back the ready label and auto-merge, and the report says whose review it is waiting for.
  A listed reviewer who was never asked does not block. `mark_ready` still overrides. (#53)

### Fixed

- Replies in review threads are published right away. Some stayed unpublished drafts that only their author could see, for
  example when several were sent at once. While your account has an unsubmitted review on the PR, GitHub accepts no thread
  reply, and `reply` now says so. (#55)

## [0.10.1]

### Fixed

- Text a person writes in a pull request review counts as feedback every time. The monitor missed reviews by the PR
  author's own account and all but the newest review of each person, so a PR could be marked ready or merged past them.

### Changed

- Development tooling: the `undici` override moves to 8.13.1 (was 8.12.3), `npm run lint` and CI use ruff 0.17.6
  (was 0.17.5), and the lockfile picks up in-range transitive updates. Committed Claude/Codex and Hermes bundles
  rebuild byte-identical.
- Development tooling: oxlint 1.95.0 (was 1.94.0), `@types/node` 24.19.4, the `undici` override moves to 8.14.0
  (was 8.13.1), and the lockfile picks up in-range transitive updates. Committed Claude/Codex and Hermes bundles
  rebuild byte-identical.
- Development tooling: oxlint 1.96.0 (was 1.95.0), the `undici` override moves to 8.14.1 (was 8.14.0), and the
  lockfile picks up in-range transitive updates. Committed Claude/Codex and Hermes bundles rebuild byte-identical.
- Development tooling: oxlint 1.97.0 (was 1.96.0), tsx 4.23.16, `@types/node` 24.19.5, ruff 0.17.7 (was 0.17.6),
  CI pins `oven-sh/setup-bun` to the v2.2.0 commit, and the lockfile picks up in-range transitive updates. Committed
  Claude/Codex and Hermes bundles rebuild byte-identical.
- `@modelcontextprotocol/sdk` 1.32.3 (was 1.32.2) in the committed Claude/Codex bundle, which is rebuilt; protocol
  validation errors are shorter. Its other changes are in HTTP transports and OAuth, which the stdio server does not use.
- Development tooling: oxlint 1.98.0 (was 1.97.0), TypeScript 7.1.2 (was 7.0.2), ruff 0.17.8 (was 0.17.7), and the
  lockfile picks up in-range transitive updates. The Hermes bundle rebuilds byte-identical.

### Security

- Development-only `cross-spawn` is overridden to 7.1.2 (Pi 1.4.0, its MCP package and OpenCode's util package pin
  7.0.6), clearing its critical and high advisories, and `glob` is held at 13.0.7. `cross-spawn` is not in a shipped
  bundle. Development-only `tar` 7.5.24 (from OpenCode's util package via `pacote` and `node-gyp`) keeps its high
  advisories: the fixes exist only in tar 8, whose `c()`/`x()` no longer return the streams those consumers pipe.

## [0.10.0]

### Added

- Idle reminders: when a watched open PR has had no activity and no report for `idleReminderMinutes` (default 25,
  `0` turns it off), the monitor sends a short `[PR Monitor]` reminder that summarizes the current state and asks the
  agent to re-check the PR and act or mark it ready. It repeats one delay later while the PR stays still and is
  skipped for a ready PR handed to a human (auto-merge off). The default stays under the agent's roughly 30-minute
  prompt cache lifetime. On the Claude Code/Codex hook fallback a reminder never extends `keepAliveMaxMinutes` and is
  spooled only while the keep-alive loop is holding the session. Idle reminders never show a desktop notification,
  even with `desktopNotifications` on.
- Claude Code/Codex hook fallback: a ready PR whose auto-merge attempt was rejected or came back unknown is no longer
  treated as handed off, so the keep-alive loop keeps waiting for it (still capped by `keepAliveMaxMinutes`) and its
  idle reminder reaches the session. A ready PR with auto-merge off is still handed off.

- `npm run lint` runs oxlint 1.94.0's default correctness rules over all TypeScript and JavaScript sources, scripts
  and tests, with warnings treated as errors, then ruff 0.17.5 (`E4`/`E7`/`E9`/`F`, Python 3.11 target) over the
  Hermes Python adapter and its test. It is part of `release:check` (and so `make check`) and fails PR CI. Without
  ruff 0.17.5 on PATH or `uvx`, local runs print that Python lint was not run; CI fails instead.
- `npm run lint` also runs `ruff format --check` (120 columns) on the Hermes Python adapter and its test. The one-time
  reformat of `hermes/*.py` and `test/hermes_adapter_test.py` leaves every file's AST identical.

### Changed

- Development tooling: TypeScript 7.0.2 (was 5.9.3), esbuild 0.28.2, tsx 4.23.15 and `@types/node` 24.19.2;
  `@modelcontextprotocol/sdk` (1.32.2) and `zod` (4.6.7) ranges now match the bundled versions. Committed
  Claude/Codex and Hermes bundles rebuild byte-identical, and the published OpenCode declaration is unchanged.
- CI runs on Node 22 (runtime floor) and Node 26 (current LTS) across Linux, macOS and Windows, uses
  `actions/checkout`, `actions/setup-node` and `actions/setup-python` v7, and Bun 1.4.5.
- The pack check's consumer type checks pass `--ignoreConfig`, which TypeScript 6+ requires when files are given on
  the command line next to a `tsconfig.json`.
- The OpenCode loader check accepts the plugin directory as the reported source path, which OpenCode 2.3.x reports
  instead of the resolved entrypoint; it now passes on both the 2.1.4 floor and the current 2.3.2.

### Fixed

- `test/hermes_adapter_test.py` isolates itself from the developer's global pr-monitor config and
  `SESORI_PR_MONITOR_AUTO_MERGE`, so running it directly no longer fails when the global config enables autoMerge.

### Security

- Development-only `hono` (4.13.19) and `@hono/node-server` (2.1.9), pulled in by the MCP SDK's unused HTTP
  transport, are updated past their advisories; neither is in a shipped bundle.

## [0.9.0]

### Added

- `feedback` action: returns the bodies of every review thread, PR comment and review summary that automatic
  readiness still counts as unanswered (up to 4,000 characters each), marking bot-only threads and unprefixed
  local-account comments.
- `reply` action: posts a reply to a review thread, or a PR comment without `thread`, with the configured reply prefix
  added automatically.
- The `monitor-pr` skill explains how to handle review feedback with these actions: push fixes before replying, use
  status words, and resolve only fully addressed bot-only threads.

### Changed

- **Breaking:** the Pi/OMP package now requires Pi 1.4.0 or newer and OMP 18.12.6 or newer; development, pack and
  host-loader checks run against those versions (TypeBox 1.3.27) and CI uses Bun 1.4.4.
- The Hermes Desktop delivery contract was re-inspected at Hermes commit `f219708926c5`.

### Security

- The Claude Code and Codex MCP server bundle now ships patched `zod` (4.6.7) and `@modelcontextprotocol/sdk` (1.32.2).
  Development dependencies were updated to clear every `npm audit` advisory; `undici` is overridden to 8.12.3
  because Pi 1.4.0 pins a vulnerable 8.10.2.

## [0.8.0]

### Changed

- **Breaking:** the OpenCode package now targets OpenCode V2 only and requires 2.1.4 or newer; OpenCode V1 is no
  longer supported. It is a V2 Promise-API plugin (`@opencode/plugin` peer) with a single `default` export, installed
  with `opencode plugin add @sesori/pr-monitor-opencode` or the `plugins` config key. A local checkout is configured
  as the `opencode/dist` directory.
- OpenCode reports are admitted with `session.prompt`, which uses the session's own agent and model, and the
  `pr_monitor` tool is registered as a direct tool. The `monitor-pr` skill is registered through the skill transform.
- On OpenCode plugin unload (service shutdown, reload, or config change) each monitor leaves one combined
  `Monitor stopped` notice stored without starting a model turn; it reaches the agent with the session's next turn.
- The OpenCode adapter runs `gh` through the shared Node runner and logs to stderr (visible with `--print-logs`).
- CI and `npm run host:check:opencode` verify the real OpenCode 2.1.4 CLI loads one plugin, one direct `pr_monitor`
  tool, and one `monitor-pr` skill.

### Removed

- OpenCode's separate reload and shutdown notices and the cross-instance reload takeover; V2 awaits plugin cleanup
  before loading a replacement.

## [0.7.0]

### Added

- `pr_monitor` action `set_auto_merge` (with `autoMerge: true|false`) turns auto-merge on or off for an active
  monitor. Turning it on for a PR that already carries the ready label removes the label so the agent reassesses
  before a merge, matching the startup reset; activity observed before the toggle cannot re-add readiness until a
  later poll observes new activity (or a prefixed reply makes the PR eligible) or `mark_ready` is called. Claude Code gets a matching `/pr-monitor:auto-merge on|off` command.

### Changed

- **Breaking:** the default `readyLabel` is now `agent-ready` instead of `ready-for-human-review`, since a ready PR
  is either reviewed by a human or auto-merged. Set `readyLabel` to keep the old name; open PRs carrying only the old
  label are no longer seen as ready.
- Reports say `Ready: YES|NO` instead of `Ready for human review: YES|NO`, and label action results drop the
  "human review" wording.
- With auto-merge enabled, reports, start results, tool descriptions, skills, and the Claude `/pr-monitor:ready`
  command now tell the agent that readiness is the user's merge approval, so it calls `mark_ready` once nothing is
  left to do instead of holding it back to wait for a human review.

### Removed

- **Breaking:** DeepSeek Harness support and the `@sesori/pr-monitor-deepseek` package are removed.

## [0.6.0]

### Added

- `pr_monitor` `start` accepts an optional `autoMerge` boolean that enables or disables auto-merge for that monitor,
  overriding config and `SESORI_PR_MONITOR_AUTO_MERGE`. Tool descriptions, skills, the Claude `/pr-monitor:watch`
  command, and docs tell agents to set it only when the user explicitly asks.

### Changed

- DeepSeek Harness support now targets 0.2.0-rc.2 (Cordis 4.0.4); older Harness versions are no longer supported.
  Reports are steered with a `pr-monitor` message source kind because Harness 0.2 removed the shared `plugin` kind,
  and the host loader check speaks the Messages streaming API that Harness 0.2 uses.

### Fixed

- Within one session, a second `start` for a PR whose start is still in flight is refused instead of racing it, so a
  losing start can no longer remove a ready label through its auto-merge startup reset. Starts from separate sessions
  are not coordinated.
  `stop` (or session shutdown) cancels a pending start, so a stalled start cannot wedge its PR, and the canceled start
  neither registers a watch nor starts a label mutation when it resumes. Cancellation and later starts for the same PR
  wait for an already-started startup ready-label reset to finish.

## [0.5.1]

### Added

- Native DeepSeek Harness 0.1.5-rc.2+ support through `@sesori/pr-monitor-deepseek`, an installable Cordis bundle
  with one monitor tool per root Agent, native busy/idle `steer` delivery, Agent-scoped cleanup, same-ID replacement
  registration fenced behind prior watched or standalone readiness mutation cleanup, and a canonical bundled-rank skill that returns delegated
  children to the root owner. DeepSeek loads only user-global
  configuration and inherited-process or Harness-home user-provenance auto-merge environment values. It ignores
  project config and invoking-project `.env` because Harness exposes no project-trust signal. Build-generated
  declarations, package, version, release, documentation, and regression surfaces now include the third npm
  artifact.

### Fixed

- Session cleanup now waits for in-flight standalone `mark_ready` and `unmark_ready` operations, preventing a
  replacement host session from overlapping the prior session's label or auto-merge mutation.

### Changed

- Rewrote the user-facing docs in plainer language. The root README now carries the install steps for every host up
  front, followed by a short usage, configuration, and limits overview. `docs/installation.md` is now
  `docs/hosts.md` and covers only per-host delivery, lifecycle, and troubleshooting. The configuration and behavior
  guides and the package READMEs were reworded without changing what they document.
- Tightened three wordings from that rewrite: `start` reports current state only when `announceOnStart` is on,
  readiness is withdrawn by a later CI failure rather than one already accepted by `mark_ready`, and mergeability
  counts as activity when it changes from its last definite value.

## [0.5.0]

### Added

- Hermes Git plugin backed by the shared monitoring runtime, with Desktop/TUI conversation delivery,
  acknowledged report failures, lifecycle cleanup, and packaged adapter tests. Standalone label actions work on
  all Hermes hosts. Desktop uses a guarded compatibility adapter; CLI, messaging gateways, ACP and isolated
  Desktop turns reject background monitoring because their native APIs cannot bind reports to the original conversation.
- Opt-in auto-merge across all hosts. `autoMerge` layers from user-global
  `~/.config/pr-monitor/config.json` through trusted project config, with an explicit
  `SESORI_PR_MONITOR_AUTO_MERGE` environment value taking final precedence. Automatic readiness and `mark_ready`
  retain the ready label, then make one head-fenced squash merge whose commit uses only the PR title. Successful
  merges receive a dynamically created `automatically-merged` label; rejected or unknown outcomes keep readiness
  and are not retried automatically. Lost, 5xx, or malformed merge responses are reconciled against the accepted
  head, while preserved GitHub 4xx metadata keeps definitive rejection reasons intact.
  With this mode enabled, startup clears a pre-existing ready label behind the lifecycle cleanup barrier. Standalone
  readiness withdrawal is attempted if its accepted head changes before GitHub confirms the merge; cleanup failure
  is surfaced without falsely reporting the label absent.
- User-global monitor config now supplies all settings beneath project-specific overrides; an absolute
  `XDG_CONFIG_HOME` changes its root when set.

### Changed

- Restructured the root README around a short product overview, host chooser, quick start, and documentation index.
  Detailed installation, host lifecycle, configuration, monitor behavior, development, and release guidance now
  lives in focused documents, with Hermes presented alongside every other supported host.
- Document Codex's post-handoff idle-delivery limitation: merged/closed reports remain in the owning conversation's
  spool until another prompt or hook event.
- Codex setup now explicitly requires review of all four delivery hooks, with terminal instructions for Sesori,
  remote bridges, and other clients without `/hooks`, plus guidance for renewed review after plugin updates.
- Missing-registration errors and the Claude Code/Codex monitor skill explain the separate hook-trust step and
  how to recover in the same host configuration without repeatedly retrying or creating registration by hand.

### Fixed

- Hermes teardown rejects late worker admission and drains already admitted report delivery; busy Desktop delivery
  rechecks conversation ownership before redirecting. Admission cancellation is scoped to its conversation and
  retains no retired-session cache. Standalone label actions preserve active-watch configuration when present and
  otherwise close their temporary worker after completing the action; dead or closing Desktop workers are removed
  and rechecked before a label action can reuse them.
- Hermes builds remove stale generated artifacts, release output names the Hermes manifest, and worker tests retain
  normal unittest assertion reporting. The Codex workflow links directly to the hook-trust setup instructions.

## [0.4.1]

### Changed

- Repository renamed from `sesori-ai/opencode-pr-monitor` to `sesori-ai/pr-monitor-plugin`; GitHub redirects the old
  name, so existing marketplace installs keep working. The Claude Code + Codex plugin root moved from `claude-code/`
  to `claude-codex/`, since it serves both hosts. Plugin and package names are unchanged.

- Monitor startup now preserves the existing ready label and asks the agent to assess current-head CI, expected
  automated reviews, and feedback before marking a settled PR ready. Empty results on a newly opened PR or fresh
  commit do not establish readiness; later activity retains automatic readiness across all hosts.
- Monitor skills require an immediate readiness assessment after a restart and manual `mark_ready` when only
  non-actionable feedback remains, without waiting for another event or replying to bot acknowledgements.
- Repository instructions now require a changelog update in every PR, including documentation and instruction changes.

### Fixed

- Codex reports, project configuration, and keep-alive state are scoped to the owning conversation instead of the
  shared app-server process. Hook registration is bound to the current host lifetime so a resumed conversation
  cannot silently reuse stale delivery setup after a restart.
- Automatic readiness still runs when CI completes or feedback is handled before a failed startup report is
  retried or manually flushed. An unchanged startup retry continues to require agent assessment.
- Hook commands retain their shell-level failure fallback, and malformed waiter arguments are handled without
  an uncaught second parsing error.

## [0.4.0]

### Added

- Claude Code delivery is push-first: the MCP server injects each report over the session's messaging socket
  (`CLAUDE_CODE_MESSAGING_SOCKET`/`_TOKEN`) as a visible `[PR Monitor]` message, starting a turn when the session is
  idle. With a working socket the keep-alive Stop block and waiter are never armed; the spool + hooks + keep-alive
  loop remains only as the fallback for hosts without the socket.
- Inline-feedback reports list the exact changed review-thread locations (path and line), mark comments that belong
  to a pending review, state that an unprefixed local-account comment is new human feedback, and warn that
  pending-review comments may be missing from REST results so agents inspect the listed thread via GraphQL.
- `make bump VERSION=X.Y.Z` and `make publish` script the lockstep version bump and the ordered
  check → npm publish → registry verify → tag release procedure.
- Codex support. The Claude Code plugin root is now also a Codex plugin (`.codex-plugin/plugin.json`,
  `.codex-mcp.json`, root `.agents/plugins/marketplace.json`) sharing the MCP server, hooks, and skill. Codex has no
  messaging socket, so it always uses the spool + hooks delivery with the keep-alive waiter; the server detects the
  host from a verbatim `--codex` arg, reads the project directory from the Codex process, and falls back to
  `.codex/pr-monitor.json` for config. The PostToolUse hook now records waiter runs itself because Codex's sandbox
  keeps the waiter from writing its own proof.

## [0.3.1]

### Added

- Active watches now manage the configured ready-for-human-review label across OpenCode, Claude Code, Pi, and OMP.
  Clean acknowledged heads are labeled automatically; later commits, relevant feedback, CI regression, and conflicts
  withdraw readiness, while unconditional `mark_ready` remains the judgment override for non-actionable activity.
- Every report states readiness and makes follow-ups on existing/resolved threads action-required even when the
  unresolved-thread count is unchanged. Local-account comments without the mandatory reply prefix are identified as
  human feedback.

### Changed

- `ignoreCommentTag` is now a starts-with agent-reply prefix and defaults to `<!-- pr-monitor:reply -->`. Prefixed
  replies remain private acknowledgement evidence instead of disappearing from readiness ordering.
- Claude keep-alive follows confirmed label state rather than every report, so resolution-only activity does not
  reopen a handed-off work loop.

### Fixed

- Readiness rejects partial GraphQL responses, fetches all check/review/thread/label pages, and distinguishes
  same-name reruns. Edited/deleted acknowledgements withdraw readiness; mixed same-second feedback/reply ties remain
  conservatively blocked. Ambiguous label failures cannot accept newer feedback during retry.
- Stop/reload cleanup drains only in-flight label mutations before unregistering a watch, preventing stale mutation
  races without hanging on a stalled fetch or report delivery.

## [0.3.0]

### Added

- Added `@sesori/pr-monitor-pi`, one package for upstream Pi and OMP with native steering delivery, session-safe
  lifecycle cleanup, trusted project config, and real-loader checks.
- Added a packaged `monitor-pr` skill for every harness. OpenCode, Pi, and OMP share one generated push-host skill;
  Claude Code retains its keep-alive-aware variant. Consuming repositories no longer need to copy OpenCode guidance
  into `.opencode/skills/`.
- Added durable L1-L5 regression catalogs for cross-host monitoring behavior, exact installation artifacts, loader
  compatibility, and release metadata.

### Changed

- The root is now a private npm workspace coordinator. `@sesori/pr-monitor-opencode` publishes from `opencode/` as
  an ESM bundle containing private core/runtime code, with exact tarball/install/import and lockstep-version checks.
- OpenCode and Claude Code now share one session runtime for watch ownership, timers, GitHub identity, actions,
  labels, and shutdown channels; host adapters retain only delivery and lifecycle policy.
- Repository `.pr-monitor.json` is now the preferred shared config path. Tool/skill guidance makes autonomous
  delivery explicit and forbids agent-created delays or CI polling; Claude handoff is recorded only after
  `mark_ready` confirms label success.

### Fixed

- Pi/OMP actions resolve project trust and configuration from each current tool invocation instead of retaining the
  context that first created the session runtime.
- Monitor skills no longer promise an automatic report for a head push by itself; comments, reviews, CI conclusions,
  conflicts, and terminal state remain reportable activity.

## [0.2.1]

### Added

- The OpenCode plugin is now prepared for npm distribution as the public scoped package `@sesori/pr-monitor-opencode`. Its package entry points support both standard package imports and OpenCode's `./server` lookup, and the published artifact is restricted to the OpenCode shell plus the shared core.
- **Instant CI-failure reports** (config `flushOnCiFailure`, default `true`). A failing check no longer waits out `debounceMinutes` — a window that unrelated PR comments kept resetting, so a red CI could sit unreported for a long time before the session started fixing it. Any check newly in `failure` now flushes on the spot, carrying whatever activity was buffered so far, skipping both the quiet window and the CI hold. Failures found while the suite is still running count too (previously not activity at all, so a lint failure in minute 1 of a 20-minute suite waited for the whole suite plus the debounce); the report states the suite honestly, e.g. `- CI: running (3/8 done, 1 failed so far: lint)`. Capped at one instant report per head commit so a matrix going red job by job cannot wake the session once per job — the suite's conclusion still delivers the full verdict through the normal debounce, and the next push re-arms the instant path.
- **Instant conflict and terminal-state reports.** A newly detected merge conflict, merge, or close now bypasses both the debounce and a running-CI hold and reports at the next poll.
- Inline-comment reports now preserve review-thread and comment identity plus current resolution state. They state how many resolved and unresolved threads received visible comments since the last flush, making a human follow-up on an already answered or resolved thread explicit even when the unresolved-thread total is unchanged. Polling paginates beyond GitHub's first 100 review threads, and ignored tagged replies cannot create false visible-comment activity when a full 100-comment thread window rolls over.

### Changed

- The default `debounceMinutes` quiet window is now 2 minutes (previously 5).

### Fixed

- Auto-flush report delivery is awaited inside the watch's exclusive op instead of being fire-and-forget. Its failure path restores exactly the state a later flush advances (`lastFlushAt`, `lastFlushedSnapshot`, `dirty`, `holdStartedAt`), so a delivery that rejected after a newer report had already flushed could rewind that newer report's "new since" baseline — and, with the instant CI path above, re-fire a duplicate report immediately. Ticks now skip while a report is in flight, which is the intended trade-off: there is nothing useful to do with a fresher snapshot while the previous report is stuck.
- "New since last flush" now compares comment IDs with the last flushed snapshot instead of relying only on second-granularity GitHub timestamps, which could render a newly detected follow-up as `0 new` when it landed in the same second as the prior flush.
- Failed initial status delivery no longer advances the comment or timestamp baseline. The complete startup report is retained as urgent and retried at the next poll, preventing comments present when monitoring began from being permanently hidden. The failed attempt counts toward the standard 10-delivery-failure stop limit.
- OpenCode shutdown notices now use synchronous `session.prompt` with `noReply: true`. The previous `promptAsync` call returned before its background task persisted the message, and instance disposal then cancelled that task, so the advertised shutdown notice was usually lost.

## [0.2.0]

### Added

- **Claude Code plugin.** The repo is now dual-target: alongside the opencode plugin, it ships a Claude Code plugin (`claude-code/` — manifest, bundled MCP stdio server, hooks, `/pr-monitor:watch` and `/pr-monitor:status` commands) built on the same core (`core/`). Claude Code cannot push messages into a session, so delivery is passive: the MCP server (`claude-code/src/mcp-server.ts`, bundled to `claude-code/dist/mcp-server.mjs`) spools reports to `~/.claude/pr-monitor/spool/<claude pid>/`, and plugin hooks (`claude-code/hooks/drain-spool.mjs`) inject them into the conversation at the next user prompt, tool call, or turn end (the Stop hook holds an ending turn to deliver pending reports).
- `desktopNotifications` config option (default `false`, Claude Code shell only): emit an OS notification when a report is spooled, covering the gap where a report lands while the session is idle.
- The Claude Code shell reads config from `.claude/pr-monitor.json`, falling back to `.opencode/pr-monitor.json`.
- `mark_ready` tool action (both shells) and `/pr-monitor:ready` command: add the configured `readyLabel` label (default `ready-for-human-review`, created green with a description if missing from the repo) to a PR on GitHub, signalling it is ready for human review. Works without an active monitor; refuses targets that are not open PRs (plain issues, merged/closed PRs).
- `unmark_ready` tool action (both shells) and `/pr-monitor:unready` command: remove that label again, for when new feedback lands on a PR that was already flagged ready. Idempotent — a PR that does not carry the label reports so instead of failing.
- **`monitor-pr` skill**, shipped with the Claude Code plugin. The behavior layer that was previously missing on the Claude Code side: start a monitor immediately after raising a PR, act on every report (review comments via `address-pr-comments`, failing CI, conflicts), hand the PR off with `mark_ready` once CI is green with no unresolved threads and no pending reviewers, and take it back — withdrawing the label — when a human responds.
- **Keep-alive loop** (Claude Code shell, config `keepAlive` default `true`, `keepAliveMaxMinutes` default `120`). Passive delivery meant a report arriving while the session sat idle waited until the user next typed. Now, while a monitored PR has not been handed off, the `Stop` hook refuses turn-end and hands the session a command running the new `claude-code/hooks/await-activity.mjs`, which blocks until the next report is spooled — so the session wakes on real events rather than polling, at one model round trip per event. Bounded by the handoff, `stop`, PR merge/close, MCP server exit, and the rolling idle cap; interruptible with <kbd>Esc</kbd>. State is published to `<spool dir>/session.json` by the MCP server (`claude-code/src/session-state.ts`) and refreshed on every poll tick as a liveness heartbeat.
- Reports now include a `- Labels:` line when the PR carries labels, so a session can tell whether a PR is already handed off. Labels are deliberately not treated as activity — the agent applies the label itself.

### Changed

- Repository layout split by dependency direction: `src/` became `core/` (shell-agnostic polling, activity detection, `PrWatch`, report rendering), `opencode/` (the opencode shell) and `claude-code/` (the Claude Code shell, which is also the plugin root). Neither install spec changes: `package.json` `main` points at `opencode/index.ts`, and the root `.claude-plugin/marketplace.json` points its plugin entry at `./claude-code`.
- `loadConfig` now takes explicit candidate file paths instead of directories (shared-core change; opencode behavior unchanged).
- `PrWatch.announceInitial` returns a promise so the Claude Code shell can spool the initial report before the `start` tool call returns (opencode behavior unchanged).

### Fixed

- `PrWatch` operations are serialized through a per-watch promise queue: concurrent `manualFlush` calls could interleave their fetches and restore a stale snapshot/baseline. Ticks now skip while an operation is pending, and manual flushes queue.
- `stop()` during an in-flight poll no longer delivers the late report: `tick` re-checks the stopped flag after its awaited fetch, so nothing is applied or delivered once the tool has reported "Stopped".

## [0.1.6]

### Fixed

- Graceful opencode shutdowns now stop active timers, deliver a factual stop notice to each owning session, and await all delivery attempts before plugin disposal completes. Abrupt process termination remains undetectable.

## [0.1.5]

### Fixed

- Mergeability tracking now compares against the last *definite* state (MERGEABLE/CONFLICTING) instead of the immediately previous poll. A real `MERGEABLE -> UNKNOWN -> CONFLICTING` settle spans two polls; because `0.1.4` suppressed every UNKNOWN-side transition, once the previous snapshot became the transient UNKNOWN the genuine conflict was swallowed and never reported. Carrying the last definite value across UNKNOWN polls keeps base-branch churn quiet while still catching a conflict once it resolves.

## [0.1.4]

### Changed

- Transient `UNKNOWN` mergeability churn from base-branch merges (`MERGEABLE -> UNKNOWN -> MERGEABLE`) no longer counts as activity; only settled transitions between definite mergeability states are report-worthy.

## [0.1.3]

### Added

- `announceOnStart` config option (default `true`): on start, a monitor delivers a full status report immediately so the session sees its starting point and can address anything already outstanding on the PR (including comments added during a delayed startup, which periodic polling would otherwise treat as pre-existing and never report). Set `false` to disable.

## [0.1.2]

### Added

- Reports render the PR as a clickable Markdown link (`[owner/repo#n](url)`); all `[PR Monitor]` messages are Markdown.
- Merged/closed PR reports end with a `Monitor stopped: PR merged|closed` line, so a self-close is explicit.

### Changed

- Every stop reason now uses one consistent `Monitor stopped: <reason>` phrasing (terminal merge/close, PR not found, repeated poll failures, plugin reload).
- The `flush` action is documented as on-demand: a delivered report already advances the "new since" baseline, so a manual flush after handling a report is not needed.

## [0.1.1]

### Fixed

- Report deliveries reuse the session's last user-selected model (captured via the `chat.message` hook) instead of letting the server re-resolve the model at delivery time, which on a long-lived watch could drift onto a model that had since been removed.

## [0.1.0]

### Added

- Initial release: a background GitHub PR monitor that delivers factual `[PR Monitor]` reports into the owning opencode session.
