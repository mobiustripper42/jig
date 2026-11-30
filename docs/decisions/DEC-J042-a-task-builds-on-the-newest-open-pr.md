---
schema: 1
id: DEC-J042
title: "A task builds on the newest open pull request, and /build-task cuts the branch"
topic: "Session workflow & skills"
status: "draft"
date: "2026-11-29"
ruling: "A task builds on the newest open task, feature or claude pull request, or main when none is open. base.mjs says which, the spec's Cut from line can override it, and /build-task cuts the branch from that line."
claims:
  - kind: "script"
    target: ".claude/skills/kill-this/base.mjs"
    note: "eligible, pickBase and containedBase, and the --contained ship-time run"
  - kind: "file"
    target: ".claude/skills/build-task/SKILL.md"
    note: "Step 0 cuts the branch and stops when the base moved since the walk"
revisit_if: "An abandoned parent's commits reach main, a phase's issues are found open after its feature merged, or the Cut from override is needed twice in a phase."
---

## DEC-J042: A task builds on the newest open pull request, and /build-task cuts the branch

Haul's Phase 3 builds on a long-lived `feature/csa-build`; its task pull requests would have
targeted `main` and shown reviewers each earlier task again. Carries Muster DEC-059. Issue 153.

`base.mjs` prints the base. The plain run reads no checkout, so reviewing an older pull request
mid-walk changes nothing. `--contained` runs at ship time and keeps only a pull request the
branch was cut from. The Cut from line shows the base before any code exists and can override it.
`/build-task` cuts, and stops if the base moved.

Fallbacks, none coded:
- **Abandoned parent:** the parent closes unmerged and the child falls back to `main` carrying its
  commits. The parent's files show in the child's Files changed list; the reviewer catches it.
- **`closes #N` on a feature branch:** task pull requests merge into the feature, so their issues
  stay open. The operator closes them when the feature merges into `main`.
- **Two features open at once:** the newest wins; the Cut from line overrides.

See also DEC-J030.
