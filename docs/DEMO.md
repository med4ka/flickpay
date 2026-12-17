# Testing FlickPay

A checklist you can run by hand in about ten minutes, plus the automated checks.
Every expected result below was observed on the machine this was built on.

## 0. Start the stack

Three pieces: PostgreSQL, the Go API, the Next.js app. The Fiber devnet is a
fourth, and it is optional for everything except real payments.

```powershell
# 1. devnet: three Fiber nodes + a CKB dev chain (needs Docker)
npx --yes @truthixify/fiber-forge up trio --rpc-base 8300 --ckb-port 8114 --json --no-gui

# 2. API (PostgreSQL must already be running on 5432)
cd backend
$env:DATABASE_URL = "postgres://postgres:postgres@localhost:5432/flickpay?sslmode=disable"
$env:PORT = "8099"
$env:FIBER_RPC_URL = "http://127.0.0.1:8300"
$env:TOPUP_POLL_INTERVAL = "2s"
go run ./cmd/api

# 3. web app, in production mode so the JS chunks stay stable
npm run build
$env:API_URL = "http://127.0.0.1:8099"
npm start
```

Open <http://localhost:3000>. If you had a tab open from an earlier `next dev`
session, press **Ctrl + Shift + R** once: dev chunk names change on every
restart, and a stale tab looks like a dead UI.

Check the API answers before blaming the UI:

```powershell
Invoke-RestMethod http://127.0.0.1:8099/api/health/node | Select-Object status, version, channel_count
```

Expect `status OK`, `version 0.9.0-rc7`, `channel_count` of at least 1.

## 1. Landing page and the wallet gate

1. Open `/`. Expect the hero, `Launch App` pointing at `/dashboard`.
2. Open `/dashboard`.

| expect | why |
|---|---|
| A panel **"Set a vault wallet to begin"** | every number is per address |
| `Create Flick Card` greyed out | a card needs an owner |
| Header pill shows `No wallet · 0.00 RUSD` | nothing is invented |

3. Type any string, e.g. `ckt1qdemo`, press **Load vault**. Expect the panel to
   disappear, the header to show `ckt1q...demo · 0.00 RUSD`, and the node pill to
   read `Fiber v0.9.0-rc7 · N channels`.
4. Reload the page. Expect the same address to still be loaded (stored in
   `localStorage`).

## 2. Create a card (real API call)

1. Press `Create Flick Card`. Fill name `coffee`, spend limit `5`, expires `24`.
2. Press `Create card`.

| expect | check |
|---|---|
| Success panel with `flk_live_...` | the only time the token is ever shown |
| Card appears in the grid with `0.00 / 5.00 RUSD spent` | `GET /api/cards` |
| Token is hashed in the DB | `psql -c "SELECT api_key_hash FROM flick_cards"` shows 64 hex chars |

## 3. Charge a real Fiber invoice

The API node is `8300` (cantor). It has local balance toward `8301` (hume), so
invoices must be minted on `8301`.

```powershell
npx --yes @truthixify/fiber-forge invoice trio hume 2 --json
```

Take `invoice_address`, then in the dashboard open **Connect**, expand
`Test a charge`, paste the invoice, press `Charge`.

| expect | where |
|---|---|
| `200 SETTLED` with `payment_hash` and latency | Settlement log |
| bar moves to `2.00 / 5.00 RUSD spent` | Cards |
| `-2.00 RUSD · Settled (xxx ms)` plus the hash and card label | Ledger feed |
| a `CHARGE` row with `status SETTLED` | `psql -c "SELECT direction,status,amount,payment_hash FROM transactions"` |

The same invoice charged twice must not move money again: press `Charge` again
and expect `SETTLED` with the same hash and an unchanged bar.

## 4. Top-up that credits the vault

1. Open **Top-Up** → tab `RUSD Direct`, amount `2`, press `Generate Fiber
   invoice`. Expect a `fibd2...` invoice and a scannable QR.
2. Pay it from `8301` (it has capacity toward `8300`):

```powershell
$inv = "PASTE_THE_INVOICE_HERE"
Invoke-RestMethod http://127.0.0.1:8301 -Method Post -ContentType application/json `
  -Body (@{jsonrpc="2.0";method="send_payment";params=@(@{invoice=$inv});id=1} | ConvertTo-Json -Depth 5)
```

3. Wait up to 5 seconds (the dashboard polls).

| expect | where |
|---|---|
| `2.00 RUSD` in the header pill | vault balance |
| history row `2.00 RUSD · rusd · PAID` with a `paid_at` | Top-Up |
| stepper says the node reported it `Paid` | Top-Up |
| `+2.00 RUSD · Top-up settled` | Ledger feed on Cards |
| `vault_rusd_balance = 2` | `psql -c "SELECT ckb_address, vault_rusd_balance FROM users"` |

The credit happens on read: `GET /api/vault` settles that wallet's open invoices
before it answers, so the number moves on the next 5-second tick even if the
background sweep is set to a long interval.

## 5. dApp pairing, and burn revoking it

1. **Connect** → pick the card → type `app.pixelquest.xyz` → `Connect app`.
   Expect a row with the domain, card label and `RUSD left`.
2. Press `Revoke` → `Confirm`. Expect the row to stay, now marked `Revoked`.
3. Pair a second domain, then on **Cards** press `Burn & Reclaim` → `Yes, burn`.

| expect | check |
|---|---|
| card becomes `BURNED`, remaining limit reclaimed | card grid |
| `BURN_RECLAIM` row in the ledger feed | Cards |
| every pairing on that card reads `Revoked` | Connect |

## 6. CKB Native (channel liquidity)

This tab is not a deposit form: on Fiber, L1 CKB funds a **payment channel** with
the node, and the node's local balance is what pays invoices. Funding is an
operator action (`fnn` signs the L1 transaction with its own key), so the
dashboard shows the target and the live channel table.

1. Open **Top-Up** → `CKB Native`. Expect `Node pubkey`, at least one `Peer URI`,
   and a channel table.
2. Add capacity on L1 and let the dev chain mine it:

```powershell
npx --yes @truthixify/fiber-forge channel open trio hume cantor 120
```

   The minimum is 99 CKB; anything smaller is rejected by the node with
   `The funding amount should be greater than or equal to 9900000000`.
3. Press `Refresh channels`.

| expect | why |
|---|---|
| one more row, `ChannelReady`, `Local` grows by ~120 | the L1 channel is now this node's spendable balance |
| header node pill channel count increases | it reads `node_info` |

A channel only becomes `ChannelReady` once both sides accept and the funding
transaction is **mined**. On this devnet the CKB dev chain does not produce blocks
by itself — its tip stays at the same height — so a channel opened straight from
the API stays at `NegotiatingFunding`. That is why the dashboard does not offer a
"deposit" button: it would strand channels. If you do end up with one, each
non-ready row has an **Abandon** button (`POST /api/channels/:id/abandon`) that
drops it without restarting the network.

Direction matters: open the channel from the side that should pay. A row opened
by the peer shows `Local 0.00` and a large `Remote`, which means the peer can
spend toward this node, not the other way round.
## 7. Negative cases

| action | expect |
|---|---|
| `POST /api/cards` with `spend_cap: 0` | `400 INVALID_REQUEST` |
| charge an invoice larger than the remaining cap | `403 EXCEEDS_CAP`, ledger row `BLOCKED` with `spend cap exceeded` |
| charge with a random `flk_live_...` token | `401 UNAUTHORIZED` |
| charge after burning the card | `401 UNAUTHORIZED` |
| `GET /api/vault` with no `ckb_address` | `400 INVALID_REQUEST` |
| stop the Fiber node, then open the dashboard | node pill turns amber, node health shows `NODE_UNREACHABLE`; the page still loads |

## 8. Automated checks

```powershell
cd backend
gofmt -l .
go build ./...
go vet ./...
$env:TEST_DATABASE_URL = "postgres://postgres:postgres@localhost:5432/flickpay?sslmode=disable"
go test ./... -count=1
powershell -File test_e2e.ps1        # 66 checks against the live devnet
```

```powershell
npm run lint
npx tsc --noEmit
npm run build
```

`test_e2e.ps1` needs the API on `8099`, PostgreSQL, and the Fiber peers on
`8300`/`8301`. It pays the vault's top-up invoice from `8301`, so that peer needs
capacity toward the vault node; on a fresh `trio`, open it once:

```powershell
npx --yes @truthixify/fiber-forge channel open trio hume cantor 200
```

## Troubleshooting

| symptom | cause | fix |
|---|---|---|
| Buttons do nothing, but links work | tab holds JS chunks from a dead dev server | `Ctrl + Shift + R`; run `npm start`, not `next dev` |
| `Failed to build route ... no path found` | paying node has no local balance toward the receiver | check `Local` in the CKB Native table; open a channel from the paying side |
| `allow_self_payment is not enabled` | you minted and paid on the same node | pay from the other node |
| `501 CCH_NOT_AVAILABLE` | the devnet node has no LND backend | expected; use RUSD Direct |
| `502 NODE_UNREACHABLE` | API cannot reach `FNN` at `FIBER_RPC_URL` | `Invoke-RestMethod http://127.0.0.1:8300` with a `node_info` body |
| `503` on `/api/health/node` | node down or wrong port | `docker ps`, then check the port mapping |
| Vault balance stays 0 | invoice not paid yet, or paid by the wrong node | check `GET /api/topups` status; pay from a node with local balance to the API node |
