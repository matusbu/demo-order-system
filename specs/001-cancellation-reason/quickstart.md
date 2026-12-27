# Quickstart: Validating Cancellation Reason Capture

Prerequisites: Docker Compose stack running (`docker-compose up` from repo
root) — PostgreSQL, `order-engine`, `payment-service`, `stock-service`,
`order-ui`.

Full request/response shapes: see [`contracts/cancel-order.md`](./contracts/cancel-order.md).
Field/entity details: see [`data-model.md`](./data-model.md).

## 1. Backend: create an order to cancel

```bash
curl -s -X POST http://localhost:8080/orders \
  -H 'Content-Type: application/json' \
  -d '{"customerName":"alice","productName":"iPhone 15","quantity":1}'
```

Note the returned `id`.

## 2. Backend: cancel with a predefined category (no detail needed)

```bash
curl -s -X DELETE "http://localhost:8080/orders/<id>/cancel" \
  -H 'Content-Type: application/json' \
  -d '{"reasonCategory":"CHANGED_MIND"}'
```

**Expected**: `200 OK`; response includes
`"cancellationReasonCategory":"CHANGED_MIND"` and
`"cancellationReasonDetail":null`.

## 3. Backend: cancel with "Other" and detail text

Create a second order, then:

```bash
curl -s -X DELETE "http://localhost:8080/orders/<id2>/cancel" \
  -H 'Content-Type: application/json' \
  -d '{"reasonCategory":"OTHER","reasonDetail":"Gift recipient already has one"}'
```

**Expected**: `200 OK`; response includes both fields populated.

## 4. Backend: reject "Other" without detail

Create a third order, then:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE "http://localhost:8080/orders/<id3>/cancel" \
  -H 'Content-Type: application/json' \
  -d '{"reasonCategory":"OTHER"}'
```

**Expected**: `400`.

## 5. Backend: reject missing category

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE "http://localhost:8080/orders/<id3>/cancel" \
  -H 'Content-Type: application/json' \
  -d '{}'
```

**Expected**: `400`; order from step 4 (still uncancelled) remains so.

## 6. Backend: reason persists and is retrievable later

```bash
curl -s "http://localhost:8080/orders/<id>" | jq '.cancellationReasonCategory, .cancellationReasonDetail, .status'
```

**Expected**: The category/detail chosen in step 2 are returned unchanged,
alongside the order's current status (which may be `CANCELLED`,
`RELEASING_RESERVATION`, or `RETURNING_PAYMENT` depending on which lifecycle
stage the order was cancelled from — the reason is present in all three).

## 7. Frontend: cancel flow end-to-end

1. Open `order-ui` (default `http://localhost:3000`), log in as any customer
   name, and place an order from the Shop page.
2. Go to "My Orders", click "Cancel Order" on the new order.
3. Confirm the cancel form requires picking a category before it can be
   submitted.
4. Pick "Other" and try to submit with no detail text — confirm it's blocked.
5. Add detail text and submit — confirm the order updates to show the
   cancellation reason.
6. Reload "My Orders" — confirm the same reason is still shown (persisted, not
   just local UI state).

## 8. Automated tests

```bash
cd order-engine && mvn test        # unit + MockMvc tests, timeout 120s
cd order-engine && mvn verify      # includes OrderIntegrationIT (Testcontainers)
```

**Expected**: All green, including the new cancel-with-reason cases alongside
the existing suite (per CLAUDE.md: use `timeout: 120000` for `mvn test`, show
full output rather than grepping it). `order-ui` has no automated test suite;
its cancel-reason form and reason display are verified manually via step 7
above, not by an automated run.
