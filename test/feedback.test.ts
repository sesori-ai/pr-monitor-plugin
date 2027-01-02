import assert from "node:assert/strict"
import test from "node:test"

import type { MonitorConfig } from "../core/config"
import { type GhRunner, PollError } from "../core/github"
import { MonitorSession } from "../runtime/monitor-session"
import { MonitorAction } from "../runtime/tool"

const PREFIX = "[agent]"

function config(): MonitorConfig {
  return {
    debounceMinutes: 2,
    maxCiWaitMinutes: 30,
    pollIntervalSeconds: 60,
    ignoreCommentTag: PREFIX,
    announceOnStart: false,
    flushOnCiFailure: true,
    readyLabel: "agent-ready",
    autoMerge: false,
    waitForReviewers: [],
    idleReminderMinutes: 0,
  }
}

const bot = { login: "reviewer[bot]", __typename: "Bot" }
const self = { login: "me", __typename: "User" }
const human = { login: "alice", __typename: "User" }

function comment(id: string, author: object, body: string, minute: number) {
  return { id, author, body, createdAt: `2026-10-27T10:${String(minute).padStart(2, "0")}:00Z` }
}

function payload(): string {
  return JSON.stringify({
    data: {
      repository: {
        pullRequest: {
          title: "PR",
          url: "https://github.com/o/r/pull/7",
          state: "OPEN",
          mergeable: "MERGEABLE",
          headRefOid: "head",
          commits: { nodes: [] },
          reviewRequests: { nodes: [] },
          latestReviews: {
            nodes: [{ id: "rev1", author: bot, state: "COMMENTED", submittedAt: "2026-10-27T10:05:00Z", body: "Summary" }],
          },
          reviewThreads: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              {
                id: "PRRT_open",
                isResolved: false,
                path: "a.ts",
                line: 3,
                comments: {
                  nodes: [
                    comment("c1", bot, "<!-- meta -->Old finding", 1),
                    comment("c2", self, `${PREFIX} Addressed`, 2),
                    comment("c3", bot, "<!-- meta -->New finding", 3),
                  ],
                },
              },
              {
                id: "PRRT_tie",
                isResolved: false,
                comments: { nodes: [comment("t1", human, "Same second", 6), comment("t2", self, `${PREFIX} Done`, 6)] },
              },
              {
                id: "PRRT_done",
                isResolved: true,
                path: "b.ts",
                comments: { nodes: [comment("c4", human, "Rename this", 1), comment("c5", self, `${PREFIX} Done`, 2)] },
              },
            ],
          },
          comments: { totalCount: 1, nodes: [comment("i1", self, "please also fix the docs", 4)] },
          labels: { nodes: [] },
        },
      },
    },
  })
}

function harness({ refuseReply = false } = {}): { runGh: GhRunner; calls: string[][] } {
  const calls: string[][] = []
  const runGh: GhRunner = async (args) => {
    calls.push(args)
    if (args[1] === "user") return "me\n"
    if (args.includes("thread=PRRT_open")) {
      return JSON.stringify({ data: { node: { comments: { nodes: [{ databaseId: 41 }] } } } })
    }
    if (args[1] === "repos/o/r/pulls/7/comments/41/replies") {
      if (refuseReply) throw new PollError("gh: Validation Failed (HTTP 422)", { httpStatus: 422 })
      return "https://x/thread-reply\n"
    }
    if (args[1] === "graphql") return payload()
    if (args[1]?.endsWith("/issues/7/comments")) return "https://x/issue-comment\n"
    throw new Error(`unexpected gh call: ${args.join(" ")}`)
  }
  return { runGh, calls }
}

function session(runGh: GhRunner) {
  return new MonitorSession<MonitorConfig>({ runGh, log: () => {}, loadConfig: async () => config() })
}

test("feedback returns only unanswered comments with bodies", async () => {
  const { runGh, calls } = harness()
  const { text } = await session(runGh).execute({ action: MonitorAction.feedback, pr: "o/r#7" })
  assert.ok(calls.every((args) => !args.some((arg) => arg.includes("mutation"))), "feedback must stay read-only")

  assert.match(text, /awaiting a reply \(3 channels\)/)
  assert.match(text, /> Same second/)
  assert.match(text, /Thread `PRRT_open` on a\.ts:3 \(unresolved, bot-only\)/)
  assert.match(text, /> New finding/)
  assert.doesNotMatch(text, /Old finding|meta|PRRT_done|Rename this/)
  // The unprefixed local comment is a human instruction, and the later bot summary still needs an answer.
  assert.match(text, /\*\*me\*\* \(local account, unprefixed: a human instruction/)
  assert.match(text, /> Summary/)
})

test("reply prefixes thread replies once and posts PR comments without a thread", async () => {
  const { runGh, calls } = harness()
  const monitor = session(runGh)

  const body = "**Fixed in abc**\n\n```ts\n  const result = 1\n```"
  const threaded = await monitor.execute({ action: MonitorAction.reply, pr: "o/r#7", thread: "PRRT_open", body })
  assert.equal(threaded.text, "Replied on thread PRRT_open: https://x/thread-reply")
  assert.ok(calls.at(-1)?.includes(`body=${PREFIX}\n\n${body}`))

  for (const separator of [" ", "\n", "\n\n", "\r\n\r\n"]) {
    const comment = await monitor.execute({ action: MonitorAction.reply, pr: "o/r#7", body: `${PREFIX}${separator}${body}` })
    assert.equal(comment.text, "Posted a PR comment on o/r#7: https://x/issue-comment")
    assert.ok(calls.at(-1)?.includes(`body=${PREFIX}\n\n${body}`))
  }

  const indented = "    const result = 1"
  await monitor.execute({ action: MonitorAction.reply, pr: "o/r#7", body: `${PREFIX}${indented}` })
  assert.ok(calls.at(-1)?.includes(`body=${PREFIX}\n\n${indented}`))

  const empty = await monitor.execute({ action: MonitorAction.reply, pr: "o/r#7", body: "  " })
  assert.equal(empty.text, "action 'reply' requires a non-empty body.")
})

test("a thread reply GitHub refuses is reported as not posted, and why", async () => {
  const { runGh } = harness({ refuseReply: true })
  const { text } = await session(runGh).execute({ action: MonitorAction.reply, pr: "o/r#7", thread: "PRRT_open", body: "Done" })
  assert.match(text, /^Cannot reply on o\/r#7: not posted, because GitHub refused the reply .*unsubmitted draft review/)
})
