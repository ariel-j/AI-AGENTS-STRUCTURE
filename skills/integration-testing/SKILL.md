---
name: integration-testing
description: 'Integration testing within a service boundary: real DB/queue/HTTP via Testcontainers (.NET and Node), ASP.NET Core WebApplicationFactory, DB reset strategies (Respawn, transactions), test data builders, contract testing (Pact) at service boundaries, running in CI with Docker. Use when: "integration test", "Testcontainers", "WebApplicationFactory", "test against real database", "Respawn", "reset DB between tests", "contract test", "Pact", "API integration test".'
---

# Integration Testing

Test real infrastructure inside one service boundary; mock only what is outside it.

## Scope

| In scope (real) | Out of scope (stub/contract) |
|---|---|
| Own DB, migrations, queries | Other teams' services |
| Own queue/broker, cache | Third-party APIs (payment, email) |
| HTTP pipeline: routing, auth, serialization, middleware | Full UI journeys (`e2e-testing`) |
| DI wiring, config binding | Pure logic (unit, `unit-testing-frameworks`) |

- Never mock the DB in integration tests; that is a unit test with extra steps.
- Same engine as prod (Postgres, not SQLite/in-memory provider).
- Principles: `writing-tests`.

## Testcontainers + WebApplicationFactory (.NET)

```csharp
public sealed class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _db = new PostgreSqlBuilder()
        .WithImage("postgres:16-alpine").Build();

    public string ConnectionString => _db.GetConnectionString();
    public Task InitializeAsync() => _db.StartAsync();
    Task IAsyncLifetime.DisposeAsync() => _db.DisposeAsync().AsTask();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:Default", _db.GetConnectionString());
        builder.ConfigureTestServices(s =>
            s.AddSingleton<IEmailSender, FakeEmailSender>()); // outside boundary
    }
}

public class ProductsApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Post_ThenGet_ReturnsCreatedProduct()
    {
        var client = factory.CreateClient();
        var created = await client.PostAsJsonAsync("/api/products", new { name = "Radar Unit" });
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        var product = await client.GetFromJsonAsync<ProductDto>(created.Headers.Location);
        product!.Name.Should().Be("Radar Unit");
    }
}
```

- Packages: `Microsoft.AspNetCore.Mvc.Testing`, `Testcontainers.PostgreSql`.
- Expose `public partial class Program;` if using top-level statements.
- Apply migrations once in `InitializeAsync` (e.g. `db.Database.MigrateAsync()`).
- Details: `dotnet`, `csharp`.

## Testcontainers (Node / TS)

```ts
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { createRepo } from '../src/repo';

let pg: StartedPostgreSqlContainer;
beforeAll(async () => { pg = await new PostgreSqlContainer('postgres:16-alpine').start(); }, 60_000);
afterAll(async () => { await pg.stop(); });

it('saves and loads a product', async () => {
  const repo = await createRepo(pg.getConnectionUri());
  const id = await repo.insert({ name: 'Radar Unit' });
  expect(await repo.get(id)).toMatchObject({ name: 'Radar Unit' });
});
```

## DB Reset Strategies

| Strategy | How | Use when | Caveat |
|---|---|---|---|
| Respawn | Delete all rows between tests | Default for API tests | Keep migration table |
| Transaction rollback | Begin per test, rollback at end | Repository tests, one connection | Breaks if code commits/opens own connection |
| Unique data per test | Random ids/tenants, no reset | Parallel tests | Asserts must filter by own data |
| Container per class | Fresh container | Heavy isolation needs | Slow startup |

```csharp
// once
var conn = new NpgsqlConnection(factory.ConnectionString);
await conn.OpenAsync();
var respawner = await Respawner.CreateAsync(conn, new RespawnerOptions
{
    DbAdapter = DbAdapter.Postgres,
    TablesToIgnore = ["__EFMigrationsHistory"],
});
// before each test
await respawner.ResetAsync(conn);
```

## Test Data Builders

```csharp
public class ProductBuilder
{
    private string _name = "Default Product";
    private decimal _price = 10m;
    public ProductBuilder WithName(string n) { _name = n; return this; }
    public ProductBuilder WithPrice(decimal p) { _price = p; return this; }
    public Product Build() => new() { Name = _name, Price = _price };
}
// test states only what matters:
var p = new ProductBuilder().WithPrice(0m).Build();
```

- Valid defaults; tests override only relevant fields.
- Seed through the real API or repository, not raw SQL, unless testing SQL.

## Contract Testing (Service Boundaries)

- Between services/teams: consumer-driven contracts with Pact (Pact.NET, pact-js).
- Consumer test generates pact; provider verifies it in its CI; share via Pact Broker.
- Replaces brittle cross-service integration envs; does not replace in-service integration tests.

## CI with Docker

- CI runner needs Docker (GitHub Actions `ubuntu-latest` has it).
- Pin image tags (`postgres:16-alpine`), never `latest`.
- Reuse one container per test class/collection, not per test.
- Run integration as separate job/step after unit: `dotnet test --filter Category=Integration`.
- Collect container logs on failure.
- Flaky container startup -> use wait strategies, not sleeps (`flaky-tests`).

## Checklist

- [ ] Real DB/broker via Testcontainers, same engine as prod
- [ ] Only out-of-boundary dependencies faked
- [ ] Image tags pinned
- [ ] DB reset strategy chosen and applied per test
- [ ] Builders with valid defaults for test data
- [ ] Assertions on HTTP status + body + persisted state
- [ ] Service-to-service contracts covered by Pact
- [ ] Runs in CI with Docker, separate from unit job
