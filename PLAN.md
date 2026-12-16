# plan.md — FlickPay Backend (Go + PostgreSQL)

## Arsitektur
- Backend: Go (Fiber v3) + PostgreSQL (GORM)
- Fiber Node: `fnn` lokal via `fiber-forge`
- Port API: 8080 (fallback 8099 jika bentrok)

## Daftar Batch & Status
- [x] **B1: Setup Go & Koneksi Fiber RPC.**
  - [x] Inisialisasi Go module & struktur folder.
  - [x] Implementasi JSON-RPC client ke `node_info`.
  - [x] Endpoint `GET /api/health` (return 200/503).
- [x] **B2: Setup PostgreSQL & Skema Database.**
  - [x] Konfigurasi koneksi GORM ke PostgreSQL (`internal/config/database.go`, env `DATABASE_URL`).
  - [x] Migrasi tabel: `users`, `flick_cards`, `transactions` (`internal/repository/migrate.go`, dipanggil di `cmd/api`).
- [x] **B3: Bangun "Policy Engine" (Core Feature).**
  - [x] Endpoint `POST /api/v1/charge` (Auth Bearer token).
  - [x] Logika atomik: cek status ACTIVE, cek spend cap, potong saldo (`SELECT ... FOR UPDATE`).
  - [x] Panggil RPC `send_payment` ke Fiber node.
  - Catatan: fnn `send_payment` balas `Created`, jadi settlement dikonfirmasi lewat polling `get_payment` (bukan mock).
- [x] **B4: Lifecycle Management (Create & Burn Card).**
  - [x] Endpoint `POST /api/cards` (generate `flk_live_...` token, simpan SHA-256 saja).
  - [x] Endpoint `POST /api/cards/:id/burn` (revoke token via `api_key_hash = NULL`, reclaim sisa limit jadi baris `BURN_RECLAIM`).
  - [x] Endpoint `GET /api/cards?ckb_address=...` (dashboard: sisa limit + total terpakai, tanpa hash).
- [x] **B5: Top-Up & Node Health.**
  - [x] Endpoint `GET /api/health/node` — `node_info` + `list_channels`, kapasitas lokal/remote dalam unit.
  - [x] Endpoint `POST /api/topup/rusd` (Plan B) — `new_invoice` nyata, balikan `invoice_string` (`fibd1...`) untuk QR.
  - [x] Endpoint `POST /api/topup/lightning` (CCH) — panggil `receive_btc`; devnet tanpa LND membalas `-32601` → `501 CCH_NOT_AVAILABLE`.
  - Catatan: `new_invoice` devnet hanya menerima `currency: "Fibd"`; `Fibt`/`Fibb` ditolak dengan `Currency must be Fibd with the chain network`.
  - [x] `test_e2e.ps1` — tes otomatis B1..B5 (49 check), sudah dijalankan hijau.
- [x] **B6: Documentation & Packaging.**
  - [x] `README.md` root (Bahasa Inggris): arsitektur, cara jalan via Docker, output E2E 49/49, Honesty Table.
  - [x] `docker-compose.yml`: PostgreSQL 5432 + API 8099, `depends_on` healthcheck DB.
  - [x] `backend/Dockerfile` + `backend/.dockerignore` (multi-stage, non-root).
  - [x] `docs/api-spec.md`: kontrak endpoint B1–B5 untuk tim frontend.
  - [x] `backend/.env.example` + `.env.example` root (substitusi Compose) + `.gitignore` dirapikan.
  - [x] `backend/internal/config/dotenv.go` + test: loader `.env` tanpa dependency, supaya alur `cp .env.example .env` di README benar-benar jalan (environment asli tetap menang).
  - [x] Verifikasi: `docker compose up --build` sukses, E2E 49/49 PASS di atas container, `go test ./...` hijau.
- [x] **B7: CORS untuk Dashboard Next.js.**
  - [x] Middleware `middleware/cors` dipasang di `internal/router/router.go` lewat `app.Use(CORS())`.
  - [x] `AllowOrigins: http://localhost:3000`, `AllowMethods: GET, POST`, `AllowHeaders: Authorization, Content-Type`.
  - [x] `internal/router/router_test.go`: preflight, simple request, dan penolakan origin asing.
  - [x] Verifikasi: preflight 204 dengan header benar di container, E2E 49/49 PASS, `go test ./...` hijau.
- [x] **B8: Sambung Dashboard Next.js ke API (frontend + endpoint vault).**
  - [x] Rewrite `/api/*` di `next.config.ts` (`API_URL`), redirect `/app*` -> `/dashboard*`, `allowedDevOrigins`.
  - [x] Endpoint `GET /api/vault?ckb_address=...` (saldo vault + total kartu + 50 baris ledger terakhir) + test.
  - [x] Dashboard membaca saldo vault, kartu, dan feed settlement dari API; Demo Mode jadi opt-in.
  - [x] Perbaikan: link `/app` yang 404, alamat di modal create-card yang basi, hydration mismatch `toLocaleString()`, font Inter/JetBrains Mono yang tidak pernah dimuat.
  - [x] `.gitignore` dirapikan, `.gitattributes` ditambah, README + `docs/api-spec.md` diperbarui.
  - [x] Verifikasi: `go test ./...` (DB nyata), `npm run lint`, `tsc --noEmit`, `npm run build`, cek browser Playwright.