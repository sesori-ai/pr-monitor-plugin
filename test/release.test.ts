import assert from "node:assert/strict"
import test from "node:test"

import { assertReleasable, needsPublish, needsTag, releaseNotes } from "../scripts/release"

const changelog = `# Changelog

## [Unreleased]

## [1.10.0]

### Added

- New thing.

## [1.1.0]

- Old thing.
`

test("a release runs only from main and only for the version in the repository", () => {
  assertReleasable({ ref: "refs/heads/main", input: "1.1.0", version: "1.1.0" })
  assert.throws(() => assertReleasable({ ref: "refs/heads/other", input: "1.1.0", version: "1.1.0" }), /main only/)
  assert.throws(() => assertReleasable({ ref: "refs/tags/main", input: "1.1.0", version: "1.1.0" }), /main only/)
  assert.throws(() => assertReleasable({ ref: "refs/heads/main", input: "1.2.0", version: "1.1.0" }), /is at 1\.1\.0/)
})

test("release notes are exactly the version's changelog section", () => {
  assert.equal(releaseNotes({ changelog, version: "1.10.0" }), "### Added\n\n- New thing.")
  assert.equal(releaseNotes({ changelog, version: "1.1.0" }), "- Old thing.")
  assert.throws(() => releaseNotes({ changelog, version: "1.2.0" }), /no text under \[1\.2\.0\]/)
  assert.throws(() => releaseNotes({ changelog, version: "Unreleased" }), /no text/)
})

test("a published package is skipped, and one with other content stops the release", () => {
  const name = "@sesori/example"
  assert.equal(needsPublish({ name, packed: "sha512-a", published: undefined }), true)
  assert.equal(needsPublish({ name, packed: "sha512-a", published: "sha512-a" }), false)
  assert.throws(() => needsPublish({ name, packed: "sha512-a", published: "sha512-b" }), /different content/)
})

test("an existing tag is skipped on the same commit and stops the release on another", () => {
  const tag = "v1.1.0"
  const annotated = `object\trefs/tags/${tag}\ncommit\trefs/tags/${tag}^{}\n`
  assert.equal(needsTag({ remote: "", tag, commit: "commit" }), true)
  assert.equal(needsTag({ remote: annotated, tag, commit: "commit" }), false)
  assert.equal(needsTag({ remote: `commit\trefs/tags/${tag}\n`, tag, commit: "commit" }), false)
  assert.throws(() => needsTag({ remote: annotated, tag, commit: "other" }), /already points at commit/)
})
