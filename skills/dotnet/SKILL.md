---
name: dotnet
description: '.NET 8+ and ASP.NET Core standards: project layout, DI lifetimes, options pattern, minimal APIs vs controllers, middleware order, ILogger structured logging, ProblemDetails, EF Core, health checks, HttpClientFactory, background services, testing, and dotnet CLI. Use when: building ASP.NET Core APIs, .NET services, dependency injection, appsettings config, EF Core queries, .NET logging, Serilog, WebApplicationFactory, dotnet build/test/format.'
---

# .NET / ASP.NET Core

Framework and hosting rules for .NET 8+ services; language rules live in `csharp`.

## Project Layout

```
src/
  Shop.Api/            # host: Program.cs, endpoints, middleware
  Shop.Application/    # use cases, interfaces
  Shop.Domain/         # entities, value objects, no framework refs
  Shop.Infrastructure/ # EF Core, HTTP clients, external adapters
tests/
  Shop.UnitTests/
  Shop.IntegrationTests/
Directory.Build.props  # Nullable, TreatWarningsAsErrors, LangVersion
```

- Small service: one project is fine; split only when boundaries hurt.
- Dependencies point inward: Api -> Application -> Domain.
- Central package versions in `Directory.Packages.props`.

## Dependency Injection

| Lifetime | Use for |
|---|---|
| Singleton | Stateless, thread-safe services; caches; `HttpClient` handlers via factory |
| Scoped | Per-request: `DbContext`, unit of work, current-user context |
| Transient | Lightweight, stateless, cheap to create |

- Constructor injection only; no `IServiceProvider` service locator in business code.
- Captive dependency: a singleton holding a scoped/transient service keeps it alive forever (stale `DbContext`, thread-safety bugs).
- Enable detection: `builder.Host.UseDefaultServiceProvider(o => { o.ValidateScopes = true; o.ValidateOnBuild = true; });`.
- Singleton needing scoped work: inject `IServiceScopeFactory` and create a scope per operation.

## Configuration and Options

```csharp
public sealed class PaymentOptions
{
    public const string SectionName = "Payment";
    [Required] public required string BaseUrl { get; init; }
    [Range(1, 10)] public int MaxRetries { get; init; } = 3;
}

builder.Services.AddOptions<PaymentOptions>()
    .BindConfiguration(PaymentOptions.SectionName)
    .ValidateDataAnnotations()
    .ValidateOnStart();
```

- Inject `IOptions<T>` (static), `IOptionsSnapshot<T>` (scoped, per request), `IOptionsMonitor<T>` (singleton, live reload).
- Secrets: user-secrets locally, env vars / Key Vault in deployed environments; never in `appsettings.json`.

## Minimal APIs vs Controllers

| Choose | When |
|---|---|
| Minimal APIs | New services, small/medium surface, performance-sensitive |
| Controllers | Existing MVC codebase, heavy filters/conventions, large teams used to them |

- Either way: thin endpoints; delegate to an application service.
- Group minimal endpoints: `app.MapGroup("/orders").WithTags("Orders")`.
- Return `TypedResults` for OpenAPI accuracy. Contract rules: see `api-design`.

## Middleware Order

```csharp
app.UseExceptionHandler();
app.UseHsts();
app.UseHttpsRedirection();
app.UseRouting();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapHealthChecks("/health/ready");
app.MapOrderEndpoints();
```

- Exception handling first; authentication before authorization; endpoints last.

## Logging

- Inject `ILogger<T>`; Serilog as provider with JSON sink for structured output.
- Message templates with named placeholders; never string interpolation.

```csharp
// Bad: allocates always, loses structured fields
_logger.LogInformation($"Order {orderId} placed by {userId}");

// Good
_logger.LogInformation("Order {OrderId} placed by {UserId}", orderId, userId);
```

| Level | Use |
|---|---|
| Debug | Branch decisions, intermediate values |
| Information | Operation start/complete, state transitions |
| Warning | Retries, recoverable or unexpected-but-handled |
| Error | Failure: what failed, input context, exception |
| Critical | Process/service cannot continue |

- Pass exceptions as first arg: `_logger.LogError(ex, "Payment failed for {OrderId}", orderId);`.
- Hot paths: `[LoggerMessage]` source-generated methods.
- Never log passwords, tokens, full PII, raw sensitive bodies.
- Correlation id via `BeginScope` or Serilog enrichers.

## Errors: ProblemDetails

- `builder.Services.AddProblemDetails();` + `app.UseExceptionHandler();`.
- Map domain/validation failures to RFC 9457 responses (`TypedResults.Problem`, `TypedResults.ValidationProblem`).
- Global `IExceptionHandler` logs and returns 500 ProblemDetails; no stack traces to clients.

## EF Core

- Read-only queries: `AsNoTracking()`; project with `Select` into DTOs.
- Avoid N+1: `Include`, projection, or batch load; never query inside a loop.
- Always async with `CancellationToken`: `ToListAsync(cancellationToken)`.
- Paginate lists: `OrderBy(...).Skip(...).Take(...)`.
- Raw SQL only via `FromSql($"...")` (parameterized); never concatenate.
- Migrations: `dotnet ef migrations add <Name>`; review generated SQL; apply via pipeline, not app startup in prod.

## Health Checks

```csharp
builder.Services.AddHealthChecks()
    .AddDbContextCheck<ShopDbContext>(tags: ["ready"]);
app.MapHealthChecks("/health/live", new() { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new() { Predicate = check => check.Tags.Contains("ready") });
```

## HttpClientFactory

```csharp
builder.Services.AddHttpClient<IPaymentClient, PaymentClient>((sp, client) =>
    client.BaseAddress = new Uri(sp.GetRequiredService<IOptions<PaymentOptions>>().Value.BaseUrl))
    .AddStandardResilienceHandler();
```

- Never `new HttpClient()` per call (socket exhaustion); typed clients preferred.

## Background Services

- Inherit `BackgroundService`; loop on `stoppingToken`; create a scope per unit of work.
- Catch, log, and continue per iteration; an unhandled exception stops the host.

## Testing

- xUnit; unit test application services with fakes (see `writing-tests`, `unit-testing-frameworks`).
- API tests: `WebApplicationFactory<Program>` + Testcontainers for real DB (see `integration-testing`).
- Test names: `ShouldReturnNotFoundWhenOrderDoesNotExist`.

## dotnet CLI

| Command | Purpose |
|---|---|
| `dotnet build -warnaserror` | Build, fail on warnings |
| `dotnet test --collect:"XPlat Code Coverage"` | Run tests with coverage |
| `dotnet format --verify-no-changes` | Style check in CI |
| `dotnet list package --vulnerable` | Vulnerable dependency scan |
| `dotnet ef migrations add <Name>` | New migration |

## Checklist

- [ ] DI lifetimes correct; scope validation on; no captive dependencies
- [ ] Options bound, validated, `ValidateOnStart`; no secrets in config files
- [ ] Endpoints thin; contract follows `api-design`
- [ ] Middleware order: exception handler first, authN before authZ
- [ ] `ILogger<T>` with message templates; no interpolation; no sensitive data
- [ ] Errors returned as ProblemDetails; no stack traces leaked
- [ ] EF reads use `AsNoTracking`/projection; no N+1; lists paginated
- [ ] Outbound HTTP via HttpClientFactory with resilience
- [ ] Health checks for liveness and readiness
- [ ] `dotnet build -warnaserror`, `dotnet test`, `dotnet format --verify-no-changes` pass
