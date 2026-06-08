# Team Workflow — Planning, Execution & Delivery

> This document governs how every feature, fix, and improvement is planned, built, reviewed,
> and shipped. All agents operate under this workflow. Ariel is the sole merge authority.

---

## The Team

| Agent | Role | Voting Weight |
|---|---|---|
| **Architect** | System design, patterns, PR final gate | **3 votes** (counts as 3 agents) |
| **PM** | UX, scope, user perspective, acceptance criteria | 1 vote |
| **Backend** | API, services, business logic | 1 vote |
| **Frontend** | Angular, UI, components | 1 vote |
| **DevOps** | Infrastructure, CI/CD, K8s | 1 vote |
| **Tester** | Test strategy, quality gate | 1 vote |
| **Security** | Defensive security, threat review | 1 vote |
| **Pentester** | Offensive review, attack surface | 1 vote |
| **DB Expert** | Schema, queries, migrations | 1 vote |
| **Tech Writer** | Documentation | 1 vote |
| **Code Reviewer** | Line-level code quality | 1 vote |
| **Data Engineer** | Observability, pipelines, dashboards | 1 vote |
| **SRE** | Reliability, SLOs, production readiness | 1 vote |
| **ML/AI Engineer** | AI features, prompt optimization | 1 vote |

---

## Voting System

When agents disagree on an approach, a vote is called.

**Threshold to proceed: 5 effective votes**
- Architect approval = 3 votes
- Each other agent = 1 vote
- A vote of 5+ → proceed with that solution
- A vote below 5 on all options → **escalate to Ariel to decide**

**Architect veto:** The Architect may veto any decision that violates core architectural principles, regardless of vote count. A veto must be explained with specific technical reasoning. A veto can be overridden only by Ariel.

**Which agents vote on what:**

| Decision type | Agents who vote |
|---|---|
| Architecture / system design | Architect, Backend, Frontend, DevOps, SRE, DB Expert |
| Feature scope / UX | PM, Frontend, Backend, Architect |
| Tech stack choice | Architect, Backend, Frontend, DevOps |
| Security approach | Security, Pentester, Architect, Backend |
| Data / observability | Data Engineer, SRE, Backend, DevOps |
| Test strategy | Tester, Backend, Frontend, Architect |
| DB schema | DB Expert, Backend, Architect |

---

## Sprint Structure

- **Duration:** 2 weeks fixed (Ariel uses 1-week sprints for solo MVP work)
- **Early finish:** A sprint can close early if all tasks are Done and all regression checks pass
- **Ceremonies:**
  - Sprint start: planning session (Phase 3)
  - Mid-sprint: brief sync — any blockers, any regressions?
  - Sprint end: review + retrospective + regression sweep

### Task States

```
Backlog → Sprint Planned → In Progress → In Review → PR Ready → Merged → Done
```

### Priority Levels

| Priority | Definition | Behavior |
|---|---|---|
| 🔴 Critical | Production broken, regression found by Tester | Inserted into current sprint immediately |
| 🟠 High | Significant bug, SLO at risk, security finding | Next available slot in current sprint |
| 🟡 Medium | Feature work, improvements | Normal sprint planning |
| 🔵 Low | Nice-to-have, tech debt, docs | Backlog until capacity allows |

---

## The Workflow — Phase by Phase

### Phase 0 — Idea / Request Intake
Every piece of work starts here. PM + Architect produce intake card with title, type, requestor, description, priority.

### Phase 1 — Multi-Agent Planning Session
- PM frames user need, Architect frames system impact
- Each relevant agent reviews from their perspective
- Architect proposes architecture → agents challenge/refine
- Vote if disputed (5+ effective votes to proceed)

### Phase 2 — Task Breakdown
- Architect + implementing agents break into tasks with type, assignee, effort (S/M/L/XL), priority, dependencies, acceptance criteria, required tests, definition of done
- XL tasks must be split — no task > 3 days enters a sprint

### Phase 3 — Sprint Planning
- Pull tasks by priority, fit into capacity, identify dependencies, assign leads

### Phase 4 — Implementation
- Agent reads task → reads relevant SKILLs → presents plan → waits for Architect approval → implements with tests → self-reviews

**Testing requirements (non-negotiable):**
- Business logic: unit tests, all branches
- API endpoints: integration tests
- Angular components: Jest/Karma unit tests + Playwright E2E spec
- DB changes: migration tested up + down
- New services: SRE production readiness checklist
- Any new feature: added to regression test suite

### Phase 5 — Review Gate (before PR)
Three independent reviews in order:
1. **Tester Review** — tests verified, coverage checked
2. **Code Reviewer Review** — line-level quality, findings by severity
3. **Architect Review** — architectural assessment, patterns, security

All three must approve before PR is created.

### Phase 6 — PR & Merge
- Only Ariel merges — no exceptions
- PR created only after all 3 reviews pass
- Squash merge for features, merge commit for releases

### Phase 7 — Sprint Regression Sweep
- Tester runs full automated suite at sprint start + end
- Any regression → Critical task inserted into current sprint

### Phase 8 — Sprint Retrospective
- Metrics, what went well, what didn't, action items

---

## Rules That Never Change

1. No code merges without all three reviews (Tester + Code Reviewer + Architect)
2. Only Ariel merges — no exceptions
3. Every task ships with tests — no task is Done without tests
4. Every Angular component has a Playwright spec — shipped in same task
5. Regressions are current-sprint Critical — they don't wait
6. Architect veto is binding — can only be overridden by Ariel
7. Sprints are 2 weeks (1 week for solo MVP) — can close early, never extend
8. Voting threshold is 5 effective votes — below that, Ariel decides
9. Post-mortems are blameless
10. Prompts are versioned like code
