# Contract: Cancel Order (extended)

Endpoint and HTTP method are **unchanged**; only the request body and the
response shape are extended.

## `DELETE /orders/{id}/cancel`

### Request

Path parameter: `id` — UUID of the order (unchanged).

Body (**new**, now required): `application/json`

```json
{
  "reasonCategory": "CHANGED_MIND",
  "reasonDetail": "Optional free text, required only for OTHER"
}
```

| Field | Type | Required | Constraints |
|---|---|---|---|
| `reasonCategory` | string (enum) | yes | One of `CHANGED_MIND`, `FOUND_BETTER_PRICE`, `ORDERED_BY_MISTAKE`, `TAKING_TOO_LONG`, `OTHER` |
| `reasonDetail` | string | conditional | Required, non-blank when `reasonCategory` is `OTHER`; optional otherwise; max 500 characters always |

### Responses

| Status | When | Body |
|---|---|---|
| `200 OK` | Cancellation accepted; order transitioned via `USER_CANCELLED` as before | Updated `Order` representation (see below), including the newly-set reason fields |
| `400 Bad Request` | `reasonCategory` missing/invalid, `reasonDetail` exceeds 500 chars, or `reasonDetail` missing/blank while `reasonCategory` is `OTHER` | `ProblemDetail` with a human-readable `detail` message (same shape as existing validation errors) |
| `404 Not Found` | No order with that `id` | `ProblemDetail` (unchanged behavior) |
| `422 Unprocessable Entity` | Order is not in a cancellable state (e.g. already `DELIVERED`/`CANCELLED`, or mid-compensation) | `ProblemDetail` (unchanged behavior — `IllegalStateTransitionException`) |

### `Order` representation (fields added)

```json
{
  "id": "…",
  "customerName": "…",
  "productName": "…",
  "quantity": 1,
  "status": "CANCELLED",
  "createdAt": "…",
  "updatedAt": "…",
  "cancellationReasonCategory": "CHANGED_MIND",
  "cancellationReasonDetail": null
}
```

`cancellationReasonCategory` and `cancellationReasonDetail` are `null` on every
order representation (from `GET /orders/{id}` and `GET /orders`) until
cancellation has been requested for that order; thereafter they are populated
and immutable, regardless of whether `status` is `CANCELLED`,
`RELEASING_RESERVATION`, or `RETURNING_PAYMENT` at the time of the read.

## Unaffected endpoints

`POST /orders`, `GET /orders/{id}`, `GET /orders`, and the webhook endpoints are
unchanged in request shape; `GET` responses simply include the two new nullable
fields on every `Order` payload as shown above.
