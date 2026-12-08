# PRD — LumbungTani

*Sistem peringatan dini dan penyeimbang antara panen dan penyimpanan hortikultura Jawa Tengah*

Versi 0.1 (Draft) · 24 November 2026 · Konteks: hackathon bertema aplikasi yang berguna bagi berbagai golongan masyarakat Jawa Tengah

## 1. Ringkasan

LumbungTani adalah aplikasi web yang menghubungkan dua titik yang selama ini terputus: **prediksi panen di hulu** (lahan petani) dan **kapasitas penyimpanan di hilir** (gudang atau cold storage koperasi/BUMDes). Sistem menghitung perkiraan volume panen per minggu per wilayah dari data tanam, membandingkannya dengan kapasitas penyimpanan yang tersedia, lalu memberi peringatan dini sebelum terjadi kelebihan pasokan.

**Positioning:** bukan papan harga atau situs informasi, melainkan sistem peringatan dini dan penyeimbang antara panen dan penyimpanan yang memicu tindakan (peringatan surplus, saran geser tanam, booking slot gudang).

**Komoditas fokus:** bawang merah (Brebes), kentang (Dieng/Wonosobo), cabai (Magelang/Temanggung). **Pilot MVP:** satu komoditas di satu kabupaten (usulan: bawang merah Brebes, karena bukti masalahnya paling kuat), dengan arsitektur yang sudah mendukung banyak komoditas.

## 2. Latar Belakang dan Masalah

Temuan dari sumber publik (parafrase, lihat Lampiran A):

- **Harga anjlok saat panen serentak terdokumentasi.** Bawang merah Brebes pernah jatuh sampai level terendah sekitar Rp3 ribu/kg di tingkat petani saat panen raya di banyak daerah; kentang Dieng pernah turun dari kisaran Rp10 ribu ke Rp5 ribu/kg ketika masa panen di daerah lain berbarengan; cabai di Jawa Tengah dan Jawa Timur pernah jatuh serentak, bahkan sebagian petani tidak memanen seluruh hasilnya.
- **Pola tanam serentak dan ikut-ikutan** disebut sebagai pemicu over produksi, terutama pada cabai.
- **Fasilitas penyimpanan sudah ada tetapi belum optimal.** Cold storage/CAS dibangun di Brebes, namun petani dilaporkan enggan memakainya karena fasilitas dinilai belum lengkap dan biayanya tinggi. Pemerintah sendiri mengakui koperasi masih membutuhkan sarana seperti dryer dan cold storage.
- **Penyebab harga anjlok tidak tunggal:** impor (terutama kentang dan cabai), peran tengkulak, dan rantai pasok juga berpengaruh. LumbungTani menyasar sisi **koordinasi pasokan dan penyimpanan**, bukan seluruh penyebab.

**Hipotesis yang belum terbukti (H1):** informasi lokasi, kapasitas, dan biaya gudang/cold storage koperasi sulit diakses petani. Hipotesis ini harus divalidasi lewat wawancara (lihat bagian 14) dan **tidak boleh disajikan sebagai fakta** dalam pitch. Bukti ketersediaan cold storage untuk Dieng dan cabai juga belum ditemukan.

## 3. Tujuan, Non-Tujuan, dan Metrik

### Tujuan

1. Memberi petani dan koperasi gambaran **kapan dan seberapa besar** puncak panen di wilayahnya.
2. Menunjukkan **kesenjangan** antara volume panen dan kapasitas penyimpanan per minggu.
3. Memberi **peringatan dini** dan rekomendasi tindakan (tunda tanam, diversifikasi, pesan slot gudang).
4. Memberi **pandangan publik** tentang prakiraan pasokan agar konsumen, pedagang, UMKM, dan pemda ikut mendapat manfaat.

### Non-tujuan (MVP)

- Bukan marketplace jual beli dan tidak ada pembayaran.
- Tidak memakai machine learning; prediksi berbasis aturan dan tabel referensi yang dapat diubah.
- Tidak menampilkan harga pasar real-time sebagai fitur inti.
- Tidak ada integrasi API pihak ketiga (BPS, Kementan, dll.) pada MVP.
- Tidak ada aplikasi mobile native; cukup web responsif.

### Metrik keberhasilan (tingkat demo/pilot)

- Alur utama (input tanam → neraca panen vs kapasitas → peringatan → booking) dapat didemokan dari ujung ke ujung tanpa error.
- Petani dapat menginput satu data tanam dalam kurang dari 1 menit.
- Dasbor menampilkan status minggu ke depan (minimal 12 minggu) per komoditas dan kecamatan.
- Setelah pilot: jumlah petani/koperasi terdaftar, persentase data tanam yang terisi, dan selisih prediksi vs realisasi panen (diukur setelah ada data aktual).

## 4. Pengguna dan Peran

| Peran | Siapa | Kebutuhan utama |
| --- | --- | --- |
| **Petani / Penyuluh** | Petani, kelompok tani, penyuluh lapangan yang menginput atas nama petani | Input data tanam, melihat jendela panen dan peringatan wilayahnya, mencari dan memesan gudang |
| **Pengelola Gudang** | Pengurus koperasi/BUMDes pemilik cold storage atau gudang pengering | Mengelola profil dan kapasitas gudang, menyetujui atau menolak booking, melihat proyeksi kedatangan panen |
| **Admin / Dinas** | Dinas pertanian/ketahanan pangan, admin tim | Mengelola data master, melihat dasbor agregat wilayah, memverifikasi gudang |
| **Publik** (tanpa login) | Konsumen, pedagang, UMKM kuliner, peneliti | Melihat prakiraan pasokan per komoditas dan wilayah dalam bahasa awam |

## 5. Ruang Lingkup

### Dalam MVP

- Autentikasi dan peran (Petani/Penyuluh, Pengelola Gudang, Admin).
- CRUD data tanam, CRUD gudang, CRUD data master (komoditas, wilayah).
- Mesin prediksi panen berbasis aturan dan agregasi mingguan.
- Neraca panen vs kapasitas dengan status berwarna dan peringatan dini.
- Booking slot gudang dengan alur persetujuan sederhana.
- Halaman publik prakiraan pasokan.
- Pencarian/filter dan ekspor laporan (PDF/CSV).

### Di luar MVP (pengembangan lanjutan)

- Prediksi berbasis data historis/ML dan data cuaca.
- Notifikasi WhatsApp/SMS.
- Peta interaktif lahan dan gudang.
- Integrasi harga pasar dan data resmi.
- Pembayaran dan kontrak offtake.

## 6. Kebutuhan Fungsional

Prioritas: **P0** wajib untuk demo, **P1** sangat diinginkan, **P2** jika waktu ada.

### 6.1 Akun dan Peran

- **FR-01 (P0)** Registrasi dan login; pilihan peran saat daftar, dengan peran Admin dibuat manual/seeder.
- **FR-02 (P0)** Kontrol akses per peran pada seluruh halaman dan aksi (policy di Laravel).
- **FR-03 (P1)** Profil pengguna: nama, kontak, kabupaten/kecamatan, kelompok tani atau nama koperasi.

### 6.2 Data Tanam (hulu)

- **FR-04 (P0)** Petani/penyuluh menambah data tanam: komoditas, kecamatan, luas lahan (ha), tanggal tanam (atau rencana tanam).
- **FR-05 (P0)** Sistem otomatis menghitung jendela panen dan estimasi volume (bagian 7.1) saat data disimpan.
- **FR-06 (P0)** Daftar data tanam milik pengguna dengan pencarian dan filter (komoditas, status, rentang tanggal); ubah dan hapus.
- **FR-07 (P1)** Status siklus: Rencana → Ditanam → Dipanen / Dibatalkan; input realisasi tanggal dan volume panen untuk mengukur akurasi prediksi.
- **FR-08 (P1)** Penyuluh dapat menginput atas nama petani (impor massal CSV sebagai P2).

### 6.3 Gudang dan Penyimpanan (hilir)

- **FR-09 (P0)** Pengelola menambah dan mengubah gudang: nama, jenis (cold storage, gudang pengering, gudang biasa), kecamatan, kapasitas (ton), komoditas yang didukung, biaya (jika ada), kontak.
- **FR-10 (P0)** Pencarian gudang berdasarkan wilayah, komoditas, jenis, dan ketersediaan kapasitas.
- **FR-11 (P1)** Verifikasi gudang oleh Admin (lencana “terverifikasi”) agar data lebih tepercaya.
- **FR-12 (P1)** Pengelola dapat memperbarui kapasitas terpakai atau kapasitas tersedia per periode.

### 6.4 Neraca dan Peringatan Dini (inti)

- **FR-13 (P0)** Dasbor neraca mingguan: volume panen yang diproyeksikan vs kapasitas tersedia, per komoditas dan kecamatan/kabupaten, untuk 12 minggu ke depan.
- **FR-14 (P0)** Status berwarna per minggu (Aman, Waspada, Surplus) sesuai ambang yang dapat diatur (bagian 7.4).
- **FR-15 (P0)** Peringatan dini: daftar minggu bermasalah beserta penjelasan dan saran tindakan.
- **FR-16 (P1)** Rekomendasi kepadatan tanam: bila wilayah sudah padat untuk satu komoditas pada jendela tertentu, tampilkan saran menunda tanam atau mempertimbangkan komoditas lain (bagian 7.5).
- **FR-17 (P1)** Penghitungan ulang peringatan otomatis harian (scheduler) dan saat ada perubahan data tanam atau gudang.

### 6.5 Booking Slot Gudang

- **FR-18 (P0)** Petani/kelompok tani mengajukan booking: gudang, komoditas, volume (ton), tanggal mulai dan selesai.
- **FR-19 (P0)** Pengelola menyetujui atau menolak; sistem memeriksa kapasitas agar tidak melebihi yang tersedia.
- **FR-20 (P1)** Riwayat booking dan status untuk kedua pihak.

### 6.6 Tampilan Publik

- **FR-21 (P0)** Halaman publik tanpa login: prakiraan pasokan 4-12 minggu ke depan per komoditas dan kabupaten, dengan penjelasan bahasa awam (mis. “pasokan diperkirakan melimpah”, “pasokan diperkirakan menipis”).
- **FR-22 (P1)** Data publik hanya sampai tingkat kecamatan; lokasi lahan dan identitas petani tidak ditampilkan.

### 6.7 Laporan dan Admin

- **FR-23 (P1)** Ekspor laporan neraca mingguan dan daftar booking (PDF dan CSV), dapat dicetak.
- **FR-24 (P0)** Admin mengelola data master: komoditas (umur panen, sebaran waktu panen, hasil per ha), kecamatan/kabupaten, dan ambang status.
- **FR-25 (P1)** Dasbor agregat untuk dinas: total luas tanam, total proyeksi panen, kapasitas gudang terdaftar, jumlah peringatan aktif.

## 7. Logika Bisnis

Seluruh parameter berikut disimpan di tabel konfigurasi (bukan di-hardcode) dan **nilainya harus divalidasi** dengan penyuluh atau dinas sebelum dipakai di pitch.

### 7.1 Prediksi panen per data tanam

- Mulai panen = tanggal tanam + umur panen komoditas (hari).
- Selesai panen = mulai panen + sebaran panen komoditas (hari), karena panen tidak terjadi dalam satu hari.
- Estimasi volume (ton) = luas (ha) × hasil per hektare (ton/ha) komoditas, dengan faktor koreksi opsional (mis. musim hujan).
- Volume didistribusikan merata di sepanjang jendela panen, lalu dipetakan ke minggu kalender.

### 7.2 Agregasi mingguan

Untuk setiap kombinasi (kabupaten atau kecamatan, komoditas, minggu): jumlahkan estimasi volume dari semua data tanam aktif (status Rencana dan Ditanam) yang jendela panennya beririsan dengan minggu itu.

### 7.3 Kapasitas tersedia

Kapasitas tersedia per minggu = kapasitas gudang (ton) yang mendukung komoditas tersebut di wilayah terkait dikurangi booking yang disetujui pada minggu itu. Gudang yang belum diverifikasi tetap dihitung tetapi ditandai.

### 7.4 Status dan ambang

Rasio = volume panen proyeksi ÷ kapasitas tersedia. Usulan ambang awal (dapat diatur Admin):

- **Aman:** rasio di bawah 0,8.
- **Waspada:** rasio 0,8 sampai 1,0.
- **Surplus:** rasio di atas 1,0, atau tidak ada kapasitas terdaftar sama sekali di wilayah tersebut.

Catatan: tidak semua panen perlu disimpan di gudang (sebagian langsung dijual). Karena itu tersedia parameter **persentase panen yang perlu ditampung** per komoditas (nilai awal perlu ditentukan lewat validasi lapangan).

### 7.5 Rekomendasi kepadatan tanam

Saat petani mengisi rencana tanam, sistem menghitung proyeksi surplus untuk jendela panen yang akan terbentuk. Bila status akan menjadi Waspada atau Surplus, tampilkan pesan dan opsi: geser tanggal tanam ke jendela dengan rasio lebih rendah, atau lihat komoditas lain yang statusnya Aman di kecamatan itu. Tujuannya mencegah perilaku ikut-ikutan menanam komoditas yang sudah padat.

### 7.6 Booking

Booking baru berstatus Menunggu. Saat disetujui, volume mengurangi kapasitas tersedia pada rentang tanggalnya. Pembatalan atau penolakan mengembalikan kapasitas. Sistem menolak persetujuan bila kapasitas tidak cukup.

## 8. Model Data (Konseptual)

| Tabel | Kolom utama | Keterangan |
| --- | --- | --- |
| `users` | nama, email, kata sandi, peran, kontak, kecamatan\_id | Peran: petani, pengelola\_gudang, admin |
| `regencies`, `districts` | nama, kode | Kabupaten dan kecamatan Jawa Tengah |
| `commodities` | nama, umur\_panen\_hari, sebaran\_panen\_hari, hasil\_ton\_per\_ha, persen\_perlu\_simpan, daya\_simpan\_hari | Parameter prediksi, diedit Admin |
| `plantings` | user\_id, commodity\_id, district\_id, luas\_ha, tanggal\_tanam, panen\_mulai, panen\_selesai, estimasi\_ton, status, tanggal\_panen\_aktual, volume\_aktual\_ton | Data tanam dan hasil hitung |
| `storage_facilities` | user\_id, nama, jenis, district\_id, kapasitas\_ton, biaya\_per\_ton\_bulan, kontak, terverifikasi | Gudang dan cold storage |
| `facility_commodities` | facility\_id, commodity\_id | Komoditas yang didukung gudang |
| `bookings` | facility\_id, user\_id, commodity\_id, volume\_ton, tanggal\_mulai, tanggal\_selesai, status | Menunggu, Disetujui, Ditolak, Dibatalkan |
| `supply_balances` | district\_id, commodity\_id, minggu\_mulai, proyeksi\_ton, kapasitas\_tersedia\_ton, rasio, status | Hasil agregasi (cache) yang dihitung ulang berkala |
| `settings` | kunci, nilai | Ambang status dan parameter global |

Relasi: satu kecamatan memiliki banyak `plantings` dan `storage_facilities`; satu gudang memiliki banyak `bookings`; `supply_balances` diturunkan dari `plantings`, `storage_facilities`, dan `bookings`.

## 9. Arsitektur Teknis

| Lapisan | Teknologi | Peran |
| --- | --- | --- |
| Backend dan logika bisnis | Laravel | Routing, validasi, policy peran, mesin prediksi, scheduler, migrasi database |
| Frontend | Inertia.js + React + Tailwind CSS | Halaman SPA tanpa API terpisah; komponen UI responsif |
| Database | PostgreSQL di Supabase | Penyimpanan data relasional (dipakai sebagai PostgreSQL terkelola) |

**Keputusan dan catatan arsitektur**

- **Autentikasi lewat Laravel** (mis. starter kit Laravel dengan React/Inertia), bukan Supabase Auth, agar satu sumber kebenaran untuk peran dan policy.
- **Supabase hanya sebagai PostgreSQL terkelola** pada MVP. Fitur Supabase lain (Auth, Realtime, Storage, RLS) tidak dipakai; seluruh akses data lewat Laravel.
- **Koneksi:** Laravel memakai driver `pgsql` dengan connection string Supabase. Verifikasi saat setup mode pooler yang dipakai; pada transaction pooler, prepared statements dapat bermasalah, sehingga gunakan koneksi direct atau session pooler untuk migrasi dan aplikasi.
- **Migrasi dan seeder** dikelola Laravel agar skema dapat direproduksi oleh seluruh anggota tim.
- **Scheduler** Laravel menghitung ulang `supply_balances` setiap hari dan saat ada perubahan data penting; antrean (queue) opsional jika perhitungan berat.
- **Grafik** dengan pustaka React (mis. Recharts); **PDF** dengan paket Laravel (mis. DomPDF) dan **CSV** lewat respons stream.
- **Peta (P2):** Leaflet, jika waktu tersisa.
- **Hosting/deploy:** belum diputuskan (lihat bagian 15).

## 10. Halaman dan Alur

**Publik:** beranda dan prakiraan pasokan (`/`), detail per komoditas (`/komoditas/{slug}`), daftar gudang terverifikasi (`/gudang`).

**Petani/Penyuluh:** dasbor wilayah (`/dashboard`), data tanam (`/tanam`, `/tanam/baru`), cari gudang (`/gudang`), booking saya (`/booking`).

**Pengelola Gudang:** profil dan kapasitas gudang (`/gudang-saya`), permintaan booking masuk (`/booking-masuk`), proyeksi kedatangan panen.

**Admin:** data master (`/admin/komoditas`, `/admin/wilayah`), pengaturan ambang (`/admin/pengaturan`), verifikasi gudang (`/admin/gudang`), laporan (`/admin/laporan`).

**Alur utama (untuk demo):**

1. Petani menginput rencana tanam → sistem menampilkan jendela panen dan peringatan kepadatan.
2. Banyak data tanam masuk → dasbor menunjukkan minggu tertentu berstatus Surplus.
3. Petani mencari gudang yang punya kapasitas pada minggu itu → mengajukan booking.
4. Pengelola menyetujui → kapasitas berkurang, status minggu membaik.
5. Halaman publik menampilkan prakiraan pasokan yang diperbarui.

## 11. Kebutuhan Non-Fungsional

- **Mobile-first:** tata letak responsif karena pengguna lapangan kemungkinan memakai ponsel.
- **Bahasa awam:** istilah sederhana, hindari jargon teknis pada halaman petani dan publik.
- **Performa:** halaman dasbor memuat data agregasi dari tabel cache, bukan menghitung ulang saat dibuka.
- **Keamanan:** validasi input sisi server, policy per peran, proteksi CSRF, pembatasan laju pada login dan formulir, kata sandi di-hash.
- **Privasi:** halaman publik hanya menampilkan data agregat tingkat kecamatan; kontak pengguna hanya tampil kepada pihak yang berkepentingan (mis. pengelola pada booking).
- **Keterbacaan:** kontras warna cukup dan status tidak hanya dibedakan oleh warna (sertakan teks/ikon).

## 12. Data Demo dan Skenario

Untuk demo, gunakan **data dummy yang jelas diberi label ilustrasi**, bukan data resmi. Skenario yang disarankan:

- Satu kabupaten pilot, 5-8 kecamatan, satu komoditas (bawang merah), puluhan data tanam dengan tanggal yang sengaja menumpuk pada 2-3 minggu.
- 3-4 gudang dengan kapasitas dan biaya berbeda, sebagian terverifikasi.
- Satu minggu berstatus Surplus yang berubah menjadi Waspada/Aman setelah booking disetujui.

Jangan mengklaim angka dummy sebagai kondisi nyata dalam pitch.

## 13. Fase Pengerjaan

Tanpa tanggal karena durasi hackathon belum diketahui; sesuaikan dengan jadwal lomba.

1. **Fase 0, fondasi:** proyek Laravel + Inertia + React + Tailwind, koneksi Supabase, autentikasi dan peran, migrasi dan seeder master.
2. **Fase 1, hulu dan hilir:** CRUD data tanam dan gudang, mesin prediksi 7.1.
3. **Fase 2, inti:** agregasi mingguan, neraca, status dan peringatan, booking.
4. **Fase 3, nilai tambah:** halaman publik, rekomendasi kepadatan tanam, ekspor laporan, polesan UI.
5. **Fase 4, presentasi:** data demo, skenario, kerangka pitch, cadangan demo (rekaman layar).

Jika waktu mepet, korbankan P2 dan sebagian P1, jangan alur inti (FR-04, 05, 13, 14, 15, 18, 19, 21).

## 14. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Cold start data: siapa yang menginput data tanam? | Prediksi kosong atau tidak akurat | Peran penyuluh/kelompok tani sebagai penginput, impor CSV, rencana pilot satu kabupaten; jujur di pitch bahwa akurasi meningkat seiring data |
| Parameter prediksi (umur panen, hasil/ha) tidak akurat | Peringatan keliru | Tabel konfigurasi, validasi dengan penyuluh/dinas, tampilkan prediksi sebagai perkiraan dengan rentang |
| Klaim “informasi gudang tidak transparan” tidak terbukti | Kehilangan kredibilitas | Perlakukan sebagai hipotesis H1, validasi lewat wawancara, rumuskan ulang bila tidak terbukti |
| Cakupan terlalu besar | Demo tidak selesai | Pilot satu komoditas dan satu kabupaten, prioritas P0/P1/P2 |
| Perilaku ikut-ikutan akibat informasi publik | Panen serentak berpindah ke komoditas lain | Rekomendasi kepadatan tanam (7.5) dan data publik berupa prakiraan, bukan ajakan menanam |
| Aplikasi serupa sudah ada | Diferensiasi lemah | Riset singkat kompetitor; tegaskan nilai pada pencocokan panen-kapasitas dan tindakan |
| Kendala koneksi Laravel ke Supabase (pooler) | Error migrasi/kueri | Uji koneksi sejak Fase 0, siapkan koneksi direct sebagai cadangan |

## 15. Pertanyaan Terbuka dan Rencana Validasi

1. Berapa lama hackathon dan berapa anggota tim? (menentukan cakupan fase)
2. Apakah ada persyaratan teknis lomba (mis. wajib CRUD, search, laporan) yang harus dipenuhi secara eksplisit?
3. Komoditas dan kabupaten pilot final: bawang merah Brebes atau yang lain?
4. Nilai parameter komoditas (umur panen, sebaran panen, hasil/ha, persen panen yang perlu ditampung): sumber resmi atau wawancara penyuluh?
5. **Validasi H1:** wawancarai 3-5 petani/pengurus koperasi/penyuluh: bagaimana mereka mencari gudang sekarang, apakah mereka tahu kapasitas dan biaya, apa yang membuat mereka enggan memakai fasilitas yang ada?
6. Hosting untuk demo (lokal, VPS, atau layanan lain) dan batas paket gratis Supabase.
7. Apakah gudang pengering dan cold storage untuk Dieng dan cabai benar-benar ada di koperasi/BUMDes setempat?

## Lampiran A. Rujukan Masalah

- Detik Finance (2019), petani bawang merah mengeluh harga anjlok saat panen raya: finance.detik.com/foto-bisnis/d-4690335/panen-bawang-merah-petani-curhat-harga-anjlok
- Liputan6, PNS dan polisi di Brebes borong bawang merah saat harga jatuh: liputan6.com/bisnis/read/3213907/pns-dan-polisi-di-brebes-borong-bawang-merah
- Republika (2019), harga kentang Dieng anjlok: news.republika.co.id/berita/pp0s83459/harga-kentang-dieng-anjlok
- Republika (2019), harga cabai di petani kembali anjlok serentak di Jateng dan Jatim: ekonomi.republika.co.id/berita/pq5aoh370/harga-cabai-di-petani-kembali-anjlok
- Antara Jateng, petani Banyumas dan pola tanam serentak di Temanggung: jateng.antaranews.com/berita/451809/petani-banyumas-optimistis-kemarau-basah-tak-pengaruhi-hortikultura
- Detik Finance (2021), petani enggan menyimpan bawang di gudang pemerintah: finance.detik.com/berita-ekonomi-bisnis/d-5497231/petani-enggan-simpan-bawang-merah-di-gudang-pemerintah-kenapa
- Republika (2019), Kementan-Bulog membangun gudang penyimpanan bawang merah di Brebes: ekonomi.republika.co.id/berita/pp4owf370/kementanbulog-bangun-gudang-penyimpanan-bawang-merah
- Okezone (2026), koperasi didorong menyerap hasil panen dan membutuhkan dryer dan cold storage: economy.okezone.com/read/2026/11/21/320/3255393/kopdes-merah-putih-diminta-serap-hasil-panen-petani

Catatan: sebagian besar sumber berasal dari 2018-2021; kondisi terkini perlu dicek ulang sebelum dijadikan klaim di pitch.
