---
name: react
description: 'React 18/19 + TypeScript conventions: component naming and files, hooks rules, state placement, TanStack Query for server state, useEffect pitfalls, memoization, keys, controlled forms, error boundaries, mandatory loading/empty/error states, feature folders, and React Testing Library tests. Use when: building a React component, writing a custom hook, reviewing React code, fixing a useEffect bug, choosing where state lives, React Testing Library, react component, tsx.'
---

# React

Idiomatic React 18/19 + strict TypeScript for components that are predictable, composable, and tested.

## Baseline

- Function components + hooks only; classes only for error boundaries.
- Types: `typescript`. Naming/function design: `code-writing`. A11y: `accessibility`.

## Components

| Rule | Example |
|---|---|
| PascalCase component name | `OrderSummary` |
| One component per file | `OrderSummary.tsx` exports `OrderSummary` |
| File name = component name | not `orderSummary.tsx`, not `index.tsx` |
| Props type named `<Component>Props` | `OrderSummaryProps` |
| Single responsibility | does two things -> split it |
| Named exports | `export function OrderSummary` |

```tsx
type OrderSummaryProps = {
  order: Order;
  onCancel: (orderId: string) => void;
};

export function OrderSummary({ order, onCancel }: OrderSummaryProps) {
  return (
    <article>
      <h2>Order {order.number}</h2>
      <button type="button" onClick={() => onCancel(order.id)}>Cancel order</button>
    </article>
  );
}
```

- React 19: `ref` is a regular prop; `forwardRef` not needed for new code.
- No prop drilling past 2 levels — use composition (`children`), context, or the agreed store.

## Hooks Rules

- Call hooks only at top level of components or custom hooks. Never in loops, conditions, or after early returns.
- Custom hooks start with `use` and hold reusable logic: `useOrderFilters`.
- Enforce with `eslint-plugin-react-hooks` (`rules-of-hooks`, `exhaustive-deps`) — see `linting`.

## State Placement

| State kind | Where |
|---|---|
| UI state used by one component | `useState` / `useReducer` in that component |
| Shared by siblings | lift to nearest common parent, only when needed |
| App-wide client state (theme, session) | context or agreed store (Zustand, Redux) |
| Server data | TanStack Query — never copy into `useState` |
| URL-shareable (filters, page) | router search params |
| Derivable value | compute during render, do not store |

```tsx
// bad: useEffect(() => setFullName(`${first} ${last}`), [first, last]);
const fullName = `${first} ${last}`;
```

## Server State (TanStack Query)

```tsx
export function useOrders(customerId: string) {
  return useQuery({
    queryKey: ['orders', customerId],
    queryFn: () => fetchOrders(customerId),
  });
}
```

- Query keys include every fetch input; mutate via `useMutation` + `invalidateQueries`.

## useEffect Pitfalls

- You might not need an effect: derived values, event-driven logic, and data fetching (use TanStack Query) do not belong in effects.
- Effects are for syncing with external systems (DOM APIs, subscriptions, timers, non-React widgets).
- List every reactive dependency. Never silence `exhaustive-deps`.
- Never pass an `async` function directly; define and call it inside.
- Always clean up subscriptions, listeners, timers, and in-flight requests.

```tsx
// bad: useEffect(async () => setUser(await fetchUser(userId)), []);
useEffect(() => {
  const controller = new AbortController();
  const loadUser = async () => {
    setUser(await fetchUser(userId, controller.signal));
  };
  loadUser().catch(handleLoadError);
  return () => controller.abort();
}, [userId]);
```

## Memoization

- No `useMemo` / `useCallback` / `memo` by default; add only when a profiler shows a problem.
- React Compiler enabled -> skip manual memoization entirely.
- Fix root cause first: move state down, pass `children`, split components.

## Lists and Keys

- Key = stable data id (`key={order.id}`); never index for reorderable lists, never `Math.random()`.
- Virtualize lists over ~50 items.

## Forms

- Controlled inputs: value in state, `onChange` updates it.
- Every input has a `<label>` — see `accessibility`.
- Complex forms: React Hook Form + zod schema (`typescript` covers zod).
- React 19 form actions: `useActionState` for pending/error state.

## Error Boundaries

- Wrap each route/feature in an error boundary (`react-error-boundary` or class component).
- Fallback shows plain-language message + retry action.
- Boundaries do not catch event-handler or async errors — handle those explicitly.

## Mandatory UX States

```tsx
const { data: orders, isPending, isError, refetch } = useOrders(customerId);

if (isPending) return <OrderListSkeleton />;
if (isError) return <ErrorMessage onRetry={refetch} />;
if (orders.length === 0) return <EmptyState message="No orders yet." />;
return <OrderList orders={orders} />;
```

- No blank screens, no silent failures, no layout shift on load.

## Folder Structure (by feature)

```
src/app/                 # providers, router, error boundary
src/features/orders/     # OrderList.tsx, OrderList.test.tsx, useOrders.ts, orders-api.ts, NOTES.md
src/shared/ui/           # reusable presentational components
```

- Feature folders own components, hooks, API calls, tests.
- Shared code moves to `shared/` only when a second feature needs it.
- Non-obvious "why" decisions go in the feature `NOTES.md`, not inline comments.

## Testing

- Vitest (Vite) or Jest + React Testing Library + `@testing-library/user-event`. Details in `writing-tests`.
- Query by role/label first: `getByRole('button', { name: 'Cancel order' })`.
- Interact with `userEvent`, not `fireEvent`.
- Assert visible behavior. No state/props/instance inspection, no snapshot-only tests.
- Cover: success, loading, error, empty, interactions, edge cases (long text, special chars).
- Test names: `shouldShowSpinnerWhenDataIsLoading`.

```tsx
it('shouldCallOnCancelWhenCancelClicked', async () => {
  const user = userEvent.setup();
  const onCancel = vi.fn();
  render(<OrderSummary order={order} onCancel={onCancel} />);

  await user.click(screen.getByRole('button', { name: 'Cancel order' }));

  expect(onCancel).toHaveBeenCalledWith(order.id);
});
```

- E2E flows — see `playwright` / `e2e-testing`.

## Checklist

- [ ] One component per file, PascalCase, file name matches
- [ ] Props typed, no `any`
- [ ] Hooks at top level; `exhaustive-deps` clean
- [ ] No effect for derived state or data fetching; effects clean up
- [ ] Server data via TanStack Query, not `useState`
- [ ] Loading, error, empty, success states rendered
- [ ] Error boundary covers the feature
- [ ] Stable keys from data ids
- [ ] Memoization only where profiled
- [ ] Inputs labeled and keyboard reachable
- [ ] RTL tests by role with `userEvent`, all four states covered
