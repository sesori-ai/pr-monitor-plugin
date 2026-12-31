# Configuration

[← README](../README.md)

You do not need a config file. The defaults work out of the box. When you want to change something, put personal
preferences in a global file and repository-specific settings in a project file.

## Where config lives

**Global** settings apply to every host and every repository:

```text
~/.config/pr-monitor/config.json
```

If `XDG_CONFIG_HOME` is set to an absolute path, the file is `$XDG_CONFIG_HOME/pr-monitor/config.json` instead. A
relative `XDG_CONFIG_HOME` is ignored.

**Project** settings live in the repository. Each host checks a few paths and uses the first one that parses:

| Host | Project files, in order |
|---|---|
| OpenCode | `.pr-monitor.json`, then `.opencode/pr-monitor.json` |
| Claude Code | `.pr-monitor.json`, then `.claude/pr-monitor.json`, then `.opencode/pr-monitor.json` |
| Codex | `.pr-monitor.json`, then `.codex/pr-monitor.json`, then `.opencode/pr-monitor.json` |
| Pi | `.pr-monitor.json`, then `.pi/pr-monitor.json`, then `.opencode/pr-monitor.json` |
| OMP | `.pr-monitor.json`, then `.omp/pr-monitor.json`, then `.opencode/pr-monitor.json` |
| Hermes | `.pr-monitor.json`, then `.hermes/pr-monitor.json`, then `.opencode/pr-monitor.json` |

Pi and OMP only read project files once you have trusted the project. Global config is always read.

### How settings combine

Later layers override earlier ones:

1. built-in defaults;
2. the global file;
3. the first project file that parses;
4. the `SESORI_PR_MONITOR_AUTO_MERGE` environment variable, which affects `autoMerge` only; and
5. the `autoMerge` argument of a `start` or `set_auto_merge` call, which affects only that monitor.

A project file only replaces the keys it sets. Unknown keys are ignored. An invalid value keeps the value from the
layer below. A file that is not valid JSON is logged and skipped, and the next candidate is tried.

Settings are read each time a monitor starts or a standalone ready action runs. A monitor that is already running
keeps the settings it started with; only `set_auto_merge` can change its auto-merge choice.

> A project file can turn on auto-merge. In a repository you do not trust, check its config before starting a
> monitor with a GitHub account that is allowed to merge.

## All settings

Every key with its default value:

```json
{
  "debounceMinutes": 2,
  "maxCiWaitMinutes": 30,
  "pollIntervalSeconds": 60,
  "ignoreCommentTag": "<!-- pr-monitor:reply -->",
  "announceOnStart": true,
  "flushOnCiFailure": true,
  "idleReminderMinutes": 25,
  "desktopNotifications": false,
  "readyLabel": "agent-ready",
  "autoMerge": false,
  "requiredReviewers": [],
  "keepAlive": true,
  "keepAliveMaxMinutes": 120
}
```

### Reporting

| Key | Default | What it does |
|---|---:|---|
| `debounceMinutes` | `2` | How long the PR must stay quiet before a batched report goes out. New activity restarts the timer. |
| `maxCiWaitMinutes` | `30` | How long a due report may wait for running CI to finish. |
| `pollIntervalSeconds` | `60` | How often each PR is polled. Clamped between 30 seconds and 24 hours. |
| `announceOnStart` | `true` | Send a full status report as soon as a monitor starts. |
| `flushOnCiFailure` | `true` | Report a newly failing check right away instead of batching it. |
| `idleReminderMinutes` | `25` | Remind the agent about an open PR after this many minutes with no activity and no report. `0` turns it off. |

When `maxCiWaitMinutes` runs out, the report goes out anyway and names the checks still running. A check that newly
fails is reported right away only once per commit. Later failures on the same commit ride along with the normal
report instead of each sending their own.

The idle reminder defaults to 25 minutes because the agent's prompt cache expires after about 30 minutes: waking the
session any later makes its next request much more expensive, and 25 leaves a margin. See
[idle reminders](behavior.md#idle-reminders) for when it fires.

### Feedback and readiness

| Key | Default | What it does |
|---|---:|---|
| `ignoreCommentTag` | `<!-- pr-monitor:reply -->` | The prefix every agent-written GitHub reply must start with. |
| `readyLabel` | `agent-ready` | The label added when the agent's work on a PR is done and removed when it is not. |
| `autoMerge` | `false` | Make one squash-merge attempt after PR Monitor marks the PR ready itself. See [auto-merge](#auto-merge). |
| `requiredReviewers` | `[]` | GitHub logins whose approval to wait for before the ready label and auto-merge. See [required reviewers](#required-reviewers). |

The reply prefix has to be the very first text in a comment from the monitoring account. A comment without it
counts as human feedback. Comments with it do not count as new activity, but they do count as proof that feedback
was answered.

### Required reviewers

```json
{
  "requiredReviewers": ["octocat", "example-reviewer[bot]"]
}
```

While a listed reviewer who was asked to review the PR has not approved it, PR Monitor does not add the ready label
on its own, so auto-merge does not run either. The report says `waiting for octocat approval`.

- **Only reviewers who were asked count.** A listed reviewer who was never asked on a PR does not block it, and
  neither does one whose review request was withdrawn. An app that reviews without being asked is therefore not
  waited for.
- **The approval must be for the latest commit.** A new push needs a new approval. Requesting changes, a dismissed
  approval, or asking the reviewer again keeps the PR waiting. A comment after an approval does not undo it.
- **A comment is not an approval.** An app that only comments keeps the PR waiting until someone removes it from the
  list, asks for `mark_ready`, or lets it approve. GitHub Copilot (`copilot-pull-request-reviewer`) only comments
  unless its approvals are turned on in GitHub.
- **Names.** Upper and lower case do not matter. An app can be written with or without `[bot]`. Teams are not
  supported: list the people instead. A person counts as asked only when asked by name, not through a team.
- **`mark_ready` still wins.** It accepts the PR as it is, and with auto-merge on it merges. Agents are told to leave
  it alone while a listed approval is missing, unless you ask them to go ahead.

A project list replaces the global one; `[]` clears it. The value must be a list, also for a single name.

### Claude Code and Codex only

Only the shared Claude Code and Codex adapter reads these:

| Key | Default | What it does |
|---|---:|---|
| `desktopNotifications` | `false` | Show an OS notification when a report is delivered or queued. Idle reminders never show one. |
| `keepAlive` | `true` | Keep the hook-based delivery loop running until the ready handoff. A ready PR whose auto-merge was rejected or came back unknown is not handed off. |
| `keepAliveMaxMinutes` | `120` | Longest quiet stretch the hook-based loop will wait. |

Claude Code sessions with a messaging socket ignore the keep-alive settings, because pushed reports already start
turns. Codex and socketless Claude Code sessions use them as described in the [host guide](hosts.md).

## Auto-merge

> **Merging cannot be undone.** Turn auto-merge on only in your personal config or in a repository you trust, using
> a GitHub account that is meant to merge that repository's pull requests.

Turn it on in the global or a project file:

```json
{
  "autoMerge": true
}
```

Or with an environment variable, which wins over both files:

- `true` or `1` turns it on;
- `false`, `0`, or an empty value turns it off; and
- anything else turns it off and logs a warning.

```sh
# Hosts started from a shell
export SESORI_PR_MONITOR_AUTO_MERGE=true

# macOS GUI apps, for this login session; restart the app afterwards
launchctl setenv SESORI_PR_MONITOR_AUTO_MERGE true
```

You can also ask the agent to turn auto-merge on or off for one PR, for example "watch this PR with auto-merge
off". The agent passes `autoMerge: true` or `autoMerge: false` when it starts the monitor, and that choice wins over
the files and the environment variable for that monitor only. For a monitor that is already running, ask "turn on
auto-merge for this PR": the agent calls `set_auto_merge` with `autoMerge: true` or `false`. Claude Code also has
`/pr-monitor:auto-merge on|off`. Agents are told to change it only when you ask.

With auto-merge on, ready means merge. The agent is told that marking the PR ready is your merge approval, so it
calls `mark_ready` once nothing is left to do instead of waiting for a human review. The exception is a
[required reviewer](#required-reviewers) it is still waiting for.

### When it merges

PR Monitor merges only after a readiness change it made itself:

- automatic readiness from a running monitor; or
- a successful `mark_ready`, with or without a running monitor.

Seeing a ready label that someone else added never triggers a merge. Neither does a label change that failed or
whose result is unclear.

### How it stays safe

- **Fresh look at startup.** Starting a monitor with auto-merge on, or turning it on with `set_auto_merge`, removes
  any ready label that is already there. The agent has to assess the PR again before `mark_ready` can lead to a
  merge.
- **Same commit or no merge.** A standalone `mark_ready` notes the head commit before adding the label and checks
  it again afterwards. If the commit changed or cannot be verified, the merge is cancelled and PR Monitor tries to
  take the label off again. If that cleanup fails, the result says so and the label stays until you remove it.
- **One exact merge.** The request is pinned to the accepted commit, always squashes, uses the PR title as the
  commit title, and sends an empty commit body.
- **No blind retries.** If GitHub's answer is lost, times out, is malformed, or is a server error, PR Monitor asks
  GitHub once whether the PR merged at that commit. If it did, that is success. If not, the outcome stays unknown
  and nothing is retried.
- **Clear rejections stay clear.** A GitHub 4xx rejection is reported with its reason. A 409 means the accepted
  commit is no longer valid.
- **No retry while nothing changed.** A rejected or unknown merge keeps the ready label and is not retried until
  readiness changes again or someone calls `mark_ready`.
- **A marker on success.** A confirmed merge gets a blue `automatically-merged` label, created on the fly if needed.
  If adding the label fails, that is reported as a warning. The merge itself is already done.

See [how the monitor decides](behavior.md) for readiness and feedback rules.
