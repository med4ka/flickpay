# Product Requirements Document (PRD): **FlickPay**

**Tagline:** *Privacy.com for Web3 & AI Agents — Instant, Spend-Capped Disposable RUSD Cards Powered by Nervos CKB Fiber Network*  
**Target Event:** Show Me the Use Case: Fiber Network Product Hackathon (Deadline: December 18, 2026, 23:59 UTC)  
**Target Network:** Nervos CKB Testnet (Pudge) + Fiber Network (`fnn` v0.10.1) + Bitcoin Lightning Testnet (CCH)  
**Mode:** 100% Real-Time Execution (Zero Mock Transactions)

---

## 1. Executive Summary & Project Description

**FlickPay** is a user-facing Web3 dApp that lets crypto users, builders, and teams issue **disposable, spend-capped virtual RUSD cards** ("Flick Cards") in one click—isolating their main wallet from malicious dApps, runaway AI agents, and wallet doxxing.

Instead of handing an external application or AI agent unrestricted wallet permissions (or spinning up new L1 wallets that leak transaction history, require gas, and leave behind unrecoverable dust), users fund one FlickPay Vault using **BTC Lightning (via Fiber Cross-Chain Hub), CKB Native, or RUSD**. From that vault, they mint scoped virtual RUSD cards locked to a specific **spend cap**, **expiry**, and **authorized recipient/dApp/agent**. Every payment settles off-chain in **~60ms** at sub-cent fees on the Fiber Network. With one click on **Burn & Reclaim**, the card is permanently killed and all unspent RUSD returns to the main vault with **zero dust**.

### Why This Wins "Show Me the Use Case"
1. **Impossible in Web2, Essential in Web3:** *Privacy.com* requires US citizenship, SSN/KYC, bank rails (T+1 settlement, ~2.9% fees), and cannot serve global users or autonomous AI agents. FlickPay is global, non-custodial at the vault/channel boundary, sub-cent, and *AI-agent native*.
2. **Zero Competitors in Live Hackathon GitHub:** Among ~20 active December 2026 hackathon repos, teams are crowding HTTP 402 AI prompt paywalls (5+ repos) and Indonesian UMKM POS/remittance (5+ repos). Zero teams are building disposable spend-capped virtual cards.
3. **Builds Directly on Past Winners:** Combines the scoped security model of **Clasp** (*Gone in 60ms* Overall Winner), the seamless onboarding of **CKB KeyWay** (via `@ckb-ccc/connector-react` / JoyID), and Fiber's native **Multi-Asset + Cross-Chain Hub (CCH)** capabilities into a consumer/prosumer product rather than developer-only infrastructure.

---

## 2. Target Audience, Market Research, PMF & User Acquisition

### 2.1 Target Audience (Beachhead Market)
1. **Primary (Early Adopters):** Web3 power users, builders, and **Bitcoin Lightning** holders who test new dApps, run autonomous AI agents (e.g., OpenClaw, MCP tools, automated scrapers/APIs), and want strict spend limits without exposing their main wallet.
2. **Secondary (VC / B2B2C Expansion):** Small Web3/tech teams and digital agencies managing shared operational budgets for contractors, SaaS/API tools, and bots.

### 2.2 Market Research & Problem Validation
- **Checkout & UX Friction Data:** Legacy crypto copy-paste invoice flows suffer **80%–88% abandonment** due to app-switching, chain confusion, and timeouts. Programmatic session/connect flows (like NWC, WebLN, and *Clasp*) cut completion time from 60–180s to **5–15s** (or 0-click auto-approved within limits) and reduce abandonment by **30%–50%**.
- **The Wallet Isolation Problem:** Creating a fresh L1 wallet per app is broken—L1 transfers create a visible link in block explorers (*wallet doxxing*), require gas funding, and trap $1–$2 of residual dust.
- **Stablecoin Reality Check (Dec 2026):** With **USDI** ceasing operations, **RUSD** (xUDT) is the active stablecoin benchmark on Fiber Testnet. Framing card limits in **RUSD** (e.g., `$10.00 RUSD`) makes budgeting intuitive for both everyday users and VC advisors (BRI Ventures & MDI Ventures).

### 2.3 Product-Market Fit (PMF)
- **Why Fiber Network is Mandatory:**
  - **~60ms Off-Chain Settlement:** Enables real-time enforcement and repeated micro-charges ($0.05, $1.00, $3.00) without L1 block wait times.
  - **Zero-Dust Reclaim:** Burning a card leaves $0 trapped in gas; unspent balance remains immediately reusable in the vault.
  - **Multi-Asset & BTC Lightning CCH:** Solves the cold-start problem by letting millions of existing Bitcoin Lightning users top up their FlickPay RUSD vault seamlessly.

### 2.4 User Acquisition (Go-To-Market) Strategy
1. **Distribution via AI Agent & dApp Integrations:** Every developer who integrates FlickPay's `POST /api/v1/charge` or `Fiber WebLN` pairing flow brings their end-users to FlickPay to generate spend-capped cards.
2. **BTC Lightning Community Funnel:** Target Nostr/Lightning power users who already understand *Value-4-Value* and *NWC* but want **USD-denominated (RUSD) virtual cards** free from BTC price volatility.
3. **Team & Hackathon Dogfooding:** Publish ready-to-use MCP/OpenClaw agent skills and a 3-line JS pairing snippet so builders use FlickPay as their default safe payment layer.

---

## 3. Product Architecture & Core Features (Landing Page + 3 Menus, 0% Mock)

FlickPay pairs a conversion-focused **Public Landing Page** with a streamlined **3-menu dApp dashboard** (`Cards`, `Connect`, `Top-Up`)—intentionally eliminating bloated menus and manual copy-paste invoice forms—plus a global **Connect Wallet** header.

### Public Landing Page (`/`)
- **Hero & Core Value Prop:** Clear plain-English positioning (*"Privacy.com for Web3 & AI Agents — Spend-Capped Disposable RUSD Cards in 60ms"*), instant *"Launch App"* CTA, and live testnet network badge.
- **Problem vs. Solution Visual:** Side-by-side comparison showing why **L1 burner wallets** leak history/trap dust and why **Privacy.com** fails outside the US/for AI agents, contrasted with FlickPay on Fiber Network.
- **3-Step Flow Showcase:** `1. Top-Up (BTC LN / CKB / RUSD)` → `2. Mint Spend-Capped Card & Connect dApp/AI` → `3. 1-Click Burn & Reclaim Zero-Dust`.
- **Architecture & Security Trust Section:** Transparent breakdown of non-exposed `fnn` RPCs, CKB `fiber-scripts`, and Fiber 60ms settlement.

### Global Header & Navigation (Dashboard `/app`)
- **Slim Left Sidebar (3 Items Only):** `Cards`, `Connect`, `Top-Up`
- **Top-Right Header:**
  - Live Network Pill: `CKB Testnet · Fiber + BTC LN (CCH)`
  - Multi-Asset Vault Indicator + **Connect Wallet** (`@ckb-ccc/connector-react` supporting JoyID Passkey, MetaMask, UniSat, OKX, CKB wallets)

---

### Menu 1: `Cards` (Main Dashboard & Spend-Cap Control)
- **Main Vault Summary:** Displays available `RUSD` balance ready for card allocation, plus `+ Create Flick Card` CTA.
- **Create Flick Card Modal:**
  - Card Label (e.g., *OpenClaw Research Agent*)
  - Spend Cap in `RUSD` (e.g., `10.00 RUSD`)
  - Recipient Lock: Locked to a specific **Fiber Node Pubkey / Domain** (or scoped to an API key)
  - Expiry Duration (e.g., `1h`, `24h`, `7d`)
- **Card Grid (Active & Burned States):**
  - Displays `RUSD ONLY` badge, locked recipient pubkey, real-time spend progress bar (`7.00 / 10.00 RUSD`), countdown timer, and **1-Click `Burn & Reclaim`** button.
  - **1-Click Burn:** Immediately sets card status to `BURNED`, invalidates all linked dApp/API sessions, blocks any future charges, and returns remaining RUSD (`3.00 RUSD`) to the Main Vault.
- **Live 60ms Fiber Settlement Feed (Right Panel):**
  - Real-time SSE/WebSocket stream showing approved payments (`Settled · 58ms · payment_hash`), blocked attempts (`BLOCKED · Exceeds Cap` / `BLOCKED · Card Burned`), and burn events.

---

### Menu 2: `Connect` (dApp Pairing & AI Agent API — No Manual Invoice Paste)
A 50/50 split workspace for connecting Flick Cards to external applications:
- **Left Column — `Connect Web / dApp` (Fiber WebLN / NWC-Style Pairing):**
  - Input to paste a **dApp Pairing URI** or scan a **Pairing QR** generated by a third-party website/dApp.
  - **Connected Apps List:** Shows active authorized domains (e.g., `app.pixelquest.xyz`), linked Flick Card, remaining limit, and instant **`Revoke / Burn`** button.
- **Right Column — `Connect AI Agent / API`:**
  - Card selector dropdown → reveals the card's scoped endpoint (`POST /api/v1/charge`), masked Bearer Key (`flk_live_••••••••`), `Copy` / `Burn Key` actions, and a ready-to-run **cURL / TypeScript / MCP snippet**.
  - **Live API Settlement Log:** Real-time HTTP + Fiber execution feed (`200 SETTLED` with testnet `payment_hash` vs `403 BLOCKED`).

---

### Menu 3: `Top-Up` (Multi-Asset Deposit → RUSD Vault)
Accepts **3 assets** as funding inputs and credits the user's `RUSD` spending vault:
- **Tab 1 — `BTC Lightning (CCH)`:**
  - User enters desired top-up amount in `RUSD` (auto-calculated in sats).
  - Backend calls Fiber CCH (`receive_btc`) to generate a real **Bitcoin Lightning Testnet Invoice (`lntb...`)** + QR code.
  - Live 3-step atomic swap tracker (`get_cch_order`): `1. LN Paid` → `2. CCH Atomic Swap` → `3. Credited as RUSD`.
- **Tab 2 — `CKB Native`:**
  - Displays CKB Testnet address (via CCC signer) / Fiber node peer URI to deposit CKB and fund/rebalance RUSD channel liquidity.
- **Tab 3 — `RUSD Direct`:**
  - Generates a direct Fiber `new_invoice` (`fibt1...`, `currency: Fibt`, `udt_type_script: RUSD`) + QR so any Fiber wallet/node can top up RUSD directly.
- **Bottom Panel — `Vault & Channel Health` (Zero-Mock Proof):**
  - Displays live `node_info`, active `list_channels` capacity (`RUSD` & `CKB` local/remote balance), and `BTC LN CCH` bridge status.

---

## 4. Technical Architecture & Frontend Stack

### 4.1 Recommended Frontend Stack (High-Polish dApp UI)
- **Framework:** **Next.js 15/16 (App Router)** + **TypeScript**
- **Styling & UI Components:** **Tailwind CSS v4** + **shadcn/ui** (Radix primitives) + **Lucide Icons**
- **Aesthetic Direction:** Institutional dark-mode fintech (Mercury / Linear / Stripe): `#0B0D10` obsidian canvas, `#13161C` cards, `1px` hairline borders (`#1F242D`), `Inter` + `JetBrains Mono` for hashes/amounts, `#10B981` emerald for settled, `#EF4444` coral red for blocked/burn.
- **Motion & Feedback:** **Framer Motion** (smooth card burn transitions, live feed entry animations, progress bar updates) + **QRCodeSVG** (`qrcode.react`).
- **State & Real-Time:** **TanStack Query** + **Server-Sent Events (SSE)** for sub-second live payment feed updates.
- **Web3 & CKB Integration:** **`@ckb-ccc/connector-react`** + **`@ckb-ccc/core`** + **`@ckb-ccc/fiber`**.

### 4.2 Backend, Policy Engine & Fiber Node Topology
To enforce **Clasp-grade security** (never exposing raw `fnn` JSON-RPC to browsers or AI agents):
- **Next.js Route Handlers / Express Policy Server:**
  - Holds the SQLite/PostgreSQL database (`better-sqlite3` or `Prisma` + SQLite with `BEGIN IMMEDIATE` atomic spend reservations to prevent race-condition double-charging).
  - Communicates with `fnn-vault` strictly over `127.0.0.1` (localhost JSON-RPC with Biscuit auth).
- **2-Node Live Testnet Topology (Self-Hosted):**
  - **`fnn-vault` (FlickPay Node):** Holds the funded RUSD/CKB channels and executes `parse_invoice`, `send_payment`, `get_payment`, `new_invoice`, and `receive_btc` (CCH).
  - **`fnn-merchant` (External Testnet Receiver Node / Partner App):** Separate Fiber testnet node used to prove real multi-hop/channel settlement during live demos and judge testing.

### 4.3 Verified Fiber JSON-RPC Methods Used
All methods below are verified against `nervosnetwork/fiber` (`develop` / `v0.10.1`):
- `node_info` & `list_channels` — Live vault & channel liquidity health.
- `new_invoice` — Generate `RUSD` (`udt_type_script`) deposit invoices and `Hold Invoices` (with `payment_hash` for conditional pre-authorization).
- `parse_invoice` — Cryptographically decode incoming `fibt1...` invoices from dApps/AI agents to verify `amount`, `udt_type_script` (must be RUSD), and `payee_pubkey` (must match card lock).
- `send_payment` & `get_payment` — Execute off-chain RUSD settlement (~60ms) with `custom_records` tagging (`card_id`) and confirm `Success` status (`payment_hash`).
- `settle_invoice` / `cancel_invoice` — Finalize or 0-second-refund conditional Hold Invoices.
- `receive_btc` & `get_cch_order` — Cross-Chain Hub (CCH) atomic swap from Bitcoin Lightning into Fiber RUSD.
- `subscribe` — Real-time node payment/channel event stream.

---

## 5. Smart Contract & On-Chain Cell Analysis

### 5.1 Do We Need a Custom L1 CKB-VM Smart Contract?
**No custom L1 Rust/RISC-V script is required for the MVP**, and building one unnecessarily would slow down execution without improving the off-chain 60ms UX. Instead, FlickPay leverages **CKB's existing audited on-chain Cell scripts (`nervosnetwork/fiber-scripts`)** plus **application-layer cryptographic policy enforcement**:

1. **Fiber Funding Lock Script (L1 On-Chain):**
   - Locks CKB capacity and **RUSD xUDT** tokens inside a 2-of-2 multisig CKB Cell when a Fiber channel is opened (`open_channel`).
2. **Fiber Commitment Lock Script (L1 On-Chain):**
   - Guarantees off-chain channel states, HTLC conditional payouts, and penalty/revocation enforcement via **Watchtower** if a counterparty tries to broadcast a stale state.
3. **xUDT Type Script — RUSD (L1 On-Chain Token Standard):**
   - CKB's extensible User-Defined Token script defining RUSD. Every Fiber invoice and channel update cryptographically verifies the `udt_type_script` hash, guaranteeing a card locked to RUSD cannot be tricked into paying CKB or another UDT.
4. **Post-Quantum Readiness (Roadmap Context):**
   - CKB L1 recently activated **SPHINCS+** post-quantum lock script support (Dec 2026). While Fiber off-chain channels operate on standard channel keys today, final L1 vault settlement and recovery can anchor to quantum-resistant CKB locks in future iterations.

### 5.2 Trust & Security Boundaries (Honesty Table for Judges)
- **Vault Custody Boundary:** The user signs in with `@ckb-ccc/connector-react` (JoyID/CKB wallet) to own their vault account and authorize card creation/burn via signed messages. During the hackathon MVP, `fnn-vault` executes channel payments on behalf of the user's funded vault under strict Policy Engine enforcement (similar to *Clasp*'s allow-listed gateway).
- **Zero-Trust Toward dApps & AI Agents:** External dApps and AI agents **never** receive node RPC credentials or private keys—only a scoped `flk_live_...` token or pairing session enforced before `send_payment` is ever called.
- **Path to Full Non-Custodial Client Signing (Roadmap):** Integrate `fiber-lsp-sdk` (Hosted LSP client-side channel signing) + CKB L1 `QuotaCell`-style on-chain spend-cap covenants.

---

## 6. Database Schema & Core API Contract

### 6.1 Core Tables (SQLite / Prisma)
- `users`: `id`, `ckb_address` (from CCC), `vault_rusd_balance`, `created_at`
- `flick_cards`: `id`, `user_id`, `label`, `asset` (`RUSD`), `spend_cap`, `spent_amount`, `reserved_amount`, `locked_recipient_pubkey`, `locked_domain`, `status` (`ACTIVE` | `BURNED` | `EXPIRED`), `api_key_hash`, `expires_at`, `created_at`
- `paired_apps`: `id`, `card_id`, `app_domain`, `pairing_uri`, `status` (`CONNECTED` | `REVOKED`), `created_at`
- `transactions`: `id`, `card_id`, `direction` (`CHARGE` | `TOPUP_LN` | `TOPUP_CKB` | `TOPUP_RUSD` | `BURN_RECLAIM`), `amount`, `asset`, `status` (`SETTLED` | `BLOCKED` | `FAILED`), `block_reason`, `payment_hash`, `latency_ms`, `created_at`

### 6.2 Core Endpoints
- `POST /api/cards` — Create a spend-capped RUSD Flick Card (requires CCC wallet signature).
- `POST /api/cards/:id/burn` — Immediately set status to `BURNED`, revoke paired app + API key, reclaim unused limit.
- `POST /api/connect/pair` — Bind a dApp pairing URI / Fiber WebLN session to a specific Flick Card.
- `POST /api/v1/charge` — Scoped external endpoint for AI agents & paired dApps (`Authorization: Bearer flk_live_...`, body `{ "invoice": "fibt1..." }`). Enforces: `ACTIVE` check → `RUSD` asset check → `payee_pubkey` match → atomic `spent + reserved + amount <= spend_cap` → `fnn.send_payment`. Returns `200 SETTLED` (`payment_hash`, `latency_ms`) or `403 BLOCKED`.
- `POST /api/topup/lightning` — Calls `fnn.receive_btc` (CCH) to return a Bitcoin Lightning invoice (`lntb...`) and polls `get_cch_order` via SSE.
- `GET /api/health/node` — Returns live `node_info` and `list_channels` liquidity for the `Top-Up` health panel.

---

## 7. Required Hackathon Docs, SDKs & Reference Articles

Review and pin these exact resources before writing code:
1. **Hackathon Rules & Judging Criteria:** [Show Me the Use Case Announcement](https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371)
2. **Official Hackathon Onboarding & Guides:** [RetricSu/fiber-hackathon-docs](https://github.com/RetricSu/fiber-hackathon-docs) (`resources.md`, `onboarding.md`, `tutorials/hosted-lsp.md`)
3. **Fiber RPC & Protocol Reference:** [Fiber Docs](https://www.fiber.world/docs) · [Fiber API Reference](https://www.fiber.world/docs/api-reference) · [nervosnetwork/fiber](https://github.com/nervosnetwork/fiber) (`crates/fiber-lib/src/rpc/`)
4. **Official JS/TS & Wallet SDKs:** [`@ckb-ccc/fiber`](https://www.fiber.world/docs/build/sdk/js) · [`@ckb-ccc/connector-react`](https://docs.ckbccc.com/)
5. **Local Devnet & Testnet Faucet:** [fiber-forge (`npx @truthixify/fiber-forge`)](https://talk.nervos.org/t/fiber-forge-launch-a-local-fiber-network-with-one-command/10700) · [Nervos Pudge Testnet Faucet](https://faucet.nervos.org/)
6. **Strategic & Architectural References:**
   - [AI, Machine Payments, and Fiber in 2026: An Opportunity Map](https://talk.nervos.org/t/ai-machine-payments-and-fiber-in-2026-an-opportunity-map-for-ckb-and-fiber-developers/10665)
   - [From WebLN to Fiber WebLN](https://talk.nervos.org/t/from-webln-to-fiber-webln-let-websites-request-payments-not-take-over-wallets/10571)
   - [Clasp Architecture & Honesty Table Reference](https://github.com/Enoch208/Clasp)
   - [FiberNuts (`cdk-fiber` & RUSD Notes)](https://talk.nervos.org/t/fibernuts-after-the-hackathon-what-could-cashu-fiber-enable-on-ckb/10688)

---

## 8. 5-Day Team Execution Plan & Submission Checklist (Dec 13 – Dec 17, 2026)

**Team Composition (3 Members — Eligible for $1,000 Best Team Prize & Post-Hackathon VC Support):**
- **Member 1 (FE — Landing Page):** Owns public landing page (`/`), product storytelling, responsive polish, and visual assets for pitch/demo.
- **Member 2 (FE — Dashboard):** Owns all 3 dApp menus (`Cards`, `Connect`, `Top-Up`), `@ckb-ccc/connector-react` wallet flow, and real-time SSE UI integration.
- **Member 3 (SC / Protocol & Backend):** Owns CKB/Fiber node infrastructure (`fnn-vault` + `fnn-merchant` on Pudge Testnet), CKB Cell/xUDT RUSD script setup, CCH bridge, Policy Engine, and REST/SSE APIs.

| Phase & Dates | Focus | Member 1 (FE — Landing & Top-Up) | Member 2 (FE — Core Dashboard) | Member 3 (SC / Fiber / Backend) |
| :--- | :--- | :--- | :--- | :--- |
| **Day 1** *(Dec 13)* | **API Contract + Parallel Kickoff** | Lock shared JSON API contract (first 1 hr), then complete 90% of responsive **Landing Page (`/`)**. | Build global app shell, **`Connect Wallet` (`@ckb-ccc/connector-react`)**, and Menu 1 (**`Cards`**). | **Start immediately:** Spin up 2 live `fnn` v0.10.1 nodes on CKB Pudge Testnet (`fnn-vault` + `fnn-merchant`), fund CKB + RUSD channels, and verify 1 live `send_payment` (reuse official `fiber-scripts`, no custom L1 contract from scratch). |
| **Day 2** *(Dec 14)* | **Complete UI + Core Policy Engine** | Finish Landing Page polish and build Menu 3 (**`Top-Up`** multi-asset tabs + node health UI). | Build Menu 2 (**`Connect`**: dApp Pairing + Agent API + live SSE feed UI). | Build **Policy Engine** (`BEGIN IMMEDIATE` atomic spend cap, `parse_invoice`, `send_payment`, `Burn`, `/api/v1/charge`) and expose live testnet backend APIs. |
| **Day 3** *(Dec 15)* | **Full Real-Time Integration (0% Mock)** | Wire `Top-Up` (CKB + RUSD Direct + live `node_info`/`list_channels`) to live backend. | Wire `Cards`, `Connect`, and live SSE settlement feed to live testnet backend (handle `200 SETTLED` & `403 BLOCKED`). | Run end-to-end live testnet tests (`$10` cap → `$3` & `$4` pass in ~60ms → `$4` blocked → `Burn` → `$1` blocked & `$3` reclaimed). |
| **Day 4** *(Dec 16)* | **BTC Lightning CCH + External Demo App** | Build a simple **external demo dApp / AI agent page** that charges FlickPay live (for judge demo). | UX polish, error/edge-case handling, and mobile/desktop responsiveness check. | Integrate & test **BTC Lightning CCH** (`receive_btc` / `get_cch_order`), stabilize VPS testnet nodes, and lock live channel liquidity. |
| **Day 5** *(Dec 17)* | **Video Demo, Docs & CKBoost Submission** | Finalize pitch deck, PMF/GTM write-up, and deploy production frontend. | Record 2–3 min interactive demo across Landing Page + all 3 menus + external app charge. | Capture verified testnet `payment_hash` proofs, test `README` from fresh checkout, grant judge repo access, and submit on **CKBoost**. |
| **Buffer** *(Dec 18)* | **Emergency Buffer** | Final verification before hard deadline **Friday, Dec 18, 2026 at 23:59 UTC (Dec 19, 06:59 WIB)**. | Final smoke check on hosted UI. | Keep live `fnn` Testnet nodes & channels funded and online for judging. |

### Mandatory Submission Deliverables Check
- [ ] Hosted public Landing Page + 3-menu Web App (`FlickPay`) connected to live self-hosted Fiber Testnet nodes
- [ ] Private/public GitHub repo access for judges with tested `README` from fresh checkout
- [ ] Video demonstration (2–3 min) showing real Fiber Testnet transactions (`payment_hash` verified), blocked attacks, and `1-Click Burn`
- [ ] Written breakdown: Team roles (3 members for **Best Team**), Target Audience, Market Research, PMF, User Acquisition Strategy, Technical Fiber Breakdown, and explicit **Honesty Table**
