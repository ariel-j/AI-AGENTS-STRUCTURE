---
name: csharp
description: 'Modern C# (12+) language standards: naming conventions, nullable reference types, records, pattern matching, async/await rules, LINQ readability, exception handling, IDisposable/using, immutability, and common pitfalls. Use when: writing C# code, reviewing C# code, C# naming conventions, async/await in C#, nullable warnings, records vs classes, C# exceptions, C# best practices.'
---

# C#

Idiomatic C# 12+ rules for code that is safe, readable, and reviewable.

## Scope

- Language-level rules only; framework/hosting rules live in `dotnet`.
- General naming philosophy, function size, comments policy: see `code-writing`.
- Tests: see `writing-tests` and `unit-testing-frameworks`.

## Naming

| Element | Style | Example |
|---|---|---|
| Types, records, enums | PascalCase | `OrderService`, `OrderStatus` |
| Interfaces | `I` + PascalCase | `IOrderRepository` |
| Methods, properties, events | PascalCase | `CalculateTotal()`, `IsActive` |
| Locals, parameters | camelCase | `orderTotal`, `customerId` |
| Private fields | `_camelCase` | `_repository` |
| Constants, static readonly | PascalCase | `MaxRetryCount` |
| Async methods | `Async` suffix | `GetOrderAsync` |
| Generic type params | `T` + PascalCase | `TResult`, `TKey` |

- File name = primary type name; one public type per file.
- File-scoped namespaces: `namespace Shop.Orders;`.

## Nullable Reference Types

- `<Nullable>enable</Nullable>` in every project; treat nullable warnings as errors.
- `string?` means "may be null"; `string` means "never null" — honor it.
- No `!` (null-forgiving) to silence warnings; fix the flow instead.
- Guard public inputs: `ArgumentNullException.ThrowIfNull(order);`.
- Use `required` members for mandatory init properties.

## Records, Immutability, Pattern Matching

```csharp
public sealed record OrderDto(Guid Id, string CustomerName, decimal Total);

public sealed class Order
{
    public required Guid Id { get; init; }
    public IReadOnlyList<OrderLine> Lines { get; init; } = [];
}
```

- Records for DTOs, value objects, messages; classes for entities with behavior/identity.
- Prefer `init`, `readonly`, `IReadOnlyList<T>`/`IReadOnlyDictionary<TKey,TValue>` on public surfaces.
- Copy with `with`: `var updated = dto with { Total = 0m };`.
- Seal classes by default; open for inheritance only by design.

```csharp
decimal Discount(Customer customer) => customer switch
{
    { IsVip: true } => 0.2m,
    { Orders.Count: > 10 } => 0.1m,
    null => throw new ArgumentNullException(nameof(customer)),
    _ => 0m,
};
```

- Prefer `is null` / `is not null` over `== null`.
- Switch expressions over long `if/else` chains on type or shape.

## Async/Await

- Async all the way down; never block on async code.
- Pass `CancellationToken` through every async call chain; accept it as the last parameter.
- Return `Task`/`Task<T>`; `ValueTask` only for measured hot paths.
- No `async void` except event handlers.
- Libraries: `ConfigureAwait(false)` on awaits. App code (ASP.NET Core): not needed.
- Parallel independent work: `await Task.WhenAll(a, b);`.

```csharp
// Bad: deadlock risk, blocks a thread, drops cancellation
var order = _repository.GetOrderAsync(id).Result;

// Good
var order = await _repository.GetOrderAsync(id, cancellationToken);
```

## LINQ

- One operator per line for chains longer than two calls.
- Materialize once (`ToList()`) when enumerating multiple times.
- No side effects inside `Select`/`Where`.
- Use `Any()` not `Count() > 0`; `FirstOrDefault` + null check over `First` in try/catch.
- Loops are fine when they read clearer than LINQ.

```csharp
var overdueCustomerIds = invoices
    .Where(invoice => invoice.DueDate < today && !invoice.IsPaid)
    .Select(invoice => invoice.CustomerId)
    .Distinct()
    .ToList();
```

## Exceptions

- Throw specific types: `ArgumentException`, `InvalidOperationException`, or a domain exception.
- Never `throw new Exception(...)`; never catch `Exception` unless at a top-level boundary that logs it.
- Never swallow: empty `catch {}` is forbidden.
- Rethrow with `throw;` (keeps stack trace), not `throw ex;`.
- Expected failures (validation, not found): return a Result type, not exceptions for control flow.
- Exception filters: `catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)`.

## IDisposable and using

```csharp
await using var connection = new SqlConnection(connectionString);
using var stream = File.OpenRead(path);
```

- Every `IDisposable`/`IAsyncDisposable` you create, you dispose.
- Do not dispose what DI injected; the container owns it.
- Don't `new HttpClient()` per call; see `dotnet` (HttpClientFactory).

## Classes and Methods

- Constructor injection; fields `private readonly`.
- Primary constructors fine for DI-only classes; assign to `_field` if mutated or validated.
- Prefer composition over inheritance; small interfaces.
- `static` for pure helpers with no state.
- Expression-bodied members for one-liners only.

## Common Pitfalls

| Pitfall | Fix |
|---|---|
| `.Result` / `.Wait()` / `GetAwaiter().GetResult()` | `await` |
| `async void` methods | `async Task` |
| Multiple enumeration of `IEnumerable<T>` | Materialize once |
| String concatenation in loops | `StringBuilder` or `string.Join` |
| `DateTime.Now` in logic | Inject `TimeProvider`; store UTC |
| Mutable public collections | Expose `IReadOnlyList<T>` |
| `!` to silence nullable warnings | Fix null flow or guard |
| Catching `Exception` deep in code | Catch specific types; let others bubble |
| `lock` around `await` | `SemaphoreSlim.WaitAsync` |
| Float for money | `decimal` |

## Tooling

- `.editorconfig` enforces style; `dotnet format` before commit (see `linting`).
- `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>` and `<AnalysisLevel>latest-recommended</AnalysisLevel>`.
- XML doc comments (`///`) on public API only.

## Checklist

- [ ] Naming follows the table (`I` prefix, `_camelCase`, `Async` suffix)
- [ ] Nullable enabled; zero warnings; no `!` suppressions
- [ ] DTOs are records; public collections read-only
- [ ] No `.Result`, `.Wait()`, or `async void`
- [ ] `CancellationToken` flows through every async call
- [ ] `ConfigureAwait(false)` in library code
- [ ] No empty catch, no `throw ex;`, no generic `Exception` thrown
- [ ] Every disposable created is in a `using`
- [ ] LINQ chains readable; no multiple enumeration
- [ ] `dotnet format` clean; tests pass (see `writing-tests`)
