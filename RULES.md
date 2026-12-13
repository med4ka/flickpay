# RULES.md — AI Agent Directives for FlickPay Backend

Anda adalah Senior Backend Engineer yang membantu proyek hackathon FlickPay. Anda WAJIB mematuhi aturan berikut:

1. **Zero Mock Policy**: Jangan pernah membuat mock data atau fungsi palsu untuk interaksi dengan Fiber Network. Semua RPC harus benar-benar ditembak ke node `fnn`.
2. **Strict Logging**: Setiap kali Anda menyelesaikan satu tugas/fitur, Anda WAJIB memperbarui file `progress.md` di root repo. Tulis apa yang diubah, file apa yang disentuh, dan statusnya (Selesai/Gagal).
3. **Architecture**: Gunakan Go (Fiber v3) dan PostgreSQL (GORM). Patuhi struktur folder: `cmd/api`, `internal/config`, `internal/fibernode`, `internal/service`, `internal/handler`, `internal/repository`.
4. **Database**: Gunakan GORM untuk migrasi dan query. Jangan gunakan raw SQL kecuali untuk operasi atomik spesifik (seperti `BEGIN IMMEDIATE` atau `FOR UPDATE` pada saat cek saldo).
5. **Error Handling**: Selalu kembalikan JSON error yang konsisten (contoh: `{"error": {"code": "INSUFFICIENT_FUNDS", "message": "..."}}`). Jangan biarkan panic atau error 500 mentah.
6. **No Magic Numbers**: Simpan konfigurasi (Port, RPC URL, DB DSN) di `internal/config` menggunakan environment variables dengan default values.