---
name: typescript
description: 'TypeScript conventions shared by React and Angular: strict tsconfig flags, no any (unknown + narrowing), type vs interface, discriminated unions, exhaustive switch with never, utility types, readonly, generics, naming, zod runtime validation at trust boundaries, unions instead of enums, null handling, and module imports/exports. Use when: writing TypeScript, tsconfig strict, replacing any, type vs interface, enum alternatives, validating API responses, type errors, reviewing TS code.'
---

# TypeScript

Strict, honest types that catch bugs at compile time and validate data at runtime boundaries.

## Baseline

- Used by `react` and `angular`. General naming philosophy — see `code-writing`.

## Strict tsconfig

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "exactOptionalPropertyTypes": true,
    "useUnknownInCatchVariables": true,
    "verbatimModuleSyntax": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

- `strict` never turned off; `@ts-ignore` banned, `@ts-expect-error` only with linked issue.
- Enforce via `@typescript-eslint` strict config — see `linting`.

## No `any`

```ts
// bad
function parseConfig(raw: any) { return raw.port; }

// good
function parseConfig(raw: unknown): number {
  if (typeof raw === 'object' && raw !== null && 'port' in raw && typeof raw.port === 'number') {
    return raw.port;
  }
  throw new Error('Invalid config: missing numeric port');
}
```

- External/unknown data -> `unknown`, then narrow (`typeof`, `in`, `instanceof`, type guards, zod).
- `catch (error)` is `unknown`; narrow with `error instanceof Error`.
- No `as` casts to silence errors. `as const` and `satisfies` are fine.

## Type vs Interface

| Use | When |
|---|---|
| `type` | unions, intersections, mapped/conditional types, tuples, function types |
| `interface` | object contracts meant to be extended or implemented by classes |

- Pick one per codebase for plain object shapes and stay consistent.

## Naming

| Kind | Convention | Example |
|---|---|---|
| Types, interfaces, classes | PascalCase | `OrderStatus`, `PaymentGateway` |
| Variables, functions | camelCase | `orderTotal`, `fetchOrders` |
| True constants | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT` |
| Generic params | `T` or descriptive `TItem` | `Page<TItem>` |
| Interfaces | no `I` prefix | `UserRepository`, not `IUserRepository` |

## Discriminated Unions + Exhaustive Switch

```ts
type RequestState<TData> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: TData };

function describeState(state: RequestState<Order[]>): string {
  switch (state.status) {
    case 'loading':
      return 'Loading orders';
    case 'error':
      return state.message;
    case 'success':
      return `${state.data.length} orders`;
    default: {
      const unhandled: never = state;
      throw new Error(`Unhandled state: ${JSON.stringify(unhandled)}`);
    }
  }
}
```

- Model states as unions, not bags of optional booleans (`isLoading?`, `error?`, `data?`).

## No Enums

```ts
// bad
enum Role { Admin, Viewer }

// good
const ROLES = ['admin', 'viewer'] as const;
type Role = (typeof ROLES)[number];
```

- Literal unions are erasable, tree-shake, and work with `verbatimModuleSyntax` / type-stripping.

## Utility Types and readonly

- `Pick`, `Omit`, `Partial`, `Required`, `Record`, `ReturnType`, `Parameters`, `Awaited`, `NonNullable`.
- Derive types from a single source; do not hand-copy shapes.
- `readonly` props and `ReadonlyArray<T>` / `readonly T[]` for data you do not mutate.
- `satisfies` to check a literal against a type without widening.

## Generics

- Add a type parameter only when it links two or more types (input -> output).
- `function first<T>(items: readonly T[]): T | undefined` — good.
- `function log<T>(value: T): void` — pointless; use `unknown`.
- Constrain: `<TKey extends keyof TItem>`.

## Runtime Validation (zod)

- Types vanish at runtime. Validate at every trust boundary: HTTP responses, forms, env vars, storage, URL params.

```ts
import { z } from 'zod';

const OrderSchema = z.object({
  id: z.string().uuid(),
  total: z.number().nonnegative(),
  status: z.enum(['open', 'shipped', 'cancelled']),
});
export type Order = z.infer<typeof OrderSchema>;

export async function fetchOrder(orderId: string): Promise<Order> {
  const response = await fetch(`/api/orders/${orderId}`);
  if (!response.ok) throw new Error(`Fetch order ${orderId} failed: ${response.status}`);
  return OrderSchema.parse(await response.json());
}
```

- Infer types from schemas (`z.infer`), never duplicate them.

## Null Handling

- `?.` for optional access, `??` for defaults (not `||`, which swallows `0` and `''`).
- Prefer `undefined` for "absent"; use `null` only when an API requires it.
- No non-null `!` unless an invariant is guaranteed and obvious.

## Modules

- Named exports only; no default exports.
- `import type { Order } from './order'` for type-only imports.
- No circular imports. Barrel `index.ts` only at feature public boundary.
- Path aliases (`@/features/...`) configured in `tsconfig` and the bundler.
- Doc comments (`/** */`) on public/exported API only.

## Checklist

- [ ] `strict` + extra flags on; no `@ts-ignore`
- [ ] Zero `any`; unknown data narrowed or parsed
- [ ] External input validated with zod at the boundary
- [ ] States modeled as discriminated unions with `never` exhaustiveness
- [ ] Literal unions / `as const` instead of enums
- [ ] Naming: PascalCase types, camelCase values, UPPER_SNAKE constants, no `I` prefix
- [ ] `readonly` where data is not mutated
- [ ] Generics only where they link types
- [ ] `??` / `?.` instead of `||` / manual checks; no stray `!`
- [ ] Named exports, `import type` for types
