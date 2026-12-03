---
name: unit-testing-frameworks
description: 'Unit test framework cheat-sheet with short examples: xUnit (Fact/Theory/InlineData, FluentAssertions or Shouldly, NSubstitute/Moq), NUnit equivalents, Jest/Vitest (describe/it, mocks, fake timers), GoogleTest/gmock (TEST/TEST_F, EXPECT vs ASSERT), pytest (fixtures, parametrize). Use when: "xUnit syntax", "NUnit", "Jest", "Vitest", "GoogleTest", "gmock", "pytest", "how do I mock in", "parameterized test", "fake timers", "which test framework".'
---

# Unit Testing Frameworks

Syntax cheat-sheet per framework. Principles (AAA, naming, what to mock): `writing-tests`.

## Default Choice

| Stack | Runner | Assertions | Mocks |
|---|---|---|---|
| .NET | xUnit | FluentAssertions or Shouldly | NSubstitute (or Moq) |
| Angular | Jest + Angular Testing Library | built-in | `jest.fn` |
| Vite / React / Node | Vitest | built-in | `vi.fn` |
| C++ | GoogleTest | `EXPECT_*` / `ASSERT_*` | gmock |
| Python | pytest | `assert` | `unittest.mock` / `pytest-mock` |

## xUnit (.NET)

```csharp
public class PriceCalculatorTests
{
    private readonly ITaxProvider _tax = Substitute.For<ITaxProvider>();

    [Fact]
    public void Total_WhenCartEmpty_ReturnsZero()
        => new PriceCalculator(_tax).Total([]).Should().Be(0);

    [Theory]
    [InlineData(100, 17, 117)]
    [InlineData(0, 17, 0)]
    public void Total_AppliesTax(int net, int ratePercent, int expected)
    {
        _tax.RatePercent.Returns(ratePercent);
        new PriceCalculator(_tax).Total([net]).Should().Be(expected);
    }
}
```

- Setup: constructor; teardown: `IDisposable` / `IAsyncLifetime`; shared: `IClassFixture<T>`.
- Shouldly equivalent: `result.ShouldBe(0)`.
- Moq equivalent: `var tax = new Mock<ITaxProvider>(); tax.Setup(t => t.RatePercent).Returns(ratePercent);`.
- Verify call: `_tax.Received(1).Lookup("IL");`.

## NUnit Equivalents

| xUnit | NUnit |
|---|---|
| `[Fact]` | `[Test]` |
| `[Theory] + [InlineData]` | `[TestCase(100, 17, 117)]` |
| constructor | `[SetUp]` |
| `Dispose` | `[TearDown]` |
| `IClassFixture` | `[OneTimeSetUp]` |
| `Assert.Equal(a, b)` | `Assert.That(b, Is.EqualTo(a))` |

## Jest / Vitest

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'; // Jest: globals, jest.fn
import { debounce } from './debounce';

describe('debounce', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('calls once after delay', () => {
    const fn = vi.fn();
    const d = debounce(fn, 300);
    d(); d();
    vi.advanceTimersByTime(300);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it.each([[1, 2, 3], [0, 0, 0]])('add(%i, %i) = %i', (a, b, sum) => {
    expect(a + b).toBe(sum);
  });
});
```

- Jest names: `jest.fn()`, `jest.useFakeTimers()`, `jest.advanceTimersByTime()`, `jest.mock('./mod')`.
- Vitest: `vi.mock('./mod')`, `vi.spyOn(obj, 'method')`.
- Async: `await expect(p).rejects.toThrow('msg')`.

## GoogleTest / gmock (C++)

```cpp
#include <gmock/gmock.h>
#include <gtest/gtest.h>

class MockClock : public IClock {
 public:
  MOCK_METHOD(int64_t, NowMs, (), (const, override));
};

class TimerTest : public ::testing::Test {
 protected:
  MockClock clock;
};

TEST(ParserTest, EmptyInputReturnsNoTokens) {
  EXPECT_TRUE(Parse("").empty());
}

TEST_F(TimerTest, ElapsedUsesClock) {
  EXPECT_CALL(clock, NowMs()).WillOnce(::testing::Return(0)).WillOnce(::testing::Return(50));
  Timer t(clock);
  ASSERT_EQ(t.ElapsedMs(), 50);
}
```

- `ASSERT_*` stops the test (use when continuing would crash); `EXPECT_*` continues.
- Parameterized: `TEST_P` + `INSTANTIATE_TEST_SUITE_P(Name, Fixture, ::testing::Values(...))`.

## pytest

```python
import pytest
from cart import Cart

@pytest.fixture
def cart():
    return Cart()

@pytest.mark.parametrize("qty,expected", [(1, 10), (3, 30), (0, 0)])
def test_total_multiplies_price(cart, qty, expected):
    cart.add("sku", price=10, qty=qty)
    assert cart.total() == expected

def test_negative_qty_raises(cart):
    with pytest.raises(ValueError, match="qty"):
        cart.add("sku", price=10, qty=-1)
```

- Mock: `mocker.patch("cart.tax_rate", return_value=0.17)` (pytest-mock) or `monkeypatch`.
- Shared fixtures in `conftest.py`; scope with `@pytest.fixture(scope="module")`.

## Commands

| Framework | Run | Filter |
|---|---|---|
| xUnit/NUnit | `dotnet test` | `--filter "FullyQualifiedName~PriceCalculator"` |
| Jest | `npx jest` | `-t "debounce"` |
| Vitest | `npx vitest run` | `-t "debounce"` |
| GoogleTest | `ctest` or `./tests` | `--gtest_filter=TimerTest.*` |
| pytest | `pytest` | `-k total` |

## Checklist

- [ ] Framework matches stack default table
- [ ] Parameterized tests for input variations, not copy-paste
- [ ] Mocks via the stack's standard library only
- [ ] Fake timers restored after each test
- [ ] `ASSERT_*` vs `EXPECT_*` chosen deliberately (C++)
- [ ] Shared setup in fixtures, not in test bodies
- [ ] Principles checked against `writing-tests`
