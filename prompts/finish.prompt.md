---
description: 'Finish the current task with the finish-task skill: verify plan vs diff, run checks, clean up, report edits and why.'
---

Follow the `finish-task` skill (`~/.copilot/skills/finish-task/SKILL.md`) for the current task:

1. Compare the approved plan with the actual diff, step by step.
2. Run build, tests, and lint. Report real results, not assumptions.
3. Remove leftovers: debug prints, commented-out code, stray TODOs, temp files.
4. Check that docs and `NOTES.md` match the changed behavior.
5. Deliver the final report from the skill: edits after approval with why, deviations with why, verification results, follow-ups.

Do not push, merge, or commit unless explicitly asked.
