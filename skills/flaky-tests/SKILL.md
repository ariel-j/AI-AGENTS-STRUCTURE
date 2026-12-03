---
name: flaky-tests
description: 'Triage and fix flaky tests: detect (rerun N times, CI history), classify root cause (async timing, shared state, order dependence, data collisions, time/timezone/random, network, resource leaks, parallelism), fix per cause, quarantine policy (tag + ticket + deadline, never just add retries), prevention rules. Use when: "flaky test", "test fails intermittently", "passes locally fails in CI", "random test failure", "quarantine test", "test order dependence", "non-deterministic test".'
---

# Flaky Tests

Find the non-determinism, fix the cause, keep the suite trustworthy.

## Rules

- A flaky test is a bug, either in the test or in the product.
- Never "fix" by adding retries, sleeps, or longer timeouts alone.
- Retries (CI only) exist to surface flakes, not hide them; pass-on-retry = flaky report.
- Process for root-causing: `debugging`.

## Detect

| Stack | Repeat command |
|---|---|
| Playwright | `npx playwright test path.e2e.spec.ts --repeat-each=50 --workers=4` |
| Vitest | `npx vitest run file.test.ts --sequence.shuffle` (loop in shell) |
| Jest | `npx jest file.test.ts --randomize` (loop in shell) |
| .NET | `for i in $(seq 50); do dotnet test --filter Name~X \|\| break; done` |
| GoogleTest | `./tests --gtest_repeat=200 --gtest_shuffle --gtest_break_on_failure` |
| pytest | `pytest --count=50 test_x.py` (pytest-repeat; pytest-randomly shuffles order when installed) |

- CI history: tests that both pass and fail on the same commit.
- Reproduce under CI conditions: same parallelism, CPU throttle, timezone, locale.
- Run alone vs full suite: passes alone, fails in suite -> shared state/order.

## Root Causes and Fixes

| Cause | Symptom | Fix |
|---|---|---|
| Timing / async waits | Fails under load, "element not found", race | Await the actual condition: web-first assertions, `waitForResponse`, awaited promises, polling with timeout |
| Shared state / order dependence | Fails only in suite or shuffled order | Fresh state per test; reset singletons, statics, module mocks; no test relies on another |
| Test data collisions | Duplicate key, wrong row count in parallel | Unique ids per test/worker; assert on own data only; DB reset (`integration-testing`) |
| Time / timezone / random | Fails at midnight, month end, other TZ, rarely | Inject clock; fake timers; fixed seed; set `TZ=UTC` explicitly; no `DateTime.Now` in assertions |
| Network / external deps | Timeouts, 5xx from third party | Mock at boundary (`page.route`, WireMock, MSW); Testcontainers with wait strategies |
| Resource leaks | Degrades over run, port in use, too many connections | Dispose/close in teardown; random ports; per-test cleanup |
| Parallelism | Fails only with workers > 1 | Isolate data, files, ports per worker; serial mode only as last resort with reason |
| Unordered collections | Assert on order of set/dict/query without ORDER BY | Sort before compare or assert equivalence ignoring order |
| Float precision | Off by tiny epsilon | Tolerance-based compare |

## Fix Examples

```ts
// Bad: fixed sleep, still races on slow CI
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(3000);
expect(await page.getByRole('status').textContent()).toBe('Saved');
// Good: wait on the state
await page.getByRole('button', { name: 'Save' }).click();
await expect(page.getByRole('status')).toHaveText('Saved');
```

```csharp
// Bad: depends on wall clock
order.IsExpired().Should().BeFalse(); // flips at 23:59
// Good: inject time (.NET 8+ TimeProvider, FakeTimeProvider in tests)
var clock = new FakeTimeProvider(new DateTimeOffset(2026, 1, 1, 12, 0, 0, TimeSpan.Zero));
new Order(clock, ttl: TimeSpan.FromHours(1)).IsExpired().Should().BeFalse();
```

## Quarantine Policy

- Quarantine only when the fix is not immediate and the test blocks others.
- Required, all three:
  - Tag: `@quarantine` / `[Trait("Category","Quarantine")]` / `@pytest.mark.quarantine`.
  - Ticket with owner, failure evidence (trace, logs, seed).
  - Deadline: max 1 sprint; then fix or delete with Architect sign-off.
- Quarantined tests still run in a non-blocking job to collect data.
- Quarantine list reviewed each sprint; never grows silently.
- Never: `skip` without ticket, blanket retries, deleting assertions.

## Prevention

- New tests pass `--repeat-each` / repeat loop locally before PR.
- Randomized order enabled in CI where the runner supports it.
- No sleeps; lint for `waitForTimeout`, `Thread.Sleep`, `time.sleep` in tests.
- Clock, random, IDs injectable; tests use fakes and fixed seeds.
- Each test owns its data; no shared accounts.
- External calls mocked at the boundary.
- Track flake rate per test in CI; alert on rising rate.

## Checklist

- [ ] Flake reproduced with repeat/shuffle or CI history
- [ ] Root cause classified from the table
- [ ] Fix addresses cause, not symptom (no sleep/retry-only)
- [ ] Test passes 50+ repeated runs, shuffled, in parallel
- [ ] If quarantined: tag + ticket + owner + deadline
- [ ] Prevention rule added (lint, fixture, injection) where pattern repeats
- [ ] CI retries reported as flaky, not green
