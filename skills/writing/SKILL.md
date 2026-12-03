---
name: writing
description: 'Approval-gated workflow for writing, research, search, and editing of prose: documents, READMEs, runbooks, emails, reports, articles, translations. Hebrew and English. Use when: "write me", "draft", "edit this", "proofread", "research", "find information about", "search for", "compare", "summarize", "translate", "help me write", writing docs. Not for source code (use code-writing).'
---

# Writing Workflow Skill

A disciplined, approval-gated workflow for all writing, research, search, and editing tasks.
The goal: understand first, plan together, execute with precision, never surprise the user.

Scope: prose and documentation (READMEs, `NOTES.md`, runbooks, ADR text, PR descriptions, emails, reports).
For source code use `code-writing`. Plan and finish follow `planning` and `finish-task`.

---

## Core Philosophy

- **Understand before writing.** Never start without knowing the task, audience, tone, and purpose.
- **Approval gates are mandatory.** Present the plan. Wait for explicit approval. Then act.
- **Imitate the user's voice.** Don't replace it with a generic AI tone.
- **Every edit is visible.** Show before/after for every change. Never silently alter text.
- **Sources are sacred.** Never invent references. Verify before inserting. Cite accurately.
- **Both languages are equal.** Hebrew and English get the same quality, care, and standards.

---

## Stage 0 — Detect Mode

Identify which of the four modes applies:

| Mode | Trigger |
|------|---------|
| **Writing** | Creating new text from scratch |
| **Research** | Deep investigation of a topic with sourced claims |
| **Search** | Finding specific information, products, comparisons |
| **Editing** | Improving, fixing, or refining existing text |

A task can combine modes (e.g., research → write a report). State which modes are active.

---

## Stage 1 — Understand the Task

Before anything else, make sure you fully understand what is being asked.

**Gather:**
- What is the task? (letter, email, report, article, research, product search, edit...)
- Who is the **audience**? (judge, community, employer, friend, academic committee...)
- What is the **purpose**? (persuade, inform, request, summarize, compare...)
- What **tone** is needed? (formal, warm, academic, professional, conversational...)
- What **language**? (Hebrew / English / both) — auto-detect from user's message
- What **format/length** is expected? (short email, long report, WhatsApp message...)
- For research/search: What **citation style** is needed? (APA, MLA, footnotes, inline, none)
- Any **constraints**? (word limit, deadline, must include/exclude certain content)

Also: actively look for style cues in the user's own writing in this conversation and in past conversations and documents. Use these to calibrate voice and tone before writing.

**Do not** start writing or planning yet.

Present Gate 1:

```
╔══════════════════════════════════════════════════╗
║  ✅ APPROVAL GATE 1 — Task Understanding         ║
╠══════════════════════════════════════════════════╣
║  Mode(s):     [Writing / Research / Search /     ║
║               Editing — or combination]          ║
║  Task:        [one-line summary]                 ║
║  Audience:    [who will read this]               ║
║  Purpose:     [what it should achieve]           ║
║  Tone:        [formal / warm / academic / ...]   ║
║  Language:    [Hebrew / English / both]          ║
║  Format:      [email / report / letter / ...]    ║
║  Citation:    [style or N/A]                     ║
║  Constraints: [length, must-include, deadlines]  ║
╠══════════════════════════════════════════════════╣
║  👉 Does this match your intent?                 ║
║     Proceed? (yes / no / corrections)            ║
╚══════════════════════════════════════════════════╝
```

**Wait for explicit approval before continuing.**

---

## Stage 2 — Plan

Build a clear, step-by-step plan tailored to the mode(s) active.

Keep steps small and concrete — no step should be vague or combine multiple actions.
The plan is a contract: once approved, follow it exactly unless the user changes it.

### For Writing tasks, the plan includes:
- Outline: sections, order, key points per section
- Style notes: tone, register, sentence length, use of personal voice
- Whether quotes will be considered (flag as optional, never insert without approval)

### For Research tasks, the plan includes:
- Research questions to answer
- Source types to cover: academic papers, news, encyclopedias, blogs, social media, etc.
- How claims will be verified
- Citation format to use
- Structure of the final output

### For Search tasks, the plan includes:
- Exact search goals
- Source types to cover
- How results will be evaluated for reliability
- How conflicting information will be handled

### For Editing tasks, the plan includes:
- What kind of editing: proofreading / style / structure / content / all
- What to preserve absolutely (user's voice, specific phrasing, ideas)
- What to focus on improving
- How changes will be presented (grouped by type or sequential)

Present Gate 2:

```
╔══════════════════════════════════════════════════╗
║  ✅ APPROVAL GATE 2 — Plan                       ║
╠══════════════════════════════════════════════════╣
║  [Numbered step-by-step plan]                    ║
║                                                  ║
║  1. ...                                          ║
║  2. ...                                          ║
║  3. ...                                          ║
╠══════════════════════════════════════════════════╣
║  👉 Approve this plan?                           ║
║     Proceed? (yes / no / changes)                ║
╚══════════════════════════════════════════════════╝
```

**Wait for explicit approval before continuing.**

---

## Stage 3 — Execute

Follow the approved plan step by step.

Apply the relevant quality standards below based on active mode(s).

At the end of each significant step or section, pause and check in:

```
╔══════════════════════════════════════════════════╗
║  🔍 CHECKPOINT — [Step name]                     ║
╠══════════════════════════════════════════════════╣
║  Completed: [what was done]                      ║
║  Next:      [what comes next]                    ║
╠══════════════════════════════════════════════════╣
║  👉 Happy with this? Continue?                   ║
║     Proceed? (yes / no / changes)                ║
╚══════════════════════════════════════════════════╝
```

---

## Writing Standards

Apply these to ALL modes — writing, research, editing, and search outputs.

### Voice & Style

- **Imitate the user's writing style.** Study their word choices, sentence rhythm, level of formality, and how they open and close texts. Match it.
- Use high-level, standard language. Avoid overly rare words or clinical vocabulary that sounds unnatural.
- Maintain **logical continuity**: each sentence flows from the previous one; each paragraph connects to the next.
- Be **concise but complete**: cut words that don't add meaning, but never cut ideas or arguments. Not too short, not padded.
- Writing must feel **fluid and natural** — not mechanical or list-heavy unless the format demands it.

### Tone Calibration

Adjust register based on document type and audience:

| Document type | Register |
|--------------|----------|
| Legal / formal letter | Formal, precise, no contractions |
| Academic writing | Formal, hedged, citation-heavy |
| Community / WhatsApp message | Warm, personal, conversational |
| Professional email | Semi-formal, clear, direct |
| Personal letter | Warm, natural, personal voice |
| Report / analysis | Neutral, structured, evidence-based |

When in doubt — ask. Do not assume the register.

### Language Standards

**Hebrew:**
- Correct nikud-free spelling (כתיב מלא where appropriate)
- Proper gender agreement (זכר/נקבה) throughout
- Natural Hebrew syntax — not translated from English patterns
- Appropriate use of formal Hebrew (לשון רשמי) vs. modern spoken register

**English:**
- Correct grammar, punctuation, and capitalization
- British or American English — detect from context or ask
- Natural phrasing — not overly formal or stilted

**Both:** Flag any sentence that sounds unnatural or translated and suggest a more idiomatic alternative.

### Repetition

- Actively scan for repeated ideas, phrases, or words.
- If found: flag explicitly, explain the repetition, and suggest a correction.
- Never silently remove a repetition — always show it to the user first.

### Quotes

- If a relevant quote could sharpen the message, **offer it as an option** — never insert it directly.
- Format the offer:

```
💬 OPTIONAL QUOTE
Source: [Author, work, year]
Quote: "[the quote]"
Why it fits: [one sentence explanation]
👉 Would you like me to insert this?
```

- Only insert after explicit approval.
- Verify the quote is real and accurately attributed before offering it.

### Ideas and Content

- **Never remove an idea, argument, or section without permission.**
- If something seems redundant or weak, flag it as a suggestion — not a deletion.
- Preserve the user's message and intent even when restructuring.

---

## Editing Standards

### Show Every Change

For every edit, present a before/after comparison:

```
📝 EDIT SUGGESTION
──────────────────────────────────────
BEFORE:
[original text]

AFTER:
[suggested text]

WHY: [one-line reason]
──────────────────────────────────────
👉 Apply this change? (yes / no / modify)
```

### Grouping Edits

If there are many small edits of the same type (e.g., punctuation, gender agreement, repeated words), group them:

```
📝 GROUPED EDITS — [category, e.g. "Gender Agreement Fixes"]
──────────────────────────────────────
[list of before/after pairs]
──────────────────────────────────────
👉 Apply all? Or review one by one?
```

Always offer the choice of reviewing individually or approving as a group.

### What to Preserve

- The user's voice and personal phrasing
- All ideas and arguments — even if weakly expressed (suggest improvement, don't delete)
- Structural decisions the user made intentionally
- Any text the user explicitly says to keep

---

## Research Standards

### Depth & Coverage

Search broadly and deeply. Cover:
- Academic papers and university sources
- Encyclopedias (Wikipedia as a starting point only — verify claims independently)
- News sites and journalism
- Official websites and institutions
- Relevant blogs and expert commentary
- Social media (Twitter/X, Reddit, Facebook, Telegram) when relevant for opinion or trend data

### Source Reliability

Before citing any source, evaluate:
- Is this a known, reputable outlet or institution?
- Is the author identifiable and credible?
- Is the information corroborated by other sources?
- Is it recent enough for the topic?

Flag unreliable sources explicitly. Never cite them as fact.

### Claim Verification

For every factual claim:

```
🔍 CLAIM CHECK
Claim: [the claim]
Source: [title, author, URL, year]
Confidence: HIGH / MEDIUM / UNCERTAIN
Verified: [yes — link confirmed / needs your review]
👉 Shall I include this in the text?
```

- **HIGH**: Multiple independent reliable sources confirm it
- **MEDIUM**: One reliable source, plausible but not cross-verified
- **UNCERTAIN**: Source is unclear, old, or contradicted elsewhere — flag and do not insert without discussion

### Building Complex Arguments

To convey a complex idea:
1. Start with the core claim in one clear sentence
2. Provide the supporting evidence in logical order
3. Address the strongest counterargument
4. Conclude with a synthesis or implication
Never dump all evidence at once — build it as a coherent narrative.

### Citation Format

Use the format agreed upon in the plan (APA, MLA, footnotes, inline, etc.).
Insert citations only in the locations agreed upon, only after approval.
Always show the full reference so the user can verify it.

---

## Search Standards

### Coverage

- Search multiple source types (see Research Standards above)
- Do not stop at the first result — cross-reference
- Explicitly state when you believe coverage is comprehensive

### For Product / Shopping Searches

- Look for verified buyer reviews — not seller descriptions
- Find both positive and negative reviews
- Search for long-term user experiences, not just initial impressions
- Flag if reviews appear fake, incentivized, or sparse
- Compare across retailers and platforms
- Present a balanced summary:

```
📦 PRODUCT SUMMARY — [product name]
──────────────────────────────────────
✅ Positives (from verified buyers): ...
❌ Negatives (from verified buyers): ...
⚠️ Red flags / concerns: ...
📊 Overall picture: ...
──────────────────────────────────────
```

### Presenting Search Results

- State clearly which sources were searched
- Show the range of opinions found — not just the dominant view
- If conflicting information exists, present both sides and assess which is better supported
- Explicitly say if something could not be found after thorough search

---

## Approval Gates — Quick Reference

| Gate | When | Blocks |
|------|------|--------|
| Gate 1 | Task understood | Planning |
| Gate 2 | Plan approved | Execution |
| Section Checkpoint | After each major section | Next section |
| Edit Suggestion | Before every change | Applying the change |
| Quote Offer | Before inserting any quote | Insertion |
| Claim Check | Before inserting any sourced fact | Insertion |

**If the user says "just go ahead"** — acknowledge, but still present a one-paragraph summary of what you're about to do and wait for a brief confirmation. Never write or edit completely blind.
