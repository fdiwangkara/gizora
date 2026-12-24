# GIZORA — Sistem Produksi & Distribusi Makan Sekolah

Aplikasi web manajemen operasional program Makan Bergizi Gratis (MBG) sekolah menggunakan **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, dan **PostgreSQL**.

## Fitur Utama & Peran

1. **Admin Pusat (`admin_pusat`)**
   - Ringkasan nasional SPPG, sekolah, porsi terkirim vs diterima, stok kritis, temuan QC, dan keluhan eskalasi.
   - Manajemen Data Master (`dapur`, `sekolah`, `pemasok`, `bahan_makanan`) dan Manajemen Akun Pengguna.
   - Persetujuan pengadaan (PO di atas Rp 5.000.000), evaluasi kinerja SPPG, eskalasi keluhan, serta laporan periodik + ekspor CSV.
2. **Admin SPPG (`admin_sppg`)**
   - Cakupan per dapur (`dapur_id`): peringatan stok rendah & batch mendekati kedaluwarsa (FEFO).
   - Menu & Resep (unik `menu_id` + `bahan_id`), Gudang & Batch, Pengadaan (blokir pemasok `Nonaktif`), Penerimaan & QC Bahan Baku, Produksi (validasi `kapasitas_porsi_harian` & pemotongan stok FEFO), QC Makanan Matang (blokir distribusi jika `Ditolak`), Distribusi, dan tanggapan Keluhan.
3. **Admin Sekolah (`admin_sekolah`)**
   - Cakupan per sekolah (`sekolah_id`): pantauan pengiriman masuk, Konfirmasi Penerimaan (`waktu_tiba` & `jumlah_porsi_diterima`), pengajuan Keluhan, dan Riwayat penerimaan.

---

## Menjalankan Secara Lokal

### 1. Konfigurasi Database PostgreSQL
Pastikan PostgreSQL berjalan (misalnya di `localhost:5432`) dan buat file `.env.local`:

```env
DATABASE_URL="postgresql://postgres:admin@localhost:5432/gizora"
SESSION_SECRET="gizora-local-dev-secret-2026"
```

> Catatan: Saat aplikasi dijalankan dan permintaan pertama masuk ke `/api/auth/login` atau `/api/gizora`, `ensureDbReady()` di `src/lib/db-init.ts` otomatis membuat database `gizora` (jika belum ada), seluruh 16 tabel, dan data seed awal apabila tabel `users` masih kosong.

### 2. Jalankan Server Pengembangan

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` (pengguna yang belum login otomatis diarahkan ke `/login`).

---

## Akun Uji Coba (PostgreSQL Seed)

Semua akun bawaan hasil seed menggunakan kata sandi yang sama:

- **Kata Sandi Default:** `gizora123`

| Peran | Nama | Email | Cakupan Unit |
| :--- | :--- | :--- | :--- |
| `admin_pusat` | Ratna Kusumawati | `ratna.pusat@gizora.id` | Nasional (Seluruh SPPG & Sekolah) |
| `admin_sppg` | Ahmad Fauzi | `ahmad.tebet@gizora.id` | SPPG Tebet Timur (`SPPG-JKT-01`) |
| `admin_sppg` | Nadia Rahmawati | `nadia.coblong@gizora.id` | SPPG Coblong (`SPPG-BDG-01`) |
| `admin_sekolah` | Dedi Setiawan | `dedi@sdntebet01.sch.id` | SDN Tebet Timur 01 (`SD`) |
| `admin_sekolah` | Rina Oktaviani | `rina@smpn15jkt.sch.id` | SMPN 15 Jakarta (`SMP`) |
