# FlickPay API spec

Base URL for local development: `http://127.0.0.1:8099`.

All request and response bodies are JSON. Send `Content-Type: application/json` on every POST; Fiber rejects a body without it.

Money is expressed in whole units (1 = 1 RUSD / 1 CKB). The database stores `numeric(20,6)`, the API exposes the float64 view of it.

## CORS

The dashboard does not rely on CORS: it calls `/api/*` on its own origin and Next.js rewrites that to the Go API (see `API_URL` in `next.config.ts`). The middleware below stays for clients that call the API directly from a browser.

The API answers browser requests from `http://localhost:3000` (the Next.js dev server) only. Other origins get no `Access-Control-Allow-Origin` header, so the browser blocks the response.

Preflight (`OPTIONS`) is answered with 204 and these values:

| Header | Value |
|---|---|
| `Access-Control-Allow-Origin` | `http://localhost:3000` |
| `Access-Control-Allow-Methods` | `GET, POST` |
| `Access-Control-Allow-Headers` | `Authorization, Content-Type` |

`Content-Type` is in that list because a JSON POST makes the preflight ask for it; leaving it out would block every write from the dashboard.

There is no `Allow-Credentials`: the card token travels in the `Authorization` header, so cookies are not needed and `*`-style credential sharing stays off.

## Errors

Every failure from a registered endpoint uses the same envelope:

```json
{"error": {"code": "INVALID_REQUEST", "message": "ckb_address is required"}}
```

An unknown path falls through to Fiber's default plain-text `404 Not Found`, since no route matches it.

| Code | Meaning |
|---|---|
| `INVALID_REQUEST` | Body or query is malformed or a required field is missing |
| `INVALID_INVOICE` | `parse_invoice` rejected the string, or the node reported an unreadable amount |
| `UNAUTHORIZED` | Missing, malformed, unknown, or revoked API key |
| `BLOCKED` | Card is not ACTIVE, is expired, is not RUSD, or the payee is locked to another pubkey |
| `EXCEEDS_CAP` | Charge would push the card past its spend cap |
| `NOT_FOUND` | Card id does not exist |
| `ALREADY_BURNED` | Burn was called on a card that is already BURNED |
| `NODE_UNREACHABLE` | TCP/HTTP call to the Fiber node failed |
| `NODE_ERROR` | Fiber node answered with a JSON-RPC error |
| `PAYMENT_FAILED` | Fiber payment reached the Failed state |
| `CCH_NOT_AVAILABLE` | Node has no CCH module (`receive_btc` answers `-32601`) |
| `CCH_ERROR` | Node has CCH but `receive_btc` returned another JSON-RPC error |
| `INTERNAL_ERROR` | Local failure (DB or key generation); details stay in the server log |

## B1. Node reachability

### `GET /api/health`

Proxies the Fiber node's `node_info` call. The body is the node's JSON-RPC response, passed through unchanged, so the shape depends on the node version.

| Status | Body |
|---|---|
| 200 | `{"jsonrpc":"2.0","id":1,"result":{...node_info...}}` |
| 502 | The node's JSON-RPC error body |
| 503 | `{"error":{"code":"NODE_UNREACHABLE","message":"..."}}` |

```bash
curl -s http://127.0.0.1:8099/api/health
```

## B5. Node health with channel liquidity

### `GET /api/health/node`

Merges `node_info` with `list_channels` into one payload for the dashboard panel.

Response 200:

```json
{
  "status": "OK",
  "version": "0.9.0-rc7",
  "pubkey": "039db8f1...",
  "chain_hash": "0xeac93bcf...",
  "addresses": ["/ip4/172.18.0.4/tcp/8228/p2p/12D3Koo..."],
  "peers_count": 1,
  "channel_count": 1,
  "total_local_balance": 894.24975,
  "total_remote_balance": 6.75025,
  "channels": [
    {
      "channel_id": "0xa32679b7...",
      "peer_pubkey": "03838bae...",
      "state": "ChannelReady",
      "enabled": true,
      "local_balance": 894.24975,
      "remote_balance": 6.75025,
      "capacity": 901
    }
  ],
  "latency_ms": 17
}
```

`channel_count` comes from `list_channels` (ready channels only); `pending_channels` lists openings that have not reached `ChannelReady` and were started by this node, so the dashboard can offer `Abandon`. `peers_count` comes from `node_info`. `capacity` is `local_balance + remote_balance` and is display only. `addresses` are the node's dialable P2P URIs; the CKB Native panel shows them because L1 CKB enters a Fiber node through a channel, not through a vault address.

Errors: 503 `NODE_UNREACHABLE`, 502 `NODE_ERROR`.

## B4. Card lifecycle

### `POST /api/cards`

Mints a card for a CKB address, creating the vault owner on first use.

Request:

```json
{"ckb_address": "ckt1q...", "label": "coffee", "spend_cap": 10, "expires_in_hours": 24}
```

| Field | Required | Notes |
|---|---|---|
| `ckb_address` | yes | Vault owner; reused when the address already exists |
| `label` | no | Defaults to `card` |
| `spend_cap` | yes | Must be > 0 |
| `expires_in_hours` | yes | Must be > 0 |

Response 201. This is the only response that ever contains the plaintext token; the server stores its SHA-256 only:

```json
{"card_id": "0199a0f4-...", "api_key": "flk_live_9f2c..."}
```

`api_key` is 73 characters: `flk_live_` plus 64 hex characters.

Errors: 400 `INVALID_REQUEST`, 500 `INTERNAL_ERROR`.

### `GET /api/cards?ckb_address=...`

Lists every card for one address, newest first. The key hash is never included.

Response 200:

```json
{
  "cards": [
    {
      "card_id": "0199a0f4-...",
      "label": "coffee",
      "asset": "RUSD",
      "status": "ACTIVE",
      "spend_cap": 2,
      "spent_amount": 1,
      "reserved_amount": 0,
      "remaining": 1,
      "expires_at": "2026-12-13T08:26:30Z",
      "created_at": "2026-12-13T06:26:30Z"
    }
  ]
}
```

`remaining` is `spend_cap - spent_amount - reserved_amount`, forced to 0 when the card is not ACTIVE or has expired. `reserved_amount` holds charges that were still in flight when the request finished; they can settle later.

Errors: 400 `INVALID_REQUEST` when `ckb_address` is missing.

### `POST /api/cards/:id/burn`

Revokes the card: status becomes `BURNED`, `api_key_hash` is set to NULL so the token stops working, and the unused limit is recorded as a `BURN_RECLAIM` ledger row.

Response 200:

```json
{"status": "BURNED", "reclaimed_amount": 1}
```

`reclaimed_amount` is `spend_cap - spent - reserved`, so a charge that is still inflight is not counted as freed. A second burn on the same card is rejected.

Errors: 400 `INVALID_REQUEST` (id is not a UUID), 400 `ALREADY_BURNED`, 404 `NOT_FOUND`, 500 `INTERNAL_ERROR`.

## Vault summary and ledger

### `GET /api/vault?ckb_address=...`

One call for the whole dashboard: the vault balance, the aggregate of every card
that address owns, and the newest ledger rows.

Response 200:

```json
{
  "ckb_address": "ckt1q...",
  "vault_rusd_balance": 0,
  "active_cards": 1,
  "total_cards": 2,
  "total_spend_cap": 15,
  "total_spent": 1,
  "total_reserved": 0,
  "total_remaining": 9,
  "ledger": [
    {
      "id": "01a2...",
      "card_id": "01a2...",
      "card_label": "coffee",
      "direction": "CHARGE",
      "amount": 1,
      "asset": "Fibd",
      "status": "SETTLED",
      "block_reason": null,
      "payment_hash": "0x...",
      "latency_ms": 208,
      "created_at": "2026-12-16T09:14:20Z"
    }
  ]
}
```

- `vault_rusd_balance` is the owner row's balance, credited when a top-up invoice
  settles (see the top-up section). `GET /api/vault` settles that wallet's own
  open invoices before reading, so a payment made a moment earlier is already in
  the response.
- The `*_total` fields only count cards that are `ACTIVE` and unexpired, so
  `total_remaining` is spendable headroom, not a card count.
- `ledger` returns at most 50 rows, newest first, and is always an array
  (`[]` for a wallet with no activity). It merges two sources: `CHARGE` and
  `BURN_RECLAIM` rows from the card ledger, and `TOPUP_RUSD` rows for settled
  top-up invoices (`card_id` empty, `card_label` `vault top-up`, `status` `PAID`).
- `status` is `SETTLED`, `BLOCKED`, or `FAILED` for charges. `block_reason` carries
  the policy message for the two rejected states.

Errors: 400 `INVALID_REQUEST` when `ckb_address` is missing, 500 `INTERNAL_ERROR`.

## B5. Top-up

### `POST /api/topup/rusd`

Asks the node for a Fiber invoice (`new_invoice`) that the user pays to credit their vault. The invoice is stored as `OPEN`; a background sweep asks the node for its status and credits the vault once the node reports `Paid`.

Request:

```json
{"ckb_address": "ckt1q...", "amount": 1}
```

Response 201:

```json
{
  "topup_id": "01a2...",
  "invoice_string": "fibd1000000001...",
  "payment_hash": "0x5c96...",
  "amount": 1,
  "asset": "RUSD",
  "currency": "Fibd",
  "source": "rusd",
  "status": "OPEN",
  "created_at": "2026-12-17T01:16:21Z"
}
```

The devnet node accepts only `currency: "Fibd"`, so the invoice starts with `fibd1`. The address is used as the invoice description. The vault balance moves only after the node reports the invoice paid.

Errors: 400 `INVALID_REQUEST`, 502 `NODE_UNREACHABLE`, 502 `NODE_ERROR`.

### `GET /api/topups?ckb_address=...`

The newest 25 invoices for one wallet, newest first.

Response 200:

```json
{
  "topups": [
    {
      "topup_id": "01a2...",
      "amount": 2,
      "asset": "RUSD",
      "currency": "Fibd",
      "source": "rusd",
      "invoice_string": "fibd2000000001...",
      "payment_hash": "0x62d7...",
      "status": "PAID",
      "paid_at": "2026-12-17T01:16:39Z",
      "created_at": "2026-12-17T01:16:21Z"
    }
  ]
}
```

`status` is `OPEN`, `PAID`, `EXPIRED`, or `CANCELLED`. `source` is `rusd` or `lightning`.

Errors: 400 `INVALID_REQUEST` when `ckb_address` is missing.

### `GET /api/topup/status?payment_hash=...`

One invoice by the hash the node reports.

Response 200: the same object shape as one `topups` entry.

Errors: 400 `INVALID_REQUEST` without `payment_hash`, 404 `NOT_FOUND` for an unknown hash.

## B6. dApp pairing

A pairing records which domain may charge through a card. It is a scoped row, not a negotiated WebLN session: the card token stays the only credential that can move money, and burning the card revokes every pairing on it.

### `POST /api/connect/pair`

```json
{"card_id": "01a2...", "pairing_uri": "https://app.example.xyz?cap=4"}
```

A bare host (`app.example.xyz`) is accepted and treated as https. Re-pasting the same URI for the same card returns the existing `CONNECTED` row.

Response 201:

```json
{
  "pairing_id": "01a2...",
  "card_id": "01a2...",
  "card_label": "coffee",
  "domain": "app.example.xyz",
  "remaining_rusd": 9,
  "status": "CONNECTED",
  "created_at": "2026-12-17T01:20:00Z"
}
```

Errors: 400 `INVALID_REQUEST` (bad card id or a URI without a host), 403 `BLOCKED` when the card is not ACTIVE, 404 `NOT_FOUND` for an unknown card.

### `GET /api/connect?ckb_address=...`

Response 200: `{"pairs": [ <pairing object> ]}`, newest first, including revoked rows so the dashboard can show history.

Errors: 400 `INVALID_REQUEST` when `ckb_address` is missing.

### `POST /api/connect/:id/revoke`

Marks one pairing `REVOKED`. Revoking twice is not an error; the original `revoked_at` stays.

Errors: 400 `INVALID_REQUEST` (id is not a UUID), 404 `NOT_FOUND`.

### `POST /api/topup/lightning`

Creates the Fiber invoice, then asks the node's CCH module (`receive_btc`) for a BTC Lightning invoice that settles into it.

Request: same as `/api/topup/rusd`.

Response 201 when CCH is present: the same shape as `/api/topup/rusd`, with `source: "lightning"` and `invoice_string` holding the Lightning invoice (`lntb...`).

Response 501 on the local devnet, whose node image has no CCH module:

```json
{"error": {"code": "CCH_NOT_AVAILABLE", "message": "CCH not available in local devnet; receive_btc requires a node with an LND backend"}}
```

The handler calls the real RPC either way. Point `FIBER_RPC_URL` at a node with an LND backend and the 201 path becomes reachable.

Errors: 400 `INVALID_REQUEST`, 501 `CCH_NOT_AVAILABLE`, 502 `NODE_UNREACHABLE` / `NODE_ERROR` / `CCH_ERROR`.

## B3. Policy engine charge

### `POST /api/v1/charge`

Authenticated with the card token. Parses the invoice on the node to learn the real amount, checks the card policy, reserves the amount, then sends the payment and waits for settlement.

Request header: `Authorization: Bearer flk_live_...`

Request body:

```json
{"invoice": "fibt1..."}
```

Response 200 when the payment settled:

```json
{"status": "SETTLED", "payment_hash": "0x...", "latency_ms": 812}
```

Response 202 when the payment is still in flight after `CHARGE_SETTLE_TIMEOUT`. The reservation stays in place because the TLC can still settle:

```json
{"status": "PENDING", "payment_hash": "0x...", "latency_ms": 8004}
```

Replaying an invoice the same card already settled returns 200 `SETTLED` without moving money again.

Errors:

| Status | Code | Cause |
|---|---|---|
| 400 | `INVALID_REQUEST` | Body is not `{"invoice":"..."}` |
| 400 | `INVALID_INVOICE` | `parse_invoice` rejected the string |
| 401 | `UNAUTHORIZED` | Missing header, token without `flk_live_` prefix, unknown or revoked token |
| 403 | `BLOCKED` | Card not ACTIVE, expired, not RUSD, or payee pubkey mismatch |
| 403 | `EXCEEDS_CAP` | `amount` would push `spent + reserved` past `spend_cap` |
| 502 | `PAYMENT_FAILED` | Node reported the payment as Failed |
| 502 | `NODE_UNREACHABLE` | Transport error to the node |
| 500 | `INTERNAL_ERROR` | Local failure |

The invoice amount always comes from the node, never from the client. An invoice without an amount uses `CHARGE_DEFAULT_AMOUNT` (default 1).

## Quick reference

| Method | Path | Auth | Success |
|---|---|---|---|
| GET | `/api/health` | none | 200 node_info |
| GET | /api/health/node | none | 200 node + channels + peers |
| POST | /api/channels/:id/abandon | none | 200 dropped channel |
| POST | `/api/cards` | none | 201 card_id + api_key |
| GET | `/api/cards?ckb_address=` | none | 200 card list |
| POST | `/api/cards/:id/burn` | none | 200 status + reclaimed_amount |
| GET | `/api/vault?ckb_address=` | none | 200 vault totals + ledger |
| POST | `/api/topup/rusd` | none | 201 invoice + payment_hash |
| GET | `/api/topups?ckb_address=` | none | 200 invoice history |
| GET | `/api/topup/status?payment_hash=` | none | 200 one invoice |
| POST | `/api/topup/lightning` | none | 201 invoice + hash, or 501 on devnet |
| POST | `/api/connect/pair` | none | 201 pairing |
| GET | `/api/connect?ckb_address=` | none | 200 pairing list |
| POST | `/api/connect/:id/revoke` | none | 200 revoked pairing |
| POST | `/api/v1/charge` | Bearer `flk_live_...` | 200 SETTLED, or 202 PENDING |
