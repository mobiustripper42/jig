---
schema: 1
id: DEC-J042
title: "A task builds on the newest open pull request, and /build-task cuts the branch"
topic: "Session workflow & skills"
status: "active"
date: "2026-11-29"
ruling: "A task builds on the newest open task, feature or claude pull request, or main when none is open. base.mjs says which, the spec's Cut from line can override it, and /build-task cuts the branch from that line."
claims:
  - kind: "script"
    target: ".claude/skills/kill-this/base.mjs"
    note: "The picker and its --contained ship-time run"
  - kind: "file"
    target: ".claude/skills/build-task/SKILL.md"
    note: "Step 0 cuts the branch"
revisit_if: "An abandoned parent's commits reach main, a phase's issues are found open after its feature merged, or the Cut from override is needed twice in a phase."
---

## DEC-J042: A task builds on the newest open pull request, and /build-task cuts the branch

Haul's Phase 3 builds on `feature/csa-build`; its tasks would have targeted `main`.
Carries Muster DEC-059. Issue 153.

The plain run reads no checkout, so reviewing an older pull request mid-walk changes nothing.
`--contained` keeps only the one the branch was cut from. `/build-task` cuts, and stops if the
base moved. A hotfix during a feature is the Cut from override's case. Merge commits only: squash
or rebase leaves a stacked child holding its parent's old commits. The cap of three open goes.

Fallbacks, none coded:
- **Abandoned parent:** the child falls back to `main` carrying the parent's commits; its Files
  changed list shows them, and the reviewer catches it.
- **`closes #N` on a feature branch:** task pull requests merge into the feature, so their issues
  stay open. The operator closes them when the feature merges into `main`.
- **Two features open:** the newest wins; the Cut from line overrides.
- **Two tasks cut from one parent at once:** the later can target its sibling. The receipt's base
  row shows it; edit the base on GitHub.

See also DEC-J030.
