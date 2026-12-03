// .claude/skills/kill-this/base.mjs: which branch a task builds on — the newest open task or
// feature pull request, or `main` when none is open (issue 153). The tests live here, not beside
// the script, because a project receives the skill folder and runs the script, never its tests.
//
// Why a script: the cut was prose owned by no skill, and `/kill-this` assumed every pull request's
// base was `main`. Haul's Phase 3 builds on a long-lived `feature/csa-build`, so its task pull
// requests would have targeted `main` and handed `@code-review` every earlier Phase 3 task again.
//
// Each rule is tested at the layer that owns it: `eligible` the prefix rule, `pickBase` newest-wins
// and the skip-yourself-and-your-children rule, `containedBase` only that it narrows through
// `isParent`. The CLI is tested for what only it does: asking `gh`, passing the checked-out branch
// under `--contained` and nothing otherwise, the merge-base test against a freshly fetched head,
// and refusing to guess when `gh` or a fetch fails. Every `--contained` fixture is real git — a bare
// repo standing in for GitHub — because a directory has no merge-base and nothing to fetch.

import { describe, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { containedBase, eligible, pickBase } from '../.claude/skills/kill-this/base.mjs'

const BASE = join(process.cwd(), '.claude', 'skills', 'kill-this', 'base.mjs')

/** The operator's git config is not the fixture's business — see fleet.test.mjs. */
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
const commit = (dir, files) => {
  write(dir, files)
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'fixture')
}

/**
 * A checkout on `main` whose `origin` is a bare repo holding the same `main`. The bare repo lives
 * in a directory of its own, so `elsewhere` can clone it for a push the checkout has not fetched.
 */
const bench = () => {
  const remotes = mkdtempSync(join(tmpdir(), 'base-remotes-'))
  const bare = join(remotes, 'origin.git')
  git(remotes, 'init', '-q', '--bare', '-b', 'main', bare)
  const dir = mkdtempSync(join(tmpdir(), 'base-checkout-'))
  git(dir, 'init', '-q', '-b', 'main')
  git(dir, 'remote', 'add', 'origin', bare)
  commit(dir, { 'README.md': 'main\n' })
  git(dir, 'push', '-q', 'origin', 'HEAD:main')
  git(dir, 'fetch', '-q', 'origin')
  return { dir, bare }
}
/** Cut `name` from `from`, give it a commit of its own, and push it to `origin`. Leaves it checked out. */
const pushBranch = (b, name, from) => {
  git(b.dir, 'checkout', '-q', '-b', name, from)
  commit(b.dir, { [`${name.replace(/\//g, '-')}.txt`]: `${name}\n` })
  git(b.dir, 'push', '-q', 'origin', name)
}
/** Cut `name` from `from` with a commit, and do not push it: the task being shipped, before its push. */
const localBranch = (b, name, from) => {
  git(b.dir, 'checkout', '-q', '-b', name, from)
  commit(b.dir, { [`${name.replace(/\//g, '-')}.txt`]: `${name}\n` })
}
/** Another clone of the same remote, for a push the checkout has not fetched. */
const elsewhere = (b) => {
  const dir = join(mkdtempSync(join(tmpdir(), 'base-elsewhere-')), 'c')
  git(tmpdir(), 'clone', '-q', b.bare, dir)
  return dir
}

/** One open pull request as `gh pr list --json number,headRefName,baseRefName,isDraft` gives it. */
const pr = (number, headRefName, baseRefName = 'main', isDraft = false) => ({ number, headRefName, baseRefName, isDraft })

/**
 * A stand-in for `gh`, named by `JIG_GH`. It answers every call with `prs` as JSON, the shape of
 * the one call the script makes, or, given `fail`, writes that to stderr and exits 1 the way an
 * unauthenticated `gh` does.
 */
const fakeGh = ({ prs = [], fail = null } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'base-gh-'))
  const script = fail
    ? `#!/bin/sh\necho ${JSON.stringify(fail)} >&2\nexit 1\n`
    : `#!/bin/sh\ncat <<'JSON'\n${JSON.stringify(prs)}\nJSON\n`
  const file = join(dir, 'gh')
  writeFileSync(file, script, { mode: 0o755 })
  return file
}

/** `cwd` defaults to a directory that is no git repo: the plain run reads no checkout. */
const run = ({ gh, cwd = mkdtempSync(join(tmpdir(), 'base-cwd-')), args = [] }) => {
  const r = spawnSync(process.execPath, [BASE, ...args], { cwd, env: { ...ENV, JIG_GH: gh }, encoding: 'utf8' })
  return { stdout: r.stdout, stderr: r.stderr, code: r.status }
}
/** The one branch name a successful run prints. */
const printed = (r) => r.stdout.trimEnd()

describe('eligible', () => {
  it('AC2: a task/* head is eligible', () => {
    expect(eligible('task/153-base-from-newest-pr')).toBe(true)
  })

  it('AC2: a feature/* head is eligible', () => {
    expect(eligible('feature/csa-build')).toBe(true)
  })

  it('AC2: a claude/* head is eligible', () => {
    expect(eligible('claude/fix-the-thing')).toBe(true)
  })

  it('AC2: a jig-sync/* head is never eligible', () => {
    // A sync pull request left open would otherwise become every task's base.
    expect(eligible('jig-sync/2026-11-29')).toBe(false)
  })

  it('AC2: a bare task, with nothing after a slash, is not eligible', () => {
    expect(eligible('task')).toBe(false)
  })

  it('AC2: a head that only contains task/ further in is not eligible', () => {
    expect(eligible('x/task/1')).toBe(false)
  })

  it('AC2: a head that only starts with the letters of a prefix is not eligible', () => {
    expect(eligible('tasks/1')).toBe(false)
  })

  it('AC2: main is not eligible', () => {
    expect(eligible('main')).toBe(false)
  })
})

describe('pickBase', () => {
  it('AC1: with no open pull request the base is main', () => {
    expect(pickBase([], '')).toBe('main')
  })

  it('AC1: with no eligible head among the open pull requests the base is main', () => {
    expect(pickBase([pr(7, 'jig-sync/2026-11-29')], '')).toBe('main')
  })

  it('AC2: the highest-numbered eligible pull request wins, whatever order gh lists them in', () => {
    expect(pickBase([pr(3, 'task/3-a'), pr(9, 'feature/big'), pr(5, 'claude/c')], '')).toBe('feature/big')
  })

  it('AC2: a newer pull request with an ineligible head is passed over for an older eligible one', () => {
    expect(pickBase([pr(3, 'task/3-a'), pr(10, 'jig-sync/2026-11-29')], '')).toBe('task/3-a')
  })

  it('AC3: the current branch is never its own base', () => {
    expect(pickBase([pr(5, 'task/5-b', 'task/4-a'), pr(4, 'task/4-a')], 'task/5-b')).toBe('task/4-a')
  })

  it('AC3: a pull request based on the current branch is skipped', () => {
    const prs = [pr(6, 'task/6-c', 'task/5-b'), pr(4, 'task/4-a'), pr(5, 'task/5-b', 'task/4-a')]
    expect(pickBase(prs, 'task/5-b')).toBe('task/4-a')
  })

  it('AC3: a pull request whose base chain leads to the current branch through another is skipped', () => {
    const prs = [pr(7, 'task/7-d', 'task/6-c'), pr(4, 'task/4-a'), pr(6, 'task/6-c', 'task/5-b'), pr(5, 'task/5-b', 'task/4-a')]
    expect(pickBase(prs, 'task/5-b')).toBe('task/4-a')
  })

  it('AC3: a pull request stacked on some other branch is not skipped', () => {
    const prs = [pr(4, 'task/4-a'), pr(5, 'task/5-b'), pr(6, 'task/6-c', 'task/4-a')]
    expect(pickBase(prs, 'task/5-b')).toBe('task/6-c')
  })

  it("AC3: with current '' nothing is skipped", () => {
    expect(pickBase([pr(4, 'task/4-a'), pr(5, 'task/5-b', 'task/4-a')], '')).toBe('task/5-b')
  })
})

describe('containedBase', () => {
  it('AC4: the newest pull request isParent accepts wins over a newer one it rejects', () => {
    const prs = [pr(4, 'task/4-a'), pr(7, 'task/7-d')]
    expect(containedBase(prs, 'task/8-e', (head) => head === 'task/4-a')).toBe('task/4-a')
  })

  it('AC4: when isParent accepts none, the base is main', () => {
    expect(containedBase([pr(4, 'task/4-a'), pr(7, 'task/7-d')], 'task/8-e', () => false)).toBe('main')
  })
})

describe('base.mjs', { timeout: 30_000 }, () => {
  it('AC1: with no open pull request it prints main and exits 0', () => {
    const r = run({ gh: fakeGh({ prs: [] }) })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('main')
  })

  it('AC2: it prints the newest eligible head, a draft included, past a newer ineligible one', () => {
    const gh = fakeGh({ prs: [pr(11, 'task/11-a'), pr(12, 'feature/big', 'main', true), pr(13, 'jig-sync/2026-11-29')] })
    const r = run({ gh })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('feature/big')
  })

  it('AC3: the plain run ignores the checked-out branch, even when it is the newest head', () => {
    // The operator reviewing an older pull request mid-walk must not change the answer.
    const b = bench()
    pushBranch(b, 'task/4-a', 'main')
    pushBranch(b, 'task/5-b', 'task/4-a')
    const r = run({ gh: fakeGh({ prs: [pr(4, 'task/4-a'), pr(5, 'task/5-b', 'task/4-a')] }), cwd: b.dir })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('task/5-b')
  })

  it('AC3: --contained on a parent re-run skips its own pull request and the child stacked on it', () => {
    // The child's merge-base with the parent passes AC4's test; only its base chain rules it out.
    const b = bench()
    pushBranch(b, 'task/4-a', 'main')
    pushBranch(b, 'task/5-b', 'task/4-a')
    pushBranch(b, 'task/6-c', 'task/5-b')
    git(b.dir, 'checkout', '-q', 'task/5-b')
    const gh = fakeGh({ prs: [pr(6, 'task/6-c', 'task/5-b'), pr(4, 'task/4-a'), pr(5, 'task/5-b', 'task/4-a')] })
    const r = run({ gh, cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('task/4-a')
  })

  it('AC4: --contained prints main when the only open pull request is not one this branch was cut from', () => {
    const b = bench()
    pushBranch(b, 'task/4-a', 'main')
    localBranch(b, 'task/6-c', 'main')
    const r = run({ gh: fakeGh({ prs: [pr(4, 'task/4-a')] }), cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('main')
  })

  it('AC4: --contained prints the pull request this branch was cut from, past a newer unrelated one', () => {
    const b = bench()
    pushBranch(b, 'task/4-a', 'main')
    pushBranch(b, 'task/7-d', 'main')
    localBranch(b, 'task/8-e', 'task/4-a')
    const r = run({ gh: fakeGh({ prs: [pr(4, 'task/4-a'), pr(7, 'task/7-d')] }), cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('task/4-a')
  })

  it('AC4: a parent that received a review fix after the cut still qualifies', () => {
    // The parent's tip is no longer an ancestor of HEAD; their merge-base still is not on main.
    const b = bench()
    pushBranch(b, 'task/4-a', 'main')
    localBranch(b, 'task/5-b', 'task/4-a')
    const other = elsewhere(b)
    git(other, 'checkout', '-q', 'task/4-a')
    commit(other, { 'review-fix.txt': 'fix\n' })
    git(other, 'push', '-q', 'origin', 'task/4-a')
    const r = run({ gh: fakeGh({ prs: [pr(4, 'task/4-a')] }), cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('task/4-a')
  })

  it('AC4: a parent this checkout holds no ref for is fetched and qualifies', () => {
    // A stale or missing local ref must not hide a parent.
    const b = bench()
    pushBranch(b, 'task/4-a', 'main')
    localBranch(b, 'task/5-b', 'task/4-a')
    git(b.dir, 'branch', '-q', '-D', 'task/4-a')
    git(b.dir, 'update-ref', '-d', 'refs/remotes/origin/task/4-a')
    const r = run({ gh: fakeGh({ prs: [pr(4, 'task/4-a')] }), cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('task/4-a')
  })

  it("AC4: a candidate head that can't be fetched ends the run with git's error and the head, exit 1", () => {
    // Skipping it would fall back to an older parent, or to main, with no sign anything was missed.
    const b = bench()
    pushBranch(b, 'task/4-a', 'main')
    localBranch(b, 'task/5-b', 'task/4-a')
    const gh = fakeGh({ prs: [pr(4, 'task/4-a'), pr(9, 'task/9-gone')] })
    const r = run({ gh, cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(1)
    expect(r.stdout).toBe('')
    expect(r.stderr).toContain('task/9-gone')
    expect(r.stderr).toContain("couldn't find remote ref")
  })

  it('AC4: --contained does not fetch a head that is not eligible', () => {
    // The jig-sync head is on no remote; fetching it would end the run.
    const b = bench()
    localBranch(b, 'task/6-c', 'main')
    const r = run({ gh: fakeGh({ prs: [pr(8, 'jig-sync/2026-11-29')] }), cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('main')
  })

  it('AC4: --contained does not fetch the current branch', () => {
    // The current branch is not pushed yet; fetching it would end the run.
    const b = bench()
    localBranch(b, 'task/6-c', 'main')
    const r = run({ gh: fakeGh({ prs: [pr(6, 'task/6-c')] }), cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('main')
  })

  it("AC4: --contained when origin/main can't be resolved prints nothing, exits 1 and passes git's error to stderr", () => {
    // Only "not an ancestor" means "not on main"; any other git failure is a reason, not an answer.
    const b = bench()
    pushBranch(b, 'task/4-a', 'main')
    localBranch(b, 'task/5-b', 'task/4-a')
    git(b.bare, 'update-ref', '-d', 'refs/heads/main')
    git(b.dir, 'update-ref', '-d', 'refs/remotes/origin/main')
    const r = run({ gh: fakeGh({ prs: [pr(4, 'task/4-a')] }), cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(1)
    expect(r.stdout).toBe('')
    expect(r.stderr).toContain('fatal:')
    expect(r.stderr).toContain('main')
  })

  it('AC4: --contained does not choose a parent merged into main on origin after this checkout last fetched', () => {
    // A stale origin/main would make the merged parent look unmerged; the script fetches main itself.
    const b = bench()
    pushBranch(b, 'task/4-a', 'main')
    localBranch(b, 'task/5-b', 'task/4-a')
    const other = elsewhere(b)
    git(other, 'merge', '-q', '--no-ff', '-m', 'merge task/4-a', 'origin/task/4-a')
    git(other, 'push', '-q', 'origin', 'main')
    const r = run({ gh: fakeGh({ prs: [pr(4, 'task/4-a')] }), cwd: b.dir, args: ['--contained'] })
    expect(r.code).toBe(0)
    expect(printed(r)).toBe('main')
  })

  it("AC5: when gh fails it passes gh's error to stderr, prints nothing on stdout and exits 1", () => {
    const fail = 'HTTP 401: Bad credentials (https://api.github.com/graphql)'
    const r = run({ gh: fakeGh({ fail }) })
    expect(r.code).toBe(1)
    expect(r.stdout).toBe('')
    expect(r.stderr).toContain(fail)
  })
})
