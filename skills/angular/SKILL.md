---
name: angular
description: 'Angular 17+ conventions: standalone components, signals/computed/effect, @if/@for control flow, OnPush, inject() DI, services for state, RxJS rules and flattening operators, typed reactive forms, lazy routes, file naming, smart vs presentational components, and TestBed/Angular Testing Library tests. Use when: building an Angular component, writing an Angular service, signals, RxJS subscription leak, switchMap vs mergeMap, reactive forms, reviewing Angular code, angular component.'
---

# Angular

Idiomatic Angular 17+ with strict TypeScript, signals, and declarative RxJS.

## Baseline

- Strict TypeScript + `strictTemplates`; Angular Material or the agreed design system.
- Types: `typescript`. Naming/function design: `code-writing`. A11y: `accessibility`.

## File Naming

| Artifact | File | Symbol |
|---|---|---|
| Component | `order-list.component.ts` | `OrderListComponent` |
| Service | `order.service.ts` | `OrderService` |
| Route config | `orders.routes.ts` | `ORDERS_ROUTES` |
| Guard (functional) | `auth.guard.ts` | `authGuard` |
| Spec | `order-list.component.spec.ts` | — |

- kebab-case files, one artifact per file, feature folders (`features/orders/`).

## Components

- Standalone only (implicit default since v19; set `standalone: true` on v17/18). No new NgModules.
- `ChangeDetectionStrategy.OnPush` on every component; separate template file beyond a few lines.
- Signal inputs/outputs: `input()`, `input.required()`, `output()`, `model()`.

```ts
@Component({
  selector: 'app-order-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './order-list.component.html',
})
export class OrderListComponent {
  readonly orders = input.required<Order[]>();
  readonly cancel = output<string>();
  readonly openOrderCount = computed(() => this.orders().filter((order) => order.isOpen).length);
}
```

## Smart vs Presentational

| Smart (container) | Presentational |
|---|---|
| Injects services, reads routes | Inputs in, outputs out |
| Owns loading/error state | No services, no HTTP |
| Few per feature (usually routed) | Most components |

## Signals

- `signal()` for local state, `computed()` for derived values; never store derived state.
- `effect()` only for side effects outside Angular (localStorage, logging, third-party widgets), not syncing signals.
- Bridge RxJS via `toSignal(obs$)` / `toObservable(sig)`; update immutably: `items.update((list) => [...list, item])`.

## Control Flow

```html
@if (orders().length > 0) {
  <ul>
    @for (order of orders(); track order.id) {
      <li>{{ order.number }}</li>
    }
  </ul>
} @else {
  <p>No orders yet.</p>
}
```

- `track` a stable id, never `$index` for reorderable lists. `@defer` heavy below-the-fold blocks.
- No new `*ngIf` / `*ngFor`; migrate with `ng generate @angular/core:control-flow`.

## Dependency Injection and Services

- `inject()` over constructor injection. `providedIn: 'root'` for singletons; route `providers` for feature scope.
- Services own data fetching and shared state; components never call `HttpClient` directly.

```ts
@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly ordersState = signal<Order[]>([]);
  readonly orders = this.ordersState.asReadonly();

  loadOrders(customerId: string): Observable<Order[]> {
    return this.http
      .get<Order[]>(`/api/customers/${customerId}/orders`)
      .pipe(tap((orders) => this.ordersState.set(orders)));
  }
}
```

## RxJS Rules

- Prefer `async` pipe or `toSignal` over manual `subscribe`.
- Unavoidable manual subscribe -> `takeUntilDestroyed(this.destroyRef)` (no arg in injection context).
- No nested `subscribe`; flatten with an operator. Streams end in `$`: `orders$`.
- `catchError` inside the stream; never let errors silently kill a long-lived stream.

| Operator | Behavior | Use for |
|---|---|---|
| `switchMap` | cancels previous inner | search-as-you-type, route param loads |
| `mergeMap` | runs all in parallel | independent fire-and-forget writes |
| `concatMap` | queues in order | ordered saves, sequential writes |
| `exhaustMap` | ignores while busy | submit/login button double-clicks |

```ts
// bad: route.params.subscribe((p) => service.load(p['id']).subscribe(...))
readonly order = toSignal(
  inject(ActivatedRoute).paramMap.pipe(
    map((params) => params.get('id')),
    filter((orderId): orderId is string => orderId !== null),
    switchMap((orderId) => this.orderService.load(orderId)),
  ),
);
```

## Typed Reactive Forms

```ts
private readonly formBuilder = inject(NonNullableFormBuilder);
readonly checkoutForm = this.formBuilder.group({
  email: ['', [Validators.required, Validators.email]],
  quantity: [1, [Validators.required, Validators.min(1)]],
});
```

- Never `UntypedFormGroup`; `NonNullableFormBuilder` so `reset()` restores defaults.
- `getRawValue()` for typed submit payloads. Labels + announced errors — see `accessibility`.

## Routing

```ts
export const APP_ROUTES: Routes = [
  { path: 'orders', loadChildren: () => import('./features/orders/orders.routes').then((m) => m.ORDERS_ROUTES) },
  { path: 'profile', loadComponent: () => import('./features/profile/profile.component').then((m) => m.ProfileComponent) },
];
```

- Every feature lazy-loaded; functional guards (`CanActivateFn`); `withComponentInputBinding()` for params.

## Mandatory UX States

- Every smart component renders loading, error (with retry), empty, success via `@if` / `@else` branches.

## Testing

- Jest (`jest-preset-angular`) or Karma/Jasmine per project; TestBed + Angular Testing Library. Details in `writing-tests`.
- Query by role/label, interact via `userEvent`, assert rendered output; names like `shouldDisplayErrorMessageWhenApiFails`.
- Mock services via `{ provide: OrderService, useValue: mockOrderService }`; `provideHttpClientTesting()` for HTTP.

```ts
it('shouldEmitCancelWhenCancelClicked', async () => {
  const user = userEvent.setup();
  const cancel = jest.fn();
  await render(OrderListComponent, { inputs: { orders: [openOrder] }, on: { cancel } });

  await user.click(screen.getByRole('button', { name: 'Cancel order' }));

  expect(cancel).toHaveBeenCalledWith(openOrder.id);
});
```

- E2E flows — see `playwright` / `e2e-testing`.

## Checklist

- [ ] Standalone, OnPush, kebab-case `*.component.ts`
- [ ] Signal `input()` / `output()`; derived values via `computed()`
- [ ] `@if` / `@for` with `track` on a stable id
- [ ] `inject()` DI; HTTP only in services
- [ ] No nested subscribe; manual subscriptions use `takeUntilDestroyed`
- [ ] Correct flattening operator chosen
- [ ] Typed reactive forms, no `Untyped*`
- [ ] Feature routes lazy-loaded
- [ ] Loading, error, empty, success states rendered
- [ ] Tests by role, all four states covered
