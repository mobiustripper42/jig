---
schema: 1
id: DEC-J041
title: "The hand-back sample and /sample are removed"
topic: "Session workflow & skills"
status: "active"
date: "2026-11-28"
ruling: "No skill picks or prints a sample of tests and functions at the hand-back, and /sample is gone. Suspect tests get a one-time quiz of random tests when they look suspect."
claims:
  - kind: "file"
    target: ".claude/skills/kill-this/SKILL.md"
    note: "Steps 5 and 6, with no sample"
supersedes:
  - DEC-J032
revisit_if: "A pattern of tests that assert nothing reaches a merge and is found later, which a sample at the hand-back would have shown."
---

## DEC-J041: The hand-back sample and /sample are removed

The operator, 2026-11-28: "I don't think sampling is working out. It was aspirational, but I'm not
following thru." Since DEC-J032 (2026-11-18), about 39 samples printed in Muster and Haul. Haul
answered 3 and Muster none. The 12 lines answered across jig and Haul were all marked real, none
waste, and DEC-J032's revisit point of about 20 answered samples was never reached. The block at
the end of every hand-back, skipped every time, was a cost of its own.

The fallback is the one-time quiz of random tests that found Haul's word tests, run again when
tests look suspect. Session files keep their old `**Sample:**` lines as history. Issue #150.
Supersedes DEC-J032.
