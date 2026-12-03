---
name: cpp
description: 'Modern C++17/20 standards: naming conventions, RAII, smart pointers, const-correctness, move semantics, std::optional/variant/span/string_view, error handling, undefined behavior, CMake targets, sanitizers, clang-tidy/clang-format, GoogleTest, and spdlog logging. Use when: writing C++ code, reviewing C++ code, C++ naming, memory management, smart pointers, CMake setup, C++ tests, sanitizers, modern C++ best practices.'
---

# C++

Modern C++17/20 rules for memory-safe, UB-free, reviewable code.

## Scope

- General naming philosophy, function size, comments policy: see `code-writing`.
- Tests: see `writing-tests` and `unit-testing-frameworks`. Linting: see `linting`.

## Naming (team standard)

| Element | Style | Example |
|---|---|---|
| Types, classes, structs, enums, concepts | PascalCase | `OrderBook`, `PriceLevel` |
| Functions, methods | snake_case | `add_order()`, `best_bid()` |
| Variables, parameters | snake_case | `order_count`, `max_depth` |
| Private data members | snake_case + trailing `_` | `orders_` |
| Constants, `constexpr`, enum values | `k` + PascalCase | `kMaxDepth`, `Side::kBuy` |
| Namespaces | snake_case | `trading::matching` |
| Macros (avoid) | UPPER_SNAKE_CASE | `PROJECT_ASSERT` |
| Files | snake_case | `order_book.hpp`, `order_book.cpp` |

- Existing codebase uses another style: follow it consistently; never mix.
- Encode the style in `.clang-tidy` `readability-identifier-naming`.

## Ownership and RAII

- Every resource (memory, file, lock, socket) owned by an object whose destructor releases it.
- No raw `new`/`delete`; use `std::make_unique` / `std::make_shared`.
- `std::unique_ptr` by default; `std::shared_ptr` only for genuinely shared ownership.
- Raw pointer or reference = non-owning observer.
- Rule of zero: let members manage resources; write none of the special members.

```cpp
// Bad: leaks on exception, unclear owner
Widget* widget = new Widget(config);
process(widget);
delete widget;

// Good
auto widget = std::make_unique<Widget>(config);
process(*widget);
```

## Parameters, References, const

| Intent | Signature |
|---|---|
| Read-only, cheap to copy | `void f(int value)` |
| Read-only, expensive | `void f(const Order& order)` |
| Read-only string | `void f(std::string_view name)` |
| Read-only contiguous range | `void f(std::span<const double> prices)` |
| Modify caller object | `void f(Order& order)` |
| Optional non-owning | `void f(const Order* order)` (may be null) |
| Take ownership | `void f(std::unique_ptr<Order> order)` |
| Sink (will store a copy) | `void f(std::string name)` then `std::move` |

- `const` everything that does not change: locals, methods, parameters by reference.
- Mark non-mutating methods `const`; `[[nodiscard]]` on functions whose result must be used.
- `string_view`/`span` never outlive the data they view.

## Move Semantics

- Return by value; rely on RVO. Do not `return std::move(local);`.
- `std::move` only when you are done with the object.
- Mark move constructors/assignment `noexcept`.

## Vocabulary Types

```cpp
[[nodiscard]] std::optional<Order> find_order(OrderId id) const;

using Event = std::variant<OrderPlaced, OrderCancelled>;

void apply(const Event& event)
{
    std::visit([this](const auto& e) { handle(e); }, event);
}
```

- `std::optional` for "may be absent"; not for errors needing a reason.
- `std::variant` + `std::visit` over inheritance for closed sets of types.
- `enum class` over plain `enum`.

## Error Handling

| Situation | Mechanism |
|---|---|
| Expected, recoverable failure (parse, lookup, I/O) | `std::expected<T, Error>` (C++23) or `tl::expected` |
| Broken invariant, constructor failure | Exception (`std::invalid_argument`, custom from `std::runtime_error`) |
| Programmer error | `assert` / contract check |
| Hot path or `-fno-exceptions` codebase | `expected` / error codes only |

- Never ignore a returned error; `[[nodiscard]]` enforces it.
- Catch by `const&`; never swallow — log and rethrow or handle.
- Destructors never throw.

## Avoid Undefined Behavior

- No uninitialized variables; initialize at declaration with `{}`.
- No signed overflow, out-of-bounds access, dangling references/views.
- No use after move except reassign/destroy.
- No `reinterpret_cast` type punning; use `std::bit_cast` (C++20) or `memcpy`.
- No data races: guard shared state with `std::mutex` + `std::scoped_lock`, or use `std::atomic`.
- Use `.at()` or bounds checks at trust boundaries.

## CMake

```cmake
cmake_minimum_required(VERSION 3.20)
project(trading LANGUAGES CXX)

add_library(order_book src/order_book.cpp)
target_include_directories(order_book PUBLIC include)
target_compile_features(order_book PUBLIC cxx_std_20)
target_compile_options(order_book PRIVATE -Wall -Wextra -Wpedantic -Werror)
target_link_libraries(order_book PUBLIC spdlog::spdlog)

enable_testing()
add_executable(order_book_tests tests/order_book_test.cpp)
target_link_libraries(order_book_tests PRIVATE order_book GTest::gtest_main)
include(GoogleTest)
gtest_discover_tests(order_book_tests)
```

- Target-based only (`target_*`); never global `include_directories`/`add_compile_options`.
- Dependencies via `find_package` / `FetchContent` / vcpkg / Conan.

## Sanitizers and Static Analysis

- Debug/CI build: `-fsanitize=address,undefined -fno-omit-frame-pointer` (compile and link).
- Threads: separate `-fsanitize=thread` build (not combinable with ASan).
- `clang-tidy` with `bugprone-*`, `modernize-*`, `performance-*`, `cppcoreguidelines-*`; warnings as errors in CI.
- `clang-format` with committed `.clang-format`; run before commit.

## Testing (GoogleTest)

```cpp
#include <gtest/gtest.h>
#include "order_book.hpp"

TEST(OrderBookTest, ShouldReturnBestBidWhenOrdersExist)
{
    OrderBook book;
    book.add_order({.side = Side::kBuy, .price = 100, .quantity = 5});
    book.add_order({.side = Side::kBuy, .price = 101, .quantity = 2});

    EXPECT_EQ(book.best_bid(), 101);
}
```

## Logging (spdlog)

```cpp
spdlog::info("Order placed order_id={} side={} price={}", order.id, to_string(order.side), order.price);
spdlog::error("Order rejected order_id={} reason={}", order.id, reason);
```

- JSON pattern or key=value fields for structured output; levels per `code-writing`.
- Never log secrets or PII; use `SPDLOG_ACTIVE_LEVEL` to compile out debug logs in release.

## Checklist

- [ ] Naming matches the team table (or the existing codebase, consistently)
- [ ] No raw `new`/`delete`; `unique_ptr` default; owners clear
- [ ] `const`, `[[nodiscard]]`, `noexcept` moves applied
- [ ] No dangling `string_view`/`span`/references
- [ ] Errors handled explicitly; nothing swallowed; destructors don't throw
- [ ] Builds clean with `-Wall -Wextra -Wpedantic -Werror`
- [ ] Tests pass under ASan + UBSan (and TSan if concurrent)
- [ ] `clang-tidy` and `clang-format` clean
- [ ] CMake uses `target_*` commands only
- [ ] GoogleTest covers happy, edge, and error paths
