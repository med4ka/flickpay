# FlickPay

Disposable, spend-capped prepaid cards for the CKB Fiber Network. Fund a vault,
mint a card with a cap and an expiry, hand the `flk_live_` token to a dApp or an
AI agent, and burn the card when it is done. The token can only pay Fiber
invoices up to the cap; the wallet behind it never leaves the server.

Go 1.26 + Fiber v3 + PostgreSQL 17 for the API, Next.js 16 for the landing page
and the dashboard. Every number in the UI is read from the API — there is no demo
data, no sample card and no placeholder balance in the code.

[![ci](https://github.com/med4ka/flickpay/actions/workflows/ci.yml/badge.svg)](https://github.com/med4ka/flickpay/actions/workflows/ci.yml)

## What it does

```
browser ── /api/* ──> Next.js rewrite ──> Fiber v3 API ──> PostgreSQL 17
                                              │
                                              ├── JSON-RPC ──> fnn node
                                              └── get_invoice (top-up sweep)
```

A charge:

1. `POST /api/v1/charge` arrives with `Authorization: Bearer flk_live_...`.
2. The token is hashed with SHA-256 and matched against `flick_cards.api_key_hash`.
3. Policy: ACTIVE, not expired, asset RUSD, payee pubkey matches the card lock.
4. `parse_invoice` on the node supplies the amount, so a client cannot understate it.
5. The amount is reserved under `SELECT ... FOR UPDATE`; `spent + reserved` may not
   exceed `spend_cap`.
6. `send_payment` goes out. `send_payment` answers `Created`, so settlement is
   confirmed by polling `get_payment`.
7. A settled payment writes a `CHARGE` row; a rejected one releases the
   reservation and writes `BLOCKED` or `FAILED`.

Replaying an invoice the same card already settled returns the original result with
the stored latency and moves no money: the lookup on `payment_hash` happens before
the reservation.

A top-up:

1. `POST /api/topup/rusd` mints a Fiber invoice and stores it as `OPEN`.
2. `GET /api/vault` settles that wallet's open invoices before reading, and a
   background sweep (`TOPUP_POLL_INTERVAL`, 5s) covers wallets nobody is watching.
3. `get_invoice` decides: `Paid` credits `users.vault_rusd_balance` and writes
   `PAID` in one row-locked transaction, so a replayed sweep cannot credit twice.

A burn:

1. Status becomes `BURNED`, `api_key_hash` becomes NULL.
2. Every `paired_apps` row for the card becomes `REVOKED`.
3. `spend_cap - spent - reserved` is written as `BURN_RECLAIM`.

## Measured on the devnet

Not estimates; these are from a fiber-forge trio (`nervos/fiber:0.9.0-rc7`) with a
CKB dev chain, PostgreSQL 17 local.

| Claim | Measurement |
|---|---|
| `go test ./... -count=1` with `TEST_DATABASE_URL` | all packages ok (repository ~10s, real Postgres) |
| `backend/test_e2e.ps1` | **RESULT: PASS (66 checks)** |
| Charge round trip | `SETTLED`, latency 207–219 ms, real `payment_hash` |
| Top-up credit | invoice 2 RUSD paid from another node → vault `0 → 2`, row `PAID` |
| Invoice QR | rendered SVG decoded back with OpenCV → identical to the 389-char invoice |
| Ledger | `-2.00 RUSD · Settled`, `+2.00 RUSD · Top-up settled`, card label per row |

## Run it

Needs Docker (for Postgres and the Fiber devnet) or a local PostgreSQL 17, plus
Go 1.26 and Node 24.

```powershell
# 1. Fiber devnet: three nodes + a CKB dev chain
npx --yes @truthixify/fiber-forge up trio --rpc-base 8300 --ckb-port 8114 --json --no-gui

# 2. API
cd backend
$env:DATABASE_URL = "postgres://postgres:postgres@localhost:5432/flickpay?sslmode=disable"
$env:PORT = "8099"
$env:FIBER_RPC_URL = "http://127.0.0.1:8300"
$env:TOPUP_POLL_INTERVAL = "2s"
go run ./cmd/api

# 3. web, in production mode (stable chunks; a dev server restart breaks open tabs)
npm install
npm run build
$env:API_URL = "http://127.0.0.1:8099"
npm start
```

Open <http://localhost:3000>. The dashboard asks for a CKB address first: every
balance, card, invoice and pairing is read for that address, and it is kept in
`localStorage` so a reload does not look like an empty account.

Docker alternative for the API: `docker compose up --build` starts `db` (port
`${POSTGRES_PORT:-5432}`) and `api` (8099). Compose does not start a Fiber node;
`FIBER_RPC_URL` defaults to `host.docker.internal:8300`.

Direction matters when paying. On the trio above, `cantor` (8300) holds local
balance toward `hume` (8301), and a channel opened `hume → cantor` gives the other
direction. A payment only travels from the side that has local balance.

## Endpoints

Fifteen. Full contract in [`docs/api-spec.md`](docs/api-spec.md).

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Proxy the node's `node_info` |
| GET | `/api/health/node` | Node, channels, pending channels, peers |
| POST | `/api/cards` | Mint a card, return its token once |
| GET | `/api/cards?ckb_address=` | Card list with remaining and spent |
| POST | `/api/cards/:id/burn` | Revoke the card and its pairings, reclaim the limit |
| GET | `/api/vault?ckb_address=` | Vault balance, card totals, merged ledger |
| POST | `/api/topup/rusd` | Fiber invoice for a RUSD top-up |
| GET | `/api/topups?ckb_address=` | Top-up invoice history |
| GET | `/api/topup/status?payment_hash=` | One invoice by payment hash |
| POST | `/api/topup/lightning` | BTC Lightning top-up through CCH |
| POST | `/api/connect/pair` | Bind a dApp domain to a card |
| GET | `/api/connect?ckb_address=` | Pairing list |
| POST | `/api/connect/:id/revoke` | Revoke one pairing |
| POST | `/api/channels/:id/abandon` | Drop a channel that never reached ready |
| POST | `/api/v1/charge` | Policy engine: token in, settled payment out |

Failures use one envelope:

```json
{"error": {"code": "EXCEEDS_CAP", "message": "charge would exceed the card spend cap"}}
```

An unknown path returns Fiber's plain-text `404 Not Found`. CORS is on for direct
callers (`http://localhost:3000`, `GET`/`POST`); the dashboard itself does not need
it because the browser only talks to the Next.js origin.

## CKB Native is liquidity, not a deposit

On Fiber, L1 CKB does not land in a vault address. It funds a payment channel, and
the node's local balance is what pays invoices. So the tab shows the node pubkey,
its peer URIs and the live channel table, and funding is an operator action (the
node signs the L1 transaction with its own key).

There is deliberately no deposit button: the CKB dev chain in this environment
does not produce blocks by itself (the tip stays at the same height), so a channel
opened straight from the API sits at `NegotiatingFunding` forever. Channels the
node started and has not finished are listed separately and can be dropped with
`Abandon`; channels the peer opened are hidden because only the opener can abandon
them.

To add liquidity on this devnet, use the CLI — it drives both sides and the
funding transaction — then press `Refresh channels`:

```powershell
npx --yes @truthixify/fiber-forge channel open trio hume cantor 120   # minimum 99 CKB
```

## Layout

| Path | Contents |
|---|---|
| `backend/cmd/api` | Entrypoint, wiring, graceful shutdown |
| `backend/internal/config` | Env loading, GORM pool, quiet logger, advisory-locked migrate |
| `backend/internal/fibernode` | JSON-RPC client: node, channels, invoices, payments, peers |
| `backend/internal/service` | Policy engine, card lifecycle, top-up sweep, vault, pairing, channels |
| `backend/internal/handler` | HTTP layer and the error envelope |
| `backend/internal/repository` | GORM models, atomic card/top-up/pairing queries, ledger reads |
| `app/` | Next.js App Router: landing and `/dashboard` |
| `components/landing` | Hero, spend-cap section, cards showcase, footer |
| `components/dashboard` | Cards, Connect, Top-Up, wallet gate, shared shell |
| `lib/dashboard` | API client, dashboard context, ledger mapping |
| `docs/api-spec.md` | Endpoint contract |
| `docs/DEMO.md` | Hand-run test checklist, negative cases, troubleshooting |

## Tests

```bash
cd backend
gofmt -l .
go build ./...
go vet ./...
go test ./... -count=1                      # unit + validation, no DB
$env:TEST_DATABASE_URL = "postgres://postgres:postgres@localhost:5432/flickpay?sslmode=disable"
go test ./... -count=1                      # repository, top-up and vault tests hit Postgres
powershell -File test_e2e.ps1               # 66 checks against the live devnet
```

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Without `TEST_DATABASE_URL` the repository tests skip instead of failing. CI does
exactly this against a Postgres service, plus the web build.

## Honesty table

| Claim | What is actually true |
|---|---|
| Vault balance is real | `users.vault_rusd_balance`, credited only when the node reports a top-up invoice `Paid`. Verified on a live devnet (0 → 2). |
| Top-up is instant | One tick: `GET /api/vault` settles that wallet's invoices before reading, so the dashboard shows it on the next 5-second refresh. An unwatched wallet waits for the sweep. |
| The vault funds the cards | Not yet. Caps are enforced on each card; a top-up raises the vault figure but does not have to precede a charge. |
| BTC Lightning top-up works | The endpoint calls the real `receive_btc`. The devnet image has no CCH module and answers `-32601`, so it returns `501 CCH_NOT_AVAILABLE`. A node with LND makes the 201 path reachable. |
| Top-up invoices start with `fibt1` | The devnet accepts only `currency: "Fibd"`, so they start with `fibd1`. |
| A Lightning top-up can be tracked | Through the Fiber side: `GET /api/topup/status` reports the invoice CCH pays into. There is no `get_cch_order` call, so fee and sats are not exposed. |
| dApp pairing is a WebLN session | It is not. A pairing stores the domain and the card it may charge through; nothing is negotiated. The card token remains the only credential that moves money. |
| Burning a card kills its pairings | Yes, inside the burn flow. |
| The settlement feed is a live stream | No WebSocket/SSE. The dashboard re-reads `GET /api/vault` every 5 seconds; the response merges charge, burn and settled top-up rows. |
| The QR is scannable | Yes, verified by decoding the rendered code back to the invoice. It comes from `qrcode.react`; the hand-rolled encoder this repo started with produced codes no decoder accepted. |
| CKB Native credits the vault | It cannot, and should not: L1 CKB funds a channel, not a user balance. See the section above. |
| Card creation requires a wallet signature | It does not. The dashboard asks for a CKB address string; the PRD's CCC signature on `POST /api/cards` is not enforced, and a wallet connector is not wired. |
| Amounts are exact | Columns are `numeric(20,6)`, but values pass through `float64`. Cap arithmetic runs on integer millionths; display values can round (`ponytail:` note in `repository/model.go`). |
| A long charge answers `202 PENDING` | The branch exists in `service/charge.go`: a payment still inflight at `CHARGE_SETTLE_TIMEOUT` keeps the reservation and returns 202. Payments here settle in ~200 ms, so no run produced one. |
| Tests run without external services | Unit and validation tests do. Repository tests need Postgres; the E2E script needs the API, Postgres and two Fiber nodes with a channel between them. |

Work log: [`PROGRESS.md`](PROGRESS.md). Plan: [`PLAN.md`](PLAN.md). PRD: [`PRD-FlickPay.md`](PRD-FlickPay.md).
