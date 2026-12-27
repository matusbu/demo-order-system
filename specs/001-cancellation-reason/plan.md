# Implementation Plan: Cancellation Reason Capture

**Branch**: `001-cancellation-reason` | **Date**: 2026-12-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-cancellation-reason/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

When a customer cancels an order, the existing `DELETE /orders/{id}/cancel` endpoint
is reused: it now requires a request body carrying a cancellation reason — a
category selected from a fixed list, plus detail text that's optional for most
categories but required for "Other". The reason is written to the order at the
moment cancellation is requested (not deferred until stock-release/payment-refund
compensation completes), persisted alongside the order, and shown back to the
customer on their own orders. No new service, endpoint, or order-lifecycle state is
introduced.

## Technical Context

**Language/Version**: Java 17 (order-engine backend) + TypeScript / React 19 (order-ui frontend)

**Primary Dependencies**: Spring Boot 3 (Web, Data JPA, Validation, WebSocket), Lombok (order-engine); React, axios, @stomp/stompjs (order-ui)

**Storage**: PostgreSQL 16 via Hibernate (`ddl-auto: update`, no separate migration tool) — new columns on the existing `orders` table

**Testing**: JUnit 5 + Mockito + AssertJ + Spring `@WebMvcTest`/`MockMvc` (unit), Testcontainers (`OrderIntegrationIT`) for order-engine, covering this feature's backend behavior. order-ui has no test framework configured and, per explicit user direction, none is being added for this feature — its UI change is verified manually via `quickstart.md` instead. See Constitution Check below.

**Target Platform**: Docker Compose services (Linux containers) for the backend; browsers for order-ui, served via nginx

**Project Type**: Web application — existing monorepo with a Spring Boot REST backend (`order-engine`) and a React SPA frontend (`order-ui`); this feature extends both, adds neither

**Performance Goals**: N/A — demo/educational system, no explicit performance targets

**Constraints**: Must not add a new microservice or alter `state-machine.md`'s states/transitions (constitution gate — see below); must reuse the existing `DELETE /orders/{id}/cancel` endpoint rather than introducing a new one (per explicit user direction)

**Scale/Scope**: Two new nullable columns on `Order`, one new enum, one existing endpoint's request contract extended, one existing UI page's cancel action extended to collect the reason; no new services or screens

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Test-First Development (NON-NEGOTIABLE)** — order-engine already has full test
  infrastructure (JUnit/Mockito/MockMvc/Testcontainers) and `/speckit-tasks` MUST
  sequence its test tasks ahead of implementation, consistent with existing
  patterns in `OrderServiceTest`/`OrderControllerTest`. This is honored in full
  for the backend half of this feature. **Explicit, user-directed deviation for
  the frontend half**: `order-ui` has zero test tooling today (no
  Vitest/Testing Library, no test files), and the user explicitly asked to skip
  adding GUI tests for this feature rather than introducing that tooling. The
  `order-ui` changes (cancel form, reason display) therefore ship without
  automated tests and are verified manually instead, via `quickstart.md`. This
  is recorded here per the Governance clause's requirement that any deviation
  from a principle be called out explicitly, with the reason, rather than
  silently worked around — the reason being the user's explicit instruction,
  given the complete absence of pre-existing frontend test infrastructure.
- **II. Guarded Architectural Changes** — This feature adds two nullable columns
  and one enum to the existing `Order` entity in `order-engine`, and extends the
  existing `DELETE /orders/{id}/cancel` endpoint's request body. It does **not**
  add a new top-level service, and does **not** add, remove, or redefine any
  state or transition in `state-machine.md` (`OrderStatus`, `OrderEvent`, and
  `OrderStateMachine`'s transition table are unchanged). **Gate passes without
  needing user approval** — determination documented here per the constitution's
  instruction to call out reasoning rather than silently assume it.

**Result**: PASS, with one disclosed, user-directed deviation (no automated
frontend tests for this feature) rather than a silently worked-around gap.

**Post-design re-check** (after Phase 1 `data-model.md`/`contracts/`): Still
PASS. The design adds two nullable columns and one enum to `Order`, and extends
the existing `DELETE /orders/{id}/cancel` request body — no new service, no new
endpoint, no change to `OrderStatus`, `OrderEvent`, or the transition table in
`state-machine.md`/`OrderStateMachine`. Nothing in Phase 1 introduced new
violations beyond the already-disclosed, accepted frontend-testing deviation.

## Project Structure

### Documentation (this feature)

```text
specs/001-cancellation-reason/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
order-engine/
├── src/main/java/com/demo/orderengine/
│   ├── domain/
│   │   ├── Order.java                       # [MODIFY] add reasonCategory, reasonDetail columns
│   │   └── CancellationReasonCategory.java  # [NEW] enum
│   ├── dto/
│   │   └── CancelOrderRequest.java          # [NEW] request body for cancel endpoint
│   ├── controller/
│   │   └── OrderController.java             # [MODIFY] cancelOrder accepts @RequestBody
│   └── service/
│       └── OrderService.java                # [MODIFY] cancelOrder(id, request) validates + persists reason
└── src/test/java/com/demo/orderengine/
    ├── controller/OrderControllerTest.java   # [MODIFY] cancel tests cover new body/validation
    ├── service/OrderServiceTest.java         # [MODIFY] cancel tests cover reason persistence
    └── integration/OrderIntegrationIT.java   # [MODIFY] end-to-end cancel-with-reason scenario

order-ui/
├── src/
│   ├── types/index.ts                        # [MODIFY] Order gains reason fields; add category union/const
│   ├── api/orderApi.ts                        # [MODIFY] cancelOrder(id, reasonCategory, reasonDetail)
│   ├── pages/OrdersPage.tsx                   # [MODIFY] cancel flow collects category + detail; displays stored reason
│   └── pages/OrdersPage.module.css            # [MODIFY] styles for the reason form and display
```

**Structure Decision**: No new top-level project or service. The change is
confined to the existing `order-engine` (domain/dto/controller/service layers)
and `order-ui` (types/api/page layers), matching the monorepo structure already
described in `CLAUDE.md`. No test tooling is added to order-ui for this
feature (user-directed); its changes are verified manually via
`quickstart.md`.

## Complexity Tracking

> No Constitution Check violations require justification — both gates pass (see
> above). This section is intentionally empty.
