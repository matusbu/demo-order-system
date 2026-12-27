---

description: "Task list template for feature implementation"
---

# Tasks: Cancellation Reason Capture

**Input**: Design documents from `/specs/001-cancellation-reason/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/cancel-order.md, quickstart.md

**Tests**: Backend tests are included and sequenced before their
implementation tasks — the project constitution's Test-First Development
principle is NON-NEGOTIABLE (see `.specify/memory/constitution.md`). **Frontend
(order-ui) tests are explicitly out of scope for this feature, per user
instruction** (the project has no frontend test tooling today); the `order-ui`
tasks below are verified manually via `quickstart.md` instead. This is a
disclosed deviation from Principle I for the frontend half only — see
`plan.md`'s Constitution Check and `research.md` §5.

**Organization**: Tasks are grouped by user story (from `spec.md`) to enable
independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an
  incomplete task)
- **[Story]**: Which user story this task belongs to (US1, US2)
- Exact file paths are included in every description

## Path Conventions

This is the existing monorepo described in `CLAUDE.md` / `plan.md` — no new
top-level project. Backend paths are rooted at `order-engine/src/...`, frontend
paths at `order-ui/src/...`.

---

## Phase 1: Setup

No setup tasks are required for this feature — it reuses the existing
`order-engine`/`order-ui` project structure and tooling as-is (no new frontend
test framework is being added; see `research.md` §5).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared data shape both user stories read and write. Nothing
here is user-visible on its own — both stories need it before their own work
can start.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T001 [P] Create the `CancellationReasonCategory` enum (`CHANGED_MIND`,
  `FOUND_BETTER_PRICE`, `ORDERED_BY_MISTAKE`, `TAKING_TOO_LONG`, `OTHER`) in
  `order-engine/src/main/java/com/demo/orderengine/domain/CancellationReasonCategory.java`,
  per `data-model.md`'s "New Enum: CancellationReasonCategory"
- [X] T002 Add `cancellationReasonCategory` and `cancellationReasonDetail`
  fields to the `Order` entity in
  `order-engine/src/main/java/com/demo/orderengine/domain/Order.java`,
  `@Enumerated(EnumType.STRING)` for the former, both nullable with no column
  default — per `data-model.md` field table rows `Order.cancellationReasonCategory`
  and `Order.cancellationReasonDetail` (depends on T001 for the enum type)
- [X] T003 [P] Extend the `Order` interface with `cancellationReasonCategory`
  and `cancellationReasonDetail` (both nullable) in `order-ui/src/types/index.ts`,
  add a `CancellationReasonCategory` union type with the same five values as
  T001, and a label map for display (`CHANGED_MIND` → "Changed my mind", etc.)
  per `data-model.md`'s "New Enum" display-labels table and the
  `Order.cancellationReasonCategory` / `Order.cancellationReasonDetail` field rows

**Checkpoint**: Foundation ready — both user stories can now proceed.

---

## Phase 3: User Story 1 - Customer provides a reason when cancelling an order (Priority: P1) 🎯 MVP

**Goal**: A customer cancelling an order must pick a reason category (and, for
"Other", supply detail text) before the cancellation is accepted; the reason is
written to the order immediately, at request time.

**Independent Test**: Cancel an order as a customer via the existing
`DELETE /orders/{id}/cancel` endpoint — confirm it's rejected with no category,
rejected with "Other" and no detail, and accepted (with the reason persisted)
otherwise; confirm the same manually from the UI's cancel form (`quickstart.md`
step 7).

### Tests for User Story 1 ⚠️

> Backend tests only — write these first and confirm they fail before starting
> the implementation tasks below. No frontend test is written for the cancel
> form (see Tests note above); it is verified manually instead.

- [X] T004 [P] [US1] Unit tests in
  `order-engine/src/test/java/com/demo/orderengine/service/OrderServiceTest.java`
  for `cancelOrder`: rejects a request with no `reasonCategory`
  (`InvalidCancellationReasonException` — not yet created), rejects
  `reasonCategory = OTHER` with blank/missing `reasonDetail`, and — for a valid
  request — persists both fields on the saved `Order` before the existing
  transition/integration-notify behavior runs
- [X] T005 [P] [US1] `MockMvc` tests in
  `order-engine/src/test/java/com/demo/orderengine/controller/OrderControllerTest.java`
  for `DELETE /orders/{id}/cancel`: missing `reasonCategory` in the body → 400,
  `reasonCategory = "OTHER"` with no `reasonDetail` → 400, valid body → 200
  with the echoed reason fields in the response (per `contracts/cancel-order.md`)
- [X] T006 [P] [US1] Integration test in
  `order-engine/src/test/java/com/demo/orderengine/integration/OrderIntegrationIT.java`:
  cancel an order that transitions to `RELEASING_RESERVATION` (not directly
  `CANCELLED`) and assert the reason fields are already populated on
  that same response/row, proving the "save immediately on submission" rule
  from `spec.md`'s Clarifications

### Implementation for User Story 1

- [X] T007 [US1] Create `CancelOrderRequest` record in
  `order-engine/src/main/java/com/demo/orderengine/dto/CancelOrderRequest.java`
  with `@NotNull CancellationReasonCategory reasonCategory` and
  `@Size(max = 500) String reasonDetail`, per `data-model.md`'s
  `CancelOrderRequest.reasonCategory` and `CancelOrderRequest.reasonDetail`
  rows (depends on T001)
- [X] T008 [P] [US1] Create `InvalidCancellationReasonException` in
  `order-engine/src/main/java/com/demo/orderengine/service/InvalidCancellationReasonException.java`
  and map it to `400 Bad Request` with a `ProblemDetail` in
  `order-engine/src/main/java/com/demo/orderengine/controller/GlobalExceptionHandler.java`,
  per `research.md` §3
- [X] T009 [US1] Change `OrderController.cancelOrder` to accept
  `@Valid @RequestBody CancelOrderRequest request` and pass it through to
  `orderService.cancelOrder(id, request)` in
  `order-engine/src/main/java/com/demo/orderengine/controller/OrderController.java`
  (depends on T007)
- [X] T010 [US1] Change `OrderService.cancelOrder` to take the
  `CancelOrderRequest`, throw `InvalidCancellationReasonException` when
  `reasonCategory == OTHER` and `reasonDetail` is blank, and set
  `order.setCancellationReasonCategory(...)` /
  `order.setCancellationReasonDetail(...)` before the existing
  `orderRepository.save(order)` call — keeping the existing transition and
  `integrationClient` notify logic unchanged — in
  `order-engine/src/main/java/com/demo/orderengine/service/OrderService.java`,
  per `data-model.md`'s `Order.cancellationReasonCategory` /
  `Order.cancellationReasonDetail` rows and their "written together, in the
  same write that applies the `USER_CANCELLED` transition" rule (depends on
  T002, T007, T008)
- [X] T011 [P] [US1] Change `cancelOrder` in `order-ui/src/api/orderApi.ts` to
  `cancelOrder(id: string, reasonCategory: CancellationReasonCategory,
  reasonDetail?: string)`, sending them as the `data` payload of the existing
  `api.delete` call, per `contracts/cancel-order.md`'s request body (depends on
  T003)
- [X] T012 [US1] Add the cancel-reason form to `order-ui/src/pages/OrdersPage.tsx`
  (category `<select>` populated from the T003 label map, a detail `<textarea>`
  shown/required only when "Other" is selected, submit wired to the T011
  `cancelOrder` signature, disabled until valid) with supporting styles in
  `order-ui/src/pages/OrdersPage.module.css` (depends on T003, T011; verify
  manually per `quickstart.md` step 7 — no automated test for this task)

**Checkpoint**: User Story 1 is fully functional and independently testable —
cancelling now requires and stores a reason.

---

## Phase 4: User Story 2 - Reviewing why an order was cancelled (Priority: P2)

**Goal**: The customer who cancelled an order can see the category (and any
detail text) they gave, on that same order, later.

**Independent Test**: After cancelling orders with different reasons (per US1),
re-fetch/re-view each order and confirm its own reason is shown, not mixed up
with another order's (API via test, UI manually per `quickstart.md` step 7).

### Tests for User Story 2 ⚠️

- [X] T013 [P] [US2] Test in
  `order-engine/src/test/java/com/demo/orderengine/controller/OrderControllerTest.java`
  (or `OrderServiceTest.java`) asserting `GET /orders/{id}` and
  `GET /orders?customerName=...` return the correct, distinct
  `cancellationReasonCategory`/`cancellationReasonDetail` for two different
  cancelled orders belonging to the same customer (spec.md US2 acceptance
  scenario 2 — reasons not mixed up between orders)

### Implementation for User Story 2

- [X] T014 [US2] Render the reason category label (via the T003 label map) and
  any `cancellationReasonDetail` on each order card in
  `order-ui/src/pages/OrdersPage.tsx` whenever those fields are present —
  i.e. for `CANCELLED`, `RELEASING_RESERVATION`, and `RETURNING_PAYMENT`
  orders alike, per `data-model.md`'s order-lifecycle table ("reason fields
  written? Yes, immediately" for all three) — with supporting styles in
  `order-ui/src/pages/OrdersPage.module.css` (depends on T003, T012; verify
  manually per `quickstart.md` step 7 — no automated test for this task)

**Checkpoint**: Both user stories now work independently and together — no
backend change was needed beyond what Phase 2/3 already added, since `GET`
responses already serialize the new `Order` fields.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [ ] T015 [P] Walk through `specs/001-cancellation-reason/quickstart.md` steps
  1–7 end-to-end against the running `docker-compose` stack — this is the only
  verification `order-ui`'s T012/T014 changes receive, so treat it as required,
  not optional. **Not done**: this implementation environment has no Docker
  daemon available, so the stack could not be started here — needs to be run
  where Docker is available before considering the feature verified end-to-end.
- [X] T016 Run `order-engine`'s full suite (`mvn test` with a 120s timeout, then
  `mvn verify` for the Testcontainers-based `OrderIntegrationIT`); confirm
  everything is green with full output shown (per project workflow preference —
  do not filter output with grep). **Partially done**: `mvn test` ran green
  (76/76, including all new US1/US2 cases). `mvn verify`
  (`OrderIntegrationIT`) could not run here — no Docker daemon available for
  Testcontainers — and needs to be run where Docker is available.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: None — no tasks
- **Foundational (Phase 2)**: BLOCKS both user stories
- **User Story 1 (Phase 3)**: Depends on Phase 2 (T001–T003); independent of
  User Story 2
- **User Story 2 (Phase 4)**: Depends on Phase 2 (T001–T003) and, for its UI
  task (T014), on US1's T012 having introduced the order-card structure it
  extends; otherwise independent of US1's backend changes (US2 needs no new
  backend code — `GET` endpoints already expose the Phase 2 fields)
- **Polish (Phase 5)**: Depends on both user stories being complete

### Within Each User Story

- Backend tests (T004–T006, T013) are written and failing before their
  corresponding implementation tasks
- DTO/exception → controller → service → frontend API → frontend UI, in that
  order, within US1 (T007→T008→T009→T010, then T011→T012)
- Frontend tasks (T011, T012, T014) have no automated test to turn green —
  verify them via `quickstart.md` step 7 instead

### Parallel Opportunities

- T001 and T003 can run in parallel (different files, no shared dependency)
- T004, T005, T006 (all US1 backend tests) can run in parallel
- T008 and T011 can run in parallel with each other and with T007 (different
  files; T011 only depends on the already-complete T003)
- T015 can run in parallel with T016

---

## Parallel Example: User Story 1 backend tests

```bash
# Launch all three US1 backend test tasks together:
Task: "Unit tests for cancelOrder validation in OrderServiceTest.java"
Task: "MockMvc tests for DELETE /orders/{id}/cancel in OrderControllerTest.java"
Task: "Integration test for immediate persistence in OrderIntegrationIT.java"
```

---

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1: Setup (none)
2. Phase 2: Foundational (T001–T003) — CRITICAL, blocks both stories
3. Phase 3: User Story 1 (T004–T012)
4. **STOP and VALIDATE**: run `quickstart.md` steps 1–7 — cancellation now
   requires and stores a reason, backend-tested and UI-verified manually
5. This alone is a demonstrable, shippable increment (capture without a
   dedicated review UI)

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. User Story 1 → test independently (backend automated, UI manual) → MVP
3. User Story 2 → test independently (backend automated, UI manual) → full
   feature (customers can also see their own past reasons)
4. Polish (quickstart walkthrough + full backend suite run)

## Notes

- [P] tasks touch different files and have no incomplete dependency
- Every task names its exact file path
- Constrained fields (`Order.cancellationReasonCategory`,
  `Order.cancellationReasonDetail`, `CancelOrderRequest.reasonCategory`,
  `CancelOrderRequest.reasonDetail`) are each cited to `data-model.md` in at
  least one implementing task (T002, T007, T010)
- `order-ui` tasks (T003, T011, T012, T014) have no automated tests, per
  explicit user instruction — `quickstart.md` step 7 is their verification
- Commit after each task or logical group
