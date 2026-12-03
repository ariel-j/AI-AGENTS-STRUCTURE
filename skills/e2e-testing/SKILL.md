---
name: e2e-testing
description: 'Tool-agnostic end-to-end testing strategy: what deserves E2E (critical user journeys only), pyramid ratio, API-based test data setup, test isolation, environments, stable selector contract (roles / data-testid), CI execution (sharding, retries, artifacts) and what NOT to E2E. Use when: "E2E strategy", "what should be E2E", "end-to-end tests", "user journey tests", "E2E in CI", "selector contract", "E2E test data", "too many E2E tests".'
---

# E2E Testing

Decide what to test end-to-end and how to keep it fast, isolated and stable. Implementation: `playwright`.

## What Deserves E2E

- Critical user journeys only: money, auth, data loss, core value path.
- One happy path per journey + the 1-2 failure paths users actually hit.
- Regression for a production bug that crossed layers (UI + API + DB).
- Every production page/component gets at least one spec (team rule, see tester-expert "Playwright Coverage Rule").

| Journey example | E2E? | Why |
|---|---|---|
| Sign up -> verify -> first login | Yes | Revenue + auth gate |
| Checkout / payment | Yes | Money path |
| Create -> edit -> delete core entity | Yes | Core value |
| Every form validation message | No | Unit / component test |
| Sorting algorithm of a table | No | Unit test |
| API status codes for all inputs | No | `integration-testing` |

## Pyramid Ratio

| Layer | Share | Runtime target |
|---|---|---|
| Unit | ~70% | seconds |
| Integration | ~20% | < few min |
| E2E | ~10% | < 10-15 min sharded |

- If a unit/integration test can catch it, it does not belong in E2E.
- Generic test principles: `writing-tests`.

## Test Data Setup

- Seed via API or DB fixtures, never by clicking through UI.
- UI only for the step under test.
- Each test creates its own data with unique ids (`order-${Date.now()}-${workerIndex}`).
- Clean up via API in teardown, or use a disposable tenant/env.

```ts
// Bad: 30s of UI clicks to create a precondition
await page.goto('/admin/users/new'); /* fill 10 fields */
// Good: seed via API, test only the journey
const user = await api.post('/api/test/users', { data: { role: 'buyer' } });
```

## Isolation

- Each test independent: runnable alone, in any order, in parallel.
- No shared mutable accounts; one user per worker or per test.
- No test depends on another test's output.
- Reset browser state per test (fresh context / storage).
- Auth once per role, reuse saved session state.

## Environments

| Env | Purpose | Data |
|---|---|---|
| Local | Dev loop | Seeded local stack (Docker) |
| CI ephemeral | PR gate | Fresh per run |
| Staging | Pre-release smoke | Dedicated test tenant |
| Production | Smoke only (`@smoke`), read-only or synthetic accounts | Never real customer data |

- Base URL from env var, never hardcoded.
- Secrets from CI secret store, never in repo.

## Stable Selector Contract

- Priority: accessible role + name > label > visible text > `data-testid`.
- `data-testid` is a contract between dev and test: renaming it is a breaking change.
- Naming: kebab-case, semantic (`checkout-submit`, `product-item`), never generated ids.
- Never select by CSS class, DOM path, nth-child, or auto-generated ids.
- Role-based selectors double as a basic accessibility check (`accessibility`).

## CI Execution

- Run on every PR against an ephemeral env; full suite pre-merge, `@smoke` post-deploy.
- Shard across machines; parallelize within shard.
- Retries: CI only, max 2; a pass-on-retry is reported as flaky, not green. See `flaky-tests`.
- Artifacts on failure only: trace, screenshot, video, HTML report.
- Fail the build on any failure; no "allowed failures" list.
- Track duration; budget per shard (e.g. 10 min).

## What NOT to E2E

- Validation permutations, formatting, calculations -> unit.
- API contracts, DB queries, error codes -> integration.
- Third-party UIs (payment provider pages, OAuth screens) -> mock/stub boundary.
- Visual pixel details -> visual regression tooling.
- Load/perf -> `performance-testing`.
- Combinatorial config matrices -> `pairwise-testing` at lower layer.

## Anti-Patterns

| Bad | Fix |
|---|---|
| Fixed sleeps | Wait on state (web-first assertions, responses) |
| Login through UI in every test | Reuse stored auth state |
| Tests chained by order | Self-contained setup per test |
| Asserting exact copy everywhere | Role/test-id + key text only |
| E2E for every edge case | Push down the pyramid |

## Checklist

- [ ] Journey is critical (money, auth, data, core value)
- [ ] Not catchable by unit or integration test
- [ ] Data seeded via API/fixtures, unique per test
- [ ] Test runs alone, in any order, in parallel
- [ ] Selectors use role/label/text/`data-testid`, no CSS paths
- [ ] Base URL and secrets come from env
- [ ] Retries CI-only, flakes tracked
- [ ] Trace/screenshot/video kept on failure
- [ ] `@smoke` subset defined for post-deploy
