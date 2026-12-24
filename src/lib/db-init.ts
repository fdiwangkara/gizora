import { randomBytes, scryptSync } from "crypto";
import { Client } from "pg";
import { getPool, withTransaction } from "./db";
import { createSeedDatabase } from "./seed";

export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export const SCHEMA_SQL = `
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
`;

export const VIEWS_SQL = `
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
`;

let initPromise: Promise<void> | null = null;

export async function seedIfEmpty(): Promise<void> {
  const pool = getPool();
  const countRes = await pool.query<{ count: string }>("SELECT COUNT(*) AS count FROM users");
  if (Number(countRes.rows[0]?.count ?? 0) > 0) return;

  const seed = createSeedDatabase();
  const demoHash = hashPassword("gizora123");

  await withTransaction(async (client) => {
    for (const d of seed.dapur) {
      await client.query(
        `INSERT INTO dapur (id, kode, nama, wilayah, alamat, penanggung_jawab, kapasitas_porsi_harian, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING`,
        [d.id, d.kode, d.nama, d.wilayah, d.alamat, d.penanggung_jawab, d.kapasitas_porsi_harian, d.status]
      );
    }

    for (const s of seed.sekolah) {
      await client.query(
        `INSERT INTO sekolah (id, npsn, nama, jenjang, alamat, jumlah_siswa, dapur_id, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING`,
        [s.id, s.npsn, s.nama, s.jenjang, s.alamat, s.jumlah_siswa, s.dapur_id, s.status]
      );
    }

    for (const u of seed.users) {
      await client.query(
        `INSERT INTO users (id, nama, email, password_hash, role, dapur_id, sekolah_id, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING`,
        [u.id, u.nama, u.email, demoHash, u.role, u.dapur_id, u.sekolah_id, u.status]
      );
    }

    for (const p of seed.pemasok) {
      await client.query(
        `INSERT INTO pemasok (id, nama, kategori, kontak, alamat, status)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
        [p.id, p.nama, p.kategori, p.kontak, p.alamat, p.status]
      );
    }

    for (const b of seed.bahan_makanan) {
      await client.query(
        `INSERT INTO bahan_makanan (id, kode, nama, satuan, kategori, stok_minimum_default, harga_referensi)
         VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
        [b.id, b.kode, b.nama, b.satuan, b.kategori, b.stok_minimum_default, b.harga_referensi]
      );
    }

    for (const m of seed.menu) {
      await client.query(
        `INSERT INTO menu (id, nama, kategori_usia, kalori_kkal, protein_g, status)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
        [m.id, m.nama, m.kategori_usia, m.kalori_kkal, m.protein_g, m.status]
      );
    }

    for (const r of seed.resep) {
      await client.query(
        `INSERT INTO resep (id, menu_id, bahan_id, jumlah_per_porsi)
         VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
        [r.id, r.menu_id, r.bahan_id, r.jumlah_per_porsi]
      );
    }

    for (const s of seed.persediaan) {
      await client.query(
        `INSERT INTO persediaan (id, dapur_id, bahan_id, stok_tersedia, stok_minimum, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
        [s.id, s.dapur_id, s.bahan_id, s.stok_tersedia, s.stok_minimum, s.updated_at]
      );
    }

    for (const po of seed.pengadaan) {
      await client.query(
        `INSERT INTO pengadaan (id, nomor_po, dapur_id, pemasok_id, tanggal_pengadaan, status, total_biaya, catatan_pengajuan, catatan_persetujuan, disetujui_oleh, created_by, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING`,
        [po.id, po.nomor_po, po.dapur_id, po.pemasok_id, po.tanggal_pengadaan, po.status, po.total_biaya, po.catatan_pengajuan, po.catatan_persetujuan, po.disetujui_oleh, po.created_by, po.created_at]
      );
    }

    for (const dp of seed.detail_pengadaan) {
      await client.query(
        `INSERT INTO detail_pengadaan (id, pengadaan_id, bahan_id, jumlah_diminta, jumlah_diterima, harga_satuan, subtotal)
         VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
        [dp.id, dp.pengadaan_id, dp.bahan_id, dp.jumlah_diminta, dp.jumlah_diterima, dp.harga_satuan, dp.subtotal]
      );
    }

    for (const pn of seed.penerimaan_bahan) {
      await client.query(
        `INSERT INTO penerimaan_bahan (id, pengadaan_id, dapur_id, tanggal_terima, nomor_surat_jalan, diterima_oleh, catatan)
         VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
        [pn.id, pn.pengadaan_id, pn.dapur_id, pn.tanggal_terima, pn.nomor_surat_jalan, pn.diterima_oleh, pn.catatan]
      );
    }

    for (const bt of seed.batch_persediaan) {
      await client.query(
        `INSERT INTO batch_persediaan (id, penerimaan_id, detail_pengadaan_id, dapur_id, bahan_id, kode_batch, jumlah_diterima, jumlah_ditolak, jumlah_sisa, tanggal_masuk, tanggal_kedaluwarsa, catatan)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING`,
        [bt.id, bt.penerimaan_id, bt.detail_pengadaan_id, bt.dapur_id, bt.bahan_id, bt.kode_batch, bt.jumlah_diterima, bt.jumlah_ditolak, bt.jumlah_sisa, bt.tanggal_masuk, bt.tanggal_kedaluwarsa, bt.catatan]
      );
    }

    for (const pr of seed.produksi) {
      await client.query(
        `INSERT INTO produksi (id, kode_produksi, dapur_id, menu_id, tanggal_produksi, jumlah_porsi, status, catatan, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING`,
        [pr.id, pr.kode_produksi, pr.dapur_id, pr.menu_id, pr.tanggal_produksi, pr.jumlah_porsi, pr.status, pr.catatan, pr.created_by]
      );
    }

    for (const qc of seed.pemeriksaan_kualitas) {
      await client.query(
        `INSERT INTO pemeriksaan_kualitas (id, dapur_id, jenis, batch_id, produksi_id, suhu_makanan, hasil, catatan, pemeriksa, tanggal_periksa)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING`,
        [qc.id, qc.dapur_id, qc.jenis, qc.batch_id, qc.produksi_id, qc.suhu_makanan, qc.hasil, qc.catatan, qc.pemeriksa, qc.tanggal_periksa]
      );
    }

    for (const ds of seed.distribusi) {
      await client.query(
        `INSERT INTO distribusi (id, kode_distribusi, dapur_id, produksi_id, sekolah_id, tanggal_kirim, waktu_kirim, waktu_tiba, jumlah_porsi_dikirim, jumlah_porsi_diterima, status, penerima_sekolah, catatan)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT DO NOTHING`,
        [ds.id, ds.kode_distribusi, ds.dapur_id, ds.produksi_id, ds.sekolah_id, ds.tanggal_kirim, ds.waktu_kirim, ds.waktu_tiba, ds.jumlah_porsi_dikirim, ds.jumlah_porsi_diterima, ds.status, ds.penerima_sekolah, ds.catatan]
      );
    }

    for (const kl of seed.keluhan) {
      await client.query(
        `INSERT INTO keluhan (id, kode_keluhan, sekolah_id, dapur_id, distribusi_id, kategori, judul, deskripsi, status, balasan_dapur, catatan_eskalasi_pusat, dieskalasi, tanggal_lapor, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) ON CONFLICT DO NOTHING`,
        [kl.id, kl.kode_keluhan, kl.sekolah_id, kl.dapur_id, kl.distribusi_id, kl.kategori, kl.judul, kl.deskripsi, kl.status, kl.balasan_dapur, kl.catatan_eskalasi_pusat, kl.dieskalasi, kl.tanggal_lapor, kl.updated_at]
      );
    }
  });
}

async function ensureDatabaseExists(): Promise<void> {
  const rawUrl =
    process.env.DATABASE_URL ?? "postgresql://postgres@localhost:5432/gizora";
  const parsed = new URL(rawUrl);
  const targetDb = parsed.pathname.replace(/^\//, "") || "gizora";
  if (!/^[a-zA-Z0-9_]+$/.test(targetDb)) {
    throw new Error(`Nama database tidak valid: ${targetDb}`);
  }
  parsed.pathname = "/postgres";
  const adminClient = new Client({ connectionString: parsed.toString() });
  await adminClient.connect();
  try {
    const existsRes = await adminClient.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [targetDb]
    );
    if (!existsRes.rowCount || existsRes.rowCount === 0) {
      await adminClient.query(`CREATE DATABASE "${targetDb}"`);
    }
  } finally {
    await adminClient.end();
  }
}

async function migrateLegacyTablesIfNeeded(): Promise<void> {
  const pool = getPool();
  const legacyRes = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name IN ('detail_penerimaan', 'detail_produksi')
     ) AS exists`
  );
  if (legacyRes.rows[0]?.exists) {
    await pool.query(`
      DROP TABLE IF EXISTS
        keluhan, distribusi, pemeriksaan_kualitas, detail_produksi, produksi,
        batch_persediaan, detail_penerimaan, penerimaan_bahan, detail_pengadaan,
        pengadaan, persediaan, resep, menu, bahan_makanan, pemasok, users, sekolah, dapur
      CASCADE;
    `);
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const pool = getPool();
      try {
        await migrateLegacyTablesIfNeeded();
        await pool.query(SCHEMA_SQL);
        await pool.query(VIEWS_SQL);
      } catch (err) {
        const pgErr = err as { code?: string };
        if (pgErr?.code === "3D000") {
          await ensureDatabaseExists();
          await pool.query(SCHEMA_SQL);
          await pool.query(VIEWS_SQL);
        } else {
          throw err;
        }
      }
      await seedIfEmpty();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function resetAndReseedDatabase(): Promise<void> {
  const pool = getPool();
  await migrateLegacyTablesIfNeeded();
  await pool.query(SCHEMA_SQL);
  await pool.query(VIEWS_SQL);
  await pool.query(`
    TRUNCATE TABLE
      keluhan,
      distribusi,
      pemeriksaan_kualitas,
      produksi,
      batch_persediaan,
      penerimaan_bahan,
      detail_pengadaan,
      pengadaan,
      persediaan,
      resep,
      menu,
      bahan_makanan,
      pemasok,
      users,
      sekolah,
      dapur
    CASCADE
  `);
  await seedIfEmpty();
}
