---
session: 12
slug: drop-installs-trigger
branch: task/drop-installs-trigger
started: 2026-11-24T19:43:54Z
ended:
points:
pr_numbers: [142, 143, 144, 145, 146, 147, 151, 152, 156, 162, 163, 164, 165]
status: open
transcript: /home/eric/.claude/projects/-home-eric-jig/aa823fcc-9b0d-52be-a818-975758c4d468.jsonl
---

# Session 12 — drop-installs-trigger

<!-- Task blocks appended by /kill-this, one per task. -->

## Task 1: Drop jig's installs blast-radius trigger

**Completed:**
- `.claude/CLAUDE-context.md`: deleted the "Anything a project installs" row from Blast-Radius Triggers. "The permission policy" and "Anything that writes" stay.
- Gate scripts (`scripts/check-*.mjs`, `scripts/gen-*.mjs`, `scripts/lib/records.mjs`) and the decision schema lose the `/security-review` pass with it.
- The edit was made and verified before this session file was opened; `/its-alive` ran between the edit and the commit.

**Code review:** @code-review 3 findings: the commit message omits the gate scripts and overstates "no findings" (both corrected in the PR body, the pushed commit not rewritten); `kill-this/SKILL.md:119` wording, pre-existing, left. It caught that PR #40's security finding ran on the deleted row, which the Lead had told the operator was untraced. /security-review not run (no trigger).
**PR:** [PR #142](https://github.com/mobiustripper42/jig/pull/142)
**Points:** 0 (unpointed)
**Branch:** task/drop-installs-trigger
**Opened at:** 2026-11-24T19:45:22Z
**Sample:** none — no changed test or function in a JS/TS file

## Task 2: Retro drops the full UI review

**Completed:**
- `.claude/skills/retro/SKILL.md`: Step 1.5 and the UI review line deleted.
- `kill-this/SKILL.md`, `CLAUDE.md`, `docs/AGENTS.md`, `ui-reviewer.md`, `scaffold/claude/ui-context.md`, `scaffold/docs/PROJECT_PLAN.md`: no longer say `/retro` runs the review. The starter's Strings file slot is gone.
- DEC-J035, superseding DEC-J027. The operator and an earlier session had discussed this; no written record was found, so it was settled again on 2026-11-25.

**Code review:** @code-review 2 findings: `scaffold/docs/PROJECT_PLAN.md:37` still named `/retro` (fixed in `fb79c31`, not reviewed again); dead Strings file line in existing copies (in the PR body). /security-review not run (no trigger).
**PR:** [PR #143](https://github.com/mobiustripper42/jig/pull/143)
**Points:** 0 (unpointed)
**Branch:** task/retro-drops-ui-review
**Opened at:** 2026-11-25T15:13:32Z
**Sample:** none — no changed test or function in a JS/TS file

## Task 3: Retro checks the context files against the code in the background

**Completed:**
- `.claude/skills/retro/SKILL.md`: Step 0.5 starts one background agent on the trunk; Step 10 files its report as one issue for the next phase.
- `docs/AGENTS.md` row; DEC-J036.
- Issue 103 rewritten as the shell trim, its figures corrected to each repo's `origin/main`. Issues 102 and 131 closed.
- The agent's instructions have not been run against a project.

**Code review:** @code-review 9 findings. Fixed in `786dc59`, not reviewed again: late report, wrong-branch start, failure undefined, absent trigger table, Haul's figures. Left, with reasons in the PR: duplicate issue on a re-run, agent can edit, `CLAUDE.md` and CHEATSHEET rows, `points:1`. /security-review not run (no trigger).
**PR:** [PR #144](https://github.com/mobiustripper42/jig/pull/144)
**Points:** 2
**Branch:** task/retro-context-review
**Opened at:** 2026-11-25T16:05:55Z
**Sample:** none — no changed test or function in a JS/TS file

## Task 4: Trim the shell

**Completed:**
- `CLAUDE.md`: 4,757 words to 3,723, section by section with the operator's approval (issue 103).
- `docs/AGENTS.md § Output styles` takes the machine setup; `promote-production/SKILL.md` takes the adoption warning; `scaffold/docs/decisions-baseline.txt` comment reworded.
- `docs/decisions/_preamble.md`: the stale Amendment paragraph replaced (DEC-J020), approved separately.
- Not done: the "not listed" gate message in `check-decisions.mjs:493` does not name the baseline generator.

**Code review:** @code-review 13 findings, no hard rule lost. Fixed in `06b85ce`, not reviewed again: "written whole" clause, when to archive, adoption pointer, one-liner clause, the preamble's new-id line, DEC-J004 and DEC-J016 claims. Left, with reasons in the PR: the Key Docs advice, repetition in AGENTS.md, the gate message. /security-review not run (no trigger).
**PR:** [PR #145](https://github.com/mobiustripper42/jig/pull/145)
**Points:** 3
**Branch:** task/103-trim-shell
**Opened at:** 2026-11-25T17:24:37Z
**Sample:** none — no changed test or function in a JS/TS file

## Task 5: Allow sed -n; sed -i stays denied

**Completed:**
- `.claude/settings.json`: `Bash(sed -n *)` removed from the denies; `Bash(sed -i *)` stays.
- `CLAUDE.md`: reading with the Read tool is a preference (DEC-J037).
- Owed by hand, after merge: `node scripts/settings-policy.mjs --write /home/eric/.claude/settings.json` on each machine.

**Code review:** @code-review 5 findings: record's sourcing and the per-machine note fixed (not reviewed again); four "never a `sed`/`grep` one-liner" lines in skills and two dated accounts left. /security-review 0 at its bar; note that `sed -n -i` is not matched by the `sed -i` deny. @ui-reviewer not run (no ui-context.md).
**PR:** [PR #146](https://github.com/mobiustripper42/jig/pull/146)
**Points:** 2
**Branch:** task/allow-sed-n
**Opened at:** 2026-11-25T17:45:17Z
**Sample:** none — no changed test or function in a JS/TS file

## Task 6: Any session may read any repo on this machine

**Completed:**
- `CLAUDE.md`: a Workflow Notes bullet saying any session may read any repo on this machine, at `~/<repo>`, with state read at `origin/main`. Writes are unchanged.
- `docs/decisions/DEC-J038-any-session-may-read-any-repo.md` (draft), plus the regenerated `docs/DECISIONS.md`.
- Cause: a sheepdog session declined to read another repo, citing its system prompt's repository-scope line.
- Same window, no PR: the sheepdog sync went out as sheepdog PR #68, with a lint fix carried in it (sheepdog's `eslint.config.js` now ignores `.claude/skills/**/*.mjs`). It's merged. Tested a `PermissionRequest` hook for the `.claude/` sed prompt in scratch only; nothing was installed.

**Code review:** @code-review 6 findings, nothing blocking. Five were fixed: DEC-J012 is now cited for the sync, reads are pointed at origin/main, the claims are sourced, "here" is dropped, and the record says why it's prose. The no-secrets clause was not taken (no guards for problems that haven't happened). /security-review not run (no trigger). @ui-reviewer not run (no ui-context.md).
**PR:** [PR #147](https://github.com/mobiustripper42/jig/pull/147)
**Points:** 1
**Branch:** task/read-any-repo
**Opened at:** 2026-11-26T01:18:11Z
**Sample:** none — no changed test or function in a JS/TS file

## Task 7: Spec walk: add the Rarity, risk and burden stop

**Completed:**
- `.claude/skills/build-task/task-spec.md`: the walk has six stops, with Rarity, risk and burden third. Stop 2 starts each criterion with a plain sentence. The new `## Rarity, risk and burden` section carries issue #149's rules, plus a rule that a context file with no `## Never silently` section reads as "None yet" (AC5).
- `scaffold/claude/CLAUDE-context.md`: a `## Never silently` section after Blast-Radius Triggers, reading "None yet".
- `docs/decisions/DEC-J040-every-uncommon-case-is-weighed-before-it-is-coded.md` (draft), plus the regenerated `docs/DECISIONS.md`.

**Code review:** @code-review 5 findings, nothing blocking. Two were fixed: the case line format, and the Haul 235 cost wording. The absent-section rule and "strongest answer" were kept and are labelled in the pull request. A note for the sync round: an issue specced under the old template fails Step 0's every-heading test. /security-review not run (no trigger). @ui-reviewer not run (no ui-context.md).
**PR:** [PR #151](https://github.com/mobiustripper42/jig/pull/151)
**Points:** 3
**Branch:** task/149-rarity-risk-burden
**Opened at:** 2026-11-29T02:28:34Z
**Sample:** none — no changed test or function in a JS/TS file

## Task 8: Remove the hand-back sample and /sample

**Completed:**
- Deleted `.claude/skills/sample/` (`SKILL.md`, `sample.mjs`) and `scripts/sample.test.mjs`.
- `.claude/skills/kill-this/SKILL.md`: dropped Step 3's sample exception, Step 5's base and picker, the task block's sample line, and Step 6's sample print. `.claude/skills/build-task/SKILL.md`: the hand-back no longer repeats the sample.
- Removed `/sample` from `CLAUDE.md`, `docs/AGENTS.md` and `docs/CHEATSHEET.md`.
- `docs/decisions/DEC-J041-the-hand-back-sample-is-removed.md` (active) supersedes DEC-J032, which is now `superseded`. `docs/DECISIONS.md` regenerated.

**Code review:** @code-review 2 findings, both optional cleanups. The DEC-J033 citation was left as history. The decision search went in the pull request body. /security-review not run (no trigger). @ui-reviewer not run (no ui-context.md).
**PR:** [PR #152](https://github.com/mobiustripper42/jig/pull/152)
**Points:** 2
**Branch:** task/150-remove-sample
**Opened at:** 2026-11-29T02:37:18Z

## Task 9: A task's base comes from the newest open PR; /build-task cuts the branch

**Completed:**
- `.claude/skills/kill-this/base.mjs` (new) and `scripts/base.test.mjs` (33 tests): the base is the newest open `task/*`, `feature/*` or `claude/*` PR, or `main`. `--contained` takes the one the branch was cut from, and refuses on any `gh` or git error.
- `.claude/skills/build-task/SKILL.md`: Step 0 cuts from the spec's Cut from line, stops if `base.mjs` disagrees, and treats an existing task branch as a re-run.
- `.claude/skills/kill-this/SKILL.md`: `BASE` comes from `base.mjs --contained`, with a base row in the receipt and a generated stacked line. Plus `task-spec.md`'s Cut from line, `/its-alive` Scan B, and `/start-phase`'s cut.
- `CLAUDE.md`: cut from the Cut from line; `/build-task` cuts. The ≤3 cap is dropped, and the base, feature-draft and merge-commit rules are added.
- `docs/decisions/DEC-J042-a-task-builds-on-the-newest-open-pr.md` (draft), carrying Muster DEC-059's backport.
- Same window: issues 154 (fleet merge settings) and 155 (VPS vs cloud research) were opened. The operator set jig, Muster and Haul to merge commits only, with delete-on-merge.

**Code review:** @code-review 8 findings. The git-error bug was fixed through @test-writer and @implementer. The sibling base case is a fallback (operator). Five were fixed by the Lead, and one is noted. /security-review not run (no trigger). @ui-reviewer not run (no ui-context.md).
**PR:** [PR #156](https://github.com/mobiustripper42/jig/pull/156)
**Points:** 5
**Branch:** task/153-base-from-newest-pr
**Opened at:** 2026-11-30T03:55:36Z

## Task 10: Spec walk: Job first, settings are examples, Removal check covers changed signatures

**Completed:**
- `.claude/skills/build-task/task-spec.md`: stop 1 is Job then Summary, and `## Job` sits above `## Summary` (issue 160). The settings sentence is in the header (issue 157). The Lead's own test search covers changed signatures.
- `.claude/agents/test-writer.md`: the readback Removal check lists tests that call a changed signature, with retarget, delete or `?` (issue 161).
- `.claude/skills/build-task/SKILL.md`: Step 1's description, its exit condition (`called by no test`), and the receipt's `removals` row.

**Code review:** @code-review 4 findings. 3 were fixed. One is open for the operator: routing after readback (the Step 1 sort, the `Removes:` definition, write-mode item 8, Step 3's exemption) still covers removals only.
**PR:** [PR #162](https://github.com/mobiustripper42/jig/pull/162)
**Points:** 3
**Branch:** task/160-spec-walk-fixes
**Opened at:** 2026-12-02T20:05:00Z

## Task 11: Context files cite headings or names, never line numbers; check:context fails a line number

**Completed:**
- `scripts/check-context.mjs`: new `LINE_CITATION` and `checkLineNumbers()`; `check()` includes them; ✗ header and ✓ line reworded (issue 159).
- `scripts/check-context.test.mjs`: 8 new line-number tests; the ✓-line test retargeted to assert only the trust-note choice.
- `.claude/skills/its-dead/SKILL.md`: cites `PLAIN` by name, not by line.
- Built through `/build-task`: 2 readback rounds, 1 implementer round, test lock intact.

**Code review:** @code-review 2 findings. The IP/ratio false positive was fixed through a review route (test-writer, then implementer). Line:column citations left to the Fallback. Dotted host with port (`api.example.com:443`) still matches, accepted under the Fallback.
**PR:** [PR #163](https://github.com/mobiustripper42/jig/pull/163)
**Points:** 0 (unpointed)
**Branch:** task/159-context-line-citations
**Opened at:** 2026-12-03T04:47:44Z

## Task 12: Retro splits a phase's days into dev and waiting on deploy

**Completed:**
- `.claude/skills/retro/SKILL.md`: Step 2 adds `dev_end_iso`, `dev_days` and `waiting_days`, with the split on the numbers line; Step 3 puts it in the Days cell, with the header unchanged (issue 158).
- `.claude/skills/start-phase/SKILL.md`: `deploy` joins the required labels.
- `scaffold/docs/RETROSPECTIVES.md`: the template numbers line shows the optional split.
- Normal loop: prose only, so the Proof slot doesn't apply. The deploy share of points was cut.

**Code review:** @code-review: 5 cleanup findings. Closed-issue trigger and 0-waiting wording fixed. All-deploy phase, won't-do close skew and rounding left alone, for the reasons in the PR.
**PR:** [PR #164](https://github.com/mobiustripper42/jig/pull/164)
**Points:** 2
**Branch:** task/158-retro-deploy-days
**Opened at:** 2026-12-03T05:37:48Z

## Task 13: Fleet flags repos that allow squash or rebase merges

**Completed:**
- `scripts/fleet.mjs`: reads `allow_squash_merge`, `allow_rebase_merge` and `delete_branch_on_merge` through `gh api repos/<slug>` for each jig repo. A wrong setting goes on the repo's line and makes the run exit 1. A repo whose settings can't be read says why and never reads clean (issue 154).
- `scripts/fleet.test.mjs`: 13 new tests behind a fake `gh` on `PATH`; the 12 existing tests are unchanged.
- `.claude/CLAUDE-context.md`: the fleet line under Commands. DEC-J042 flipped to `active`.
- Built with /build-task: 2 readback rounds and 1 implementer round; the test lock held.

**Code review:** @code-review: no bugs. AC6 exactness, header/footer assertions and the DEC-J042 citation were fixed. The regex anchor and `gh` timeout were left alone under the no-guards standing rule. Whether jig itself should be checked is parked.
**PR:** [PR #165](https://github.com/mobiustripper42/jig/pull/165)
**Points:** 0 (unpointed)
**Branch:** task/154-fleet-merge-settings
**Opened at:** 2026-12-04T17:16:52Z

**Next Steps:**

_Saved 2026-12-04T16:49:42Z by /save-this._

**Next task:** issue 154 — Fleet flags repos that allow squash or rebase merges; spec written to issue 154; run `/build-task`.

**Open pull requests:** none — every pull request in `pr_numbers` is merged.

**Standing rules:**
- A /build-task spec that balloons can be cut back to a normal-loop task: "we always have the 'just build it' option" (operator, 2026-10-18, after issue 91's readback grew it to 18 criteria).
- Syncs go through `npm run sync -- ../<project> --pr`, never by hand in the project's checkout (`.claude/CLAUDE-context.md`, median-gap row). This session synced centerline PR 175 by hand, which was a miss.
- Before starting a project session after a sync: merge the sync pull request, check out `main`, pull, then launch Claude. Permissions are read at launch (operator, 2026-10-19).
- While a project prototypes a change to jig's workflow files, make no jig changes to those files until it's harvested (operator, 2026-10-30: "or try not to"). Prototypes are built in the project, then harvested into jig.
- No guards for problems that have not happened: "if this becomes a problem we'll fix it, but it's not happened yet" (operator, 2026-11-11, on the final-"yes" guard and `--no-track`).
- No uncommitted files kept around; nothing in the workflow keeps a file uncommitted on purpose (operator, 2026-11-11, dropping Haul's Step 0 rule).
- Specs are written on Fable while the subscription allows, otherwise on Opus. Opus is the `/build-task` Lead. The operator switches models by hand, out of habit, with no reminder and no decision record (operator, 2026-11-14: "too fluid" for a DEC).
- Harvests are done ad hoc and sometimes need a little adjustment; no harvest skill (operator, 2026-11-20).
- Soundings is not synced until its reboot (operator, 2026-11-26).
- A thread that gets an issue leaves the parking lot; the issue is its home (operator, 2026-11-30).
- When the length analysis is re-run: Muster keeps its ~300 guideline and ~800 review flag on purpose, as a kind of control. The 8 dormant repos keep the 200 rule until each is rebooted (operator, 2026-11-23).

**Parking lot:**
1. Changed-signature routing after readback
2. Hostname:port still matches LINE_CITATION
3. Feature-branch issues stay open (DEC-J042 fallback: `closes #N` into `feature/*` never fires; Haul)
4. Issue 155: add localhost question (operator: no localhost:3000 or equivalent, e.g. Tailscale to mill-dev, makes cloud a non-starter; it is 155's first question)

**Carry-over:**
- All six jig repos were set to merge commits only on 2026-12-04 (operator ran `gh api -X PATCH` for centerline, sheepdog, soundings; verified). Issue 154's AC8 flips centerline's squash back on by hand to test, then off.
- Issue 159 (PR 163, merged) rollout: every project's `verify` gains the line-number check on its next sync. Muster has 3 citations to convert; Haul's were fixed under Haul issue 301. Recount on each `origin/main` before trusting those numbers.
- After 154: 155 (research; needs the localhost answer first, then the operator's VPS bill and plan, plus a cloud trial).

**Context:**
