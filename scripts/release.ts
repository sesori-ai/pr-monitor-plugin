// Steps of .github/workflows/release.yml: `node scripts/release.ts check|publish|tag|github-release`.
// Each step skips what an earlier, interrupted run already did. Node builtins only, because the job
// that may publish to npm installs no dependencies.

import { execFileSync, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"

export function assertReleasable({ ref, input, version }: { ref: string; input: string; version: string }): void {
  if (ref !== "refs/heads/main") throw new Error(`releases run from main only, not ${ref}`)
  if (input !== version) throw new Error(`asked to release ${input}, but the repository is at ${version}`)
}

/** The CHANGELOG text under `## [version]`, up to the next version heading. */
export function releaseNotes({ changelog, version }: { changelog: string; version: string }): string {
  const section = changelog.split(/^## /m).find((part) => part.startsWith(`[${version}]`))
  const notes = section?.slice(section.indexOf("\n")).trim()
  if (!notes) throw new Error(`CHANGELOG.md has no text under [${version}]`)
  return notes
}

/** False when npm already has exactly this tarball; `published` is undefined when npm lacks the version. */
export function needsPublish({
  name,
  packed,
  published,
}: {
  name: string
  packed: string
  published: string | undefined
}): boolean {
  if (published === undefined) return true
  if (published !== packed) throw new Error(`${name} is already on npm with different content; release a new version`)
  return false
}

/** False when the tag already points at `commit`. `remote` is `git ls-remote` output for the tag and its `^{}`. */
export function needsTag({ remote, tag, commit }: { remote: string; tag: string; commit: string }): boolean {
  const refs = new Map(
    remote
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [sha = "", ref = ""] = line.split("\t")
        return [ref, sha]
      }),
  )
  // An annotated tag's own sha is the tag object; `^{}` is the commit behind it.
  const tagged = refs.get(`refs/tags/${tag}^{}`) ?? refs.get(`refs/tags/${tag}`)
  if (tagged === undefined) return true
  if (tagged !== commit) throw new Error(`${tag} already points at ${tagged}, not at ${commit}`)
  return false
}

function env(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

function readRemoteTag(tag: string): string {
  return execFileSync("git", ["ls-remote", "origin", `refs/tags/${tag}`, `refs/tags/${tag}^{}`], { encoding: "utf8" })
}

async function publishedIntegrity({ name, version }: { name: string; version: string }): Promise<string | undefined> {
  const response = await fetch(`https://registry.npmjs.org/${name.replace("/", "%2f")}/${version}`)
  if (response.status === 404) return undefined
  if (!response.ok) throw new Error(`npm registry answered ${response.status} for ${name}@${version}`)
  const manifest = (await response.json()) as { dist?: { integrity?: string } }
  if (!manifest.dist?.integrity) throw new Error(`npm registry has no integrity for ${name}@${version}`)
  return manifest.dist.integrity
}

async function publish(version: string): Promise<void> {
  const packages = await Promise.all(
    ["pr-monitor-opencode", "pr-monitor-pi"].map(async (id) => {
      const name = `@sesori/${id}`
      const tarball = `./packages/sesori-${id}-${version}.tgz`
      const packed = `sha512-${createHash("sha512").update(readFileSync(tarball)).digest("base64")}`
      const published = await publishedIntegrity({ name, version })
      return { name, tarball, missing: needsPublish({ name, packed, published }) }
    }),
  )
  for (const { name, tarball, missing } of packages) {
    if (missing) execFileSync("npm", ["publish", tarball, "--access", "public"], { stdio: "inherit" })
    console.log(`${name}@${version} ${missing ? "published" : "was already on npm; skipped"}`)
  }
}

function pushTag({ tag, commit }: { tag: string; commit: string }): void {
  if (!needsTag({ remote: readRemoteTag(tag), tag, commit })) {
    console.log(`${tag} already points at ${commit}; skipped`)
    return
  }
  const bot = [
    "-c",
    "user.name=github-actions[bot]",
    "-c",
    "user.email=41898282+github-actions[bot]@users.noreply.github.com",
  ]
  execFileSync("git", [...bot, "tag", "-a", tag, "-m", tag, commit], { stdio: "inherit" })
  execFileSync("git", ["push", "origin", `refs/tags/${tag}`], { stdio: "inherit" })
}

function createGithubRelease({ tag, notes }: { tag: string; notes: string }): void {
  if (spawnSync("gh", ["release", "view", tag]).status === 0) {
    console.log(`GitHub release ${tag} already exists; skipped`)
    return
  }
  execFileSync("gh", ["release", "create", tag, "--verify-tag", "--title", tag, "--notes-file", "-"], {
    input: notes,
    stdio: ["pipe", "inherit", "inherit"],
  })
}

async function main(): Promise<void> {
  const root = new URL("../", import.meta.url)
  const { version } = JSON.parse(readFileSync(new URL("opencode/package.json", root), "utf8")) as { version: string }
  const tag = `v${version}`
  const commit = env("GITHUB_SHA")
  // Every step repeats these, so none of them can run for another branch or version.
  assertReleasable({ ref: env("GITHUB_REF"), input: env("RELEASE_VERSION"), version })
  const notes = releaseNotes({ changelog: readFileSync(new URL("CHANGELOG.md", root), "utf8"), version })

  const step = process.argv[2]
  switch (step) {
    case "check":
      needsTag({ remote: readRemoteTag(tag), tag, commit })
      console.log(`${tag} can be released from ${commit}`)
      return
    case "publish":
      return publish(version)
    case "tag":
      return pushTag({ tag, commit })
    case "github-release":
      return createGithubRelease({ tag, notes })
    default:
      throw new Error(`unknown release step: ${step}`)
  }
}

if (import.meta.main) await main()
