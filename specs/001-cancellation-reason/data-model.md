# Data Model: Cancellation Reason Capture

## Entity: Order (existing, extended)

Table: `orders` (unchanged name; Hibernate `ddl-auto: update` adds the two new
nullable columns automatically — no manual migration needed).

| Field | Type | Nullable | Notes |
|---|---|---|---|
| `id` | UUID | no | *(existing, unchanged)* |
| `customerName` | String | no | *(existing, unchanged)* |
| `productName` | String | no | *(existing, unchanged)* |
| `quantity` | Integer | no | *(existing, unchanged)* |
| `status` | OrderStatus (enum, STRING) | no | *(existing, unchanged — no new states)* |
| `createdAt` / `updatedAt` | LocalDateTime | yes | *(existing, unchanged)* |
| `cancellationReasonCategory` | CancellationReasonCategory (enum, STRING) | **yes** | **New.** `null` until cancellation is requested; set exactly once, at the moment the customer submits the cancellation reason (FR-004). Never reset or edited afterward (FR-009). |
| `cancellationReasonDetail` | String | **yes** | **New.** `null`/absent unless supplied. Required and non-blank when `cancellationReasonCategory == OTHER`; optional for every other category (FR-002). Max length 500 characters (FR-008). Immutable once set (FR-009). |

### Validation rules (map to spec FRs)

- `cancellationReasonCategory` must be one of the fixed enum values; required on
  every cancellation request (FR-001, FR-003).
- `cancellationReasonDetail`:
  - Required, non-blank (not just whitespace) when category is `OTHER` (FR-002, FR-003).
  - Optional for all other categories.
  - Max 500 characters regardless of category (FR-008).
- Both fields are written together, in the same write that applies the
  `USER_CANCELLED` transition — never independently, never twice for the same
  order (FR-004, FR-009).
- Both fields remain `null` for orders that have never had cancellation
  requested (delivered orders, orders still in progress).

### Relationship to order lifecycle

No new states or transitions. The existing `OrderStateMachine` already allows
`USER_CANCELLED` from `CREATED`, `RESERVED`, and `PAID` (see `state-machine.md`).
This feature only adds data captured *alongside* that existing transition:

| Order status at cancel time | Transition applied | Resulting status | Reason fields written? |
|---|---|---|---|
| `CREATED` | `USER_CANCELLED` | `CANCELLED` | Yes, immediately |
| `RESERVED` | `USER_CANCELLED` | `RELEASING_RESERVATION` | Yes, immediately (order isn't `CANCELLED` yet, but the reason is already recorded) |
| `PAID` | `USER_CANCELLED` | `RETURNING_PAYMENT` | Yes, immediately |
| anything else (e.g. `DELIVERED`, `SHIPPING`) | *(rejected — `IllegalStateTransitionException`, unchanged behavior)* | — | No — request fails before any reason is touched |

## New Enum: CancellationReasonCategory

```java
package com.demo.orderengine.domain;

public enum CancellationReasonCategory {
    CHANGED_MIND,
    FOUND_BETTER_PRICE,
    ORDERED_BY_MISTAKE,
    TAKING_TOO_LONG,
    OTHER
}
```

Display labels (frontend only, not persisted):

| Enum value | Label shown to customer |
|---|---|
| `CHANGED_MIND` | "Changed my mind" |
| `FOUND_BETTER_PRICE` | "Found a better price elsewhere" |
| `ORDERED_BY_MISTAKE` | "Ordered by mistake" |
| `TAKING_TOO_LONG` | "Taking too long to arrive" |
| `OTHER` | "Other" |

## New DTO: CancelOrderRequest

```java
package com.demo.orderengine.dto;

public record CancelOrderRequest(
        @NotNull CancellationReasonCategory reasonCategory,
        @Size(max = 500) String reasonDetail
) {}
```

The "required when OTHER" cross-field rule is not expressible as a single
annotation here (see `research.md` §3) and is checked in `OrderService`.
