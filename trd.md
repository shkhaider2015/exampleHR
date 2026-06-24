# Technical Requirement Document — ExampleHR Time-Off Management

## 1. Problem Statement

ExampleHR is a frontend application that acts as a **cache and interaction layer** on top of an authoritative HCM (Human Capital Management) system. Employees submit time-off requests and view balances; managers approve or deny them. The HCM is the single source of truth — ExampleHR must never mislead the user about the true state of their data.

The core challenge: **instant-feeling UI** on top of an **unreliable, eventually consistent backend**.

---

## 2. Problem Analysis

### 2.1 Business Problem

Time-off management is a high-trust domain. Employees rely on balance accuracy to plan vacations. Managers rely on balance accuracy to approve requests without over-allocating. Any data discrepancy — even a brief one — erodes user confidence.

### 2.2 User Personas

| Persona | Needs | Frustrations |
|---------|-------|-------------|
| **Employee** | See accurate balances, submit requests quickly, know request status | Stale data, slow submissions, silent failures, confusing rollbacks |
| **Manager** | See pending queue, approve/deny with confidence, verify balances at approval time | Approving on stale data, race conditions between employees |

### 2.3 Failure Scenarios

| Failure Mode | Impact | Mitigation |
|-------------|--------|-----------|
| HCM returns 503 | Balances/requests temporarily unavailable | TanStack Query retry (3x exponential backoff), cached stale data shown |
| HCM timeout (>8s) | Request appears stuck | Axios timeout + normalized error, toast notification |
| Silent failure | HCM returns 200 but doesn't deduct balance | Reconciliation engine detects mismatch on next cycle |
| External mutation | HR admin or anniversary bonus changes balance | Reconciliation detects delta, surfaces alert + toast |
| Concurrent requests | Two employees request same pool simultaneously | HCM validates balance at write time; optimistic rollback if insufficient |
| Optimistic mismatch | Displayed balance ≠ HCM reality after mutation | Reconciliation marks entry as `mismatched`, surfaces alert |

### 2.4 Employee Perspective

- **Desired experience**: Submit request → see balance drop instantly → get confirmation
- **Potential frustrations**: Balance "jumps" on rollback, unclear pending state, stale sync indicator
- **Recovery expectations**: Clear error message, balance restored, obvious next action

### 2.5 Manager Perspective

- **Decision confidence**: Must see **live** balance at approval time, not cached
- **Data freshness**: Single-balance endpoint (100-300ms) used at approval, not batch cache
- **Approval risks**: Balance may have changed between queue load and approve click → real-time re-validation

### 2.6 System Perspective

| Concern | Design Response |
|---------|----------------|
| **Stale data** | `staleTime` per query type, background refetch intervals, window refocus refetch |
| **Race conditions** | HCM validates at write time; frontend uses optimistic ledger to track in-flight ops |
| **Optimistic update risks** | Full rollback chain: Redux ledger → TQ cache restore → error toast → refetch |
| **External mutations** | Reconciliation engine runs every 60s, compares cached vs fresh data |
| **Eventual consistency** | UI shows "Pending Confirmation" (never "Approved") until HCM confirms |

---

## 3. Architecture Overview

```mermaid
graph TB
    subgraph "UI Layer"
        HP["HomePage"]
        EV["EmployeeView"]
        MV["ManagerView"]
        BD["BalanceDashboard"]
        BC["BalanceCard"]
        RF["RequestForm"]
        RL["RequestList"]
        RQ["RequestQueue"]
    end

    subgraph "State Layer"
        TQ["TanStack Query Cache<br/>(Server State)"]
        RX["Redux Store<br/>(Client State)"]
    end

    subgraph "Data Layer"
        SVC["API Service Layer<br/>(Axios + Zod)"]
        ZOD["Zod Validation<br/>(Runtime Type Safety)"]
    end

    subgraph "API Layer"
        RH["Next.js Route Handlers<br/>(API Routes)"]
    end

    subgraph "Mock HCM Layer"
        HCM["In-Memory HCM Store<br/>(Module Singleton)"]
    end

    HP --> EV & MV
    EV --> BD & RF & RL
    MV --> RQ
    BD --> BC
    BD & RF & RL & RQ --> TQ & RX
    TQ --> SVC
    SVC --> ZOD --> RH
    RH --> HCM
```

### Layer Responsibilities

| Layer | Responsibility | Technology |
|-------|---------------|-----------|
| **UI** | Rendering, user interaction, accessibility | React 19, Next.js 16 |
| **State** | Server cache + client-only state | TanStack Query 5 + Redux Toolkit |
| **Data** | Type-safe API communication, runtime validation | Axios + Zod |
| **API** | Mock HCM endpoints with failure simulation | Next.js Route Handlers |
| **Mock HCM** | Authoritative data store, failure injection | In-memory Map singleton |

---

## 4. Component Hierarchy

```
RootLayout
├── StoreProvider (Redux)
│   └── QueryProvider (TanStack Query)
│       └── HomePage
│           ├── ToastContainer
│           ├── Header (role switcher, user selector, bonus trigger)
│           ├── ErrorBoundary
│           │   ├── EmployeeView
│           │   │   ├── BalanceDashboard [Smart]
│           │   │   │   ├── StalenessIndicator [Presentation]
│           │   │   │   ├── ReconciliationAlerts [Presentation]
│           │   │   │   └── BalanceCard × N [Presentation]
│           │   │   │       └── Badge [Presentation]
│           │   │   ├── RequestForm [Smart] → Modal
│           │   │   └── RequestList [Smart]
│           │   │       └── RequestCard [Presentation]
│           │   │           └── RequestStatusBadge [Presentation]
│           │   └── ManagerView
│           │       └── RequestQueue [Smart]
│           │           └── ReviewCard [Smart]
│           │               └── RejectModal [Presentation]
│           └── Footer
```

### Smart vs Presentation Components

| Type | Components | Characteristics |
|------|-----------|----------------|
| **Smart** | BalanceDashboard, RequestForm, RequestList, RequestQueue, ReviewCard | Own hooks, dispatch actions, manage local state |
| **Presentation** | BalanceCard, Badge, Button, Card, Modal, Spinner, Toast, StalenessIndicator, RequestStatusBadge | Props-only, no side effects, fully testable in isolation |

### Reusability Strategy

- `components/ui/` — Generic, domain-agnostic primitives (Button, Card, Modal, Badge, Spinner, Toast)
- `features/*/components/` — Domain-specific, feature-scoped components
- `features/*/hooks/` — Feature-scoped data hooks (never shared cross-feature)
- `hooks/` — App-wide hooks (reconciliation, toast manager)

---

## 5. State Management Strategy

### 5.1 Server State (TanStack Query)

Owns all data that originates from the HCM. Never duplicated into Redux.

| Query | Key | Stale Time | GC Time | Refetch Interval | Rationale |
|-------|-----|-----------|---------|-------------------|-----------|
| Batch Balances | `['balances', 'batch', empId?]` | 30s | 5min | 60s | Expensive call, cache aggressively, reconcile periodically |
| Single Balance | `['balances', 'single', empId, locId]` | 10s | 2min | none | Cheap, on-demand for manager approval validation |
| Request List | `['requests', 'list', empId?]` | 15s | 5min | 30s | Moderate freshness needed |
| Single Request | `['requests', 'single', reqId]` | 5s | 2min | none | Detail views need fresh data |
| Pending Requests | `['requests', 'pending', mgrId?]` | 15s | 5min | 30s | Manager queue, same as request list |

### 5.2 Client State (Redux Toolkit)

Owns transient UI state that needs cross-component coordination.

| Slice | State | Why Redux (not local state) |
|-------|-------|---------------------------|
| `session` | userId, name, role, managedEmployeeIds | Consumed by 10+ components across features |
| `optimistic` | Pending mutation ledger (entries array) | Must coordinate between mutation hooks, balance display, and reconciliation |
| `ui` | Toasts, reconciliation alerts, modal state | Toast queue shared across all features; alerts from background reconciliation |

### 5.3 The Bridge Pattern

The `useBalances` hook merges both state systems:

```
Displayed Balance = Server Balance (TQ cache) + Optimistic Delta (Redux ledger)
```

Components see a single unified value. The merge is computed in the hook, not stored anywhere.

---

## 6. API Contract Design

### 6.1 Endpoints

| Method | Path | Purpose | Simulated Failures |
|--------|------|---------|-------------------|
| GET | `/api/hcm/balances` | Batch balance read | timeout, error (10% random) |
| GET | `/api/hcm/balances/:empId/:locId` | Single balance read | timeout, error |
| GET | `/api/hcm/requests` | List requests by employee | delay |
| GET | `/api/hcm/requests/pending` | Manager pending queue | delay |
| GET | `/api/hcm/requests/:id` | Single request detail | delay |
| POST | `/api/hcm/time-off-request` | Submit new request | timeout, conflict, silent-failure, error, insufficient balance |
| POST | `/api/hcm/requests/:id/approve` | Approve request | conflict, error, insufficient balance |
| POST | `/api/hcm/requests/:id/reject` | Reject request | delay |
| POST | `/api/hcm/simulate/anniversary-bonus` | External balance mutation | validation |
| POST | `/api/hcm/simulate/reset` | Reset all mock data | none |

### 6.2 Request/Response Contracts

**Submit Request**
```typescript
// Request
{ employeeId: string, locationId: string, startDate: string, endDate: string, days: number, reason: string }

// Success (201)
{ request: TimeOffRequest }

// Error (400)
{ code: "INSUFFICIENT_BALANCE" | "VALIDATION_ERROR" | "INVALID_DIMENSION", message: string, details?: object }
```

**Approve Request**
```typescript
// Request
{ reviewedBy: string, reviewNote?: string }

// Success (200)
{ request: TimeOffRequest }

// Error (400/404/409)
{ code: "NOT_FOUND" | "ALREADY_PROCESSED" | "INSUFFICIENT_BALANCE" | "CONFLICT", message: string }
```

### 6.3 Error Normalization

All Axios errors are normalized in the response interceptor to:

```typescript
{ code: string, message: string, details?: Record<string, unknown> }
```

Codes: `TIMEOUT`, `NETWORK_ERROR`, `HTTP_{status}`, `UNKNOWN_ERROR`, or HCM-specific codes.

---

## 7. Optimistic Update Strategy

### 7.1 The "Instant but Honest" Pattern

When an employee submits a request:

```
Current balance: 10 days
Requested: 2 days
```

1. **Immediately**: Balance shows 8, badge shows "Pending"
2. **Never show "Approved"** until HCM confirms
3. **On HCM success**: Optimistic entry → `confirmed`, cache invalidated, fresh data replaces estimate
4. **On HCM failure**: Optimistic entry → `rolled-back`, TQ cache restored from snapshot, error toast

### 7.2 Reconciliation Cases

| Case | Trigger | Response |
|------|---------|----------|
| **HCM accepts** | Mutation success callback | Confirm optimistic entry, invalidate cache |
| **HCM rejects** | Mutation error callback | Roll back entry, restore TQ cache snapshot, show error toast, refetch |
| **Balance drifts** | Reconciliation detects `fresh ≠ cached + deltas` | Mark entries `mismatched`, surface alert, update cache to HCM truth |

### 7.3 Optimistic Ledger Lifecycle

```
addOptimisticEntry(pending) → mutation fires
    ├── onSuccess → updateOptimisticStatus(confirmed) → cleanup after 2min
    └── onError  → updateOptimisticStatus(rolled-back) → cleanup after 30s
```

---

## 8. Cache Invalidation Strategy

| Event | Invalidated Keys | Rationale |
|-------|-----------------|-----------|
| Request submitted (success) | `balances.all`, `requests.all` | Balance changed, new request added |
| Request submitted (error) | `balances.all` | Refetch to confirm no stale optimistic overlay |
| Request approved | `requests.all`, `balances.all` | Status changed, balance deducted |
| Request rejected | `requests.all`, `balances.all` | Status changed, pending days restored |
| Reconciliation cycle | `balances.batch(empId)` directly set | Avoids redundant refetch; data already fresh from reconciliation fetch |
| Window refocus | All active queries | Built-in TQ behavior; cheap reconciliation trigger |

---

## 9. Error Handling Strategy

### 9.1 Layer-by-Layer

| Layer | Strategy |
|-------|---------|
| **Axios interceptor** | Normalize all errors to `{ code, message, details }`, log in dev |
| **Zod validation** (Phase 2) | Parse API responses; throw `ApiError` with `VALIDATION_ERROR` code on mismatch |
| **TanStack Query** | Retry 3x with exponential backoff (1s → 2s → 4s, max 10s); mutations never auto-retry |
| **Mutation hooks** | `onError`: roll back optimistic state, restore cache, show error toast |
| **Component level** | `isError` state renders error UI with "Try again" button |
| **App level** | React `ErrorBoundary` catches unhandled render errors |

### 9.2 Error UX Principles

- **Never lose user input** — form state preserved on submission failure
- **Always explain** — toast includes error message from HCM
- **Always offer recovery** — "Try again" button, balance auto-restores
- **Distinguish severity** — insufficient balance (user fixable) vs. HCM unavailable (wait and retry)

---

## 10. Testing Strategy

### 10.1 Framework Choice

> **Running Tests**: Tests can be executed using `npm run test` (which triggers `vitest run`).

| Tool | Purpose | Rationale |
|------|---------|-----------|
| **Vitest** | Test runner | Native ESM, fast, Vite-compatible, Jest-compatible API |
| **React Testing Library** | Component tests | User-centric assertions, discourages testing implementation details |
| **@testing-library/user-event** | Interaction simulation | Realistic event dispatching |
| **MSW** | API mocking for integration tests | Intercepts at network level, works with any HTTP client |

### 10.2 Test Matrix

| Category | Target | Count | What We're Testing |
|----------|--------|-------|--------------------|
| **Unit** | `optimisticSlice` | ~8 | Add/update/remove/cleanup entries, delta calculation |
| **Unit** | `sessionSlice` | ~4 | Switch user, toggle role, selectors |
| **Unit** | `uiSlice` | ~6 | Toast CRUD, alert dedup, dismiss |
| **Unit** | Zod schemas | ~10 | Valid/invalid data, edge cases |
| **Unit** | `hcm-store` | ~10 | Balance CRUD, request lifecycle, bonus, silent failure |
| **Integration** | `useBalances` | ~4 | Fetch, optimistic merge, error handling |
| **Integration** | `useSubmitRequest` | ~5 | Optimistic cycle, success/error, cache invalidation |
| **Integration** | `useManagerActions` | ~4 | Approve/reject, optimistic lifecycle |
| **Component** | `BalanceCard` | ~4 | Rendering, pending state, bar colors, click |
| **Component** | `BalanceDashboard` | ~5 | Loading/error/empty/success, alerts |
| **Component** | `RequestForm` | ~6 | Modal, validation, submit, balance calc |
| **Component** | `RequestList` | ~4 | Sorting, states, badges |
| **Component** | `RequestQueue` | ~5 | Queue, approve/deny, reject modal, balance warning |

**Total: ~75 test cases**

### 10.3 Test Utility Architecture

```
src/tests/
├── setup.ts         # RTL cleanup, jest-dom matchers
├── test-utils.tsx   # renderWithProviders (Redux + TQ wrappers)
├── mocks/
│   └── handlers.ts  # MSW request handlers for all API endpoints
```

---

## 11. Development Environment & Dependencies

### 11.1 System Requirements

The application enforces strict Node.js versioning via `.nvmrc` and `package.json` engines. Developers must use the specified Node.js environment:

- **Node.js**: `>=24.14.1`
- Developers should run `nvm use` before starting the application or running tests.

### 11.2 Core Technology Stack

- **Framework**: Next.js 16, React 19
- **State Management**: Redux Toolkit (Client State), TanStack Query (Server State)
- **Data & API**: Axios, Zod (Runtime Type Safety)
- **Utilities**: date-fns, react-day-picker, uuid
- **Testing**: Vitest, React Testing Library, MSW
- **Styling**: Tailwind CSS v4

---

## 12. Deployment & CI/CD Strategy

### 12.1 Auto-Deployment Workflow

The application employs continuous deployment to Vercel via GitHub Actions.

- **Trigger**: Push to the `main` branch.
- **Workflow Steps**:
  1. Setup Node.js (v24) and install dependencies (`npm ci`).
  2. Execute linting (`npm run lint`).
  3. Execute automated testing suite (`npm run test`).
  4. Deploy to Vercel via the `amondnet/vercel-action@v25` action if all prior steps succeed.
- **Secrets Required**: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.

---

## 13. Security & Compliance Strategy

Given that the application is a frontend caching layer on top of an HCM, security concerns are focused on UI/Data integrity:

- **API Security**: All interactions with the Mock HCM endpoints are restricted to the local network boundaries during development. In production, these will be replaced with authenticated Axios calls forwarding session tokens to the actual HCM API.
- **Input Validation**: `Zod` schemas are strictly enforced on API responses to protect the frontend TanStack Query cache from malformed data injection.
- **XSS Prevention**: React 19 inherently escapes dynamic content. 

---

## 14. Trade-offs Considered

### 14.1 Zod at API Service Layer vs. Route Handler Layer

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| **Service layer only** | Single validation point, catches malformed responses | Route handlers accept bad input | ❌ |
| **Route handler only** | Validates input at ingress | Doesn't protect against mock store bugs | ❌ |
| **Both layers** | Defense in depth | More code, slight overhead | ✅ Chosen |

**Rationale**: In production, the route handlers would be replaced by real HCM calls. Validating at both layers ensures the frontend service layer is independently safe.

### 14.2 Vitest vs. Jest

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| **Jest** | Industry standard, huge ecosystem | Slow ESM support, heavy config with Next.js | ❌ |
| **Vitest** | Native ESM, fast, Jest-compatible API, Vite-native | Smaller ecosystem | ✅ Chosen |

**Rationale**: Project already uses Tailwind/PostCSS toolchain. Vitest requires less configuration and runs significantly faster.

### 14.3 MSW vs. Direct Axios Mocking

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| **`vi.mock('axios')`** | Simple, no extra dependency | Doesn't test interceptors, fragile | ❌ |
| **MSW** | Network-level interception, tests full HTTP stack | Extra dependency | ✅ Chosen |

**Rationale**: Our Axios interceptors (error normalization, latency tracking) are critical behavior. MSW tests them. Direct mocking skips them entirely.

### 14.4 Zod Types as Source of Truth vs. Companion to Manual Types

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| **Zod-first** (derive TS types from schemas) | Single source of truth | Large refactor of existing `domain.ts` | ❌ |
| **Companion** (Zod schemas mirror existing types) | No refactor, additive change | Two definitions to keep in sync | ✅ Chosen |

**Rationale**: The existing `domain.ts` types are stable and widely imported. Replacing them with Zod-inferred types would touch every file. Instead, we create companion schemas and add a unit test that verifies they stay in sync.

---

