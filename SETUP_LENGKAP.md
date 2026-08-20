# Panduan Lengkap Setup Chatpol PP

Panduan ini membawa project dari source code sampai bot siap dites sendiri dan kemudian diundang ke grup. Chatpol PP menghitung bubble tanpa menyimpan isi pesan.

## 0. Yang perlu disiapkan

- Akun LINE dan LINE Official Account.
- Messaging API channel di LINE Developers.
- Akun Neon untuk PostgreSQL.
- Akun Vercel. GitHub bersifat opsional karena deployment utama memakai Vercel CLI.
- Node.js 22.13 atau lebih baru dan npm.
- Source code dari ZIP ini.

Jangan mengirim atau memasukkan secret ke chat, screenshot publik, atau Git.

## 1. Ekstrak dan install project

```bash
unzip Chatpol-PP-full-source.zip
cd Chatpol-PP
npm install
```

Di Windows, ZIP juga dapat diekstrak lewat File Explorer, lalu buka folder tersebut di VS Code.

**Penting saat upgrade dari paket lama:** ekstrak ZIP final ke folder baru yang kosong. Jangan menimpa folder project lama, karena extractor biasanya tidak menghapus file obsolete seperti `vite.config.ts` atau `build/sites-vite-plugin.ts`; file lama itu tetap dapat ikut diperiksa TypeScript walaupun sudah tidak ada di ZIP baru.

## 2. Buat database Neon

1. Masuk ke Neon dan buat project PostgreSQL baru, misalnya `chatpol-pp`.
2. Salin connection string yang memakai SSL.
3. Buka SQL Editor Neon.
4. Untuk database kosong, jalankan seluruh isi `database/001_initial.sql`.
5. Jika database berasal dari versi Chatpol lama, jangan ulangi 001. Jalankan berurutan:
   - `database/002_webhook_reliability.sql`
   - `database/003_weekly_compliance.sql`

Migration aman dijalankan ulang. Jangan menjalankan hanya migration 003 pada database yang belum memiliki schema 001.

## 3. Buat LINE Official Account dan Messaging API

1. Buat atau pilih LINE Official Account.
2. Hubungkan ke Messaging API channel melalui LINE Developers Console.
3. Catat:
   - **Channel secret** dari tab Basic settings;
   - **Channel access token** dari tab Messaging API.
4. Aktifkan opsi agar bot dapat masuk ke group/multi-person chat.
5. Di LINE Official Account Manager, matikan Greeting message dan Auto-response jika tidak ingin balasan bawaan mengganggu tes.
6. Jangan masukkan bot ke grup utama dahulu. Tambahkan bot sebagai teman untuk tes one-on-one.

## 4. Buat secret aplikasi

Butuh dua secret berbeda:

- `APP_HASH_SECRET` untuk hashing identifier;
- `CRON_SECRET` untuk endpoint scheduled report.

Contoh membuat random secret dengan OpenSSL:

```bash
openssl rand -hex 32
```

Di PowerShell tanpa OpenSSL:

```powershell
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
[Convert]::ToHexString($bytes).ToLower()
```

Jalankan dua kali dan gunakan nilai berbeda.

## 5. Konfigurasi lokal

Salin `.env.example` menjadi `.env.local`:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
LINE_CHANNEL_SECRET=isi-channel-secret
LINE_CHANNEL_ACCESS_TOKEN=isi-channel-access-token
APP_HASH_SECRET=secret-random-pertama
NEXT_PUBLIC_APP_URL=http://localhost:3000
CRON_SECRET=secret-random-kedua
```

Jalankan:

```bash
npm run dev
```

Tanpa `DATABASE_URL`, dashboard hanya menampilkan data demo. Database dan LINE credential harus terisi untuk menguji counting sungguhan.

## 6. Kenapa webhook tidak bisa hanya localhost

LINE harus mengirim event ke URL HTTPS yang dapat dijangkau internet. `localhost` hanya dapat dibuka dari komputer sendiri.

Ada dua pilihan:

### Pilihan paling sederhana: Vercel

Deploy lebih dahulu ke Vercel, lalu gunakan URL Vercel sebagai webhook. Ini pilihan yang disarankan untuk tes pribadi karena arsitekturnya memang serverless dan tidak perlu menjaga tunnel lokal tetap hidup.

### Pilihan local webhook: tunnel HTTPS

Jalankan aplikasi lokal, lalu gunakan tunnel HTTPS seperti Cloudflare Tunnel atau ngrok. Webhook LINE diarahkan ke:

```text
https://URL-TUNNEL/api/line/webhook
```

Jika tunnel berhenti atau URL berubah, LINE tidak dapat mengirim event sampai Webhook URL diperbarui.

## 7. GitHub bersifat opsional

Sebelum upload, pastikan `.env.local` tidak ikut. Project sudah memiliki `.gitignore`, tetapi tetap periksa daftar file saat membuat commit.

Contoh:

```bash
git init
git add .
git status
git commit -m "Initial Chatpol PP"
git branch -M main
git remote add origin URL-REPOSITORY-ANDA
git push -u origin main
```

Repository private disarankan. Jangan commit `.env.local`.

Bagian ini dapat dilewati bila Anda memakai Vercel CLI langsung. Jangan commit `.env.local` jika source tetap diunggah ke GitHub.

## 8. Deploy langsung dengan Vercel CLI

1. Install dan login ke Vercel CLI:

```bash
npm install -g vercel
vercel login
```

2. Dari root project, jalankan `vercel` sekali untuk menghubungkan folder dengan project Vercel. Saat ditanya framework/build settings, deteksi Next.js bawaan sudah sesuai dan tidak perlu custom build command.
3. Tambahkan seluruh environment variable berikut melalui **Vercel Dashboard → Project → Settings → Environment Variables** untuk Production. Tambahkan ke Preview/Development juga bila memang digunakan:

| Variable | Isi |
|---|---|
| `DATABASE_URL` | Connection string Neon |
| `LINE_CHANNEL_SECRET` | Channel secret LINE |
| `LINE_CHANNEL_ACCESS_TOKEN` | Channel access token LINE |
| `APP_HASH_SECRET` | Secret random pertama |
| `NEXT_PUBLIC_APP_URL` | URL production Vercel |
| `CRON_SECRET` | Secret random kedua |

4. Deploy production dari root project:

```bash
vercel --prod
```

5. Setelah mendapat domain final, perbarui `NEXT_PUBLIC_APP_URL` bila sebelumnya masih placeholder, kemudian jalankan `vercel --prod` lagi.

Project menggunakan `next build` langsung. Vite, Vinext, Cloudflare Worker, dan `.openai/hosting.json` bukan requirement deployment dan tidak ada dalam source standalone ini.
`.vercelignore` juga mencegah cache lokal, build output, dan `.env.local` ikut terunggah oleh Vercel CLI.

Jangan mengganti `APP_HASH_SECRET` setelah bot mulai dipakai. Menggantinya membuat hash user/group baru sehingga data lama tidak lagi terhubung dengan event baru.

## 9. Sambungkan webhook LINE

Di LINE Developers Console, isi Webhook URL:

```text
https://DOMAIN-VERCEL-ANDA/api/line/webhook
```

Kemudian:

1. Klik **Verify** sampai berhasil.
2. Aktifkan **Use webhook**.
3. Aktifkan **Webhook redelivery**.
4. Pastikan auto-response bawaan tidak mengambil alih command.

Endpoint webhook tidak memakai dashboard auth karena autentikasinya menggunakan signature resmi LINE. Dashboard sekarang public: siapa pun yang mengetahui URL dapat melihat statistiknya. Endpoint cron tetap dilindungi `CRON_SECRET`.

## 10. Tes pribadi sebelum surprise

Chat one-on-one dengan Official Account:

1. Kirim teks biasa.
2. Kirim sticker atau gambar.
3. Kirim `!rank` atau `!bubble`.
4. Kirim `!saya`.
5. Kirim `!privacy`.
6. Unsend salah satu bubble, lalu cek hitungan.
7. Buka dashboard Vercel. Dashboard harus langsung tampil tanpa login.

One-on-one berbeda dengan group berdua + bot. Tes pribadi membuktikan signature, database, command, dan counting. Untuk membuktikan event keanggotaan/registry grup, gunakan grup uji sementara berisi akun Anda, satu akun kedua bila ada, dan bot.

## 11. Tes grup kecil

Sebelum grup utama, buat grup tes:

1. Undang bot.
2. Kirim `!chatpol` untuk refresh registry dan melihat status observasi.
3. Pastikan periode pertama diberi label **Periode observasi — penindakan belum berlaku** jika bot masuk di tengah minggu.
4. Kirim bubble dari tiap anggota, lalu cek `!chatpol`, `!saya`, dan `!rank`.
5. Jika memungkinkan, masukkan anggota baru di tengah minggu dan pastikan ia berstatus exempt sampai Senin berikutnya.
6. Keluarkan anggota tes dan pastikan event `memberLeft` menonaktifkan membership berikutnya.

Bot tidak menerima histori chat sebelum ia bergabung.

## 12. Scheduled weekly report

`vercel.json` memanggil:

```text
GET /api/cron/weekly-report
```

dengan jadwal:

```text
0 17 * * *
```

Vercel Cron menggunakan UTC. `17:00 UTC` sama dengan `00:00 WIB` hari berikutnya. Endpoint dijalankan harian agar invocation yang terlambat masih dapat catch-up, tetapi unique database key memastikan periode yang sama tidak dikirim dua kali.

Pada Vercel Hobby, cron dapat dijalankan kapan saja dalam jam 00:00–00:59 WIB. Periode yang dinilai tetap tepat karena aplikasi menghitung boundary kalender sendiri.

Untuk mengetes proteksi endpoint secara manual:

```bash
curl -i https://DOMAIN-VERCEL-ANDA/api/cron/weekly-report
```

Harus menghasilkan `401` tanpa secret.

Pemanggilan resmi/manual dengan secret:

```bash
curl -i -H "Authorization: Bearer NILAI_CRON_SECRET" \
  https://DOMAIN-VERCEL-ANDA/api/cron/weekly-report
```

Perhatian: request berotorisasi dapat benar-benar mengirim report periode sebelumnya ke grup eligible. Gunakan hanya pada grup tes.

## 13. Member registry dan anggota nol bubble

Saat bot masuk, Chatpol mencoba endpoint resmi daftar seluruh anggota. Bila tersedia, semua anggota—including yang mengirim nol bubble—dapat masuk perhitungan.

Pada akun yang tidak mendapat akses endpoint tersebut, LINE mengembalikan `403`. Chatpol kemudian menggunakan:

- `memberJoined`;
- `memberLeft`;
- message webhook;
- jumlah anggota resmi untuk mendeteksi ketidaklengkapan registry.

Dalam fallback ini, anggota yang sama sekali tidak pernah terlihat oleh bot tidak ditebak. `!chatpol` dan dashboard menampilkan peringatan **Registry LINE terbatas**. Ini limitation API, bukan kegagalan counting.

## 14. Aturan periode dan eligibility

- Timezone selalu `Asia/Jakarta`, tidak mengikuti timezone mesin/Vercel.
- Minggu: Senin 00:00:00 sampai Minggu 23:59:59.999 WIB.
- Event Senin tepat 00:00 masuk periode baru.
- Bot masuk di tengah minggu: minggu tersebut observasi tanpa pelanggar.
- User join di tengah minggu: statistik langsung berjalan, enforcement mulai Senin berikutnya.
- Selama minggu berjalan, `<10` disebut **Belum Memenuhi**.
- Istilah **Pelanggar** hanya muncul pada final weekly report.

## 15. Command

| Command | Fungsi |
|---|---|
| `!chatpol` | Compliance overview minggu berjalan |
| `!saya` | Progress pengirim menuju minimum 10 |
| `!rank` | Leaderboard minggu kalender berjalan |
| `!bubble` | Alias kompatibilitas untuk `!rank` |
| `!privacy` | Data yang disimpan dan tidak disimpan |

Command berupa pesan teks sehingga command itu sendiri ikut dihitung sebagai satu bubble, konsisten dengan counter sebelumnya.

## 16. Validasi source

Sebelum deploy:

```bash
npm run lint
npx tsc --noEmit --incremental false
npm test
npm run vercel-build
```

`npm test` menjalankan test boundary WIB, observation/eligibility, threshold 0/9/10, idempotency contract, serta privacy/schema contract. `npm run vercel-build` menjadi production build gate terpisah.

## 17. Troubleshooting

### LINE Verify gagal

- Pastikan deployment berhasil dan URL memakai HTTPS.
- Pastikan path tepat `/api/line/webhook`.
- Pastikan `LINE_CHANNEL_SECRET` berasal dari channel yang sama.
- Periksa Vercel Function Logs tanpa menyalin webhook body ke tempat publik.

### Pesan tidak terhitung

- Pastikan **Use webhook** aktif.
- Periksa migration 001/002/003 sudah dijalankan sesuai kondisi database.
- Periksa `DATABASE_URL` Production/Preview.
- Jangan mengganti `APP_HASH_SECRET` setelah data mulai masuk.

### Nama masih “Peserta abcd”

Pengambilan display name bersifat best effort agar kegagalan LINE profile API tidak membatalkan counting. Kirim bubble berikutnya atau `!chatpol` untuk mencoba enrichment/refresh lagi.

### Anggota nol bubble tidak terlihat

Kirim `!chatpol` untuk refresh registry. Jika muncul peringatan registry terbatas, akun LINE tidak memberikan daftar member lengkap; lihat bagian limitation registry.

### Weekly report tidak datang tepat 00:00

Pada Vercel Hobby keterlambatan sampai akhir jam pertama merupakan keterbatasan scheduler. Pastikan cron terdaftar di halaman Vercel, `CRON_SECRET` tersedia, grup aktif, dan periode observasi pertama sudah selesai.

### Dashboard down atau lambat

Webhook dan dashboard adalah route berbeda, tetapi keduanya menggunakan deployment yang sama. Jika hanya render dashboard lambat sementara webhook tetap berhasil, bubble tetap tersimpan. Label waktu data terakhir membantu melihat freshness. Jika seluruh deployment atau Neon tidak tersedia, LINE redelivery menangani kegagalan webhook sementara; pastikan Webhook redelivery diaktifkan.

### Build mencari `.openai/hosting.json`

Source standalone final seharusnya tidak memiliki `vite.config.ts`, Vinext, atau import `.openai/hosting.json`. Jika error lama masih muncul, pastikan Anda memakai paket source terbaru, hapus folder `.next`, jalankan `npm install`, lalu ulangi `npm run vercel-build`.

### Build mencari `vite` dari `build/sites-vite-plugin.ts`

Ini menandakan file Work lama masih tertinggal di folder lokal. Paket final tidak mempunyai file tersebut dan tidak menyembunyikannya lewat `tsconfig`. Solusi paling aman adalah ekstrak paket final ke folder kosong, salin hanya `.env.local` bila diperlukan, jalankan `npm install`, lalu `npm run vercel-build`.

## 18. Checklist sebelum masuk grup utama

- [ ] Migration database berhasil.
- [ ] Semua environment variable terisi.
- [ ] LINE webhook Verify sukses.
- [ ] Use webhook dan Webhook redelivery aktif.
- [ ] Tes teks, sticker/gambar, command, dan unsend berhasil.
- [ ] Dashboard dapat dibuka langsung tanpa login dan Anda memahami URL tersebut public.
- [ ] Endpoint cron tanpa secret menghasilkan 401.
- [ ] Grup uji menampilkan status observasi dan registry dengan benar.
- [ ] Limitation registry akun LINE sudah dipahami.
- [ ] Baru setelah itu undang bot ke grup utama.
