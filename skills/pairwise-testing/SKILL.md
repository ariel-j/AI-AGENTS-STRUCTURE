---
name: pairwise-testing
description: 'Pairwise and combinatorial test design: when to use, equivalence partitioning and boundary values first, all-pairs concept with worked example, tools (Microsoft PICT with constraints, allpairspy, fast-check as property-based complement), n-wise strength, turning generated tables into parameterized tests (xUnit Theory, test.each, pytest.parametrize), limitations. Use when: "pairwise", "all-pairs", "combinatorial testing", "test matrix", "too many combinations", "PICT", "browser OS matrix", "config matrix", "reduce test cases".'
---

# Pairwise Testing

Cover every pair of parameter values with a fraction of the full combination matrix.

## When to Use

- Many parameters, each with few discrete values.
- Config/feature-flag matrices.
- Browser x OS x device x locale matrices.
- Forms with many independent options.
- API endpoints with multiple optional filters.
- Not for: single parameter, continuous ranges, ordered workflows (state machines).

## Reduce Values First

- Equivalence partitioning: one representative per class (`valid`, `empty`, `too long`).
- Boundary values: min, min-1, max, max+1, zero.
- Then combine partitions pairwise; never feed raw value ranges.

| Param | Raw | Partitions |
|---|---|---|
| Quantity | 0..10000 | 0, 1, 9999, 10000, 10001 |
| Email | any string | valid, empty, no `@`, 255+ chars |

## All-Pairs Concept

- Most defects come from 1 or 2 interacting parameters.
- Pairwise (strength 2): every value pair of any two params appears in at least one row.

Worked example: Payment {Card, PayPal, Voucher}, Shipping {Standard, Express}, User {Guest, Member}.
Full = 3 x 2 x 2 = 12 rows. Pairwise = 6 rows:

| # | Payment | Shipping | User |
|---|---|---|---|
| 1 | Card | Standard | Guest |
| 2 | Card | Express | Member |
| 3 | PayPal | Standard | Member |
| 4 | PayPal | Express | Guest |
| 5 | Voucher | Standard | Guest |
| 6 | Voucher | Express | Member |

- Check: Payment x Shipping 6/6, Payment x User 6/6, Shipping x User 4/4.
- Gain grows with params: 10 params x 4 values = 1,048,576 full vs ~30 pairwise.

## Strength (n-wise)

| Strength | Covers | Use when |
|---|---|---|
| 2 (pairwise) | All value pairs | Default |
| 3 | All value triples | Safety/money critical, known 3-way bugs |
| Mixed | Higher strength on a sub-group | PICT sub-models for risky params |

## Tools

### Microsoft PICT

```text
# checkout.pict
Payment:  Card, PayPal, Voucher
Shipping: Standard, Express
User:     Guest, Member
Country:  IL, US, DE

IF [Payment] = "Voucher" THEN [User] = "Member";
IF [Country] = "DE" THEN [Shipping] <> "Express";
```

| Task | Command |
|---|---|
| Pairwise | `pict checkout.pict > checkout.pict.tsv` |
| 3-wise | `pict checkout.pict /o:3` |
| Fixed seed (reproducible) | `pict checkout.pict /r:42` |

- Output is tab-separated with a header row; commit model + output.

### allpairspy (Python)

```python
from allpairspy import AllPairs

params = [["Card", "PayPal", "Voucher"], ["Standard", "Express"], ["Guest", "Member"]]

def valid(row):
    return not (len(row) > 2 and row[0] == "Voucher" and row[2] == "Guest")

for i, row in enumerate(AllPairs(params, filter_func=valid)):
    print(i, row)
```

### Property-Based Complement

- Pairwise picks fixed combinations; property-based (fast-check, Hypothesis, FsCheck) generates random inputs against invariants.
- Use both: pairwise for config matrices, properties for value domains.

```ts
import fc from 'fast-check';
test('total is never negative', () => {
  fc.assert(fc.property(fc.nat(), fc.nat({ max: 100 }), (qty, discount) =>
    total(qty, 10, discount) >= 0));
});
```

## Generated Table to Parameterized Tests

```csharp
[Theory]
[InlineData("Card", "Standard", "Guest")]
[InlineData("Card", "Express", "Member")]
[InlineData("PayPal", "Standard", "Member")]
public void Checkout_Succeeds(string payment, string shipping, string user) { /* ... */ }
```

```ts
test.each([
  ['Card', 'Standard', 'Guest'],
  ['Card', 'Express', 'Member'],
])('checkout %s / %s / %s', (payment, shipping, user) => { /* ... */ });
```

```python
import csv, pathlib, pytest

ROWS = list(csv.DictReader(
    (pathlib.Path(__file__).parent / "checkout.pict.tsv").open(), delimiter="\t"))

@pytest.mark.parametrize("row", ROWS, ids=lambda r: "-".join(r.values()))
def test_checkout(row):
    ...
```

- Framework syntax: `unit-testing-frameworks`; at E2E level keep the matrix tiny (`e2e-testing`).

## Limitations

- Misses bugs needing 3+ specific interacting values (raise strength for risky groups).
- Only as good as the partitions; wrong classes = wrong coverage.
- Expected results still need per-row oracles.
- Order/sequence bugs not covered; use state-based tests.
- Constraints must be correct or invalid rows slip in / valid ones vanish.

## Checklist

- [ ] Parameters reduced via partitions + boundaries first
- [ ] Constraints for invalid combinations modeled
- [ ] Strength chosen (2 default, 3 for critical groups)
- [ ] Generator seed/output committed for reproducibility
- [ ] Each row has an explicit expected result
- [ ] Rows fed into parameterized tests, not copy-pasted tests
- [ ] Property-based tests added for value domains where useful
- [ ] Negative/invalid values tested separately, not mixed into valid matrix
