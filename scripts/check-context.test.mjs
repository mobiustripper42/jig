// Tests for the context-doc path checker.
//
// The value of this suite is almost entirely in the NEGATIVE cases. A path checker that finds
// nothing looks identical whether it is working or whether its matcher stopped matching — the
// #589 failure. So the cases below pin what it deliberately ignores as hard as what it catches.
//
// EVERYTHING RUNS AGAINST A FIXTURE TREE, not against the repo the suite happens to sit in.
// That is the whole reason this file was rewritten. `check-context.mjs` reads the filesystem
// through the cwd — `ROOTS` is built from `readdirSync('.')` at module load, and `resolves()`
// calls `existsSync` on a relative path — so every assertion below is a claim about the layout
// of whatever repo runs it. The original suite asserted that `src/adapters/twilio-channel.ts`
// and `app/(crew)/crew/shift/[shiftId]` were real, which is true in exactly one repo. It passed
// there and failed 9 ways in seeds, and nobody knew, because seeds had no test runner (issue
// #186) and no other project ran the script tests either. A suite that can only pass in the
// repo it was written in is not portable, and this one ships to every project.
//
// So: build the tree the assertions describe, `chdir` into it, and import the module afterwards
// so its cwd-derived constants are computed against the fixture. The import must come after the
// chdir — `ROOTS` is module-load-time state, which is exactly why this can't be done with a
// plain top-level import.
//
// What this deliberately gives up: the old `check()` case asserted the REAL docs of the host
// repo were clean. That assertion belongs to the gate — running `check-context.mjs` in `verify`
// is what checks a project's actual docs, on every run, against the real tree. A unit suite
// doing it too only bought a second opinion in one repo while making it unrunnable everywhere.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let DOCS, LINE_CITATION, check, checkLineNumbers, checkSections, expandBraces, headings, isClaim, sectionMatches, sectionRefs;
let fixture;
let cwdBefore;

/**
 * The tree the assertions below describe. Shaped like a Next.js + App Router project because
 * that is what the checker's own comments cite as the motivating cases: a route group, a dynamic
 * segment whose brackets are not a character class, and an adapter glob.
 */
const FIXTURE_FILES = [
  "CLAUDE.md",
  ".claude/CLAUDE-context.md",
  // Present, so the optional UI context is read like the other always-loaded docs.
  ".claude/ui-context.md",
  "src/adapters/twilio-channel.ts",
  "src/adapters/sms-channel.ts",
  "app/lib/channel.ts",
  "app/(crew)/crew/shift/[shiftId]/page.tsx",
  "docs/decisions/DEC-143-x.md",
  // Target of the § tests. Its heading set is the point: `Workflow Overrides` is the
  // pre-DEC-S042 shape bushel actually had, and `Permission settings (DEC-042)` is cited
  // without its parenthetical, so both real-corpus shapes are represented.
  "target.md",
  "notes.txt",
  "scripts/check-decisions.mjs",
  "scripts/gen-decisions-index.mjs",
  // A top-level `components/` so the `<placeholder>` case proves the angle-bracket rule rather
  // than passing for the uninteresting reason that `components` is not a root here.
  "components/.keep",
  // Roots for the gitignored-citation cases (issue #75), shaped after the two real ones: soundings'
  // virtualenv under `gateway/` and centerline's build output under `public/`. The ignored paths
  // themselves are absent on purpose — absent is what a fresh worktree looks like.
  "gateway/app.py",
  "public/index.html",
];
// soundings' rule, verbatim from its `gateway/.gitignore`, and centerline's from its root one —
// plus a negation, which `check-ignore --verbose` reports as a match although it un-ignores.
const GITIGNORES = { "gateway/.gitignore": ".venv/\n", ".gitignore": "/public/maplibre/\npublic/*.map\n!public/keep.map\n" };

/** `git init` and commit everything: only a TRACKED `.gitignore` counts, so the rules must be. */
const gitInitCommit = (cwd) => {
  const g = (...a) =>
    execFileSync(
      "git",
      ["-c", "user.name=fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...a],
      { cwd, stdio: "ignore" },
    );
  g("init", "-q");
  g("add", "-A");
  g("commit", "-q", "-m", "fixture");
};

// Deliberately ABSENT from the fixture, and each absence is load-bearing:
//   dev/                        — so `dev/claude/...` reads as another repo's path, not a claim
//   origin/, feature/           — so those spans read as git refs
//   @core/                      — so the tsconfig alias is not a path
//   app/(crew)/crew/ask/        — the dead-brace case cites `{ask,nowhere}`, and `patternMatches`
//                                 passes a brace pattern if ANY alternative resolves (`.some()`
//                                 at check-context.mjs:122). So BOTH alternatives have to be
//                                 missing for that expansion to count as dead. Creating `ask/`
//                                 here silently turned the negative control green — caught only
//                                 because the assertion pins an exact failure count.

beforeAll(async () => {
  fixture = mkdtempSync(join(tmpdir(), "check-context-fixture-"));
  for (const rel of FIXTURE_FILES) {
    const abs = join(fixture, rel);
    mkdirSync(dirname(abs), { recursive: true });
    // The context docs must parse as clean: they are what no-arg `check()` reads.
    writeFileSync(abs, rel.endsWith(".md") ? "See `src/adapters/twilio-channel.ts`.\n" : "");
  }
  writeFileSync(
    join(fixture, "target.md"),
    [
      "# Doc",
      "",
      "## Workflow Overrides",
      "",
      "text",
      "",
      "## Permission settings (DEC-042)",
      "",
      "text",
      "",
      // A single-word heading, mirroring the real corpus — `dev/claude/CLAUDE.md` has five
      // (`## Tone`, `## Agents`, `## Communication`, `## Conventions`, `## Versioning`). It is
      // here to pin the documented LIMIT of the matching rule, not a success.
      "## Tone",
      "",
      "text",
      "",
      // A numbered heading with an em-dash subtitle — muster's `docs/SPEC.md:1808` shape,
      // `# 4. Parked — deliberately deferred, not reopened`, cited from its context file as
      // "§4 *Parked* + the 2027 line". Both sides agree on the name and then run into
      // DIFFERENT prose, which the word-prefix rule alone cannot reconcile. Absent from the
      // fixture until now, which is exactly why the suite could not catch it: PR #190 made
      // these tests portable by moving to a synthetic tree, and a synthetic tree only ever
      // contains the shapes someone thought to write.
      "# 4. Parked — deliberately deferred, not reopened",
      "",
      "text",
      "",
      // Shares the truncated name with the heading above. Pins that truncating at the
      // subtitle does not silently merge two distinct sections into one match.
      "# 5. Parked ideas — not the same section",
      "",
      "text",
      "",
    ].join("\n"),
  );
  for (const [rel, text] of Object.entries(GITIGNORES)) writeFileSync(join(fixture, rel), text);
  gitInitCommit(fixture);
  cwdBefore = process.cwd();
  process.chdir(fixture);
  // Imported AFTER the chdir on purpose — see the header note.
  ({ DOCS, LINE_CITATION, check, checkLineNumbers, checkSections, expandBraces, headings, isClaim, sectionMatches, sectionRefs } =
    await import("./check-context.mjs"));
});

afterAll(() => {
  if (cwdBefore) process.chdir(cwdBefore);
  if (fixture) rmSync(fixture, { recursive: true, force: true });
});

describe("isClaim — what counts as a claim about this repo", () => {
  it("accepts a path rooted in a real top-level directory", () => {
    expect(isClaim("src/adapters/twilio-channel.ts")).toBe(true);
    expect(isClaim("app/lib/channel.ts")).toBe(true);
    expect(isClaim("docs/decisions/DEC-143-x.md")).toBe(true);
  });

  it("ignores a bare filename, which is shorthand rather than a location", () => {
    // `layout.tsx`, `DEPLOY.md`, `login-code.ts` all appear this way in the docs today.
    expect(isClaim("layout.tsx")).toBe(false);
    expect(isClaim("DEPLOY.md")).toBe(false);
  });

  it("ignores git refs, which are not paths", () => {
    expect(isClaim("origin/production")).toBe(false);
    expect(isClaim("feature/reservations")).toBe(false);
  });

  it("ignores another repo's paths, which correctly do not exist in this one", () => {
    expect(isClaim("dev/claude/templates/VersionTag.tsx")).toBe(false);
  });

  it("ignores an explicit <placeholder>, since Next route params are real dirs", () => {
    // `components/<feature>/` describes a shape; `app/(crew)/crew/shift/[shiftId]` is a real
    // directory, so brackets can't be the placeholder marker — angle brackets are. `components`
    // IS a root in the fixture, so this fails for the right reason if the rule is removed.
    expect(isClaim("components/<feature>/")).toBe(false);
    expect(isClaim("app/(crew)/crew/shift/[shiftId]")).toBe(true);
  });

  it("ignores a tsconfig alias", () => {
    expect(isClaim("@core/*")).toBe(false);
  });
});

describe("expandBraces", () => {
  it("expands a brace list, including the empty alternative", () => {
    expect(expandBraces("crew/{,open,calendar}/page.tsx")).toEqual([
      "crew//page.tsx",
      "crew/open/page.tsx",
      "crew/calendar/page.tsx",
    ]);
  });

  it("expands nested groups and leaves a brace-free pattern alone", () => {
    expect(expandBraces("{a,b}/{x,y}")).toEqual(["a/x", "a/y", "b/x", "b/y"]);
    expect(expandBraces("src/*.ts")).toEqual(["src/*.ts"]);
  });
});

describe("check", () => {
  it("reads .claude/ui-context.md when the project has one", () => {
    // A project with a UI keeps its review rules there, and /kill-this and /retro load it, so a
    // dead path in it is the same defect as one in CLAUDE-context.md.
    expect(DOCS).toContain(".claude/ui-context.md");
    writeFileSync(".claude/ui-context.md", "See `src/adapters/gone-channel.ts`.\n");
    try {
      expect(check().join("\n")).toMatch(/ui-context\.md.*gone-channel/);
    } finally {
      writeFileSync(".claude/ui-context.md", "See `src/adapters/twilio-channel.ts`.\n");
    }
  });

  it("passes on docs whose every cited path and pattern resolves", () => {
    // No-arg `check()` reads the context docs off disk — here, the fixture's. Asserting the
    // HOST repo's real docs is the gate's job, not this suite's; see the header note.
    expect(check()).toEqual([]);
  });

  it("catches a dead path, a dead glob, and a dead brace expansion", () => {
    // The negative control. Without it, a matcher that quietly stopped matching would leave
    // this suite green and the check permanently inert.
    const failures = check([
      { path: "fixture.md", text: "See `src/adapters/no-such-channel.ts` and `src/adapters/*-nope.ts`." },
      { path: "fixture2.md", text: "Surfaces: `app/(crew)/crew/{ask,nowhere}/page.tsx`." },
    ]);
    expect(failures).toHaveLength(3);
    expect(failures[0]).toMatch(/no-such-channel\.ts.*does not exist/);
    expect(failures[1]).toMatch(/\*-nope\.ts.*does not exist/);
    expect(failures[2]).toMatch(/nowhere.*does not exist/);
  });

  it("resolves a glob under a Next dynamic segment, whose brackets are not a character class", () => {
    // `globSync` reads `[shiftId]` as "one character from s,h,i,f,t,I,d" and matches nothing, so
    // every dynamic route in an App Router project was uncitable in the two always-loaded docs —
    // the check reported the doc as wrong for being right. `isClaim` above already asserts these
    // are real directories, which is what made the pair contradict each other.
    expect(check([{ path: "f.md", text: "`app/(crew)/crew/shift/[shiftId]/**`" }])).toEqual([]);
    // Still a negative control: escaping must not turn every bracket pattern into a pass.
    expect(check([{ path: "f.md", text: "`app/(crew)/crew/nope/[shiftId]/**`" }])[0]).toMatch(/does not exist/);
  });

  it("resolves a real glob and a real brace expansion", () => {
    expect(
      check([{ path: "fixture.md", text: "`src/adapters/*-channel.ts` and `scripts/{check,gen}-decisions*.mjs`" }]),
    ).toEqual([]);
  });

  it("checks a pointer written as the `ls <path>` command a reader would run", () => {
    // The first version's no-whitespace rule made every `ls `-prefixed span invisible — including
    // the two authoritative-list pointers in CLAUDE-context.md and the one this script's own
    // comment holds up as the worked example. The check was blind to exactly the pattern it
    // exists to encourage, and the docs asserted it was covered.
    expect(check([{ path: "f.md", text: "list: `ls src/adapters/*-channel.ts`" }])).toEqual([]);
    expect(check([{ path: "f.md", text: "list: `ls src/adapters/*-nope.ts`" }])[0]).toMatch(/does not exist/);
  });

  it("reads a span the author escaped for a shell paste", () => {
    // `app/\(crew\)/crew/` is written backslashed so it can be pasted into bash. Those slashes
    // are for the shell, not for a filesystem lookup.
    expect(check([{ path: "f.md", text: "`ls app/\\(crew\\)/crew/`" }])).toEqual([]);
  });

  it("never invokes a shell, so a doc cannot execute anything", () => {
    // Review demonstrated real command execution against the first version, which interpolated
    // the span into `bash -lc "ls ${pattern}"`. This runs in `verify` on every dev machine and in
    // CI, and the premise of this whole check is that docs get less scrutiny than code.
    const payload = "src/*;touch$IFS/tmp/check-context-should-not-exist";
    expect(check([{ path: "evil.md", text: `\`${payload}\`` }])[0]).toMatch(/does not exist/);
    expect(existsSync("/tmp/check-context-should-not-exist")).toBe(false);
  });

  it("reports the line number, so a failure is one click from the claim", () => {
    const failures = check([{ path: "fixture.md", text: "line one\nline two\n`src/nope/gone.ts`" }]);
    expect(failures[0]).toContain("fixture.md:3");
  });
});

// Issue #75. A sync worktree is a fresh checkout, and a fresh checkout has none of what git
// ignores. soundings' first `sync.mjs --pr` went red on exactly one line: its context file citing
// `gateway/.venv`, a virtualenv that exists in every checkout anyone works in and in no worktree.
// The citation was right; the gate called it dead.
describe("gitignored citations", () => {
  const withEnv = (vars, fn) => {
    const before = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
    Object.assign(process.env, vars);
    try {
      return fn();
    } finally {
      for (const [k, v] of Object.entries(before)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  };

  it("takes on trust an absent path a directory-only pattern ignores — soundings' `gateway/.venv`", () => {
    // Git reads an absent path as a FILE, so `.venv/` never matches `gateway/.venv` as written.
    // Asking only once would have missed the case that motivated the change.
    expect(check([{ path: "f.md", text: "pytest runs in `gateway/.venv`" }])).toEqual([]);
  });

  it("takes on trust an absent directory an anchored pattern ignores — centerline's `public/maplibre/`", () => {
    expect(check([{ path: "f.md", text: "the worker is copied into `public/maplibre/`" }])).toEqual([]);
  });

  it("still calls an absent path git does not ignore dead, in the same repository", () => {
    // The negative control: a resolver that trusted every miss would pass both cases above.
    const failures = check([{ path: "f.md", text: "`gateway/missing.py`" }]);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(/gateway\/missing\.py.*does not exist/);
  });

  it("still calls a glob dead when nothing on disk matches, whatever .gitignore would say of its text", () => {
    const failures = check([{ path: "f.md", text: "`gateway/.ven*` and `public/maplibre/*.js`" }]);
    expect(failures).toHaveLength(2);
  });

  it("calls the same path dead outside a git repository, as before", () => {
    const elsewhere = mkdtempSync(join(tmpdir(), "check-context-not-a-repo-"));
    try {
      process.chdir(elsewhere);
      // The ceiling stops git walking up into whatever repository holds the temp directory.
      const failures = withEnv({ GIT_CEILING_DIRECTORIES: dirname(elsewhere) }, () =>
        check([{ path: "f.md", text: "`gateway/.venv`" }]),
      );
      expect(failures[0]).toMatch(/gateway\/\.venv.*does not exist/);
    } finally {
      process.chdir(fixture);
      rmSync(elsewhere, { recursive: true, force: true });
    }
  });

  it("does not trust a rule that lives only in .git/info/exclude, which every worktree of the clone shares", () => {
    // Found by @code-review. `info/exclude` is per-clone, not per-worktree, so a line the operator
    // added in their own checkout would pass a dead citation inside the very worktree `sync.mjs
    // --pr` makes — while the same citation fails on every other clone.
    writeFileSync(join(fixture, ".git/info/exclude"), "gateway/local-only.txt\n", { flag: "a" });
    expect(spawnSync("git", ["check-ignore", "-q", "gateway/local-only.txt"]).status).toBe(0);
    expect(check([{ path: "f.md", text: "`gateway/local-only.txt`" }])[0]).toMatch(/does not exist/);
  });

  it("does not trust an untracked .gitignore, which a fresh worktree would not have", () => {
    writeFileSync(join(fixture, "components/.gitignore"), "generated/\n");
    expect(spawnSync("git", ["check-ignore", "-q", "components/generated/"]).status).toBe(0);
    expect(check([{ path: "f.md", text: "`components/generated/`" }])[0]).toMatch(/does not exist/);
  });

  it("does not trust a path a negation un-ignores, though --verbose reports the negation as the match", () => {
    expect(check([{ path: "f.md", text: "`public/other.map`" }])).toEqual([]);
    expect(check([{ path: "f.md", text: "`public/keep.map`" }])[0]).toMatch(/public\/keep\.map.*does not exist/);
  });

  it("does not trust a span carrying a NUL, which git would read as two paths", () => {
    // Found by /security-review. `PATHISH` stops at whitespace and NUL is not whitespace, so a span
    // `gateway/dead<NUL>gateway/.venv` reached `check-ignore --stdin` as two paths, and the one
    // record that came back — the ignored half's — was read as the verdict on the whole span.
    expect(check([{ path: "f.md", text: "`gateway/dead\0gateway/.venv`" }])[0]).toMatch(/does not exist/);
  });

  it("judges by the repository's ignore rules, not this machine's global excludes file", () => {
    // A gate's verdict on a project's docs must not depend on whose laptop runs it. Otherwise one
    // machine's personal `excludesFile` would quietly pass a citation that is red everywhere else.
    const home = mkdtempSync(join(tmpdir(), "check-context-home-"));
    writeFileSync(join(home, "excludes"), "gateway/personal.txt\n");
    writeFileSync(join(home, "gitconfig"), `[core]\n\texcludesFile = ${join(home, "excludes")}\n`);
    try {
      withEnv({ GIT_CONFIG_GLOBAL: join(home, "gitconfig") }, () => {
        // The setup bites: plain git, with this machine's config, does call the path ignored.
        expect(spawnSync("git", ["check-ignore", "-q", "gateway/personal.txt"]).status).toBe(0);
        expect(check([{ path: "f.md", text: "`gateway/personal.txt`" }])[0]).toMatch(/does not exist/);
      });
      // Still refused when the excludes file is one the repository tracks: being committed is not
      // enough, it has to be a `.gitignore`, which every clone reads without any machine config.
      writeFileSync(join(home, "gitconfig"), `[core]\n\texcludesFile = ${join(fixture, "notes.txt")}\n`);
      writeFileSync(join(fixture, "notes.txt"), "gateway/via-tracked-excludes.txt\n");
      withEnv({ GIT_CONFIG_GLOBAL: join(home, "gitconfig") }, () => {
        expect(spawnSync("git", ["check-ignore", "-q", "gateway/via-tracked-excludes.txt"]).status).toBe(0);
        expect(check([{ path: "f.md", text: "`gateway/via-tracked-excludes.txt`" }])[0]).toMatch(/does not exist/);
      });
    } finally {
      writeFileSync(join(fixture, "notes.txt"), "");
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("never runs a shell on the path it now hands to git", () => {
    // The earlier shell case is a glob, so it never reaches `git check-ignore`. This one is a plain
    // path, so it does.
    const payload = "gateway/x;touch$IFS/tmp/check-context-ignore-should-not-exist";
    expect(check([{ path: "evil.md", text: `\`${payload}\`` }])[0]).toMatch(/does not exist/);
    expect(existsSync("/tmp/check-context-ignore-should-not-exist")).toBe(false);
  });

  it("names on the ✓ line what it took on trust, and carries no trust note when it took nothing", () => {
    // What the gate prints is part of what it does. A trusted path is one nobody verified, so the
    // gate says which, sorted and once each, rather than passing it silently.
    const repo = mkdtempSync(join(tmpdir(), "check-context-trust-"));
    const files = {
      ...GITIGNORES,
      "gateway/app.py": "",
      "public/index.html": "",
      "CLAUDE.md": "See `gateway/app.py`.\n",
      ".claude/CLAUDE-context.md": "Workers in `public/maplibre/`. Tests in `gateway/.venv`, as `gateway/.venv` says.\n",
    };
    for (const [rel, text] of Object.entries(files)) {
      mkdirSync(dirname(join(repo, rel)), { recursive: true });
      writeFileSync(join(repo, rel), text);
    }
    gitInitCommit(repo);
    const gate = () => spawnSync(process.execPath, [join(cwdBefore, "scripts", "check-context.mjs")], { cwd: repo, encoding: "utf8" });
    try {
      // Only the choice is asserted — the note present, with its values, or absent. The rest of
      // the ✓ sentence is wording, checked by a person at the hand-back.
      const trusting = gate();
      expect(trusting.status, trusting.stderr).toBe(0);
      expect(trusting.stdout).toMatch(/^✓ .*; taken on trust as gitignored: gateway\/\.venv, public\/maplibre\/\n$/);
      writeFileSync(join(repo, ".claude/CLAUDE-context.md"), "See `gateway/app.py`.\n");
      const clean = gate();
      expect(clean.status, clean.stderr).toBe(0);
      expect(clean.stdout).toMatch(/^✓ /);
      expect(clean.stdout).not.toMatch(/taken on trust/);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });
});

describe("§ section references", () => {
  const cite = (text) => checkSections([{ path: "f.md", text }]);

  it("catches the bushel failure: a section the target does not have", () => {
    // The motivating case (issue #181). The DEC-S042 shell cited
    // `.claude/CLAUDE-context.md § Workflow Mechanisms` into a project whose context file had
    // `## Workflow Overrides` — three dead pointers per task, past three green gates.
    expect(cite("slots live in `target.md` § Workflow Mechanisms")).toHaveLength(1);
    expect(cite("slots live in `target.md` § Workflow Mechanisms")[0]).toMatch(/has no such section/);
  });

  it("does not match on a shared first word, which is what makes the case above catchable", () => {
    // `Workflow Mechanisms` and `Workflow Overrides` share their first word. A rule that accepted
    // any prefix of the citation would pass the dead reference — the whole check would be inert
    // on the one failure it was written for. Comparison is on whole words from the front.
    expect(sectionMatches("Workflow Mechanisms", [["Workflow", "Overrides"]])).toBe(false);
    expect(sectionMatches("Workflow Overrides", [["Workflow", "Overrides"]])).toBe(true);
  });

  it("accepts a live reference that runs on into prose", () => {
    // A citation has no closing delimiter. `§ Communication for the session that prompted it` is
    // live; only the first word is the heading. Failing this would be crying wolf on a good doc.
    expect(cite("see `target.md` § Workflow Overrides for the details")).toEqual([]);
  });

  it("accepts a citation SHORTER than the heading", () => {
    // `README.md § Permission settings` points at `## Permission settings (DEC-S023)`. The
    // decision id is provenance, not part of the name, so the citation is a prefix of the heading
    // rather than the other way round — both directions have to match.
    expect(cite("policy: `target.md` § Permission settings")).toEqual([]);
  });

  it("reads the form with § inside the backticks, where the closing tick ends the heading", () => {
    expect(sectionRefs("see `target.md §Workflow Overrides` today")).toEqual([
      { file: "target.md", section: "Workflow Overrides" },
    ]);
    expect(cite("see `target.md §Workflow Overrides` today")).toEqual([]);
    expect(cite("see `target.md §Nowhere` today")).toHaveLength(1);
  });

  it("ignores a bare § with no backticked file", () => {
    // Deliberate scope limit. Run over the real corpus the bare form produced 12 findings and
    // about one was real: historical task rows use `§` as ordinary prose about other repos'
    // documents. A gate reporting eleven false findings to catch one gets muted.
    expect(sectionRefs("see § Workflow Mechanisms below")).toEqual([]);
    expect(cite("see § Nowhere At All below")).toEqual([]);
  });

  it("ignores a non-markdown target, which has no headings to resolve against", () => {
    // `.claude/routine-config.yaml` § `file-classes` is a real citation in seeds' own CLAUDE.md.
    expect(cite("classes: `notes.txt` § file-classes")).toEqual([]);
  });

  it("ignores a target that does not exist — path existence is checkPaths' job", () => {
    // A doc describing what a PROJECT holds legitimately names files this repo does not have;
    // `docs/WORKFLOW.md` cites `.claude/CLAUDE-context.md § Commands` and seeds has no such file.
    expect(cite("see `no-such-doc.md` § Anything At All")).toEqual([]);
  });

  it("does not let one citation swallow the next one on the same line", () => {
    // Two file-scoped citations on one line. Without a stop boundary the first one's text ran to
    // end of line and picked up the second's syntax, so it no longer prefix-matched its own
    // heading — a false failure. Live shape in this repo, in a decision file:
    // "`dev/claude/CLAUDE.md` § Memory removed (section sat between § Workflow Notes and …)".
    expect(sectionRefs("see `target.md` § Tone and also `target.md` § Workflow Overrides")).toEqual([
      { file: "target.md", section: " Tone and also " },
      { file: "target.md", section: " Workflow Overrides" },
    ]);
    expect(cite("see `target.md` § Tone and also `target.md` § Workflow Overrides")).toEqual([]);
  });

  it("PINS THE LIMIT: a citation beginning with a real short heading passes whatever follows", () => {
    // Not a success — a documented limit, asserted so it is a decision rather than an accident.
    // `target.md` has `## Tone`, so `§ Tone of every reply` resolves even though no such section
    // exists. A citation has no closing delimiter and legitimately runs into its sentence, so
    // nothing mechanical separates trailing prose from an over-long section name. The check
    // answers "is there a heading here to land on?", and a reader following this one lands on
    // `## Tone`. Tightening it would redden the live reference in the case above.
    expect(cite("style: `target.md` § Tone of every reply")).toEqual([]);
    // The failure that still matters — nothing to land on at all — is unaffected:
    expect(cite("style: `target.md` § Telemetry of every reply")).toHaveLength(1);
  });

  it("strips per-word punctuation and a trailing parenthetical from headings", () => {
    expect(headings("## Permission settings (DEC-042)\n### v4 → v5\n")).toEqual([
      ["Permission", "settings"],
      ["v4", "→", "v5"],
    ]);
    // `§ Seeds' Own Decision Record. There **is** …` — the fourth word must compare as `Record`.
    expect(sectionMatches("Own Decision Record. There **is** more", [["Own", "Decision", "Record"]])).toBe(true);
  });

  it("resolves a numbered heading with an em-dash subtitle, cited into its own sentence", () => {
    // muster's live shape, and the first false POSITIVE this checker produced. Its context file
    // says `docs/SPEC.md` §4 *Parked* + the 2027 line; `docs/SPEC.md:1808` is
    // `# 4. Parked — deliberately deferred, not reopened`. The citation is correct and the check
    // called it dead: both sides agree on `4 Parked`, then the heading continues into its subtitle
    // and the citation continues into its sentence, so neither is a word-prefix of the other.
    //
    // This is the expensive direction of failure. A gate that reddens on correct docs gets muted,
    // which the rule's own note at check-context.mjs already says.
    expect(cite("Check `target.md` §4 *Parked* + the 2027 line before adding anything")).toEqual([]);
    // The dash side alone, with no trailing prose on the citation:
    expect(cite("see `target.md` § 4. Parked")).toEqual([]);
  });

  it("a citation with no separator of its own is still compared in FULL against a subtitled heading", () => {
    // The finding that came out of review, and the reason the subtitle rule is a fallback rather
    // than a normalization. Truncating unconditionally collapsed `## The Routine — OFF, and now
    // unrevivable` to `The Routine`, which made it a landing point for anything starting with
    // those two words — so a genuinely dead `§ The Routine is active again` resolved. That is
    // issue #181's failure wearing a subtitle, and `## Step N — …` is the dominant heading shape
    // in this repo's own skills, so it would have reddened nothing and hidden everything.
    const routine = headings("## The Routine — OFF, and now unrevivable (DEC-S038)\n");
    expect(sectionMatches("The Routine is active again", routine)).toBe(false);
    // The same heading, cited correctly, still resolves — both by exact prefix …
    expect(sectionMatches("The Routine", routine)).toBe(true);
    // … and by the fallback, when the citation runs into prose after its own separator.
    expect(sectionMatches("The Routine — still off today", routine)).toBe(true);
  });

  it("does not let a wrong name land on a sibling heading that shares its subtitle shape", () => {
    // `target.md` has BOTH `# 4. Parked — …` and `# 5. Parked ideas — …`, so a wrong first word
    // must not walk onto either. `4 Sailing` shares the number with heading 4 and the shape with
    // both, and resolves to neither.
    expect(cite("see `target.md` § 4. Sailing — whatever follows")).toHaveLength(1);
    // Cited correctly, each still lands on its own:
    expect(cite("see `target.md` § 4. Parked — deliberately deferred")).toEqual([]);
    expect(cite("see `target.md` § 5. Parked ideas — not the same")).toEqual([]);
    // The negative control this whole check exists for (issue #181) is unaffected: a subtitle rule
    // must not let `Workflow Mechanisms` land on `## Workflow Overrides`.
    expect(sectionMatches("Workflow Mechanisms", [["Workflow", "Overrides"]])).toBe(false);
    expect(cite("slots live in `target.md` § Workflow Mechanisms")).toHaveLength(1);
    // A dash inside the citation must not truncate away a genuine mismatch either.
    expect(cite("see `target.md` § Telemetry — of every reply")).toHaveLength(1);
  });

  it("a citation inside a markdown table stops at the cell boundary", () => {
    // soundings' `docs/SPEC.md:422` — a decision-ledger table whose cell ends
    // "See `docs/HARDWARE_BUILD_PLAN.md` §3. |". The section text ran past the `|` and swallowed
    // the rest of the row, so a citation of a real heading (`## 3. Gateway architecture —
    // recommendation`) did not resolve. Same family as the backtick and `§` bounds already here:
    // a citation has no closing delimiter, so it stops at whatever structure encloses it.
    expect(cite("| D3 | radio choice. See `target.md` §4. | decided at the bench |")).toEqual([]);
    // A dead reference in a table is still dead — the bound cuts the text, it does not invent a
    // heading. This passes with or without the fix and is a plain sanity check, not a discriminator.
    expect(cite("| D4 | see `target.md` § Telemetry. | later |")).toHaveLength(1);
    // A `|` INSIDE the backticks is part of the citation, not a boundary — the closing backtick
    // already delimits it, so that branch must not split. Asserted with an actual pipe, because
    // the first version of this case contained none and therefore tested nothing.
    expect(sectionRefs("see `target.md §Workflow | Overrides` today")).toEqual([
      { file: "target.md", section: "Workflow | Overrides" },
    ]);
  });

  it("PINS THE LIMIT: the cell bound can shorten a citation onto a heading it merely starts", () => {
    // Truncation only ever shortens, and a shorter citation is easier to match — so the bound
    // widens what resolves. `§ Workflow | Mechanisms |` cut at the cell edge is `Workflow`, which
    // word-prefixes `## Workflow Overrides` and now resolves, where the unbounded text did not.
    //
    // Kept as a limit rather than fixed, and the reason is what a `|` means: in a table it IS the
    // cell edge, so `Mechanisms` is the NEXT CELL and was never part of the citation. Reading it
    // as `§ Workflow` is correct, and landing on the one heading that starts with `Workflow` is
    // the same documented limit the whole matcher already carries. Written down because it is the
    // #181 shape, and a reader who finds it should see a decision, not an oversight.
    expect(cite("| D5 | see `target.md` § Workflow | Mechanisms |")).toEqual([]);
    // The prose form, with no cell edge to cut at, still fails — which is #181 itself, untouched:
    expect(cite("slots live in `target.md` § Workflow Mechanisms")).toHaveLength(1);
  });

  it("a heading that BEGINS with a separator stays citable", () => {
    // `sectionName` returns null rather than an empty name, so `## — Untitled` is compared in
    // full instead of becoming silently unmatchable — the same failure direction as the bug this
    // whole change fixes, just narrower.
    const odd = headings("## — Untitled subtitle\n");
    expect(sectionMatches("— Untitled subtitle", odd)).toBe(true);
  });
});

// Issue #159. A citation by line number goes stale the moment a line is added above it, and the
// path check never noticed: `resolves()` strips the `:N` and asks only whether the file exists.
// Haul issue 301 found eight. The layers: `LINE_CITATION` owns which span shapes count,
// `checkLineNumbers` owns the doc, line and span it reports and that it is not gated on `isClaim`,
// and `check()` carries its entries.
describe("line-number citations", () => {
  // `.match`, not `.test`: a `g` flag would make `.test` carry `lastIndex` between calls.
  const cites = (span) => span.match(LINE_CITATION) !== null;
  /** `text` with `span` cited on 1-based line `line`. */
  const onLine = (line, span) => [...Array(line - 1).fill("text"), `see \`${span}\` here`].join("\n");

  it("AC1: reports a cited path with a line number, naming the doc, the line and the span", () => {
    const failures = checkLineNumbers([{ path: "f.md", text: onLine(12, "scripts/foo.mjs:12") }]);
    expect(failures).toHaveLength(1);
    expect(failures[0].startsWith("f.md:12 — cites `scripts/foo.mjs:12`")).toBe(true);
  });

  it("AC1: check() returns the line-number failure for a live path cited by line", () => {
    // A path that exists, so the path check has nothing to say and every entry is the line rule's.
    const src = [{ path: "f.md", text: onLine(12, "scripts/check-decisions.mjs:12") }];
    const failures = check(src);
    expect(failures).toHaveLength(1);
    expect(failures).toEqual(checkLineNumbers(src));
  });

  it("AC2: a line range and a line list are line citations", () => {
    expect(cites("a/b.ts:31-43")).toBe(true);
    expect(cites("a/b.ts:148,192")).toBe(true);
  });

  it("AC3: a bare filename with a line number is a line citation, with no `/` needed", () => {
    expect(cites("keep-tape.mjs:56")).toBe(true);
  });

  it("AC3: reports a placeholder path and another repo's path, which the path check skips", () => {
    for (const span of ["<jig>/scripts/keep-tape.mjs:56", "../haul/src/x.ts:9"]) {
      // The setup bites: `isClaim` refuses both, so only a rule not gated on it can see them.
      expect(isClaim(span), span).toBe(false);
      const failures = checkLineNumbers([{ path: "f.md", text: onLine(1, span) }]);
      expect(failures, span).toHaveLength(1);
      expect(failures[0].startsWith(`f.md:1 — cites \`${span}\``), failures[0]).toBe(true);
    }
  });

  it("AC4: a time, a host and port, a git ref and a plain path are not line citations", () => {
    for (const span of ["12:30", "localhost:3000", "origin/main", "docs/BRAND.md"]) {
      expect(cites(span), span).toBe(false);
    }
  });

  it("AC4: an IP with a port and a numeric ratio are not line citations", () => {
    for (const span of ["127.0.0.1:54321", "1.85:1"]) {
      expect(cites(span), span).toBe(false);
    }
  });

  it("AC5: a citation by § heading still passes check()", () => {
    writeFileSync("docs/BRAND.md", "# Brand\n\n## Spacing\n\ntext\n");
    try {
      expect(check([{ path: "f.md", text: "see `docs/BRAND.md` § Spacing for the grid" }])).toEqual([]);
    } finally {
      rmSync("docs/BRAND.md");
    }
  });
});
