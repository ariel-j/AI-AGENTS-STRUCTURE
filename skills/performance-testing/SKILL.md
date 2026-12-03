---
name: performance-testing
description: 'Performance and load testing with k6: test types (smoke, load, stress, spike, soak), thresholds as pass/fail (p95, error rate), scenarios and executors, realistic data and think time, baseline-then-compare, prod-like environments, script example, reading results, when to involve sre-expert. Use when: "load test", "performance test", "k6", "stress test", "spike test", "soak test", "p95 latency", "how many users can we handle", "capacity", "throughput test".'
---

# Performance Testing

Prove an endpoint meets latency/error targets under realistic load, with k6.

## Test Types

| Type | Load | Duration | Question answered |
|---|---|---|---|
| Smoke | 1-5 VUs | 1 min | Does the script work? Baseline sanity |
| Load | Expected peak | 10-30 min | Meets SLO at normal peak? |
| Stress | Ramp beyond peak | 10-30 min | Where does it break, how does it degrade? |
| Spike | Sudden jump | Few min | Survives bursts, recovers? |
| Soak | Normal load | 2-8 h | Leaks, pool exhaustion, drift? |

- Always run smoke first; never stress an untested script.

## Thresholds Are Pass/Fail

- Targets come from SLOs (owner: `sre-expert`), not guesses.
- Use percentiles (p95, p99), never averages.
- k6 exits non-zero when a threshold fails -> CI gate.

```js
thresholds: {
  http_req_duration: ['p(95)<500', 'p(99)<1000'],
  'http_req_duration{name:products}': ['p(95)<300'],
  http_req_failed: ['rate<0.01'],
  checks: [{ threshold: 'rate>0.99', abortOnFail: true }],
},
```

## Scenarios and Executors

| Executor | Models | Use for |
|---|---|---|
| `constant-vus` | Fixed users | Smoke, soak |
| `ramping-vus` | Users ramping | Load, stress (closed model) |
| `constant-arrival-rate` | Fixed req/s | Throughput SLO (open model) |
| `ramping-arrival-rate` | Ramping req/s | Stress, spike (open model) |

- Prefer arrival-rate for APIs: load does not drop when the system slows.

## Script Example

```js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';

const users = new SharedArray('users', () => JSON.parse(open('./users.json')));
const BASE = __ENV.BASE_URL;

export const options = {
  scenarios: {
    browse: {
      executor: 'ramping-arrival-rate',
      startRate: 10, timeUnit: '1s',
      preAllocatedVUs: 50, maxVUs: 200,
      stages: [
        { target: 100, duration: '2m' },
        { target: 100, duration: '10m' },
        { target: 0, duration: '1m' },
      ],
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const u = users[Math.floor(Math.random() * users.length)];
  const res = http.get(`${BASE}/api/products?category=${u.category}`, {
    headers: { Authorization: `Bearer ${u.token}` },
    tags: { name: 'products' },
  });
  check(res, { 'status 200': (r) => r.status === 200 });
  sleep(1 + Math.random() * 2); // think time
}
```

## Realistic Load

- Data: varied users/ids from `SharedArray`; avoid one hot key that hits cache only.
- Think time between steps (`sleep`) for user flows.
- Traffic mix mirrors production (e.g. 80% read / 20% write).
- Tag requests (`tags: { name }`) so URLs with ids aggregate.
- Warm-up stage before measuring.

## Environment

- Prod-like: same instance sizes, DB volume, config, network path.
- Never load test production or shared envs without approval and a rollback plan.
- Load generator outside the system under test; check it is not CPU-bound.
- Mock third-party paid APIs at the boundary.

## Baseline Then Compare

- Record baseline on `main` (same env, same script, same data).
- Re-run after change; compare p95/p99, error rate, throughput.
- Regression >10% on p95 -> investigate before merge.
- Store results: `k6 run --out json=results.json` or a time-series backend (Prometheus/Grafana).

## Reading Results

| Metric | Meaning | Look for |
|---|---|---|
| `http_req_duration` p95/p99 | Latency tail | SLO breach |
| `http_req_failed` | Error rate | > threshold, status codes |
| `http_reqs` | Throughput | Plateau while VUs rise = saturation |
| `iteration_duration` | Full flow time | Think time included |
| `dropped_iterations` | Arrival-rate could not keep up | Need more VUs or system saturated |

- Correlate with server metrics: CPU, memory, GC, DB connections, queue depth.

## Commands

| Task | Command |
|---|---|
| Run | `k6 run -e BASE_URL=https://staging.example.com load.js` |
| Smoke override | `k6 run --vus 1 --duration 30s load.js` |
| JSON output | `k6 run --out json=results.json load.js` |

## When to Involve `sre-expert`

- Defining SLO targets and thresholds.
- Stress/spike/soak on shared or prod-like env.
- Capacity planning, autoscaling validation.
- Results show saturation or leaks needing infra changes.

## Checklist

- [ ] Smoke run passes before larger tests
- [ ] Thresholds from SLOs, percentile-based, fail CI
- [ ] Executor matches model (open vs closed)
- [ ] Realistic data, traffic mix, think time
- [ ] Prod-like env, load generator not saturated
- [ ] Baseline recorded and compared
- [ ] Server-side metrics correlated with k6 results
- [ ] `sre-expert` consulted for SLOs and env-impacting tests
