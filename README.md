# Chatpol PP

Weekly activity compliance checker untuk grup LINE. Setiap anggota eligible wajib mencapai minimum **10 bubble** pada minggu kalender **Senin 00:00–Minggu 23:59:59.999 WIB** (`Asia/Jakarta`). Isi pesan tidak pernah disimpan.

Panduan dari nol sampai siap dipakai tersedia di [`SETUP_LENGKAP.md`](SETUP_LENGKAP.md).

## Perilaku utama

- `!chatpol` — ringkasan aman, belum memenuhi, exempt, progress, most/least active, countdown, dan waktu data terakhir.
- `!saya` — progress personal menuju 10 bubble.
- `!rank` — leaderboard minggu kalender yang sama; `!bubble` dipertahankan sebagai alias.
- `!privacy` — penjelasan data minimum yang disimpan.
- Periode pertama setelah bot masuk di tengah minggu adalah observasi; enforcement mulai minggu penuh berikutnya.
- Anggota yang join di tengah minggu dihitung untuk statistik, tetapi eligible mulai Senin berikutnya.
- `memberLeft` menutup membership aktif sehingga anggota yang sudah keluar tidak dinilai pada periode berikutnya.
- Anggota eligible dengan nol bubble muncul melalui registry anggota yang di-`LEFT JOIN` ke hitungan pesan.
- `message_id` mencegah webhook duplikat menggandakan hitungan; *unsend* tetap mengeluarkan pesan dari hitungan.

## Database / Neon

Database baru: jalankan `database/001_initial.sql`.

Database yang sudah ada: jalankan berurutan:

1. `database/002_webhook_reliability.sql`
2. `database/003_weekly_compliance.sql`

Migration 003 menambah observation/enforcement dates, member registry dan riwayat membership, serta tabel idempotency report mingguan. Backfill existing data bersifat konservatif: anggota lama baru eligible pada minggu penuh setelah waktu pertama yang dapat dibuktikan dari event tersimpan.

## Environment

```env
DATABASE_URL=...
LINE_CHANNEL_SECRET=...
LINE_CHANNEL_ACCESS_TOKEN=...
APP_HASH_SECRET=...
NEXT_PUBLIC_APP_URL=https://domain-anda.vercel.app
CRON_SECRET=...
```

Gunakan secret acak berbeda, minimal 32 karakter. Jangan commit token atau connection string.

Dashboard bersifat public dan tidak membutuhkan username/password. Siapa pun yang mengetahui URL deployment dapat melihat statistik dashboard.

Webhook LINE:

```text
https://domain-anda.vercel.app/api/line/webhook
```

Aktifkan **Use webhook**, **Webhook redelivery**, dan izin bot bergabung ke group chat. Matikan greeting/auto-response jika tidak dibutuhkan.

## Scheduled report di Vercel

`vercel.json` menjalankan `/api/cron/weekly-report` setiap hari pukul `17:00 UTC`, yaitu boundary `00:00 WIB`. Endpoint selalu menghitung periode sebelumnya dan unique key `(scope_hash, period_start)` menjamin report yang sama tidak dibuat dua kali. Request harus membawa `Authorization: Bearer $CRON_SECRET`. Pengiriman ke LINE juga memakai deterministic `X-Line-Retry-Key` dan maksimal tiga percobaan dalam satu invocation.

Jadwal dibuat harian agar deployment atau satu invocation yang terlewat dapat melakukan catch-up; invocation berikutnya untuk periode yang sama akan di-skip. Pada Vercel Hobby, cron hanya dijamin presisi per jam sehingga report dapat tiba antara **00:00–00:59 WIB**, bukan tepat 00:00. Business boundary tetap tepat karena dihitung di aplikasi, tidak mengikuti timezone server.

## Batasan registry LINE

Chatpol memakai mekanisme resmi LINE berikut:

- daftar seluruh member ID pada saat bot bergabung, jika channel memiliki akses endpoint tersebut;
- `memberJoined`, `memberLeft`, dan message webhook sebagai registry berkelanjutan;
- endpoint jumlah anggota untuk mendeteksi apakah fallback registry belum lengkap.

Endpoint daftar seluruh member hanya tersedia untuk akun LINE tertentu (verified/premium). Jika LINE mengembalikan `403`, aplikasi tidak mengarang member state: hanya anggota yang benar-benar diketahui dari webhook yang ditampilkan, dan UI/command memberi label registry terbatas beserta jumlah anggota resmi bila tersedia. Konsekuensinya, anggota 0 bubble yang belum pernah terlihat sebelum bot aktif hanya dapat dideteksi jika endpoint daftar member tersedia atau LINE pernah mengirim event keanggotaan mereka.

## Privasi

Database menyimpan metadata minimum: event/message ID untuk idempotency dan *unsend*, tipe pesan, event timestamp, group/user ID teknis dan hash-nya, display name jika tersedia, status membership, serta eligibility. Teks pesan hanya dibaca sesaat untuk mengenali command lalu dibuang. Sticker ID, media, lokasi, file, dan isi chat tidak disimpan. Production logging tidak mencetak webhook body.

## Tes lokal

Salin `.env.example` menjadi `.env.local`, isi Neon dan credential LINE, lalu:

```bash
npm install
npm run dev
```

LINE tetap memerlukan webhook HTTPS publik; untuk local webhook gunakan tunnel HTTPS dan pasang URL tunnel `/api/line/webhook` di LINE Developers. Untuk uji paling sederhana, deploy preview Vercel sesudah migration dan env siap. Tanpa `DATABASE_URL`, dashboard menampilkan data demo.

Project ini adalah standalone Next.js. Build Vercel tidak membutuhkan Vite, Vinext, Cloudflare Worker, atau `.openai/hosting.json`.

Deploy langsung dengan Vercel CLI setelah environment variables diatur:

```bash
vercel --prod
```

Validasi:

```bash
npm run lint
npx tsc --noEmit --incremental false
npm test
npm run vercel-build
```
