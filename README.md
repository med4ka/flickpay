# FlickPay

FlickPay is a prepaid spending card for the CKB Fiber Network. A user creates a card with a spend cap and gets a `flk_live_` API token. That token pays Fiber invoices up to the cap, and burning the card revokes the token and returns the unused limit.

This repository holds the backend for the hackathon build: Go 1.26, Fiber v3, PostgreSQL 17, and a JSON-RPC client that talks to a real `fnn` node. The numbers in the test output below came from a running Fiber devnet.

All backend code lives in `backend/`. The Next.js app at the repository root is still the untouched `create-next-app` scaffold, so nothing in this README depends on it; the screenshots in the root (`FlickPay-V2-*.png`) show the intended UI.

## Architecture

```
client ── HTTP ──> Fiber v3 API ── GORM ──> PostgreSQL 17
                        │
                        └── JSON-RPC ──> fnn node (Fiber Network)
```

A charge goes through these steps:

1. `POST /api/v1/charge` arrives with `Authorization: Bearer flk_live_...`.
2. The token is hashed with SHA-256 and matched against `flick_cards.api_key_hash`.
3. Policy checks run: status ACTIVE, not expired, asset RUSD, payee pubkey matches the card lock if one is set.
4. The node's `parse_invoice` supplies the amount, so a client cannot understate it.
5. The amount is reserved in one transaction under a row lock, and `spent + reserved` may not exceed `spend_cap`.
6. `send_payment` goes to the node. `send_payment` answers `Created`, so settlement is confirmed by polling `get_payment` until Success, Failed, or `CHARGE_SETTLE_TIMEOUT`.
7. A settled payment writes a `CHARGE` ledger row. A rejected one releases the reservation and writes a `BLOCKED` or `FAILED` row.

Replaying an invoice the same card already settled returns the original `SETTLED` result with the stored latency and moves no money: the lookup happens on `payment_hash` before the reservation.

Card burn runs under the same row lock: status becomes `BURNED`, `api_key_hash` is set to NULL, and `spend_cap - spent - reserved` is written as `BURN_RECLAIM`. Reserved funds stay counted because an in-flight TLC can still settle after the burn.

### Layout

| Path | Contents |
|---|---|
| `backend/cmd/api` | Entrypoint, wiring, graceful shutdown |
| `backend/internal/config` | Environment loading, GORM connection and pool |
| `backend/internal/fibernode` | JSON-RPC client, node/invoice/channel/payment types |
| `backend/internal/service` | Policy engine, card lifecycle, node health, top-up |
| `backend/internal/handler` | HTTP layer and the error envelope |
| `backend/internal/repository` | GORM models, AutoMigrate, atomic card queries |
| `backend/internal/router` | Route table |
| `backend/Dockerfile` | Multi-stage build for the API image |
| `docker-compose.yml` | PostgreSQL + API stack |
| `docs/api-spec.md` | Endpoint contract for the frontend team |

## Running with Docker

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

Compose does not start a Fiber node. The devnet behind these results is a fiber-forge trio (`nervos/fiber:0.9.0-rc7` on 8300/8301/8302 plus a CKB dev chain on 8114), started separately. The API reaches it at `host.docker.internal:8300` by default; override `FIBER_RPC_URL` for another node. A node without a funded channel cannot pay, and the API reports `PAYMENT_FAILED` in that case.

### Running without Docker

```bash
cd backend
cp .env.example .env
go run ./cmd/api
```

Needs Go 1.26 and a local PostgreSQL database named `flickpay`. Tables are created on startup by GORM AutoMigrate.

`cmd/api` reads `.env` from the working directory before it loads the config, so copying the example is enough. Variables already set in the shell win over the file, which keeps CI and container settings authoritative. Every setting has a default, so `.env` is optional; without it the server listens on `:8080`, while `backend/.env.example` sets `PORT=8099` to match the Docker path. A missing `.env` is not an error.

## API

Eight endpoints. Request and response bodies are documented in [`docs/api-spec.md`](docs/api-spec.md).

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Proxy the node's `node_info` |
| GET | `/api/health/node` | Node status plus channel liquidity |
| POST | `/api/cards` | Create a card, return its token once |
| GET | `/api/cards?ckb_address=` | List cards with remaining and spent amounts |
| POST | `/api/cards/:id/burn` | Revoke a card and reclaim its limit |
| POST | `/api/topup/rusd` | Fiber invoice for a RUSD top-up |
| POST | `/api/topup/lightning` | BTC Lightning top-up through CCH |
| POST | `/api/v1/charge` | Policy engine: token in, settled payment out |

Registered endpoints report failures in one envelope:

```json
{"error": {"code": "EXCEEDS_CAP", "message": "charge would exceed the card spend cap"}}
```

An unknown path returns Fiber's plain-text `404 Not Found`, since no route matches it.

CORS is on: the API only answers browsers from `http://localhost:3000`, allows `GET` and `POST`, and accepts the `Authorization` and `Content-Type` headers. Any other origin gets no CORS header, so the browser blocks the response. Details are in [`docs/api-spec.md`](docs/api-spec.md).

## Tests

```bash
cd backend
gofmt -l .
go build ./...
go vet ./...
go test ./... -count=1
```

Repository tests need a real database:

```powershell
$env:TEST_DATABASE_URL = "postgres://postgres:postgres@localhost:5432/flickpay?sslmode=disable"
go test ./... -count=1
```

End-to-end coverage is `backend/test_e2e.ps1`. It drives B1 through B5 over HTTP, checks the ledger with `psql`, and removes the user it created:

```powershell
powershell -File backend/test_e2e.ps1
```

Parameters: `-ApiBase` (default `http://127.0.0.1:8099`), `-NodeBase` (`8300`), `-InvoicerBase` (`8301`), `-DatabaseUrl`, `-Psql`.

### E2E result

Run against the Docker stack above, with the Fiber trio on the host. The stack was published on 5433 here because a local PostgreSQL already owned 5432, so the script is given the matching database URL:

```powershell
powershell -File backend/test_e2e.ps1 -DatabaseUrl "postgres://postgres:postgres@localhost:5433/flickpay?sslmode=disable"
```

```
FlickPay E2E (B1..B5)
  api       http://127.0.0.1:8099
  node      http://127.0.0.1:8300
  invoicer  http://127.0.0.1:8301
  address   ckt1q_e2e_6f7f65cf556c42a48f6e64b75efbabd9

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

== B5 - RUSD top-up (Plan B)
  PASS  POST /api/topup/rusd -> 201
  PASS  invoice_string is a Fiber address
  PASS  node parses top-up invoice
  PASS  top-up invoice amount = 1
  PASS  POST /api/topup/rusd without address -> 400
  PASS  error envelope present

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

RESULT: PASS (49 checks)
```

## Honesty table

What the build does, and where the seams are.

| Claim | What is actually true |
|---|---|
| BTC Lightning top-up works | The endpoint calls the real `receive_btc` RPC. The devnet image `nervos/fiber:0.9.0-rc7` ships no CCH module and answers `-32601 Method not found`, so the API returns `501 CCH_NOT_AVAILABLE`. Point it at a node with an LND backend and the 201 path becomes reachable. |
| Top-up invoices start with `fibt1` | The devnet accepts only `currency: "Fibd"`, so they start with `fibd1`. `Fibt`, `Fibb`, and `RUSD` are rejected with `Currency must be Fibd with the chain network`. |
| RUSD top-up credits the vault | It does not. The API mints an invoice the user pays; no listener watches for settlement yet, so `vault_rusd_balance` stays at 0. Spend caps are enforced on the card and payments settle over the node's channels. |
| Card creation requires a wallet signature | It does not. The PRD mentions a CCC wallet signature on `POST /api/cards`; this build accepts any address string. Charges are authenticated by the card token. |
| Tests run without external services | Unit tests do. Repository tests need PostgreSQL (`TEST_DATABASE_URL`), and the E2E script needs a running API, PostgreSQL, and two Fiber nodes with a channel between them. |
| Amounts are exact | Columns are `numeric(20,6)`, but values move through `float64` in Go. Cap arithmetic runs on integer millionths; display values can still round. `backend/internal/repository/model.go` marks this with a `ponytail:` comment. |
| A charge that runs long answers `202 PENDING` | That branch exists in `backend/internal/service/charge.go`: a payment still inflight when `CHARGE_SETTLE_TIMEOUT` expires leaves the reservation held and returns `202`. On this devnet payments settle in about a second, so no run here produced one. The behaviour is read from the code, not from a live call. |
| A Lightning top-up can be tracked to completion | It cannot yet. `POST /api/topup/lightning` returns `invoice_string` and `payment_hash`, but there is no `get_cch_order` status endpoint, so a client has no way to poll a CCH order through this API. |

Backend work log lives in `PROGRESS.md` and the batch plan in `PLAN.md`.
