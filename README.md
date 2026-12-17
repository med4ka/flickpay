# FlickPay

FlickPay is a prepaid spending card for the CKB Fiber Network. A user funds a vault, creates a card with a spend cap and gets a `flk_live_` API token. That token pays Fiber invoices up to the cap, and burning the card revokes the token, closes every dApp pairing on it, and returns the unused limit.

This repository holds a hackathon build: a Go 1.26 + Fiber v3 + PostgreSQL 17 API that talks to a real `fnn` node, and a Next.js 16 app with a landing page and a three-menu dashboard. Every number in the dashboard is read from the API — there is no demo data, no sample card and no placeholder balance in the code.

## Architecture

```
browser ── /api/* ──> Next.js (rewrite) ──> Fiber v3 API ──> PostgreSQL 17
                                                  │
                                                  ├── JSON-RPC ──> fnn node
                                                  └── poller ─────> get_invoice
```

The browser never calls the Go API directly. It requests `/api/*` on its own origin and the Next.js server forwards that to `API_URL` (default `http://127.0.0.1:8099`), so no CORS preflight is involved and the dashboard works on any host or port.

A charge goes through these steps:

1. `POST /api/v1/charge` arrives with `Authorization: Bearer flk_live_...`.
2. The token is hashed with SHA-256 and matched against `flick_cards.api_key_hash`.
3. Policy checks run: status ACTIVE, not expired, asset RUSD, payee pubkey matches the card lock if one is set.
4. The node's `parse_invoice` supplies the amount, so a client cannot understate it.
5. The amount is reserved in one transaction under a row lock, and `spent + reserved` may not exceed `spend_cap`.
6. `send_payment` goes to the node. `send_payment` answers `Created`, so settlement is confirmed by polling `get_payment` until Success, Failed, or `CHARGE_SETTLE_TIMEOUT`.
7. A settled payment writes a `CHARGE` ledger row. A rejected one releases the reservation and writes a `BLOCKED` or `FAILED` row.

Replaying an invoice the same card already settled returns the original `SETTLED` result with the stored latency and moves no money: the lookup happens on `payment_hash` before the reservation.

Card burn runs under the same row lock: status becomes `BURNED`, `api_key_hash` is set to NULL, every `paired_apps` row for the card becomes `REVOKED`, and `spend_cap - spent - reserved` is written as `BURN_RECLAIM`. Reserved funds stay counted because an in-flight TLC can still settle after the burn.

A top-up credits the vault in two steps, because the API cannot know an invoice was paid without asking: `POST /api/topup/rusd` mints the invoice and stores it as `OPEN`, then `get_invoice` decides the rest. Two triggers ask: `GET /api/vault` settles the calling wallet's open invoices before it reads (so a payment made a second ago is already in the balance), and a background sweep every `TOPUP_POLL_INTERVAL` covers wallets nobody is looking at. The credit and the `PAID` status move in one row-locked transaction, so a replayed sweep cannot credit twice.

### Layout

| Path | Contents |
|---|---|
| `backend/cmd/api` | Entrypoint, wiring, graceful shutdown |
| `backend/internal/config` | Environment loading, GORM connection and pool |
| `backend/internal/fibernode` | JSON-RPC client: node/invoice/payment/channel types |
| `backend/internal/service` | Policy engine, card lifecycle, top-up, ledger, pairing, invoice sweep |
| `backend/internal/handler` | HTTP layer and the error envelope |
| `backend/internal/repository` | GORM models, AutoMigrate, atomic card, top-up and pairing queries |
| `backend/internal/router` | Route table |
| `app/` | Next.js App Router: landing page and the `/dashboard` menus |
| `components/landing` | Hero, spending-cap section, cards showcase, footer |
| `components/dashboard` | Cards, Connect, Top-Up screens and the shared shell |
| `lib/dashboard` | API client, dashboard context, ledger mapping |
| `backend/Dockerfile` | Multi-stage build for the API image |
| `docker-compose.yml` | PostgreSQL + API stack |
| `docs/api-spec.md` | Endpoint contract for the frontend team |

## Running

Two processes: the Go API and the Next.js app. The API needs PostgreSQL and a Fiber node; the app needs nothing but the API.

### 1. API with Docker

Requirements: Docker with Compose v2, and a Fiber node reachable from the API container.

```bash
docker compose up --build
```

Two services start:

- `db`: `postgres:17-alpine` on host port `${POSTGRES_PORT:-5432}`, data in the named volume `flickpay-db`.
- `api`: multi-stage Go build on host port 8099. It waits for the database healthcheck (`pg_isready`) before the process starts, so there is no restart race on first boot.

Check both:

```bash
curl http://127.0.0.1:8099/api/health
curl http://127.0.0.1:8099/api/health/node
```

Stop the stack with `docker compose down`, and add `-v` to delete the database volume as well.

Port 5432 must be free. When a local PostgreSQL already listens there, run `POSTGRES_PORT=5433 docker compose up` (PowerShell: `$env:POSTGRES_PORT="5433"; docker compose up`) instead of editing the file.

Compose does not start a Fiber node. This build was verified against a fiber-forge devnet (`npx @truthixify/fiber-forge up trio --rpc-base 8300 --ckb-port 8114`, image `nervos/fiber:0.9.0-rc7`). The API reaches it at `host.docker.internal:8300` by default; override `FIBER_RPC_URL` for another node. A node without a funded channel cannot pay, and the API reports `PAYMENT_FAILED` in that case.

One detail about channels: a payment can only travel from the funded side. On the trio above, node `8300` holds the local balance and can pay `8301`, while `8301` can pay `8302`. Point `FIBER_RPC_URL` at the node that receives, and pay its invoices from a node that has inbound capacity toward it.

### 2. API without Docker

```bash
cd backend
cp .env.example .env
go run ./cmd/api
```

Needs Go 1.26 and a local PostgreSQL database named `flickpay`. Tables are created on startup by GORM AutoMigrate.

`cmd/api` reads `.env` from the working directory before it loads the config, so copying the example is enough. Variables already set in the shell win over the file, which keeps CI and container settings authoritative. Every setting has a default, so `.env` is optional; without it the server listens on `:8080`, while `backend/.env.example` sets `PORT=8099` to match the Docker path.

### 3. Web app

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>. `API_URL` tells the Next.js server where the Go API lives (default `http://127.0.0.1:8099`); copy `.env.example` to `.env` to change it. `NEXT_PUBLIC_FLICKPAY_API_URL` is optional and only used when a browser should call the API directly instead of through the rewrite.

Pages:

| Route | What it does |
|---|---|
| `/` | Landing page: positioning, spend-cap explainer, live testnet badge |
| `/dashboard` | Cards: vault balance, card grid with spend progress, create and burn |
| `/dashboard/connect` | dApp pairing (real rows) and the agent API panel with a live charge tester |
| `/dashboard/top-up` | Fiber invoice with a scannable QR, invoice history with node status, CKB Native channel funding, channel health |

`/app` redirects to `/dashboard` because the PRD names the dashboard that way.

The dashboard keeps the wallet address in `localStorage`, so a reload does not look like an empty account. With an address set it re-reads vault, cards, top-ups and pairings every 5 seconds; that timer is how a charge made from `cURL` shows up in the ledger feed without pressing anything. The vault read also settles that wallet's own open invoices first, so a top-up appears credited on the next tick instead of on the next background sweep. The ledger feed mixes both directions: `-2.00 RUSD · Settled` for a charge, `+2.00 RUSD · Top-up settled` when the vault is funded.

The invoice QR is rendered by `qrcode.react`. A hand-written encoder lived here first and produced codes no decoder accepted, which is why the dependency exists.

## API

Fourteen endpoints. Request and response bodies are documented in [`docs/api-spec.md`](docs/api-spec.md).

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Proxy the node's `node_info` |
| GET | `/api/health/node` | Node status plus channel liquidity |
| POST | `/api/cards` | Create a card, return its token once |
| GET | `/api/cards?ckb_address=` | List cards with remaining and spent amounts |
| POST | `/api/cards/:id/burn` | Revoke a card, its pairings, and reclaim its limit |
| GET | `/api/vault?ckb_address=` | Vault balance, card totals and the newest ledger rows |
| POST | `/api/topup/rusd` | Fiber invoice for a RUSD top-up |
| GET | `/api/topups?ckb_address=` | Top-up invoice history |
| GET | `/api/topup/status?payment_hash=` | One invoice by payment hash |
| POST | `/api/topup/lightning` | BTC Lightning top-up through CCH |
| POST | `/api/connect/pair` | Bind a dApp domain to a card |
| GET | `/api/connect?ckb_address=` | List pairings |
| POST | `/api/connect/:id/revoke` | Revoke one pairing |
| POST | `/api/v1/charge` | Policy engine: token in, settled payment out |

Registered endpoints report failures in one envelope:

```json
{"error": {"code": "EXCEEDS_CAP", "message": "charge would exceed the card spend cap"}}
```

An unknown path returns Fiber's plain-text `404 Not Found`, since no route matches it.

CORS is on for direct callers: the API only answers browsers from `http://localhost:3000`, allows `GET` and `POST`, and accepts the `Authorization` and `Content-Type` headers. The dashboard itself does not need it because of the rewrite above. Details are in [`docs/api-spec.md`](docs/api-spec.md).

## Tests

```bash
cd backend
gofmt -l .
go build ./...
go vet ./...
go test ./... -count=1
```

Repository tests need a real database, and so does the one handler test that stores an invoice:

```powershell
$env:TEST_DATABASE_URL = "postgres://postgres:postgres@localhost:5432/flickpay?sslmode=disable"
go test ./... -count=1
```

Without `TEST_DATABASE_URL` those tests skip instead of failing, so the unit and validation tests still run anywhere.

End-to-end coverage is `backend/test_e2e.ps1`. It drives B1 through B5 over HTTP, checks the ledger with `psql`, and removes the user it created:

```powershell
powershell -File backend/test_e2e.ps1
```

Parameters: `-ApiBase` (default `http://127.0.0.1:8099`), `-NodeBase` (`8300`), `-InvoicerBase` (`8301`), `-DatabaseUrl`, `-Psql`.

Frontend:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

### E2E result

Run against the Docker stack above, with the Fiber trio on the host. The stack was published on 5433 here because a local PostgreSQL already owned 5432, so the script is given the matching database URL:

```powershell
powershell -File backend/test_e2e.ps1 -DatabaseUrl "postgres://postgres:postgres@localhost:5433/flickpay?sslmode=disable"
```

```
FlickPay E2E (B1..B6)
  api       http://127.0.0.1:8099
  node      http://127.0.0.1:8300
  invoicer  http://127.0.0.1:8301
  address   ckt1q_e2e_9a371cd3a81049c984d70702eca22352

== B1 - health
  PASS  GET /api/health -> 200
  PASS  node_info has version
  PASS  node_info has pubkey

== B5 - node health with channels
  PASS  GET /api/health/node -> 200
  PASS  status OK
  PASS  version reported
  PASS  channel listed
  PASS  local balance decoded
  PASS  channel has peer pubkey
  PASS  channel capacity = local + remote

== B4 - create card
  PASS  POST /api/cards -> 201
  PASS  card_id is set
  PASS  api_key starts with flk_live_
  PASS  api_key is 73 chars

== B4 - list cards
  PASS  GET /api/cards -> 200
  PASS  one card listed
  PASS  remaining = 2
  PASS  no api_key_hash leaked
  PASS  status ACTIVE

== B6 - dApp pairing
  PASS  POST /api/connect/pair -> 201
  PASS  pairing domain parsed from the URI
  PASS  pairing status CONNECTED
  PASS  GET /api/connect -> 200
  PASS  one pairing listed
  PASS  GET /api/connect without address -> 400

== B5 - RUSD top-up (Plan B)
  PASS  POST /api/topup/rusd -> 201
  PASS  invoice_string is a Fiber address
  PASS  node parses top-up invoice
  PASS  top-up invoice amount = 1
  PASS  POST /api/topup/rusd without address -> 400
  PASS  error envelope present

== B5 - top-up settlement credits the vault
  PASS  peer paid the top-up invoice
  PASS  vault credited after the invoice was paid
  PASS  vault balance = 1
  PASS  vault ledger shows the top-up credit
  PASS  top-up is a positive ledger row
  PASS  GET /api/topups -> 200
  PASS  top-up stored as PAID
  PASS  top-up carries a paid_at timestamp
  PASS  GET /api/topup/status -> 200
  PASS  status by hash reports PAID

== B5 - BTC Lightning (CCH)
  PASS  POST /api/topup/lightning -> 501 on devnet
  PASS  code CCH_NOT_AVAILABLE
  PASS  message mentions CCH

== B3 - charge with issued token
  PASS  peer minted invoice
  PASS  POST /api/v1/charge -> 200
  PASS  charge SETTLED
  PASS  payment_hash present
  PASS  spent_amount = 1
  PASS  remaining = 1

== B3 - policy rejections
  PASS  charge without token -> 401
  PASS  charge with unknown token -> 401
  PASS  charge with invalid invoice -> 400

== B4 - burn and reclaim
  PASS  POST burn -> 200
  PASS  status BURNED
  PASS  reclaimed_amount = 1
  PASS  burned card remaining = 0
  PASS  burned card status BURNED
  PASS  burn revoked the dApp pairing
  PASS  second burn -> 400
  PASS  code ALREADY_BURNED
  PASS  burn unknown card -> 404
  PASS  charge with revoked token -> 401

== B2 - ledger
  ledger: CHARGE SETTLED 1.000000 | BURN_RECLAIM SETTLED 1.000000
  PASS  ledger has SETTLED CHARGE
  PASS  ledger has BURN_RECLAIM

== cleanup
  PASS  test user removed

RESULT: PASS (66 checks)
```

## Honesty table

What the build does, and where the seams are.

| Claim | What is actually true |
|---|---|
| Vault balance is real | Yes: it is `users.vault_rusd_balance`, credited only when the node reports a top-up invoice `Paid`. Verified against a live devnet (invoice paid from another node, vault moved 0 → 2). |
| Top-up is instant | On the dashboard it is one tick: `GET /api/vault` settles that wallet's open invoices before it reads, so the balance moves on the next 5-second refresh. A wallet nobody is watching waits for the background sweep instead (`TOPUP_POLL_INTERVAL`, 5s by default). |
| Vault balance funds the cards | Not yet. Card caps are enforced on the card itself; a top-up raises the vault figure but does not have to precede a charge. |
| BTC Lightning top-up works | The endpoint calls the real `receive_btc` RPC. The devnet image `nervos/fiber:0.9.0-rc7` ships no CCH module and answers `-32601 Method not found`, so the API returns `501 CCH_NOT_AVAILABLE`. Point it at a node with an LND backend and the 201 path becomes reachable. |
| Top-up invoices start with `fibt1` | The devnet accepts only `currency: "Fibd"`, so they start with `fibd1`. `Fibt`, `Fibb`, and `RUSD` are rejected with `Currency must be Fibd with the chain network`. |
| A Lightning top-up can be tracked to completion | Only through the Fiber side: `GET /api/topup/status` reports the Fiber invoice that CCH pays into. There is no `get_cch_order` call, so fee and sats detail are not exposed. |
| dApp pairing is a WebLN session | It is not. A pairing stores the domain and the card it may charge through; nothing is negotiated with the dApp and no session token is issued. The card token remains the only credential that moves money. |
| Burning a card kills its pairings | Yes: `paired_apps` rows for the card become `REVOKED` inside the burn flow. |
| The settlement feed is a live stream | It is not a WebSocket/SSE push. The dashboard re-reads `GET /api/vault` every 5 seconds, and that response merges charge, burn and settled top-up rows, so the feed is real data with up to one interval of delay. |
| The QR is scannable | Yes, verified by decoding the rendered code back to the invoice string. The QR comes from `qrcode.react`; the hand-rolled encoder this repo started with produced codes no decoder accepted. |
| CKB Native credits your vault | It does not, and it should not: on Fiber, L1 CKB funds a payment channel with the node, not a user balance. The tab shows the node pubkey, peer URIs and the live channel table, and funding is done by the operator (the node signs the L1 transaction). There is no deposit button because the CKB dev chain here does not mine on its own, so an opening made straight from the API would sit at `NegotiatingFunding`; those rows can be dropped with `Abandon`. Vault credit still comes from top-up invoices. |
| Card creation requires a wallet signature | It does not. The dashboard asks for a CKB address string; the PRD's CCC wallet signature on `POST /api/cards` is not enforced. |
| Tests run without external services | Unit tests do. Repository tests and one top-up handler test need PostgreSQL (`TEST_DATABASE_URL`), and the E2E script needs a running API, PostgreSQL, and two Fiber nodes with a channel between them. |
| Amounts are exact | Columns are `numeric(20,6)`, but values move through `float64` in Go. Cap arithmetic runs on integer millionths; display values can still round. `backend/internal/repository/model.go` marks this with a `ponytail:` comment. |
| A charge that runs long answers `202 PENDING` | That branch exists in `backend/internal/service/charge.go`: a payment still inflight when `CHARGE_SETTLE_TIMEOUT` expires leaves the reservation held and returns `202`. On this devnet payments settle in about 200ms, so no run here produced one. The behaviour is read from the code, not from a live call. |

Backend work log lives in `PROGRESS.md` and the batch plan in `PLAN.md`.
