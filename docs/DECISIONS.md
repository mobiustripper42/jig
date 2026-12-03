# jig — Decisions

Decisions about the fixture itself, each with an id (`DEC-J###`). The prefix is not decoration:
ids are burned and never reused, and the `J` keeps jig's record from colliding with a consuming
project's own `DEC-###` when both are open in one session.

**The corpus started empty on 2026-08-27.** Seeds' 52 records were binned rather than carried.
Across a full afternoon in seeds, one decision file was opened — the one just written — while
257KB sat unread and its claims still reached us laundered through `CLAUDE.md` and code comments
citing records nobody had opened. jig carries the *mechanism*, not the corpus.

**Every record here is schema v1.** `schema: 1` in frontmatter is what opts a record into
validation; a record without it is skipped as grandfathered, and jig has no grandfathered
records, so an unvalidated one is a mistake rather than history. The frontmatter carries the
structure — `ruling` is the one line a person reads, `claims` are what the record asserts about
the tree, and the body is under 2000 bytes because a decision that will not fit is more than one
decision.

**`revisit_if` is required here and optional in muster.** Nothing in schema v1 retires a record,
which is how 78% of muster's reservations corpus went dead while still being cited. The field
names the condition that makes a record worth re-opening, written so a person can tell whether it
has fired.

**One decision, one file.** Each lives at `docs/decisions/DEC-J###-<slug>.md`; this file is the
generated index. To add or change one, edit its file and run `npm run gen:decisions`;
`npm run check:decisions` fails the build if this index is stale, which is the actual fix for a
hand-maintained index's decay rather than remembering to regenerate it.

**A draft is rewritten; a built decision is superseded** (DEC-J020). Nothing is appended to a record.
A draft's change of mind replaces its ruling, body and `revisit_if`; an active one's is a new record
carrying `supersedes`. A new id is for a subject the record has no decision about yet, or for a
supersede. Two decisions that merely relate name each other in plain **see also** prose
the generator neither writes nor strips.

A decision that changes the spec declares it in frontmatter — `amends_spec: [{section, scope}]` —
and the pointer under that spec section's heading is generated from the declaration, so a claim
that never reached the spec is a red build rather than prose nobody cross-read.

## Index

### Template storage & distribution
- DEC-J001 — One copy — `.claude/` is the template jig ships
- DEC-J003 — Scaffolds are linted against jig, not diffed against a copy
- DEC-J007 — The output style lives in jig and is read through the machine
- DEC-J011 — @pm is logic class; the three reviewers stay context
- DEC-J012 — A script carries untouched jig files into a project; a person still merges
- DEC-J013 — The path gates take a gitignored citation on trust, and say so
- DEC-J019 — The scaffold defers infrastructure to the phase that needs it

### Decision record & dictionary discipline
- DEC-J004 — Records predating schema v1 are frozen by a generated baseline
- DEC-J005 — Amending a record in place is retired
- DEC-J020 — A draft is rewritten in place; a built decision is superseded
- DEC-J031 — A supersede chain is allowed if it ends at a live record

### Session workflow & skills
- DEC-J002 — A skill invocation approves the pushes inside its own ritual
- DEC-J006 — Transcripts are kept with no reader
- DEC-J008 — The surface-check step is retired
- DEC-J010 — A retro fits on one screen, and computes no rate
- DEC-J014 — Approving a task's plan approves shipping it
- DEC-J015 — 3+ point tasks build through /build-task: tests and code by separate agents
- DEC-J017 — /kill-this no longer suggests /code-review ultra
- DEC-J018 — Skills carry no `tools:` key
- DEC-J021 — Readback is one round by default
- DEC-J022 — Every behaviour task builds through /build-task
- DEC-J023 — Readback flags existing code the spec would re-create
- DEC-J024 — @test-writer writes empty stubs so each test fails on its own assertion
- DEC-J025 — Every behaviour task builds through /build-task; a harvest does not
- DEC-J026 — One shared home for anything a spec describes twice
- DEC-J027 — @ui-reviewer runs per task on touched screens, and on every screen at phase end
- DEC-J028 — Tests assert behaviour, read copy from the catalog, and test a rule once
- DEC-J029 — Readback lists the tests that use what the spec removes
- DEC-J030 — /build-task writes the walked spec into the issue
- DEC-J032 — The hand-back carries a script-picked sample, answered through /sample
- DEC-J033 — Words are approved in the spec and checked by hand, never asserted by a test
- DEC-J034 — @code-review has no file-length limit
- DEC-J035 — @ui-reviewer runs per task; every screen only when the operator asks
- DEC-J036 — /retro checks the context files against the code in the background
- DEC-J037 — sed -n is allowed; sed -i stays denied
- DEC-J038 — Any session may read any repo on this machine
- DEC-J039 — A browser run is not a standing step
- DEC-J040 — Every uncommon case is weighed on rarity, risk and burden before it is coded
- DEC-J041 — The hand-back sample and /sample are removed
- DEC-J042 — A task builds on the newest open pull request, and /build-task cuts the branch

### Model selection
- DEC-J009 — Model and effort settings for sessions and agents
- DEC-J016 — Cheapest model and effort that does the job at full quality

_**This file is GENERATED** by `npm run gen:decisions` —
edit `docs/decisions/DEC-*.md`, not this file. `npm run check:decisions` fails on a stale index, a
duplicate id, an unknown topic, an unlanded SPEC amendment, or a reference to a decision
that does not exist._
