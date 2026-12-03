---
name: writing-tests
description: 'Principles for writing correct, meaningful tests in any stack: what to test, naming, Arrange-Act-Assert, one behavior per test, mocks only at boundaries, deterministic data, no sleeps. Shared by backend and frontend. Use when: writing tests, adding unit tests, "test this", "cover with tests", reviewing tests, test naming, mocking.'
---

# Writing Tests

A test exists to fail when behavior breaks. Nothing else.

## What to Test

| Test | For |
|------|-----|
| Happy path | main expected behavior |
| Edge cases | empty, null, zero, max, boundaries, unicode, duplicates |
| Error paths | invalid input, dependency failure, timeout, not found |
| Regressions | every fixed bug gets a test that reproduced it |

Do not test: framework code, getters/setters, private methods directly, third-party libraries.

## Layer Choice

| Layer | Use for | Skill |
|-------|---------|-------|
| Unit | pure logic, branches, calculations | `unit-testing-frameworks` |
| Integration | DB, HTTP, queue inside service boundary | `integration-testing` |
| E2E | critical user journeys only | `e2e-testing`, `playwright` |

Prefer the lowest layer that proves the behavior.

## Structure

Arrange-Act-Assert, separated by a blank line:

```csharp
[Fact]
public void CalculateTotal_WithDiscountCode_AppliesTenPercent()
{
    var cart = new Cart(items: [new Item(price: 100m)]);

    var total = cart.CalculateTotal(discountCode: "SAVE10");

    Assert.Equal(90m, total);
}
```

```ts
it('shows an error when email is invalid', async () => {
  render(<SignupForm />);

  await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
  await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));

  expect(screen.getByRole('alert')).toHaveTextContent('Invalid email');
});
```

## Naming

- C#: `Method_State_Expected` → `Withdraw_InsufficientFunds_Throws`
- TS/JS: sentence → `'rejects withdrawal when funds are insufficient'`
- C++ (GoogleTest): `TEST(Account, WithdrawWithInsufficientFundsThrows)`
- Name says behavior, not implementation.

## Rules

- One behavior per test; a test fails for exactly one reason.
- No logic in tests (no `if`, loops computing expectations).
- Assert on outcomes the user/caller sees, not internal calls.
- Mock only at boundaries (network, DB, clock, filesystem). Never mock the unit under test.
- Deterministic: fixed clock, seeded random, no real network, no shared mutable state.
- Never `sleep` / fixed waits. Await the condition.
- Independent: any order, in parallel.
- Test data via builders/factories; only set fields the test cares about.
- Fast: unit suite runs in seconds.
- Expected values are literals, not recomputed with production code.

## Smells

| Smell | Fix |
|-------|-----|
| Test passes when code is broken | assert the actual outcome |
| Many asserts on unrelated things | split tests |
| Huge setup | builder, or the design is too coupled |
| Mocks verifying call order | assert result instead |
| Flaky | see `flaky-tests` |
| Snapshot of everything | assert the specific values that matter |

## Checklist

- [ ] Happy, edge, and error paths covered
- [ ] Each fixed bug has a regression test
- [ ] Names describe behavior
- [ ] AAA structure, one behavior per test
- [ ] Mocks only at boundaries
- [ ] No sleeps, no shared state, deterministic
- [ ] Test fails when the feature is removed (verified once)
