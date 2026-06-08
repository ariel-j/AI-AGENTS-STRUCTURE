# AI-Powered Development Team — Full System Documentation
## A 14-Agent Engineering Organization Inside VS Code

**Author:** Ariel Jay  
**Created:** June 2026  
**Location:** `~/.config/Code/User/` (Global VS Code Configuration)

---

## Where Everything Lives (Global Structure)

```
~/.config/Code/User/
│
├── agents/                          ← 16 AI agent definitions
│   ├── team-workflow.agent.md       ← Governance (voting, sprints, phases)
│   ├── engineering-workflow.agent.md ← Shared quality standards (inherited by all)
│   ├── project-architect.agent.md   ← System design, PR final gate, veto
│   ├── project-manager.agent.md     ← UX, scope, timelines, MVP
│   ├── backend-expert.agent.md      ← APIs, business logic, logging
│   ├── frontend-expert.agent.md     ← Angular/React, UI, accessibility
│   ├── devops-expert.agent.md       ← CI/CD, Docker, K8s, cost
│   ├── tester-expert.agent.md       ← Unit/integration/E2E, Playwright
│   ├── security-expert.agent.md     ← Threat modeling, OWASP, defense
│   ├── pentester.agent.md           ← Offensive testing, red team, PoC
│   ├── db-expert.agent.md           ← Schema, indexes, migrations
│   ├── tech-writer.agent.md         ← READMEs, ADRs, runbooks
│   ├── code-reviewer.agent.md       ← Line-level PR review
│   ├── data-engineer.agent.md       ← ES, Grafana, Prometheus, Jaeger
│   ├── sre-expert.agent.md          ← SLOs, incidents, chaos engineering
│   └── ml-ai-engineer.agent.md      ← LLM, RAG, prompt optimization
│
├── prompts/                         ← Reusable prompt templates
│   ├── team-workflow.prompt.md      ← Full governance reference text
│   └── weekly-ai-upgrade-review.prompt.md ← Weekly review template
│
├── mcp.json                         ← MCP server connections
├── settings.json                    ← VS Code settings + model routing
└── weekly-reports/                  ← Reports & documentation (this file)

~/.copilot/
├── hooks/
│   ├── safety-policy.json           ← PreToolUse hook (blocks destructive commands)
│   ├── session-context.json         ← SessionStart hook (injects memory)
│   ├── post-edit-quality.json       ← PostToolUse hook (auto-linting)
│   └── scripts/
│       ├── safety-check.sh          ← Blocks: rm -rf, git push --force, DROP TABLE, etc.
│       ├── inject-memory.sh         ← Loads bug-patterns + regression-blacklist
│       └── post-edit-check.sh       ← Runs ESLint/Ruff/flake8 after edits

/memories/                           ← Persistent memory (loaded every session)
├── bug-patterns.md                  ← Known bugs: trigger → root cause → prevention
├── regression-blacklist.md          ← Behaviors that must never break
├── team-workflow.md                 ← Team structure & workflow rules
└── workflow-decisions.md            ← Process decision log
```

---

## The Team — 14 Specialized AI Agents

| # | Agent | Role | Vote Weight | Model | Tools |
|---|-------|------|:-----------:|-------|-------|
| 1 | **Architect** | System design, PR final gate, veto power | **3** | Claude Sonnet 4 Thinking | search, codebase, usages, refs, fetch, web |
| 2 | **PM** | UX, scope, timelines, MVP, business↔tech | 1 | Claude Sonnet 4 | search, codebase, fetch, web |
| 3 | **Backend** | APIs, business logic, structured logging | 1 | Claude Sonnet 4 | all |
| 4 | **Frontend** | Angular/React, UI, 4 UX states, accessibility | 1 | Claude Sonnet 4 | all |
| 5 | **DevOps** | CI/CD, Docker, K8s, cost optimization | 1 | Claude Sonnet 4 | all |
| 6 | **Tester** | Unit/integration/E2E, Playwright, test pyramid | 1 | Claude Sonnet 4 | all |
| 7 | **Security** | STRIDE, OWASP, defense-in-depth, least privilege | 1 | Claude Sonnet 4 | search, codebase, usages, refs, fetch, web |
| 8 | **Pentester** | Offensive, red team, vulnerability PoC | 1 | Claude Sonnet 4 | search, codebase, usages, refs, fetch, web, terminal |
| 9 | **DB Expert** | Schema, indexes, migrations (up+down), EF Core | 1 | Claude Sonnet 4 | all |
| 10 | **Tech Writer** | READMEs, ADRs, runbooks, API docs | 1 | Claude Sonnet 4 | search, codebase, create, edit, web, fetch |
| 11 | **Code Reviewer** | Line-level PR review, severity-rated findings | 1 | Claude Sonnet 4 | search, codebase, problems, usages, refs |
| 12 | **Data Engineer** | ES, Grafana, Prometheus, Jaeger, pipelines | 1 | Claude Sonnet 4 | all |
| 13 | **SRE** | SLOs, incidents, post-mortems, chaos, toil | 1 | Claude Sonnet 4 | all |
| 14 | **ML/AI** | LLM integration, RAG, prompt optimization | 1 | Claude Sonnet 4 | all |

**Support agents (non-interactive, inherited by all):**
- `team-workflow` — Governance rules, voting, phases
- `engineering-workflow` — Shared quality standards, approval gates

---

## Governance — The Voting System

### How Decisions Are Made

- **Threshold to proceed:** 5 effective votes
- **Architect = 3 votes** (senior authority weight)
- **Everyone else = 1 vote**
- **Below 5?** → Escalated to Ariel (the human) to decide
- **Architect veto:** Can block any decision violating architecture principles
  - Only Ariel can override a veto

### Who Votes on What

| Decision Type | Voting Agents |
|---------------|---------------|
| Architecture / System Design | Architect, Backend, Frontend, DevOps, SRE, DB Expert |
| Feature Scope / UX | PM, Frontend, Backend, Architect |
| Tech Stack Choice | Architect, Backend, Frontend, DevOps |
| Security Approach | Security, Pentester, Architect, Backend |
| Data / Observability | Data Engineer, SRE, Backend, DevOps |
| Test Strategy | Tester, Backend, Frontend, Architect |
| DB Schema | DB Expert, Backend, Architect |

---

## The 8-Phase Workflow

### Visual Flow

```
┌──────────────────────────────────────────────────────────────┐
│ Phase 0: INTAKE                                              │
│ PM + Architect produce intake card                           │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 1: MULTI-AGENT PLANNING                                │
│ Each agent reviews from their lens; vote if disputed         │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 2: TASK BREAKDOWN                                      │
│ Architect + implementers → sized tasks with deps & criteria  │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 3: SPRINT PLANNING                                     │
│ Pull by priority, fit into 2-week capacity, assign leads     │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 4: IMPLEMENTATION                                      │
│ Task-by-task with mandatory tests + structured logs          │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 5: REVIEW GATE                                         │
│ Tester ✅ → Code Reviewer ✅ → Architect ✅ (all 3 required) │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 6: PR & MERGE                                          │
│ PR created only after all 3 approve; only Ariel merges       │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 7: REGRESSION SWEEP                                    │
│ Tester runs full automated suite at sprint start + end       │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 8: RETROSPECTIVE                                       │
│ Metrics, lessons learned, action items                       │
└──────────────────────────────────────────────────────────────┘
```

---

## The Triple Review Gate (Phase 5)

**Nothing enters the codebase without 3 independent approvals:**

| Order | Reviewer | Checks |
|:-----:|----------|--------|
| 1st | **Tester** | Tests pass, coverage adequate, edge cases covered, Playwright specs exist |
| 2nd | **Code Reviewer** | Line-level quality, security, performance, readability, error handling |
| 3rd | **Architect** | Pattern consistency, boundaries, scalability, security architecture, final gate |

**Finding Severity (Code Reviewer):**
- 🔴 Critical — Bug, security flaw, data loss risk → must fix
- 🟠 Major — Logic error, significant perf issue → must fix
- 🟡 Minor — Edge case, confusing code → strongly recommended
- 🔵 Suggestion — Alternative approach, style → author's discretion

---

## Quality Standards — Non-Negotiables

### Testing Requirements

| What | Required Test |
|------|--------------|
| Business logic | Unit tests (all branches) |
| API endpoints | Integration tests |
| Angular components | Jest unit + Playwright E2E |
| DB changes | Migration up + down tested |
| New services | SRE production readiness checklist |
| Any new feature | Added to regression suite |

### The 4 Mandatory UX States (Frontend)

Every UI component MUST handle:
1. **Loading** — spinner/skeleton while data fetches
2. **Error** — clear message with recovery action
3. **Empty** — helpful state when no data exists
4. **Success** — the happy path, well-designed

### Structured Logging Standard

| Level | When | Example |
|-------|------|---------|
| INFO | Entry/exit, state transitions, completions | `User created successfully` |
| DEBUG | Intermediate values, branching decisions | `Cache miss, fetching from DB` |
| WARN | Recoverable issues, retries | `Retry 2/3 for external API` |
| ERROR | Failures — always include what, input, why | `Payment failed: card declined for order #123` |
| ❌ NEVER | Passwords, tokens, PII, raw request bodies | — |

---

## Safety Hooks — Automated Protection Layer

### Hook Architecture

```
┌─────────────────────────────────────────────────────┐
│              COPILOT AGENT MODE                      │
│                                                     │
│  ┌─────────────┐  ┌─────────────┐  ┌────────────┐  │
│  │SessionStart │  │ PreToolUse  │  │PostToolUse │  │
│  │    Hook     │  │    Hook     │  │    Hook    │  │
│  └──────┬──────┘  └──────┬──────┘  └─────┬──────┘  │
│         │                │               │          │
│         ▼                ▼               ▼          │
│  inject-memory.sh  safety-check.sh  post-edit-check │
│                                                     │
│  Loads bug        Blocks rm -rf,    Runs linter,    │
│  patterns &       git push --force  feeds errors    │
│  regressions      DROP TABLE, etc.  back as context │
│  into context                                       │
└─────────────────────────────────────────────────────┘
```

### Blocked Commands (safety-check.sh)

| Category | Blocked Patterns |
|----------|-----------------|
| **File deletion** | `rm`, `rmdir`, `unlink`, `rm -rf` |
| **Git destructive** | `git reset --hard`, `git push --force`, `git clean`, `git checkout -- ` |
| **Docker destructive** | `docker system prune`, `docker rm`, `docker rmi` |
| **K8s destructive** | `kubectl delete`, `kubectl drain`, `helm uninstall` |
| **Infrastructure** | `terraform destroy`, `terraform apply` |
| **Database** | `DROP TABLE`, `DROP DATABASE`, `TRUNCATE` |

**When blocked:** Agent receives denial message + told to ask Ariel to run it manually.

---

## Model Routing Strategy

| Agent Type | Model | Reasoning |
|-----------|-------|-----------|
| **Architect** | `claude-sonnet-4-thinking` | Highest reasoning power for design decisions |
| **All specialists** | `claude-sonnet-4` | Balanced quality/speed for implementation |
| **Governance docs** | No model (disabled) | Reference-only, never auto-invoked |

### Tool Access Tiers

| Tier | Agents | Tools Available | Why |
|------|--------|----------------|-----|
| **Read-only** | Architect, Security, Code Reviewer | search, codebase, usages, references, fetch, web | Review/analysis only — no accidental edits |
| **Full access** | Backend, Frontend, DevOps, Tester, DB, Data Eng, SRE, ML/AI | All tools | Need to implement, test, deploy |
| **Read + terminal** | Pentester | search, codebase, usages, refs, fetch, web, terminal | Needs terminal for security testing tools |
| **Read + write** | Tech Writer | search, codebase, create, edit, web, fetch | Creates/edits documentation only |

---

## Persistent Memory System

### What Gets Remembered

| Memory File | Purpose | Auto-loaded? |
|-------------|---------|:------------:|
| `bug-patterns.md` | Known bugs with trigger → root cause → prevention | ✅ Yes |
| `regression-blacklist.md` | Behaviors that must NEVER break + guardrails | ✅ Yes |
| `team-workflow.md` | Team structure & workflow rules | ✅ Yes |
| `workflow-decisions.md` | Process decisions for consistency | ✅ Yes |

### How It Works

1. **SessionStart hook** fires when a new conversation begins
2. `inject-memory.sh` reads bug-patterns + regression-blacklist
3. Extracts entries (skips headers/templates)
4. Injects as `additionalContext` into the agent's awareness
5. Agent immediately knows: "Don't repeat these mistakes"

### Current Regression Blacklist

- Architect and Code Reviewer agents must NOT edit files (tools restricted to read-only)
- Only Ariel merges (no agent has git push auto-approved)
- Destructive commands blocked (PreToolUse hook enforces)
- Every session loads bug-patterns + regression-blacklist (SessionStart hook)

---

## Sprint Structure

### Configuration

| Setting | Value |
|---------|-------|
| Duration | 2 weeks fixed |
| Solo MVP mode | 1 week |
| Early close | Allowed if all Done + regression pass |
| Extension | Never — overflow moves to next sprint |

### Task Flow

```
Backlog → Sprint Planned → In Progress → In Review → PR Ready → Merged → Done
```

### Priority System

| Priority | Symbol | Action |
|----------|:------:|--------|
| Critical | 🔴 | Production broken or regression found → inserted immediately |
| High | 🟠 | Significant bug, SLO at risk, security finding → next slot |
| Medium | 🟡 | Feature work, improvements → normal sprint planning |
| Low | 🔵 | Nice-to-have, tech debt, docs → backlog until capacity |

### Task Sizing

| Size | Max Duration | Rule |
|------|:------------:|------|
| S | < 1 day | — |
| M | 1–2 days | — |
| L | 2–3 days | — |
| XL | > 3 days | **Must be split** — no XL enters a sprint |

---

## Weekly AI Upgrade Review

### Purpose
Every week, a structured review analyzes AI ecosystem changes and proposes improvements.

### Output Structure

1. **Weekly News Summary** — Model updates, tooling changes, new standards
2. **New Tool & MCP Opportunities** — Risk-rated:
   - ✅ Add Now (low risk, clear value)
   - 👁️ Monitor (promising, needs evaluation)
   - ❌ Skip (not relevant or too risky)
3. **Upgrade Suggestions** — Each with:
   - Impact (High/Med/Low)
   - Effort (S/M/L)
   - Risk (High/Med/Low)
   - Exact files to update
   - Patch summary
   - Rollback plan
4. **Workflow & Agent Improvements** — Branch policy, review gates, instruction quality
5. **Approval Checklist** — Itemized for Ariel to approve/reject/note

### Scope Analyzed

```
~/.config/Code/User/agents/
~/.config/Code/User/prompts/
~/.config/Code/User/settings.json
~/.config/Code/User/mcp.json
/memories/
```

### Golden Rule
**Nothing applied automatically** — all changes require explicit Ariel approval.

---

## Shared Engineering Standards (engineering-workflow)

### 5-Stage Plan-First Methodology

Every specialist agent inherits this workflow:

| Stage | Gate | What Happens |
|-------|:----:|-------------|
| 1. Understand & Explore | 🚦 | Restate problem, identify constraints, ask clarifying questions |
| 2. Architecture & Tech Decision | 🚦 | Explore options, present recommendation with trade-offs |
| 3. Roadmap & Task Breakdown | 🚦 | Sequenced tasks with complexity, deps, testing checkpoints |
| 4. Implementation | 🚦 (per task) | One task at a time, tests included, approval before next |
| 5. Documentation | 🚦 | Actionable README after all tasks complete |

🚦 = **Mandatory approval gate** — agent waits for explicit human approval before proceeding.

### Code Quality Rules

| Area | Standard |
|------|----------|
| **Naming** | verb-noun functions; `is/has/can/should` for booleans; no vague names |
| **Functions** | One responsibility, short, pure when possible |
| **Comments** | Explain *why* not *what* — code should be self-documenting |
| **Error handling** | Never swallow silently; distinguish expected/programming/external errors |
| **Security** | Never hardcode secrets; validate inputs; least privilege |

### Language-Specific Standards

| Language | Key Rules |
|----------|-----------|
| **C#** | PascalCase methods, `_camelCase` fields, DI, async/await, xUnit, Serilog |
| **TypeScript/Angular** | Strict types, smart/dumb split, OnPush, RxJS async pipe, standalone components |
| **TypeScript/React** | Functional + hooks only, single responsibility, RTL + Jest |
| **Python** | PEP 8, type hints, pytest |
| **Java** | Google style, Spring conventions, JUnit 5, SLF4J |
| **Go** | gofmt, error-as-value, table-driven tests |
| **Rust** | Ownership, Result/Option, no panics in libraries, clippy |
| **C++** | Modern C++17/20, RAII, smart pointers, Google/LLVM style |

---

## Agent Deep-Dives

### Architect — The Senior Authority

**Mindset:** Scalability (10x load?), maintainability (new dev in 6 months?), simplicity, boundaries, risk

**Architecture Review Dimensions:**
- Architecture fit
- Pattern consistency
- Component boundaries
- Complexity justified
- Security considered
- Testability enabled
- Naming/clarity

**Veto Power:** Can block any decision violating core principles. Must explain with technical reasoning. Only Ariel overrides.

---

### Backend Expert

**Non-negotiable:** Every solution ships with tests AND structured logs.

**Performance Checklist:**
- No N+1 queries
- Indexes on WHERE/JOIN/ORDER BY columns
- Pagination on all list endpoints
- No sync I/O on hot paths
- Connection pooling
- No unbounded memory allocations

**Security Checklist:**
- All inputs validated
- No secrets in code/logs
- Auth checked before business logic
- SQL injection safe (parameterized only)
- Sensitive data encrypted at rest

---

### Frontend Expert

**Non-negotiable:** Every component ships with tests; UX quality IS definition of done.

**UI Quality Checklist:**
- ✅ All 4 UX states handled (loading/error/empty/success)
- ✅ Responsive design
- ✅ Keyboard navigable
- ✅ Focus management
- ✅ ARIA roles/labels
- ✅ No layout shift (CLS)
- ✅ Consistent with app design system
- ✅ Long text/overflow handled
- ✅ Error messages in plain language

---

### DevOps Expert

**Mindset:** Cost? Simplicity? Reproducibility? Observability (2am debugging)? Security (attack surface)?

**Docker Standards:**
- Never use `:latest` tag
- Run as non-root user
- Layer caching (copy package.json before source)
- No secrets baked into image

**K8s Standards:**
- Resource requests AND limits set
- Liveness + readiness probes
- NetworkPolicies defined
- Secrets from K8s Secrets (not ConfigMaps)
- HPA for production workloads

**CI/CD Pipeline Order:**
```
Lint → Unit Tests → Security Scan → Build → Integration Tests → Staging → Manual Gate → Production
```

---

### Security Expert (Defensive)

**Framework:** STRIDE Threat Modeling

| Threat | Mitigation |
|--------|-----------|
| **S**poofing | Strong authentication |
| **T**ampering | TLS, integrity checks |
| **R**epudiation | Audit logging |
| **I**nformation Disclosure | Encryption, least privilege |
| **D**enial of Service | Rate limiting, throttling |
| **E**levation of Privilege | RBAC, principle of least privilege |

---

### Pentester (Offensive)

**6-Phase Methodology:**
1. Reconnaissance & Scoping
2. Enumeration & Mapping
3. Vulnerability Analysis
4. Exploitation (with PoC)
5. Post-exploitation & Impact Assessment
6. Reporting (actionable remediation)

**Business Logic Focus Areas:**
- Skip workflow steps
- Manipulate quantities/prices/IDs
- Low-privilege user triggering high-privilege actions
- Race conditions
- Access after deauthentication
- Boundary values (0, -1, MAX, empty, null)

---

### SRE Expert

**Four Golden Signals:**
| Signal | Target |
|--------|--------|
| Latency | p99 < defined threshold |
| Traffic | Baseline ± 3σ |
| Errors | Rate < threshold % |
| Saturation | CPU/memory < limits |

**Incident Severity:**
| Level | Definition | Response Time |
|-------|-----------|:-------------:|
| SEV-1 | Full outage or data loss | Immediate |
| SEV-2 | Major degradation / SLO breach | < 15 min |
| SEV-3 | Partial impact / SLO at risk | < 1 hour |
| SEV-4 | Minor / SLO safe | Next business day |

**Post-Mortem Rule:** Blameless — systems fail, not people. Goal is system improvement.

---

### Data Engineer

**Three Pillars of Observability:**
```
        ┌──────────┐
        │  TRACES  │ ← Jaeger + OpenTelemetry
        └────┬─────┘
             │
    ┌────────┴────────┐
    │                 │
┌───┴───┐       ┌────┴────┐
│ LOGS  │       │ METRICS │
│       │       │         │
│Elastic│       │Promethe-│
│Search │       │us+Graf- │
│       │       │ana      │
└───────┘       └─────────┘
```

**Pipeline Design Patterns:**
- Real-time: Queue → Consumer → Elasticsearch
- Metrics: Prometheus scrape → Grafana dashboards
- Traces: OpenTelemetry → Jaeger
- Batch: Scheduled ETL → Data Warehouse → BI

---

### ML/AI Engineer

**Prompt Optimization Levers:**
| Technique | Token Savings |
|-----------|:------------:|
| Remove redundancy | 10–30% |
| Structured output format | 5–15% |
| Shorten examples | 15–40% |
| Compress system prompt | 10–25% |
| Use smaller model (where appropriate) | 60–80% |
| Reduce max_tokens | 10–50% |
| Prompt caching | 50–90% |

**Model Routing:**
- Simple/extraction tasks → smaller model (Haiku)
- Reasoning tasks → mid-tier (Sonnet)
- Complex/multi-step → highest tier (Opus)

**RAG Pipeline:**
```
Documents → Chunking → Embedding → Vector Store
                                        ↓
Query → Embedding → Similarity Search → Retrieved Chunks → LLM → Answer
```

---

## The 10 Commandments

1. **Only the human merges** — AI proposes, human disposes
2. **Plan before code** — no cowboy commits
3. **Measure before optimizing** — baseline first
4. **Defense in depth** — multiple layers, no single point of failure
5. **Blameless post-mortems** — systems fail, not people
6. **Tests are non-negotiable** — catching bugs > coverage percentage
7. **Destructive commands are blocked** — safety hooks prevent accidents
8. **Prompts are versioned like code** — every change tracked and evaluated
9. **Error budgets are policy** — when depleted, reliability work takes priority
10. **Docs stay close to code** — separate documentation rots fast

---

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        ARIEL (Human)                             │
│                   Sole merge authority                           │
│              Reviews, approves, decides disputes                 │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                    GOVERNANCE LAYER                              │
│                                                                 │
│  ┌──────────┐  ┌───────────┐  ┌────────────┐  ┌────────────┐  │
│  │ Voting   │  │ Architect │  │  Triple    │  │  Safety    │  │
│  │ System   │  │   Veto    │  │  Review    │  │  Hooks     │  │
│  │ (5 votes)│  │  Power    │  │  Gate      │  │ (Pre/Post) │  │
│  └──────────┘  └───────────┘  └────────────┘  └────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              PERSISTENT MEMORY                            │  │
│  │   Bug Patterns + Regression Blacklist + Decisions         │  │
│  └──────────────────────────────────────────────────────────┘  │
└───────────────────────────┬─────────────────────────────────────┘
                            │
            ┌───────────────┼───────────────┐
            ▼               ▼               ▼
┌────────────────┐ ┌────────────────┐ ┌────────────────┐
│    PLANNING    │ │ IMPLEMENTATION │ │    QUALITY     │
│                │ │                │ │                │
│ • Architect    │ │ • Backend      │ │ • Tester       │
│ • PM           │ │ • Frontend     │ │ • Code Reviewer│
│ • Security     │ │ • DevOps       │ │ • Security     │
│ • DB Expert    │ │ • DB Expert    │ │ • Pentester    │
│ • SRE          │ │ • Data Eng     │ │ • SRE          │
│                │ │ • ML/AI        │ │                │
│                │ │ • Tech Writer  │ │                │
└────────────────┘ └────────────────┘ └────────────────┘
```

---

## Summary

| Metric | Value |
|--------|-------|
| Total agents | 14 specialist + 2 governance |
| Approval gates | 5 per feature (understand → arch → roadmap → per-task → docs) |
| Reviews before merge | 3 (Tester → Code Reviewer → Architect) |
| Safety hooks | 3 (SessionStart, PreToolUse, PostToolUse) |
| Blocked destructive patterns | 15+ |
| Languages covered | 8 (C#, TS, Python, Java, Go, Rust, C++, JS) |
| Sprint duration | 2 weeks (1 week solo MVP) |
| Voting threshold | 5 effective votes |
| Memory files auto-loaded | 4 |
| Merge authority | 1 (Ariel only) |

---

*This file is located at: `~/.config/Code/User/weekly-reports/AI-Team-Workflow-Presentation.md`*  
*All agent definitions: `~/.config/Code/User/agents/`*  
*All prompts: `~/.config/Code/User/prompts/`*  
*All hooks: `~/.copilot/hooks/`*  
*All memories: `/memories/`*
