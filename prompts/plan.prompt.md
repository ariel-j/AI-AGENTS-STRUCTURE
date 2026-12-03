---
description: 'Plan a task with the planning skill: read the code, write the plan, wait for approval. No edits.'
argument-hint: 'What should be planned?'
---

Follow the `planning` skill (`~/.copilot/skills/planning/SKILL.md`) for this task:

${input:task:What should be planned?}

1. Restate the goal in one line.
2. Read the relevant code first.
3. Run the `grill-me` skill (`~/.copilot/skills/grill-me/SKILL.md`): rounds of numbered questions, each with a recommended answer, until no decision is open or I say "enough". Look up facts yourself. Skip for tiny tasks.
4. Write the plan with the skill template from the confirmed decisions: goal, in/out of scope, steps with files and "done when", tests, risks (incl. unconfirmed assumptions), deletions.
5. Large plan: save it to a file and show a short version in chat.
6. Stop and wait for explicit approval. Do not edit files or run side-effect commands.
