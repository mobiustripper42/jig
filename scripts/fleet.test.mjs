// fleet.mjs runs drift.mjs over every repo cloned beside jig. It exists so the operator can see
// which repos are behind without opening a session in each, and without anyone keeping a list.
//
// Every fixture here is real git: a bare repo standing in for GitHub, a clone beside a fake jig.
// That is the only way to test the three things this script adds over drift itself — it reads
// `origin/main` rather than the working tree, it fetches first, and it compares against jig's
// `origin/main` rather than whatever branch jig has checked out. A plain directory has none of
// those, so a directory fixture would pass against an implementation that ignored all three.

import { describe, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

const FLEET = join(process.cwd(), 'scripts', 'fleet.mjs')

/**
 * The operator's git config is not the fixture's business. Signing, hooks or a default branch set
 * there would make these tests depend on the machine that runs them.
 */
const ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'fixture',
  GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
  GIT_COMMITTER_NAME: 'fixture',
  GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
}
const git = (cwd, ...args) => execFileSync('git', args, { cwd, env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

const write = (dir, files) => {
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(join(dir, rel, '..'), { recursive: true })
    writeFileSync(join(dir, rel), text)
  }
}
const commit = (dir, files, { push = true } = {}) => {
  write(dir, files)
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'fixture')
  if (push) git(dir, 'push', '-q', 'origin', 'HEAD:main')
}

/**
 * A directory of repos with jig among them, and somewhere else holding their remotes. The remotes
 * live outside the root on purpose: a bare repo inside it would be one more thing to discover.
 */
const bench = ({ enclosed = false } = {}) => {
  let root = mkdtempSync(join(tmpdir(), 'fleet-root-'))
  if (enclosed) {
    // The root sits inside another git repo, as it would under a home directory kept in git.
    git(root, 'init', '-q', '-b', 'main')
    root = join(root, 'code')
    mkdirSync(root)
  }
  return { root, remotes: mkdtempSync(join(tmpdir(), 'fleet-remotes-')) }
}
/**
 * Issue 154: `origin` is stored as a GitHub address, because fleet reads the owner and name from it,
 * and `insteadOf` sends every fetch and push to the local bare repo. Fleet reads the URL as stored in
 * config, so it sees GitHub while git talks to the bare repo.
 */
const repo = (b, name, files, { origin = `https://github.com/o/${name}.git` } = {}) => {
  const bare = join(b.remotes, `${name}.git`)
  git(b.remotes, 'init', '-q', '--bare', '-b', 'main', bare)
  const dir = join(b.root, name)
  git(b.root, 'init', '-q', '-b', 'main', dir)
  git(dir, 'remote', 'add', 'origin', origin)
  git(dir, 'config', `url.${bare}.insteadOf`, origin)
  commit(dir, files)
  return dir
}
/** Another clone of the same remote, for pushing a change the repo beside jig has not fetched. */
const elsewhere = (b, name) => {
  const dir = mkdtempSync(join(tmpdir(), 'fleet-elsewhere-'))
  git(dir, 'clone', '-q', join(b.remotes, `${name}.git`), 'c')
  return join(dir, 'c')
}

const SHEET = 'sheet v1\n'
const SHARED = { 'CLAUDE.md': 'shell v1\n', 'docs/CHEATSHEET.md': SHEET }
const CLASSES = 'file-classes:\n  - "CLAUDE.md": hybrid\n  - "docs/CHEATSHEET.md": logic\n'
const JIG = { ...SHARED, 'jig-version': '6\n', '.claude/file-classes.yaml': CLASSES }
const onJig = (extra = {}) => ({ ...SHARED, '.claude/jig-version': '6\n', ...extra })

/** What GitHub says for a repo set to merge commits only, with delete-on-merge. */
const RIGHT = {
  name: 'r',
  allow_merge_commit: true,
  allow_squash_merge: false,
  allow_rebase_merge: false,
  delete_branch_on_merge: true,
}

/**
 * A fake `gh`, first on PATH, standing in for GitHub. Each call's arguments go to `calls`, one line per
 * call. `gh api repos/<slug>` prints `answers/<slug>.json` when the test set one, and RIGHT otherwise;
 * an `answers/<slug>.fail` makes it exit 1 the way a signed-out or offline `gh` does.
 */
const fakeGh = (answers) => {
  const dir = mkdtempSync(join(tmpdir(), 'fleet-gh-'))
  mkdirSync(join(dir, 'bin'))
  mkdirSync(join(dir, 'answers'))
  writeFileSync(
    join(dir, 'bin', 'gh'),
    `#!/bin/sh
printf '%s\\n' "$*" >> "$FAKE_GH_DIR/calls"
f="$FAKE_GH_DIR/answers/$(printf '%s' "$2" | sed 's#^repos/##; s#/#_#g')"
if [ -f "$f.fail" ]; then echo "gh: HTTP 502: Bad Gateway" >&2; exit 1; fi
if [ -f "$f.json" ]; then cat "$f.json"; else cat "$FAKE_GH_DIR/right.json"; fi
`,
    { mode: 0o755 },
  )
  writeFileSync(join(dir, 'right.json'), JSON.stringify(RIGHT))
  for (const [slug, answer] of Object.entries(answers)) {
    const f = join(dir, 'answers', slug.replace('/', '_'))
    if (answer === 'fail') writeFileSync(`${f}.fail`, '')
    else writeFileSync(`${f}.json`, JSON.stringify(answer))
  }
  return dir
}

/**
 * `answers` maps a slug (`o/alpha`) to what `gh` says for it, or 'fail'. Every repo left out gets
 * RIGHT, so a test about drift reads exactly as it did before fleet read settings.
 */
const fleet = (b, answers = {}) => {
  const gh = fakeGh(answers)
  const r = spawnSync(process.execPath, [FLEET, '--jig', join(b.root, 'jig')], {
    env: { ...ENV, PATH: `${join(gh, 'bin')}${delimiter}${process.env.PATH}`, FAKE_GH_DIR: gh },
    encoding: 'utf8',
  })
  const log = join(gh, 'calls')
  const calls = existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean) : []
  return { out: r.stdout + r.stderr, code: r.status, calls }
}
/** The one summary line for a repo, so an assertion cannot be satisfied by the detail below it. */
const line = (out, name) => out.split('\n').find((l) => new RegExp(`^  ${name}\\s`).test(l)) ?? ''

describe('fleet', { timeout: 30_000 }, () => {
  it('says nothing differs for a repo whose main matches jig', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    const { out, code } = fleet(b)
    expect(line(out, 'alpha')).toMatch(/nothing differs/)
    expect(code).toBe(0)
  })

  it("reads each repo's origin/main, not its working tree", () => {
    // Every sibling is somebody's live session, parked on a branch with edits in it. What has
    // shipped is origin/main, so a stale main with a fixed working tree is still stale, and a
    // clean main with a messy working tree is still clean.
    const b = bench()
    repo(b, 'jig', JIG)
    const alpha = repo(b, 'alpha', onJig({ 'docs/CHEATSHEET.md': 'stale\n' }))
    write(alpha, { 'docs/CHEATSHEET.md': SHEET })
    const beta = repo(b, 'beta', onJig())
    write(beta, { 'docs/CHEATSHEET.md': 'half-finished local edit\n' })
    const { out } = fleet(b)
    expect(line(out, 'alpha')).toMatch(/1 drift/)
    expect(line(out, 'beta')).toMatch(/nothing differs/)
  })

  it("compares against jig's origin/main, not the branch jig has checked out", () => {
    // The first manual run of this idea compared against an unmerged jig branch and reported two
    // repos behind on changes that had not shipped anywhere.
    const b = bench()
    const jig = repo(b, 'jig', JIG)
    git(jig, 'checkout', '-q', '-b', 'task/unmerged')
    commit(jig, { 'docs/CHEATSHEET.md': 'sheet v2, not merged\n' }, { push: false })
    repo(b, 'alpha', onJig())
    expect(line(fleet(b).out, 'alpha')).toMatch(/nothing differs/)
  })

  it('fetches each repo before reading it', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    commit(elsewhere(b, 'alpha'), { 'docs/CHEATSHEET.md': 'pushed from another machine\n' })
    expect(line(fleet(b).out, 'alpha')).toMatch(/1 drift/)
  })

  it('fetches jig before comparing against it', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    commit(elsewhere(b, 'jig'), { 'docs/CHEATSHEET.md': 'sheet v2, merged on GitHub\n' })
    expect(line(fleet(b).out, 'alpha')).toMatch(/1 drift/)
  })

  it('says so when a fetch fails, and reports the last-fetched state anyway', () => {
    // Offline is not a reason to report nothing, and it is not a reason to pretend the answer is
    // current either.
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    renameSync(join(b.remotes, 'alpha.git'), join(b.remotes, 'moved.git'))
    expect(line(fleet(b).out, 'alpha')).toMatch(/nothing differs.*fetch failed/)
  })

  it('lists a repo once however many worktrees it has', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    const alpha = repo(b, 'alpha', onJig())
    git(alpha, 'worktree', 'add', '-q', '-b', 'task/lane', join(b.root, 'alpha-lane'))
    // COUNTS THE LINES, because the worktree is named after the repo that owns it. Without the
    // dedupe it prints as a second `alpha`, not as `alpha-lane`, so asserting the absence of
    // `alpha-lane` passed against the broken code. The mutation pass caught that.
    const { out } = fleet(b)
    expect(out.split('\n').filter((l) => /^ {2}alpha\s/.test(l))).toHaveLength(1)
    expect(out).not.toMatch(/alpha-lane/)
  })

  it('ignores a plain directory, even when something above it is a git repo', () => {
    // Inside an enclosing repo, git answers for every subdirectory, so a folder of notes would
    // report the enclosing repo's refs under its own name. Found by review: dropping the toplevel
    // comparison passed every other test here.
    const b = bench({ enclosed: true })
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    mkdirSync(join(b.root, 'notes'))
    const { out } = fleet(b)
    expect(out).not.toMatch(/notes|^no origin\/main/m)
    expect(line(out, 'alpha')).toMatch(/nothing differs/)
  })

  it('says drift failed rather than calling the repo current', () => {
    // drift exits 0 on findings and non-zero only when it cannot compare at all — here, a jig
    // with no file-class registry. That run has no all-clear line, but it has no findings either.
    const b = bench()
    const { '.claude/file-classes.yaml': _, ...noRegistry } = JIG
    repo(b, 'jig', noRegistry)
    repo(b, 'alpha', onJig())
    const { out, code } = fleet(b)
    expect(line(out, 'alpha')).toMatch(/drift failed/)
    expect(out).toMatch(/no \.claude\/file-classes\.yaml/)
    expect(code).toBe(1)
  })

  it('names the repos that are not on jig, and never lists jig itself', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    repo(b, 'gamma', { 'README.md': 'predates jig\n' })
    const { out } = fleet(b)
    expect(out).toMatch(/^not on jig \(1\): gamma$/m)
    expect(line(out, 'gamma')).toBe('')
    expect(line(out, 'jig')).toBe('')
  })

  it('reports a migration owed even when every file matches', () => {
    // drift prints its all-clear on files alone, so "nothing differs" and "owes a migration" can
    // both appear in one run. Taking the all-clear line as the answer would call this repo current.
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'delta', onJig({ '.claude/jig-version': '5\n' }))
    const { out, code } = fleet(b)
    expect(line(out, 'delta')).toMatch(/jig-version 5 → 6/)
    expect(line(out, 'delta')).not.toMatch(/nothing differs/)
    expect(code).toBe(1)
  })

  it("prints drift's full report under a repo that is behind, and exits 1", () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig({ 'docs/CHEATSHEET.md': 'stale\n' }))
    repo(b, 'beta', onJig())
    const { out, code } = fleet(b)
    expect(out).toMatch(/^── alpha ──$/m)
    expect(out).toMatch(/logic\s+docs\/CHEATSHEET\.md\s+differs/)
    expect(out).toMatch(/^jig at origin\/main [0-9a-f]{7}/m)
    expect(out).not.toMatch(/^── beta ──$/m)
    expect(code).toBe(1)
  })
})

/** What a repo's line says after its name and sha, split on the separator between its parts. */
const parts = (l) => l.replace(/^ {2}\S+\s+[0-9a-f]{7,}\s{2}/, '').split(' · ')
/** The Wording line printed once after the repo lines when any setting is wrong. */
const FOOTER = 'merge settings: change them on GitHub under Settings → General → Pull Requests'

/**
 * Issue 154: stacked pull requests stay clean only with merge commits (DEC-J042), and retargeting a
 * child after its parent merges needs the branch deleted on merge. A repo that allows squash or rebase
 * reads clean on drift and still breaks the stack, so fleet reads the three settings from GitHub.
 */
describe('fleet — merge settings (issue 154)', { timeout: 30_000 }, () => {
  it('AC1: a repo with every setting right reads as today, origin over https', () => {
    const b = bench()
    const jig = repo(b, 'jig', JIG)
    repo(b, 'r', onJig(), { origin: 'https://github.com/o/r.git' })
    const { out, code, calls } = fleet(b)
    expect(calls).toContain('api repos/o/r')
    expect(line(out, 'r')).toMatch(/^ {2}r {2}[0-9a-f]{7,} {2}nothing differs$/)
    const sha = git(jig, 'rev-parse', '--short', 'origin/main')
    expect(out.split('\n')).toContain(
      `fleet — every repo beside jig, origin/main against jig origin/main ${sha}, and its merge settings`,
    )
    expect(out).not.toContain(FOOTER)
    expect(code).toBe(0)
  })

  it('AC1: a repo with every setting right reads as today, origin over ssh', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'r', onJig(), { origin: 'git@github.com:o/r.git' })
    const { out, code, calls } = fleet(b)
    expect(calls).toContain('api repos/o/r')
    expect(line(out, 'r')).toMatch(/^ {2}r {2}[0-9a-f]{7,} {2}nothing differs$/)
    expect(code).toBe(0)
  })

  it('AC2: squash merging on is flagged, and the line shows only that', () => {
    // Drift is clean here, so the settings problem is the whole line: it never says "nothing
    // differs" while the repo fails, and drift's report block has nothing to print.
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    const { out, code } = fleet(b, { 'o/alpha': { ...RIGHT, allow_squash_merge: true } })
    expect(line(out, 'alpha')).toMatch(/^ {2}alpha {2}[0-9a-f]{7,} {2}allow_squash_merge → false$/)
    expect(out).not.toMatch(/^── alpha ──$/m)
    expect(code).toBe(1)
  })

  it('AC2: the merge-settings footer prints once, however many repos are flagged', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    repo(b, 'beta', onJig())
    const squash = { ...RIGHT, allow_squash_merge: true }
    const { out } = fleet(b, { 'o/alpha': squash, 'o/beta': squash })
    expect(out.split('\n').filter((l) => l === FOOTER)).toHaveLength(1)
  })

  it("AC2: a squash flag sits beside drift's count on the repo's one line", () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig({ 'docs/CHEATSHEET.md': 'stale\n' }))
    const { out, code } = fleet(b, { 'o/alpha': { ...RIGHT, allow_squash_merge: true } })
    expect(parts(line(out, 'alpha'))).toEqual(expect.arrayContaining(['1 drift', 'allow_squash_merge → false']))
    expect(out).toMatch(/^── alpha ──$/m)
    expect(code).toBe(1)
  })

  it('AC3: rebase merging on is flagged', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    const { out, code } = fleet(b, { 'o/alpha': { ...RIGHT, allow_rebase_merge: true } })
    expect(parts(line(out, 'alpha'))).toEqual(['allow_rebase_merge → false'])
    expect(code).toBe(1)
  })

  it('AC4: delete-on-merge off is flagged', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    const { out, code } = fleet(b, { 'o/alpha': { ...RIGHT, delete_branch_on_merge: false } })
    expect(parts(line(out, 'alpha'))).toEqual(['delete_branch_on_merge → true'])
    expect(code).toBe(1)
  })

  it("AC5: every wrong setting is named on the repo's one line", () => {
    // No order is asserted: the spec names the parts and their separator, not their sequence.
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    const { out } = fleet(b, {
      'o/alpha': { ...RIGHT, allow_squash_merge: true, allow_rebase_merge: true, delete_branch_on_merge: false },
    })
    expect(out.split('\n').filter((l) => /^ {2}alpha\s/.test(l))).toHaveLength(1)
    expect(parts(line(out, 'alpha')).sort()).toEqual(
      ['allow_rebase_merge → false', 'allow_squash_merge → false', 'delete_branch_on_merge → true'],
    )
  })

  it('AC5: two wrong settings are both named on the line', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    const { out } = fleet(b, { 'o/alpha': { ...RIGHT, allow_squash_merge: true, allow_rebase_merge: true } })
    expect(parts(line(out, 'alpha')).sort()).toEqual(['allow_rebase_merge → false', 'allow_squash_merge → false'])
  })

  it('AC6: says so when gh fails, and the repo does not pass', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    const { out, code } = fleet(b, { 'o/alpha': 'fail' })
    expect(parts(line(out, 'alpha'))).toEqual(['settings not read: gh failed'])
    expect(code).toBe(1)
  })

  it('AC6: says so when origin is not on GitHub, and the repo does not pass', () => {
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig(), { origin: 'https://gitlab.com/o/alpha.git' })
    const { out, code } = fleet(b)
    expect(parts(line(out, 'alpha'))).toEqual(['settings not read: origin is not on GitHub'])
    expect(code).toBe(1)
  })

  it("AC6: says so when gh's answer has no field, and the repo does not pass", () => {
    // GitHub leaves the allow_* fields out when the token cannot administer the repo. A missing
    // field read as "not true" would call a squash-merging repo clean.
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    const { allow_rebase_merge: _, ...noRebase } = RIGHT
    const { out, code } = fleet(b, { 'o/alpha': noRebase })
    expect(parts(line(out, 'alpha'))).toEqual(["settings not read: gh's answer has no allow_rebase_merge"])
    expect(code).toBe(1)
  })

  it('AC7: a repo that is not on jig never gets a settings call', () => {
    // The call for alpha is the control: without it, an empty log would pass for a gh that was
    // never on PATH at all.
    const b = bench()
    repo(b, 'jig', JIG)
    repo(b, 'alpha', onJig())
    repo(b, 'gamma', { 'README.md': 'predates jig\n' })
    const { calls } = fleet(b)
    expect(calls).toContain('api repos/o/alpha')
    expect(calls.filter((c) => /gamma/.test(c))).toEqual([])
  })
})
