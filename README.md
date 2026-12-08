# LumbungTani Kabupaten Brebes

Platform koordinasi jadwal tanam, prakiraan pasokan panen 12 minggu, peringatan dini surplus hortikultura, dan reservasi gudang pendingin (*Cold Storage / CAS / Dryer*) terverifikasi Dinas Pertanian Kabupaten Brebes.

Dibangun dengan **React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + Supabase** (PostgreSQL, Auth, Row Level Security, Storage, dan Realtime).

---

## Fitur Utama

- **Prakiraan Pasokan 12 Minggu**: Visualisasi pasokan vs. kapasitas gudang pendingin per komoditas (*Bawang Merah, Cabai Rawit, Kentang Granola*) dan per kecamatan di Kabupaten Brebes.
- **Pendaftaran & Verifikasi Petani Asli**: Pendaftaran petani menggunakan email aktif, nomor identitas (NIK KTP / Kartu Tani / ID Simluhtan), dan unggahan foto dokumen ke bucket privat. Akun tidak langsung aktif hingga email terkonfirmasi dan disetujui oleh **Admin Dinas Pertanian**.
- **Reservasi Gudang Pendingin (Atomik)**: Petani terverifikasi dapat memesan slot ruang simpan dengan perhitungan subsidi APBD otomatis yang divalidasi di sisi server (*PostgreSQL trigger & RPC*).
- **Portal Internal Terbatas**: Akses khusus **Admin Dinas Pertanian** (verifikasi petani, verifikasi gudang, matriks risiko wilayah, ekspor CSV aman) dan **Pengelola Gudang** (persetujuan booking, telemetri suhu/RH, okupansi) melalui jalur login internal dengan otorisasi berbasis RLS.

---

## Menjalankan Secara Lokal

### 1. Instal Dependensi
```bash
npm install
```

### 2. Siapkan Database Supabase
1. Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka **SQL Editor** lalu jalankan [`supabase/schema.sql`](supabase/schema.sql) untuk membuat seluruh tabel, constraint, trigger integritas, fungsi RPC atomik, kebijakan Row Level Security (RLS), bucket Storage privat `farmer-ids`, dan publikasi Realtime.
3. *(Opsional)* Jalankan [`supabase/seed.sql`](supabase/seed.sql) untuk mengisi data pilot awal Kabupaten Brebes.
4. Pastikan **Confirm email** aktif di **Authentication → Sign In / Providers → Email** agar pendaftar petani wajib mengonfirmasi email.

### 3. Konfigurasi Environment Variables
Salin `.env.example` menjadi `.env.local` dan masukkan kredensial dari **Supabase Dashboard → Connect** (atau **Project Settings → API**):

```bash
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-supabase-publishable-or-anon-key"
```
*(Variabel `VITE_SUPABASE_ANON_KEY` juga didukung secara otomatis.)*

### 4. Memberi Akses Admin / Pengelola Gudang
Setelah mendaftarkan akun email di aplikasi, jalankan snippet SQL di bagian bawah [`supabase/schema.sql`](supabase/schema.sql) pada **SQL Editor** untuk menetapkan peran `admin` atau `warehouse_manager`.

### 5. Jalankan Aplikasi
```bash
npm run dev
```

Aplikasi akan berjalan di `http://localhost:3000`.

---

## Skrip Tersedia

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan Vite di port `3000` |
| `npm run lint` | Pemeriksaan tipe TypeScript (`tsc --noEmit`) |
| `npm run build` | Membangun bundle produksi ke folder `dist/` |
| `npm run preview` | Pratinjau hasil build produksi secara lokal |

---

## Keamanan

Seluruh aturan keamanan (RLS default-deny, isolasi PII, verifikasi petani, integritas biaya booking di sisi server, sanitasi ekspor CSV, dan perlindungan brute-force) terdokumentasi di [`security_spec.md`](security_spec.md).
