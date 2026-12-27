# Research: Cancellation Reason Capture

All items below were either resolved during `/speckit-clarify` (recorded in
`spec.md`'s Clarifications section) or are implementation-approach decisions made
here to remove ambiguity before design. No `NEEDS CLARIFICATION` markers remain.

## 1. Endpoint shape for submitting the reason

**Decision**: Reuse the existing `DELETE /orders/{id}/cancel` endpoint. Add a
required JSON request body: `{ "reasonCategory": "...", "reasonDetail": "..." }`.
Spring's `@RequestBody` works on any HTTP method including `@DeleteMapping`, and
axios's `delete()` accepts a `data` option for the same purpose, so no framework
limitation is hit on either side.

**Rationale**: Explicit user direction for this feature ("reuse the existing
cancel endpoint and add the reason as a required field") — no new route, no new
HTTP verb, smallest possible change to the public contract.

**Alternatives considered**:
- *New `POST /orders/{id}/cancel`, deprecate the `DELETE`* — more conventional
  REST styling for a request that now carries a body, but introduces a second
  route for the same action and contradicts the explicit instruction to reuse the
  existing endpoint.
- *Query parameters instead of a body* — rejected; a required field plus an
  optional, potentially longer free-text field is a poor fit for query strings
  and inconsistent with how `createOrder` already takes a JSON body.

## 2. Representing the reason category

**Decision**: New Java enum `CancellationReasonCategory` with values
`CHANGED_MIND`, `FOUND_BETTER_PRICE`, `ORDERED_BY_MISTAKE`, `TAKING_TOO_LONG`,
`OTHER`. Persisted via `@Enumerated(EnumType.STRING)`, exactly like `OrderStatus`
already is on `Order`.

**Rationale**: Matches the existing codebase convention (`OrderStatus`,
`OrderEvent` are both `STRING`-mapped enums on `Order`); keeps the column
human-readable in the database for the "query the database directly" analysis
path the spec's Assumptions section calls out.

**Alternatives considered**:
- *Free string column with no enum* — rejected; loses type safety and the
  category list would not be enforced by the compiler/bean validation.
- *Separate lookup table for categories* — rejected as over-engineering for a
  fixed, small, rarely-changing list in a demo project; no other enum in this
  codebase uses a lookup table.

## 3. Validating "detail required only for Other"

**Decision**: `CancelOrderRequest` is a record with `@NotNull
CancellationReasonCategory reasonCategory` and `@Size(max = 500) String
reasonDetail`. The cross-field rule — `reasonDetail` must be non-blank when
`reasonCategory == OTHER` — is checked in `OrderService.cancelOrder(...)` and
throws a new `InvalidCancellationReasonException`, mapped by
`GlobalExceptionHandler` to `400 Bad Request` (same status family as the
existing `MethodArgumentNotValidException` handler, for a consistent client
experience).

**Rationale**: Bean validation (`@NotNull`, `@Size`) handles the two per-field
rules declaratively, exactly like `CreateOrderRequest` already does. The
cross-field "Other requires detail" rule has no single-field annotation that
expresses it cleanly; the codebase's existing precedent for cross-cutting
business rules is a dedicated exception class handled centrally (see
`IllegalStateTransitionException`), so this follows the same shape rather than
introducing a new validation mechanism (e.g. a class-level custom constraint
annotation).

**Alternatives considered**:
- *Class-level custom Bean Validation constraint* (e.g. `@ValidCancelRequest` on
  the record) — rejected: more machinery than a demo codebase's existing pattern
  calls for, and the service-layer check is just as unit-testable.

## 4. Persistence timing

**Decision**: `OrderService.cancelOrder` sets `reasonCategory` and
`reasonDetail` on the `Order` in the same transactional method that already
applies the `USER_CANCELLED` transition and calls `orderRepository.save(...)` —
before checking whether the resulting status is `CANCELLED`,
`RELEASING_RESERVATION`, or `RETURNING_PAYMENT`.

**Rationale**: Directly implements the clarified decision in `spec.md` (save
immediately on submission, not deferred until compensation flows finish). No new
transactional boundary or "pending reason" state is needed — the existing
single-transaction `cancelOrder` method already does the right thing once the
two setters are added before `save()`.

**Alternatives considered**: None meaningfully different — deferring persistence
until `RESERVATION_CANCELLED`/`PAYMENT_RETURNED` arrives was already rejected
during clarification.

## 5. Frontend test tooling gap

**Decision**: Do not add a frontend test framework for this feature. `order-ui`
changes (the cancel-reason form and the reason display) ship without automated
tests and are verified manually via `quickstart.md`.

**Rationale**: The user explicitly asked to skip GUI test implementation,
noting that `order-ui` has no test tooling at all today (no Vitest/Testing
Library, no test files anywhere in the project). This is a deviation from the
constitution's NON-NEGOTIABLE Test-First principle for the frontend half of the
feature specifically; it is disclosed and accepted, not silently worked around
— see `plan.md`'s Constitution Check. The backend half (`order-engine`) keeps
full test-first coverage using its existing JUnit/Mockito/MockMvc/Testcontainers
setup, so the feature's core logic (validation, persistence timing) remains
tested even though the UI layer is not.

**Alternatives considered**:
- *Add Vitest + React Testing Library and write UI tests first* — this was the
  original Phase 0 decision; superseded by the user's explicit instruction to
  skip GUI tests given the repo has none today.
