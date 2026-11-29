---
schema: 1
id: DEC-J040
title: "Every uncommon case is weighed on rarity, risk and burden before it is coded"
topic: "Session workflow & skills"
status: "draft"
date: "2026-11-28"
ruling: "The spec walk's third stop weighs each uncommon case, and what the change breaks elsewhere, on how often, how bad, and what code would carry. Each ends in a criterion or a named fallback with a revisit line; the fallback is the default."
claims:
  - kind: "file"
    target: ".claude/skills/build-task/task-spec.md"
    note: "Stop 3 and the Rarity, risk and burden section"
  - kind: "file"
    target: "scaffold/claude/CLAUDE-context.md"
    note: "The Never silently section"
revisit_if: "A fallback recurs past its revisit line twice without being coded, or most specs in a phase answer the stop \"None\"."
---

## DEC-J040: Every uncommon case is weighed on rarity, risk and burden before it is coded

Specs built code for every case that could occur. The operator, 2026-11-26: "we just build
everything because we write code." Haul issue 235 specced a guard for about one load in a hundred,
which a refresh fixes, and it cost every user a vanishing button and a flipping Save. Background and incidents: issue #148.

Trialled by paste-in on Haul issues 272, 262, 263 and Muster issues 1295, 1236, 1238, 1279.
Muster 1295 closed not planned after one pass. Haul 262's best find was breakage elsewhere, a
table's padding on every phone view. Muster 1236 showed the summary-first shape and that a case
with no cause drops its criteria. The rules, and which trial each came from, are in issue #149.

Sources: the risk matrix, risk treatment, a risk register's review trigger, and "you aren't gonna need it", applied per
case at spec time.

Known risks (issue #148): the burden moves to the operator one spec at a time and nobody sees the
total; fallbacks go stale like rarely run code; the stop becomes a ritual of "None". The revisit
line and `revisit_if` watch the last two. See also DEC-J030.
