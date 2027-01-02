---
name: monitor-pr
description: >-
  Drive a GitHub PR to ready (handed to a human reviewer, or a merge attempt
  when auto-merge is enabled) without supervision. Start pr_monitor immediately after opening a PR and act
  on every automatic report;
  the monitor owns polling and readiness labels, so never create sleeps,
  scheduled checks, or polling loops. Address new feedback on every changed
  thread, failing CI, and conflicts. Use after raising a PR, when asked to watch
  one, and whenever a "[PR Monitor]" message appears.
---

# monitor-pr

Own a PR from creation through handoff or opt-in auto-merge. The monitor polls GitHub, delivers
reports, and automatically adds or withdraws the configured ready label
(default `agent-ready`). The label means the agent's work is done. Without
auto-merge a human reviews next; with auto-merge the monitor attempts a squash
merge, and the PR counts as merged only after `Auto-merge succeeded`. The agent
owns the substantive judgment: inspect every new comment, fix what is valid,
and use `mark_ready` when new activity is non-actionable and deliberately needs
no GitHub reply.

## 1. Start monitoring immediately

This workflow must stay with a root conversation that exposes `pr_monitor`. If
this skill is loaded in a delegated child where that tool is unavailable,
return the explicit PR target and monitoring request to the parent/root agent.
Never substitute a sleep, scheduled check, or polling loop in the child.

Right after raising a PR:

```
pr_monitor(action: "start", pr: "owner/repo#123")
```

- Always pass an explicit PR; never infer it from the working directory.
- Auto-merge follows configuration by default. When the user explicitly asks to
  enable or disable auto-merge for a PR, pass `autoMerge: true` or
  `autoMerge: false` with `start`; that request overrides config and the
  environment for this monitor. When restarting a missing watch, pass the same
  explicit value again; if you no longer know it, ask the user before starting.
  Never set it without such a request. To change it on a running monitor,
  call `pr_monitor(action: "set_auto_merge", pr: "owner/repo#123", autoMerge: true)`
  (or `false`). Turning it on for a PR that already carries the ready label
  removes the label; reassess and call `mark_ready` once it is ready.
- With auto-merge enabled, the user has chosen to merge without waiting for
  human review. `mark_ready` is the merge approval, so call it once checks and
  automated reviews have settled, CI is green, the PR is mergeable, and nothing
  actionable remains (after a rejected or unknown merge result, see section 2).
  Never hold it back to keep the PR from merging before
  a human looks at it; that defeats the setting.
  The exception is a listed reviewer the report is waiting for (section 3).
- Start one monitor per PR. In a fresh session, use `status` once and restart a
  missing watch.
- The start result states the configured agent-reply prefix. Every GitHub reply
  authored by the agent **must begin with that exact prefix** (default
  `<!-- pr-monitor:reply -->`). A comment from the local GitHub account without
  the prefix is human feedback, not an agent reply.

## Assess the initial report, including after a restart

If the start result or report says readiness is disabled (`readyLabel: false`),
continue handling feedback and CI, but do not call `mark_ready`, `unmark_ready`,
or enable auto-merge. The readiness instructions below only apply when enabled.

Startup normally observes the existing label without automatically adding it.
When the report says auto-merge is enabled, startup instead removes
a pre-existing ready label as a safety reset. The start result and, when startup
announcements are enabled, initial report identify that reset. Treat the initial
PR state as actionable, reassess the current head, and call `mark_ready` again
only if it is ready; that fresh mark makes one squash-merge attempt. Restarting
the harness kills its monitors, so assess readiness immediately after starting
another one. Do not wait for a new commit, comment, or CI transition to make an
already settled PR eligible for handoff.

Inspect the current head's checks, expected automated review activity, and the
full existing feedback. Use the PR creation and latest-push history as context:

- **Just created or recently pushed:** no checks, reviews, or issues may mean
  results have not arrived yet. Do not call `mark_ready` from that absence.
  Keep monitoring for the expected checks and automated reviews to settle.
- **Already settled, including after a harness restart:** if checks and
  automated reviews have completed or are not applicable, the PR is mergeable,
  and all feedback is handled or verified non-actionable, call `mark_ready`
  now and confirm success. Feedback predating this monitor still needs that
  judgment; no later event is required.

PR age alone proves nothing: an old PR can have a new head. Assess the current
head and repository workflow, not a fixed age cutoff. Requested human review
can remain pending; this label hands the PR to that reviewer, or, with
auto-merge enabled, triggers one merge attempt. If evidence is
incomplete, keep the monitor active and use its delivered reports rather than
creating sleeps or polling loops.

## 2. Handle every report

Address everything in one batch:

- **CI failing, including a failure while CI is running:** inspect the named
  checks, fix the root cause, test, commit, and push. Never delete or weaken a
  test to make CI green.
- **Mergeable: CONFLICTING:** fetch the actual base and merge it into the PR
  branch. Never rebase or force-push. Resolve conservatively, test, and push.
- **`ACTION REQUIRED` inline feedback:** inspect every thread that received a
  new relevant comment. The unresolved-thread count may be unchanged, and the
  thread may already be resolved. Neither fact means the follow-up was handled.
- **New review summaries or issue comments:** fetch their bodies and assess
  them. Reports intentionally contain authors/counts, not comment bodies.
- **A local-account, unprefixed comment:** treat it as a human instruction even
  though the agent uses the same GitHub account.
- **Auto-merge rejection or unknown outcome:** the ready label remains and the
  monitor does not retry unchanged readiness. A changed head instead cancels
  standalone readiness. Inspect the result, address any blocker, then use
  `mark_ready` only when an explicit new merge attempt is warranted.
- **Idle reminder:** the PR has had no activity and no report for the
  configured delay. Re-check the current head's checks, expected reviews, and
  feedback now; act on what is left, or call `mark_ready` when nothing is.
- **Merged/closed:** monitoring stopped; no further action.

After the fix is pushed, reply on GitHub with the configured prefix. It is the
monitor's authoritative evidence that the latest feedback on that channel was
handled. Threads may remain unresolved intentionally for a human reviewer; a
prefixed final reply is what matters for automatic readiness.

A delivered report already advances its "new since last flush" baseline. Never
call `flush` routinely after handling it.

## 3. Respect the readiness line

Every report states one of:

- `Ready: YES` — the GitHub label is present. Do not remove it
  merely because a thread was resolved, an approval arrived, or another
  readiness-preserving report was delivered.
- `Ready: NO` — keep working until the report's blockers are
  handled, or manually accept the current state when judgment says no action is
  required.

Automatic readiness requires green/no CI, definite mergeability, and a
prefixed local reply after the latest feedback in every threaded or flat
feedback channel. It deliberately ignores unresolved-thread count, stale
`CHANGES_REQUESTED`, other pending reviewers, and draft state.

It also waits while a requested review from a configured `waitForReviewers` login
is pending. While a report says `waiting for <login>'s review`, do not call
`mark_ready` on your own, also with auto-merge enabled: the review is reported
when it arrives. Call it only when the user asks to go ahead without it.

A new commit, relevant comment/review summary, CI regression, or definite
conflict withdraws readiness. Thread resolution alone does not.

## 4. Handle non-actionable bot acknowledgements without a loop

A bot may post an acknowledgement after a fix. That new activity correctly
withdraws readiness, but replying merely to acknowledge the acknowledgement can
create an endless bot loop.

1. Fetch and inspect the comment.
2. If it asks for work, do the work and leave a prefixed reply.
3. If it is non-actionable, **do not reply**. Manually accept the current state:

```
pr_monitor(action: "mark_ready", pr: "owner/repo#123")
```

This also applies to clean review summaries (such as "0 issues found"), review
quota notices, and other no-op feedback. Fetch and inspect the full text first.
They do not qualify for automatic readiness merely because a bot posted them.
When CI is green, the PR is mergeable, and no actionable work remains, use
`mark_ready` yourself; do not wait for another bot reply to clear the gate.

`mark_ready` is an unconditional judgment override. It accepts all activity
currently observed by the watch and adds the label. Only later invalidating
activity withdraws it again. Claim handoff only after the tool confirms success.
When reports say auto-merge is enabled, `mark_ready` also makes one irreversible,
head-fenced squash-merge attempt whose commit uses only the PR title. That merge
is the intended outcome, not a risk to avoid. Never run a duplicate merge
command after an `Auto-merge succeeded` result.

`unmark_ready` removes the label now, but it is not a permanent hold; automatic
readiness may restore it after a later clean assessment.

## 5. Never invent a wait

The monitor owns polling and notifications. Never create sleeps, delayed jobs,
cron, background polling loops, repeated `gh pr checks`, or routine
`status`/`flush` calls. When there is no delivered report to handle, end the
turn and rely on host-native delivery.

## Replying to review feedback

Reports omit comment bodies. Fetch the feedback still awaiting a reply:

```
pr_monitor(action: "feedback", pr: "owner/repo#123")
```

- Assess every comment against the code. Assume a human is right unless you
  have strong evidence otherwise; when you disagree, explain why, and do the
  work if they insist.
- Commit and push fixes **before** replying, so the reply can cite the commit.
- A prefixed reply tells the monitor the channel is handled, so reply only
  once it is: `Addressed` (cite the commit) or `Not addressed` (with the
  reason). If work or a question remains, finish it or ask the user; never post
  an interim prefixed reply. `reply` adds the prefix; omit `thread` to answer
  review summaries and PR comments:

```
pr_monitor(action: "reply", pr: "owner/repo#123", thread: "PRRT_...", body: "Addressed in abc1234: ...")
```

- Resolve a thread only when it is `Addressed` and `feedback` marks it
  bot-only:
  `gh api graphql -f query='mutation{resolveReviewThread(input:{threadId:"PRRT_..."}){thread{isResolved}}}'`.
  Never resolve a thread with a human comment, or one you did not fully address;
  its reviewer owns that decision.

## Avoid the bot-review spiral

Every push can trigger another review wave. A bot edge case earns a code change
only when it is plausible and consequential. Decline contrived findings with a
prefixed reasoned reply. If several rounds cluster on one seam, fix the seam
once or surface the concern rather than accumulating patches.
