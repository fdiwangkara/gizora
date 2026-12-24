# PostgreSQL Schema & Views — GIZORA

Dokumentasi perintah SQL PostgreSQL untuk membuat seluruh **16 tabel** dan **5 view** pada database `gizora` (sesuai struktur aktif di pgAdmin 4 dan aplikasi).

## 1. Pembuatan Database

Jalankan perintah ini di pgAdmin 4 (Query Tool pada database `postgres`) apabila database `gizora` belum dibuat:

```sql
CREATE DATABASE gizora;
```

Setelah itu, buka Query Tool pada database `gizora` untuk menjalankan perintah DDL tabel dan view di bawah ini.

---

## 2. DDL Pembuatan Tabel (16 Tabel)

Urutan `CREATE TABLE` disusun mengikuti ketergantungan *Foreign Key*:

1. `dapur`
2. `sekolah`
3. `users`
4. `pemasok`
5. `bahan_makanan`
6. `menu`
7. `resep`
8. `persediaan`
9. `pengadaan`
10. `detail_pengadaan`
11. `penerimaan_bahan`
12. `batch_persediaan`
13. `produksi`
14. `pemeriksaan_kualitas`
15. `distribusi`
16. `keluhan`

```sql
CREATE TABLE IF NOT EXISTS dapur (
  id TEXT PRIMARY KEY,
  kode TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  wilayah TEXT NOT NULL,
  alamat TEXT NOT NULL DEFAULT '',
  penanggung_jawab TEXT NOT NULL,
  kapasitas_porsi_harian INTEGER NOT NULL CHECK (kapasitas_porsi_harian > 0),
  status TEXT NOT NULL CHECK (status IN ('Aktif', 'Nonaktif'))
);

CREATE TABLE IF NOT EXISTS sekolah (
  id TEXT PRIMARY KEY,
  npsn TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  jenjang TEXT NOT NULL CHECK (jenjang IN ('SD', 'SMP', 'SMA')),
  alamat TEXT NOT NULL DEFAULT '',
  jumlah_siswa INTEGER NOT NULL CHECK (jumlah_siswa > 0),
  dapur_id TEXT NOT NULL REFERENCES dapur(id),
  status TEXT NOT NULL CHECK (status IN ('Aktif', 'Nonaktif'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin_pusat', 'admin_sppg', 'admin_sekolah')),
  dapur_id TEXT REFERENCES dapur(id) ON DELETE SET NULL,
  sekolah_id TEXT REFERENCES sekolah(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('Aktif', 'Nonaktif'))
);

CREATE TABLE IF NOT EXISTS pemasok (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  kategori TEXT NOT NULL,
  kontak TEXT NOT NULL,
  alamat TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('Aktif', 'Nonaktif'))
);

CREATE TABLE IF NOT EXISTS bahan_makanan (
  id TEXT PRIMARY KEY,
  kode TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  satuan TEXT NOT NULL,
  kategori TEXT NOT NULL CHECK (kategori IN ('Pokok', 'Protein', 'Sayur & Buah', 'Pelengkap')),
  stok_minimum_default DOUBLE PRECISION NOT NULL,
  harga_referensi INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS menu (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  kategori_usia TEXT NOT NULL CHECK (kategori_usia IN ('SD', 'SMP', 'SMA')),
  kalori_kkal INTEGER NOT NULL,
  protein_g INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Aktif', 'Arsip'))
);

CREATE TABLE IF NOT EXISTS resep (
  id TEXT PRIMARY KEY,
  menu_id TEXT NOT NULL REFERENCES menu(id) ON DELETE CASCADE,
  bahan_id TEXT NOT NULL REFERENCES bahan_makanan(id),
  jumlah_per_porsi DOUBLE PRECISION NOT NULL CHECK (jumlah_per_porsi > 0),
  UNIQUE (menu_id, bahan_id)
);

CREATE TABLE IF NOT EXISTS persediaan (
  id TEXT PRIMARY KEY,
  dapur_id TEXT NOT NULL REFERENCES dapur(id),
  bahan_id TEXT NOT NULL REFERENCES bahan_makanan(id),
  stok_tersedia DOUBLE PRECISION NOT NULL CHECK (stok_tersedia >= 0),
  stok_minimum DOUBLE PRECISION NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (dapur_id, bahan_id)
);

CREATE TABLE IF NOT EXISTS pengadaan (
  id TEXT PRIMARY KEY,
  nomor_po TEXT NOT NULL UNIQUE,
  dapur_id TEXT NOT NULL REFERENCES dapur(id),
  pemasok_id TEXT NOT NULL REFERENCES pemasok(id),
  tanggal_pengadaan TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Menunggu Persetujuan', 'Dipesan', 'Sebagian Diterima', 'Selesai', 'Ditolak', 'Dibatalkan')),
  total_biaya INTEGER NOT NULL,
  catatan_pengajuan TEXT NOT NULL DEFAULT '',
  catatan_persetujuan TEXT,
  disetujui_oleh TEXT REFERENCES users(id),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS detail_pengadaan (
  id TEXT PRIMARY KEY,
  pengadaan_id TEXT NOT NULL REFERENCES pengadaan(id) ON DELETE CASCADE,
  bahan_id TEXT NOT NULL REFERENCES bahan_makanan(id),
  jumlah_diminta DOUBLE PRECISION NOT NULL,
  jumlah_diterima DOUBLE PRECISION NOT NULL DEFAULT 0,
  harga_satuan INTEGER NOT NULL,
  subtotal INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS penerimaan_bahan (
  id TEXT PRIMARY KEY,
  pengadaan_id TEXT NOT NULL REFERENCES pengadaan(id),
  dapur_id TEXT NOT NULL REFERENCES dapur(id),
  tanggal_terima TEXT NOT NULL,
  nomor_surat_jalan TEXT NOT NULL,
  diterima_oleh TEXT NOT NULL,
  catatan TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS batch_persediaan (
  id TEXT PRIMARY KEY,
  penerimaan_id TEXT REFERENCES penerimaan_bahan(id) ON DELETE SET NULL,
  detail_pengadaan_id TEXT REFERENCES detail_pengadaan(id) ON DELETE SET NULL,
  dapur_id TEXT NOT NULL REFERENCES dapur(id),
  bahan_id TEXT NOT NULL REFERENCES bahan_makanan(id),
  kode_batch TEXT NOT NULL,
  jumlah_diterima DOUBLE PRECISION NOT NULL DEFAULT 0,
  jumlah_ditolak DOUBLE PRECISION NOT NULL DEFAULT 0,
  jumlah_sisa DOUBLE PRECISION NOT NULL CHECK (jumlah_sisa >= 0),
  tanggal_masuk TEXT NOT NULL,
  tanggal_kedaluwarsa TEXT NOT NULL,
  catatan TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS produksi (
  id TEXT PRIMARY KEY,
  kode_produksi TEXT NOT NULL UNIQUE,
  dapur_id TEXT NOT NULL REFERENCES dapur(id),
  menu_id TEXT NOT NULL REFERENCES menu(id),
  tanggal_produksi TEXT NOT NULL,
  jumlah_porsi INTEGER NOT NULL CHECK (jumlah_porsi > 0),
  status TEXT NOT NULL CHECK (status IN ('Dijadwalkan', 'Diproses', 'Selesai')),
  catatan TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS pemeriksaan_kualitas (
  id TEXT PRIMARY KEY,
  dapur_id TEXT NOT NULL REFERENCES dapur(id),
  jenis TEXT NOT NULL CHECK (jenis IN ('Bahan Baku', 'Makanan Matang')),
  batch_id TEXT REFERENCES batch_persediaan(id),
  produksi_id TEXT REFERENCES produksi(id),
  suhu_makanan DOUBLE PRECISION,
  hasil TEXT NOT NULL CHECK (hasil IN ('Lolos', 'Lolos Sebagian', 'Ditolak')),
  catatan TEXT NOT NULL DEFAULT '',
  pemeriksa TEXT NOT NULL,
  tanggal_periksa TEXT NOT NULL,
  CHECK (
    (jenis = 'Bahan Baku' AND batch_id IS NOT NULL AND produksi_id IS NULL)
    OR
    (jenis = 'Makanan Matang' AND produksi_id IS NOT NULL AND batch_id IS NULL AND suhu_makanan IS NOT NULL AND hasil IN ('Lolos', 'Ditolak'))
  )
);

CREATE TABLE IF NOT EXISTS distribusi (
  id TEXT PRIMARY KEY,
  kode_distribusi TEXT NOT NULL UNIQUE,
  dapur_id TEXT NOT NULL REFERENCES dapur(id),
  produksi_id TEXT NOT NULL REFERENCES produksi(id),
  sekolah_id TEXT NOT NULL REFERENCES sekolah(id),
  tanggal_kirim TEXT NOT NULL,
  waktu_kirim TEXT NOT NULL,
  waktu_tiba TEXT,
  jumlah_porsi_dikirim INTEGER NOT NULL CHECK (jumlah_porsi_dikirim > 0),
  jumlah_porsi_diterima INTEGER,
  status TEXT NOT NULL CHECK (status IN ('Dikirim', 'Diterima')),
  penerima_sekolah TEXT,
  catatan TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS keluhan (
  id TEXT PRIMARY KEY,
  kode_keluhan TEXT NOT NULL UNIQUE,
  sekolah_id TEXT NOT NULL REFERENCES sekolah(id),
  dapur_id TEXT NOT NULL REFERENCES dapur(id),
  distribusi_id TEXT REFERENCES distribusi(id),
  kategori TEXT NOT NULL CHECK (kategori IN ('Kualitas Makanan', 'Keterlambatan', 'Porsi Kurang', 'Kebersihan', 'Lainnya')),
  judul TEXT NOT NULL,
  deskripsi TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Menunggu', 'Diproses', 'Selesai')),
  balasan_dapur TEXT,
  catatan_eskalasi_pusat TEXT,
  dieskalasi BOOLEAN NOT NULL DEFAULT FALSE,
  tanggal_lapor TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

---

## 3. DDL Pembuatan View (5 View)

View berikut tersedia di pgAdmin 4 (`Schemas -> public -> Views`) untuk kebutuhan pelaporan dan pemantauan operasional:

- `v_stok_kritis_sppg`: Memantau stok bahan per dapur beserta status kecukupan (`Kritis`, `Menipis`, `Aman`).
- `v_batch_fefo_aktif`: Menampilkan batch persediaan yang masih memiliki sisa stok berurut berdasarkan tanggal kedaluwarsa terdekat (*FEFO*).
- `v_ringkasan_pengadaan`: Ringkasan PO pengadaan lengkap dengan nama dapur, pemasok, jumlah item, dan pembuat PO.
- `v_produksi_qc_siap_kirim`: Daftar batch produksi beserta hasil QC makanan matang, total porsi terkirim, dan sisa porsi siap kirim.
- `v_distribusi_sekolah`: Laporan pengiriman makanan dari dapur SPPG ke sekolah tujuan beserta status dan nama penerima.

```sql
CREATE OR REPLACE VIEW v_stok_kritis_sppg AS
SELECT
  d.kode AS kode_dapur,
  d.nama AS nama_dapur,
  b.kode AS kode_bahan,
  b.nama AS nama_bahan,
  b.kategori,
  b.satuan,
  p.stok_tersedia,
  p.stok_minimum,
  CASE
    WHEN p.stok_tersedia <= p.stok_minimum THEN 'Kritis'
    ELSE 'Aman'
  END AS kondisi_stok,
  p.updated_at
FROM persediaan p
JOIN dapur d ON d.id = p.dapur_id
JOIN bahan_makanan b ON b.id = p.bahan_id;

CREATE OR REPLACE VIEW v_batch_fefo_aktif AS
SELECT
  bt.id AS batch_id,
  bt.kode_batch,
  d.kode AS kode_dapur,
  d.nama AS nama_dapur,
  b.nama AS nama_bahan,
  b.satuan,
  pb.nomor_surat_jalan,
  bt.jumlah_diterima,
  bt.jumlah_ditolak,
  bt.jumlah_sisa,
  bt.tanggal_masuk,
  bt.tanggal_kedaluwarsa
FROM batch_persediaan bt
JOIN dapur d ON d.id = bt.dapur_id
JOIN bahan_makanan b ON b.id = bt.bahan_id
LEFT JOIN penerimaan_bahan pb ON pb.id = bt.penerimaan_id
WHERE bt.jumlah_sisa > 0
ORDER BY bt.tanggal_kedaluwarsa ASC;

CREATE OR REPLACE VIEW v_ringkasan_pengadaan AS
SELECT
  po.id AS pengadaan_id,
  po.nomor_po,
  po.tanggal_pengadaan,
  d.kode AS kode_dapur,
  d.nama AS nama_dapur,
  pm.nama AS nama_pemasok,
  po.status,
  po.total_biaya,
  COUNT(dp.id) AS jumlah_item,
  u_buat.nama AS dibuat_oleh,
  u_setuju.nama AS disetujui_oleh,
  po.catatan_persetujuan
FROM pengadaan po
JOIN dapur d ON d.id = po.dapur_id
JOIN pemasok pm ON pm.id = po.pemasok_id
JOIN users u_buat ON u_buat.id = po.created_by
LEFT JOIN users u_setuju ON u_setuju.id = po.disetujui_oleh
LEFT JOIN detail_pengadaan dp ON dp.pengadaan_id = po.id
GROUP BY
  po.id, po.nomor_po, po.tanggal_pengadaan, d.kode, d.nama,
  pm.nama, po.status, po.total_biaya, u_buat.nama, u_setuju.nama, po.catatan_persetujuan;

CREATE OR REPLACE VIEW v_produksi_qc_siap_kirim AS
SELECT
  pr.id AS produksi_id,
  pr.kode_produksi,
  pr.tanggal_produksi,
  d.kode AS kode_dapur,
  d.nama AS nama_dapur,
  m.nama AS nama_menu,
  m.kategori_usia,
  pr.jumlah_porsi,
  pr.status AS status_produksi,
  qc.suhu_makanan,
  qc.hasil AS hasil_qc,
  COALESCE(SUM(ds.jumlah_porsi_dikirim), 0) AS porsi_dikirim,
  pr.jumlah_porsi - COALESCE(SUM(ds.jumlah_porsi_dikirim), 0) AS sisa_porsi
FROM produksi pr
JOIN dapur d ON d.id = pr.dapur_id
JOIN menu m ON m.id = pr.menu_id
LEFT JOIN LATERAL (
  SELECT suhu_makanan, hasil
  FROM pemeriksaan_kualitas pk
  WHERE pk.produksi_id = pr.id AND pk.jenis = 'Makanan Matang'
  ORDER BY pk.tanggal_periksa DESC, pk.id DESC
  LIMIT 1
) qc ON TRUE
LEFT JOIN distribusi ds ON ds.produksi_id = pr.id
GROUP BY
  pr.id, pr.kode_produksi, pr.tanggal_produksi, d.kode, d.nama,
  m.nama, m.kategori_usia, pr.jumlah_porsi, pr.status, qc.suhu_makanan, qc.hasil;

CREATE OR REPLACE VIEW v_distribusi_sekolah AS
SELECT
  ds.id AS distribusi_id,
  ds.kode_distribusi,
  ds.tanggal_kirim,
  ds.waktu_kirim,
  ds.waktu_tiba,
  d.kode AS kode_dapur,
  d.nama AS nama_dapur,
  pr.kode_produksi,
  s.npsn,
  s.nama AS nama_sekolah,
  s.jenjang,
  ds.jumlah_porsi_dikirim,
  ds.jumlah_porsi_diterima,
  ds.status,
  ds.penerima_sekolah
FROM distribusi ds
JOIN dapur d ON d.id = ds.dapur_id
JOIN produksi pr ON pr.id = ds.produksi_id
JOIN sekolah s ON s.id = ds.sekolah_id;
```

---

## 4. Contoh Query Pengujian View di pgAdmin 4

```sql
SELECT * FROM v_stok_kritis_sppg;
SELECT * FROM v_batch_fefo_aktif;
SELECT * FROM v_ringkasan_pengadaan;
SELECT * FROM v_produksi_qc_siap_kirim;
SELECT * FROM v_distribusi_sekolah;
```
