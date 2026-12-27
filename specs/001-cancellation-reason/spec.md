# Feature Specification: Cancellation Reason Capture

**Feature Branch**: `001-cancellation-reason`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "When customers cancel an order, they must give a reason, so we can understand why orders get cancelled. The reason is stored with the order and can be viewed later."

## Clarifications

### Session 2026-12-06

- Q: When a cancelled order needs stock released or payment refunded first (it passes through RELEASING_RESERVATION or RETURNING_PAYMENT before finally reaching CANCELLED), should the cancellation reason be saved right away when the customer submits it, or only once those cleanup steps finish and the order actually reaches CANCELLED? → A: Save immediately on submission — the reason is written to the order as soon as the customer submits it, regardless of how long stock release or payment refund takes afterward.
- Q: Does "so we can understand why orders get cancelled" require a business-facing reporting/admin view, or is customer self-view on their own orders enough for now? → A: Customer self-view only — no new admin/reporting UI; business-wide analysis of reasons happens by querying the database directly, outside this feature's scope.
- Q: Should the cancellation reason be entered as free text, chosen from a predefined list of reasons, or both? → A: List + optional free text — the customer picks a category from a predefined list, and can add free-text detail (required when the category is "Other", optional otherwise).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Customer provides a reason when cancelling an order (Priority: P1)

A customer decides to cancel an order that is still in a cancellable stage of its
lifecycle. Before the cancellation is finalized, the customer is asked why they are
cancelling: they must pick a reason category from a short predefined list, and may
add free-text detail (required if they pick "Other"). The order is only cancelled
once a valid reason has been given.

**Why this priority**: This is the core of the feature — without a mandatory reason
at the moment of cancellation, no data exists to analyze later. It delivers the
primary business value (understanding why orders are cancelled) on its own.

**Independent Test**: Can be fully tested by cancelling an order as a customer,
confirming the cancellation is blocked until a reason is entered, and confirming
the order transitions to cancelled once a reason is submitted.

**Acceptance Scenarios**:

1. **Given** a customer has an order in a cancellable state, **When** they
   initiate cancellation, select a reason category other than "Other", and submit,
   **Then** the order is cancelled and the selected category (with any optional
   detail text) is saved with it.
2. **Given** a customer initiates cancellation, **When** they attempt to submit
   without selecting a category, **Then** the cancellation is rejected and the
   order remains in its current state.
3. **Given** a customer initiates cancellation and selects the "Other" category,
   **When** they submit without entering detail text (or enter only
   blank/whitespace text), **Then** the cancellation is rejected and the order
   remains in its current state.

---

### User Story 2 - Reviewing why an order was cancelled (Priority: P2)

Someone looking at a cancelled order — the customer who cancelled it, or the
business reviewing cancellation patterns — can see the reason that was given at
the time of cancellation.

**Why this priority**: Capturing the reason only has value if it can be retrieved
afterward; this story delivers the "so we can understand why orders get cancelled"
half of the request. It depends on User Story 1 having stored a reason.

**Independent Test**: Can be fully tested by cancelling an order with a reason,
then retrieving that order afterward and confirming the previously given reason is
displayed/returned unchanged.

**Acceptance Scenarios**:

1. **Given** an order was cancelled with a reason, **When** the customer views
   that order later, **Then** the cancellation reason category (and any detail
   text) is shown alongside the order's cancelled status.
2. **Given** multiple orders have been cancelled with different reasons, **When**
   their records are retrieved, **Then** each order shows the specific category
   and detail text that was given for its own cancellation (reasons are not mixed
   up between orders).

---

### Edge Cases

- What happens when a customer tries to cancel an order that is already in a
  terminal state (delivered or already cancelled), or mid-flight in a compensation
  step (reservation being released, payment being returned)? The system must reject
  the cancellation attempt as it does today — this feature only adds a reason
  requirement to cancellations that are otherwise already allowed.
- What happens if the submitted detail text is extremely long? The system must
  enforce a reasonable maximum length and reject submissions that exceed it,
  rather than storing unbounded text.
- What happens if a customer selects "Other" but leaves the detail text empty?
  The system must reject the cancellation, since "Other" requires a detail
  explanation to be useful at all.
- What happens if a customer selects a non-"Other" category and leaves the detail
  text empty? The system must accept it — detail text is optional for every
  category except "Other".
- What happens if two cancellation requests for the same order race each other? Only
  the request that successfully transitions the order to cancelled has its reason
  persisted; the other is rejected because the order is no longer in a cancellable
  state.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST require a customer to select a cancellation reason
  category from a predefined list as part of cancelling an order. The list MUST
  include an "Other" option for reasons that don't fit a specific category.
- **FR-002**: System MUST allow the customer to add free-text detail alongside
  the selected category, and MUST require that detail (non-empty, not just
  whitespace) when the selected category is "Other"; detail text is optional for
  every other category.
- **FR-003**: System MUST reject a cancellation request that is missing a
  category selection, or that selects "Other" without non-blank detail text.
- **FR-004**: System MUST persist the selected category and any detail text
  together with the order it belongs to as soon as the customer submits it — at
  the moment cancellation is requested, not deferred until any stock-release or
  payment-refund cleanup for that cancellation finishes.
- **FR-005**: System MUST only accept a cancellation reason in the same
  circumstances the order is otherwise eligible for cancellation; it MUST NOT
  introduce any new cancellation paths or change existing order lifecycle rules.
- **FR-006**: System MUST allow the customer who placed an order to view the
  category and any detail text recorded for that order's cancellation after the
  fact.
- **FR-007**: System MUST associate each stored cancellation reason (category and
  detail text) with exactly one order, keeping it distinguishable across multiple
  cancelled orders.
- **FR-008**: System MUST enforce a maximum length on the detail text and reject
  submissions that exceed it.
- **FR-009**: System MUST treat a cancellation reason (category and detail text)
  as immutable once recorded; it is written once, at the moment cancellation is
  requested, and is not subsequently editable.

### Key Entities

- **Order**: The existing order record. Gains a cancellation reason attribute
  (category plus optional detail text) that is set exactly once, at the moment
  the customer requests cancellation (not deferred until any stock-release or
  payment-refund cleanup completes), and remains empty/absent for orders that
  have never had cancellation requested.
- **Cancellation Reason**: What a customer supplies explaining why they are
  cancelling. Consists of a category selected from a fixed list — "Changed my
  mind", "Found a better price elsewhere", "Ordered by mistake", "Taking too long
  to arrive", "Other" — plus optional free-text detail, which becomes required
  when the category is "Other". Belongs to exactly one order and is retained for
  the life of the order record.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of orders that reach the cancelled state have a reason
  category recorded with them.
- **SC-002**: A customer can view the reason category (and any detail text) for
  any of their past cancelled orders without needing to contact support.
- **SC-003**: Cancellation requests missing a valid reason (no category, or
  "Other" without detail text) are rejected before any order state changes, with
  zero cases of an order becoming cancelled without one.
- **SC-004**: The recorded cancellation reason categories for all cancelled
  orders can be retrieved and grouped (e.g. via direct database query) to
  identify the most common causes of order cancellation, without requiring a
  dedicated reporting feature.

## Assumptions

- The predefined category list — "Changed my mind", "Found a better price
  elsewhere", "Ordered by mistake", "Taking too long to arrive", "Other" — is a
  reasonable starting set for a demo e-commerce order system; the exact wording
  and set of categories can be adjusted during planning without affecting the
  shape of this feature (a required category plus optional-unless-"Other" detail
  text).
- Cancellation reasons are visible to the customer who placed the order, via the
  same channel they already use to view their own orders. No business-facing
  admin/reporting view is part of this feature (confirmed via clarification);
  business-wide analysis of reasons is done directly against the database.
- The maximum detail text length is 500 characters, consistent with typical
  free-text feedback fields and generous enough to capture a meaningful
  explanation without allowing unbounded storage growth.
- This feature changes *what is required to cancel* (a reason) and *what is
  stored on cancellation* (that reason); it does not add, remove, or redefine any
  order states or transitions in the existing order lifecycle.
