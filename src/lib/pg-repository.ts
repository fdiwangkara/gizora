import { getPool, withTransaction } from "./db";
import { ensureDbReady, hashPassword, resetAndReseedDatabase } from "./db-init";
import { DEMO_TODAY } from "./seed";
import {
  APPROVAL_THRESHOLD_IDR,
  type ActiveStatus,
  type BahanMakanan,
  type BatchPersediaan,
  type Dapur,
  type DetailPengadaan,
  type Distribusi,
  type GizoraDatabase,
  type HasilQCBahan,
  type HasilQCMakanan,
  type JenjangSekolah,
  type KategoriKeluhan,
  type Keluhan,
  type Menu,
  type Pemasok,
  type PemeriksaanKualitas,
  type PenerimaanBahan,
  type Pengadaan,
  type Persediaan,
  type Produksi,
  type Resep,
  type Role,
  type Sekolah,
  type StatusKeluhan,
  type User,
} from "./types";

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function roundQty(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export async function loadDatabaseSnapshot(activeUserId: string): Promise<GizoraDatabase> {
  await ensureDbReady();
  const pool = getPool();

  const [
    users,
    dapur,
    sekolah,
    pemasok,
    bahan_makanan,
    menu,
    resep,
    persediaan,
    pengadaan,
    detail_pengadaan,
    penerimaan_bahan,
    batch_persediaan,
    produksi,
    pemeriksaan_kualitas,
    distribusi,
    keluhan,
  ] = await Promise.all([
    pool.query<User>(
      "SELECT id, nama, email, role, dapur_id, sekolah_id, status FROM users ORDER BY id"
    ),
    pool.query<Dapur>("SELECT * FROM dapur ORDER BY kode"),
    pool.query<Sekolah>("SELECT * FROM sekolah ORDER BY nama"),
    pool.query<Pemasok>("SELECT * FROM pemasok ORDER BY nama"),
    pool.query<BahanMakanan>("SELECT * FROM bahan_makanan ORDER BY kode"),
    pool.query<Menu>("SELECT * FROM menu ORDER BY id"),
    pool.query<Resep>("SELECT * FROM resep ORDER BY id"),
    pool.query<Persediaan>("SELECT * FROM persediaan ORDER BY id"),
    pool.query<Pengadaan>("SELECT * FROM pengadaan ORDER BY tanggal_pengadaan DESC, nomor_po DESC"),
    pool.query<DetailPengadaan>("SELECT * FROM detail_pengadaan ORDER BY id"),
    pool.query<PenerimaanBahan>("SELECT * FROM penerimaan_bahan ORDER BY tanggal_terima DESC, id DESC"),
    pool.query<BatchPersediaan>("SELECT * FROM batch_persediaan ORDER BY tanggal_kedaluwarsa ASC"),
    pool.query<Produksi>("SELECT * FROM produksi ORDER BY tanggal_produksi DESC, kode_produksi DESC"),
    pool.query<PemeriksaanKualitas>("SELECT * FROM pemeriksaan_kualitas ORDER BY tanggal_periksa DESC, id DESC"),
    pool.query<Distribusi>("SELECT * FROM distribusi ORDER BY tanggal_kirim DESC, kode_distribusi DESC"),
    pool.query<Keluhan>("SELECT * FROM keluhan ORDER BY tanggal_lapor DESC, kode_keluhan DESC"),
  ]);

  return {
    activeUserId,
    users: users.rows,
    dapur: dapur.rows,
    sekolah: sekolah.rows,
    pemasok: pemasok.rows,
    bahan_makanan: bahan_makanan.rows,
    menu: menu.rows,
    resep: resep.rows,
    persediaan: persediaan.rows,
    pengadaan: pengadaan.rows,
    detail_pengadaan: detail_pengadaan.rows,
    penerimaan_bahan: penerimaan_bahan.rows,
    batch_persediaan: batch_persediaan.rows,
    produksi: produksi.rows,
    pemeriksaan_kualitas: pemeriksaan_kualitas.rows,
    distribusi: distribusi.rows,
    keluhan: keluhan.rows,
  };
}

export const pgRepository = {
  async resetDemoData() {
    await resetAndReseedDatabase();
  },

  async upsertDapur(payload: Omit<Dapur, "id"> & { id?: string }) {
    if (!payload.nama.trim() || !payload.kode.trim()) {
      throw new Error("Kode dan nama dapur wajib diisi.");
    }
    if (payload.kapasitas_porsi_harian <= 0) {
      throw new Error("Kapasitas porsi harian harus lebih dari 0.");
    }
    const pool = getPool();
    if (payload.id) {
      await pool.query(
        `UPDATE dapur SET kode=$1, nama=$2, wilayah=$3, alamat=$4, penanggung_jawab=$5, kapasitas_porsi_harian=$6, status=$7 WHERE id=$8`,
        [
          payload.kode.trim(),
          payload.nama.trim(),
          payload.wilayah.trim(),
          payload.alamat.trim(),
          payload.penanggung_jawab.trim(),
          payload.kapasitas_porsi_harian,
          payload.status,
          payload.id,
        ]
      );
    } else {
      await pool.query(
        `INSERT INTO dapur (id, kode, nama, wilayah, alamat, penanggung_jawab, kapasitas_porsi_harian, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          uid("dpr"),
          payload.kode.trim(),
          payload.nama.trim(),
          payload.wilayah.trim(),
          payload.alamat.trim(),
          payload.penanggung_jawab.trim(),
          payload.kapasitas_porsi_harian,
          payload.status,
        ]
      );
    }
  },

  async upsertSekolah(payload: Omit<Sekolah, "id"> & { id?: string }) {
    if (!payload.nama.trim() || !payload.npsn.trim()) {
      throw new Error("NPSN dan nama sekolah wajib diisi.");
    }
    if (payload.jumlah_siswa <= 0) {
      throw new Error("Jumlah siswa harus lebih dari 0.");
    }
    const pool = getPool();
    if (payload.id) {
      await pool.query(
        `UPDATE sekolah SET npsn=$1, nama=$2, jenjang=$3, alamat=$4, jumlah_siswa=$5, dapur_id=$6, status=$7 WHERE id=$8`,
        [
          payload.npsn.trim(),
          payload.nama.trim(),
          payload.jenjang,
          payload.alamat.trim(),
          payload.jumlah_siswa,
          payload.dapur_id,
          payload.status,
          payload.id,
        ]
      );
    } else {
      await pool.query(
        `INSERT INTO sekolah (id, npsn, nama, jenjang, alamat, jumlah_siswa, dapur_id, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          uid("sek"),
          payload.npsn.trim(),
          payload.nama.trim(),
          payload.jenjang,
          payload.alamat.trim(),
          payload.jumlah_siswa,
          payload.dapur_id,
          payload.status,
        ]
      );
    }
  },

  async upsertPemasok(payload: Omit<Pemasok, "id"> & { id?: string }) {
    if (!payload.nama.trim()) throw new Error("Nama pemasok wajib diisi.");
    const pool = getPool();
    if (payload.id) {
      await pool.query(
        `UPDATE pemasok SET nama=$1, kategori=$2, kontak=$3, alamat=$4, status=$5 WHERE id=$6`,
        [
          payload.nama.trim(),
          payload.kategori.trim(),
          payload.kontak.trim(),
          payload.alamat.trim(),
          payload.status,
          payload.id,
        ]
      );
    } else {
      await pool.query(
        `INSERT INTO pemasok (id, nama, kategori, kontak, alamat, status) VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          uid("pms"),
          payload.nama.trim(),
          payload.kategori.trim(),
          payload.kontak.trim(),
          payload.alamat.trim(),
          payload.status,
        ]
      );
    }
  },

  async togglePemasokStatus(pemasokId: string) {
    await getPool().query(
      `UPDATE pemasok SET status = CASE WHEN status = 'Aktif' THEN 'Nonaktif' ELSE 'Aktif' END WHERE id = $1`,
      [pemasokId]
    );
  },

  async upsertBahan(payload: Omit<BahanMakanan, "id"> & { id?: string }) {
    if (!payload.nama.trim() || !payload.kode.trim() || !payload.satuan.trim()) {
      throw new Error("Kode, nama, dan satuan bahan wajib diisi.");
    }
    const pool = getPool();
    if (payload.id) {
      await pool.query(
        `UPDATE bahan_makanan SET kode=$1, nama=$2, satuan=$3, kategori=$4, stok_minimum_default=$5, harga_referensi=$6 WHERE id=$7`,
        [
          payload.kode.trim(),
          payload.nama.trim(),
          payload.satuan.trim(),
          payload.kategori,
          payload.stok_minimum_default,
          payload.harga_referensi,
          payload.id,
        ]
      );
    } else {
      await pool.query(
        `INSERT INTO bahan_makanan (id, kode, nama, satuan, kategori, stok_minimum_default, harga_referensi)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          uid("bhn"),
          payload.kode.trim(),
          payload.nama.trim(),
          payload.satuan.trim(),
          payload.kategori,
          payload.stok_minimum_default,
          payload.harga_referensi,
        ]
      );
    }
  },

  async upsertUser(payload: {
    id?: string;
    nama: string;
    email: string;
    password?: string;
    role: Role;
    dapur_id: string | null;
    sekolah_id: string | null;
    status: ActiveStatus;
  }) {
    if (!payload.nama.trim() || !payload.email.trim()) {
      throw new Error("Nama dan email akun wajib diisi.");
    }
    if (payload.role === "admin_sppg" && !payload.dapur_id) {
      throw new Error("Admin SPPG wajib memilih Dapur.");
    }
    if (payload.role === "admin_sekolah" && !payload.sekolah_id) {
      throw new Error("Admin Sekolah wajib memilih Sekolah.");
    }
    const dapurId = payload.role === "admin_sppg" ? payload.dapur_id : null;
    const sekolahId = payload.role === "admin_sekolah" ? payload.sekolah_id : null;
    const pool = getPool();

    if (payload.id) {
      if (payload.password && payload.password.trim().length > 0) {
        await pool.query(
          `UPDATE users SET nama=$1, email=$2, role=$3, dapur_id=$4, sekolah_id=$5, status=$6, password_hash=$7 WHERE id=$8`,
          [
            payload.nama.trim(),
            payload.email.trim().toLowerCase(),
            payload.role,
            dapurId,
            sekolahId,
            payload.status,
            hashPassword(payload.password.trim()),
            payload.id,
          ]
        );
      } else {
        await pool.query(
          `UPDATE users SET nama=$1, email=$2, role=$3, dapur_id=$4, sekolah_id=$5, status=$6 WHERE id=$7`,
          [
            payload.nama.trim(),
            payload.email.trim().toLowerCase(),
            payload.role,
            dapurId,
            sekolahId,
            payload.status,
            payload.id,
          ]
        );
      }
    } else {
      const pw = payload.password && payload.password.trim() ? payload.password.trim() : "gizora123";
      await pool.query(
        `INSERT INTO users (id, nama, email, password_hash, role, dapur_id, sekolah_id, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          uid("usr"),
          payload.nama.trim(),
          payload.email.trim().toLowerCase(),
          hashPassword(pw),
          payload.role,
          dapurId,
          sekolahId,
          payload.status,
        ]
      );
    }
  },

  async createMenu(payload: {
    nama: string;
    kategori_usia: JenjangSekolah;
    kalori_kkal: number;
    protein_g: number;
  }) {
    if (!payload.nama.trim()) throw new Error("Nama menu wajib diisi.");
    if (payload.kalori_kkal <= 0 || payload.protein_g <= 0) {
      throw new Error("Nilai kalori dan protein harus lebih dari 0.");
    }
    await getPool().query(
      `INSERT INTO menu (id, nama, kategori_usia, kalori_kkal, protein_g, status) VALUES ($1,$2,$3,$4,$5,'Aktif')`,
      [uid("mnu"), payload.nama.trim(), payload.kategori_usia, payload.kalori_kkal, payload.protein_g]
    );
  },

  async addResepItem(payload: { menu_id: string; bahan_id: string; jumlah_per_porsi: number }) {
    if (payload.jumlah_per_porsi <= 0) {
      throw new Error("Takaran per porsi harus lebih dari 0.");
    }
    const pool = getPool();
    const bahanRes = await pool.query<{ id: string }>(
      "SELECT id FROM bahan_makanan WHERE id = $1",
      [payload.bahan_id]
    );
    if (!bahanRes.rows[0]) throw new Error("Bahan makanan tidak ditemukan.");

    const dupRes = await pool.query(
      "SELECT 1 FROM resep WHERE menu_id = $1 AND bahan_id = $2",
      [payload.menu_id, payload.bahan_id]
    );
    if (dupRes.rowCount && dupRes.rowCount > 0) {
      throw new Error("Bahan makanan sudah terdaftar pada resep menu ini (unik menu + bahan).");
    }

    await pool.query(
      `INSERT INTO resep (id, menu_id, bahan_id, jumlah_per_porsi) VALUES ($1,$2,$3,$4)`,
      [uid("rsp"), payload.menu_id, payload.bahan_id, roundQty(payload.jumlah_per_porsi)]
    );
  },

  async deleteResepItem(resepId: string) {
    await getPool().query("DELETE FROM resep WHERE id = $1", [resepId]);
  },

  async createPengadaan(payload: {
    dapur_id: string;
    pemasok_id: string;
    tanggal_pengadaan: string;
    catatan_pengajuan: string;
    created_by: string;
    items: { bahan_id: string; jumlah_diminta: number; harga_satuan: number }[];
  }) {
    if (payload.items.length === 0) {
      throw new Error("Tambahkan minimal 1 item bahan makanan.");
    }
    const seen = new Set<string>();
    for (const item of payload.items) {
      if (item.jumlah_diminta <= 0 || item.harga_satuan <= 0) {
        throw new Error("Jumlah dan harga satuan setiap item harus lebih dari 0.");
      }
      if (seen.has(item.bahan_id)) {
        throw new Error("Terdapat bahan makanan duplikat dalam satu pengajuan PO.");
      }
      seen.add(item.bahan_id);
    }

    await withTransaction(async (client) => {
      const pmsRes = await client.query<Pemasok>("SELECT * FROM pemasok WHERE id = $1", [
        payload.pemasok_id,
      ]);
      const pemasok = pmsRes.rows[0];
      if (!pemasok) throw new Error("Pemasok tidak ditemukan.");
      if (pemasok.status === "Nonaktif") {
        throw new Error(
          `Pemasok "${pemasok.nama}" berstatus Nonaktif dan tidak dapat digunakan pada pengadaan baru.`
        );
      }

      const countRes = await client.query<{ count: string }>("SELECT COUNT(*) AS count FROM pengadaan");
      const seq = String(Number(countRes.rows[0]?.count ?? 0) + 1).padStart(3, "0");
      const pengadaanId = uid("pgd");

      const details = payload.items.map((item) => ({
        id: uid("dpg"),
        bahan_id: item.bahan_id,
        jumlah_diminta: roundQty(item.jumlah_diminta),
        harga_satuan: Math.round(item.harga_satuan),
        subtotal: Math.round(item.jumlah_diminta * item.harga_satuan),
      }));
      const totalBiaya = details.reduce((a, d) => a + d.subtotal, 0);
      const needsApproval = totalBiaya > APPROVAL_THRESHOLD_IDR;
      const nomorPo = `PO-${payload.tanggal_pengadaan.replace(/-/g, "").slice(0, 6)}-${seq}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

      await client.query(
        `INSERT INTO pengadaan (id, nomor_po, dapur_id, pemasok_id, tanggal_pengadaan, status, total_biaya, catatan_pengajuan, catatan_persetujuan, disetujui_oleh, created_by, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NULL,$10,$11)`,
        [
          pengadaanId,
          nomorPo,
          payload.dapur_id,
          payload.pemasok_id,
          payload.tanggal_pengadaan,
          needsApproval ? "Menunggu Persetujuan" : "Dipesan",
          totalBiaya,
          payload.catatan_pengajuan.trim() || "Pengadaan rutin dapur SPPG",
          needsApproval ? null : "Otomatis disetujui (di bawah batas persetujuan pusat)",
          payload.created_by,
          DEMO_TODAY,
        ]
      );

      for (const d of details) {
        await client.query(
          `INSERT INTO detail_pengadaan (id, pengadaan_id, bahan_id, jumlah_diminta, jumlah_diterima, harga_satuan, subtotal)
           VALUES ($1,$2,$3,$4,0,$5,$6)`,
          [d.id, pengadaanId, d.bahan_id, d.jumlah_diminta, d.harga_satuan, d.subtotal]
        );
      }
    });
  },

  async approveOrRejectPengadaan(payload: {
    pengadaan_id: string;
    decision: "approve" | "reject";
    catatan_persetujuan: string;
    user_id: string;
  }) {
    await withTransaction(async (client) => {
      const poRes = await client.query<Pengadaan>(
        "SELECT * FROM pengadaan WHERE id = $1 FOR UPDATE",
        [payload.pengadaan_id]
      );
      const po = poRes.rows[0];
      if (!po) throw new Error("Data pengadaan tidak ditemukan.");
      if (po.status !== "Menunggu Persetujuan") {
        throw new Error("Hanya pengadaan berstatus Menunggu Persetujuan yang dapat diputuskan.");
      }
      const nextStatus = payload.decision === "approve" ? "Dipesan" : "Ditolak";
      const note =
        payload.catatan_persetujuan.trim() ||
        (payload.decision === "approve" ? "Disetujui Admin Pusat" : "Ditolak Admin Pusat");

      await client.query(
        `UPDATE pengadaan SET status=$1, catatan_persetujuan=$2, disetujui_oleh=$3 WHERE id=$4`,
        [nextStatus, note, payload.user_id, po.id]
      );
    });
  },

  async cancelPengadaan(pengadaanId: string, scopedDapurId?: string | null) {
    await withTransaction(async (client) => {
      const poRes = await client.query<Pengadaan>(
        "SELECT * FROM pengadaan WHERE id = $1 FOR UPDATE",
        [pengadaanId]
      );
      const po = poRes.rows[0];
      if (!po) throw new Error("Data pengadaan tidak ditemukan.");
      if (scopedDapurId && po.dapur_id !== scopedDapurId) {
        throw new Error("Akses ditolak untuk pengadaan dapur lain.");
      }
      if (po.status !== "Menunggu Persetujuan" && po.status !== "Dipesan") {
        throw new Error("Pengadaan yang sudah diterima sebagian atau selesai tidak dapat dibatalkan.");
      }
      await client.query("UPDATE pengadaan SET status = 'Dibatalkan' WHERE id = $1", [po.id]);
    });
  },

  async recordPenerimaanBahan(payload: {
    pengadaan_id: string;
    dapur_id: string;
    tanggal_terima: string;
    nomor_surat_jalan: string;
    diterima_oleh: string;
    catatan: string;
    items: {
      detail_pengadaan_id: string;
      jumlah_diterima: number;
      jumlah_ditolak: number;
      tanggal_kedaluwarsa: string;
      catatan: string;
    }[];
  }) {
    if (!payload.nomor_surat_jalan.trim()) {
      throw new Error("Nomor surat jalan wajib diisi.");
    }
    const activeItems = payload.items.filter(
      (i) => i.jumlah_diterima > 0 || i.jumlah_ditolak > 0
    );
    if (activeItems.length === 0) {
      throw new Error("Masukkan minimal 1 item jumlah diterima atau ditolak.");
    }

    await withTransaction(async (client) => {
      const poRes = await client.query<Pengadaan>(
        "SELECT * FROM pengadaan WHERE id = $1 FOR UPDATE",
        [payload.pengadaan_id]
      );
      const po = poRes.rows[0];
      if (!po) throw new Error("PO pengadaan tidak ditemukan.");
      if (po.dapur_id !== payload.dapur_id) throw new Error("PO tidak sesuai dengan dapur.");
      if (po.status !== "Dipesan" && po.status !== "Sebagian Diterima") {
        throw new Error("Penerimaan hanya dapat dicatat untuk PO berstatus Dipesan atau Sebagian Diterima.");
      }

      const penerimaanId = uid("pnm");
      await client.query(
        `INSERT INTO penerimaan_bahan (id, pengadaan_id, dapur_id, tanggal_terima, nomor_surat_jalan, diterima_oleh, catatan)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          penerimaanId,
          po.id,
          payload.dapur_id,
          payload.tanggal_terima,
          payload.nomor_surat_jalan.trim(),
          payload.diterima_oleh,
          payload.catatan.trim(),
        ]
      );

      for (const row of activeItems) {
        const dpgRes = await client.query<DetailPengadaan>(
          "SELECT * FROM detail_pengadaan WHERE id = $1 AND pengadaan_id = $2 FOR UPDATE",
          [row.detail_pengadaan_id, po.id]
        );
        const detailPo = dpgRes.rows[0];
        if (!detailPo) throw new Error("Baris detail PO tidak valid.");

        const sisa = roundQty(detailPo.jumlah_diminta - detailPo.jumlah_diterima);
        if (row.jumlah_diterima < 0 || row.jumlah_ditolak < 0) {
          throw new Error("Jumlah diterima dan ditolak tidak boleh negatif.");
        }
        if (row.jumlah_diterima > sisa + 0.001) {
          throw new Error("Jumlah diterima melebihi sisa pesanan pada PO.");
        }
        if (row.jumlah_diterima > 0 && !row.tanggal_kedaluwarsa) {
          throw new Error("Tanggal kedaluwarsa wajib diisi untuk bahan yang diterima.");
        }

        await client.query(
          `UPDATE detail_pengadaan SET jumlah_diterima = $1 WHERE id = $2`,
          [roundQty(detailPo.jumlah_diterima + row.jumlah_diterima), detailPo.id]
        );

        const bhnRes = await client.query<BahanMakanan>(
          "SELECT * FROM bahan_makanan WHERE id = $1",
          [detailPo.bahan_id]
        );
        const bahan = bhnRes.rows[0];
        const batchCountRes = await client.query<{ count: string }>(
          "SELECT COUNT(*) AS count FROM batch_persediaan"
        );
        const seq = String(Number(batchCountRes.rows[0]?.count ?? 0) + 1).padStart(2, "0");
        const kodeBatch =
          row.jumlah_diterima > 0
            ? `BTC-${bahan?.kode ?? "BHN"}-${seq}`
            : `REJ-${bahan?.kode ?? "BHN"}-${seq}`;

        await client.query(
          `INSERT INTO batch_persediaan (id, penerimaan_id, detail_pengadaan_id, dapur_id, bahan_id, kode_batch, jumlah_diterima, jumlah_ditolak, jumlah_sisa, tanggal_masuk, tanggal_kedaluwarsa, catatan)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            uid("btc"),
            penerimaanId,
            detailPo.id,
            payload.dapur_id,
            detailPo.bahan_id,
            kodeBatch,
            roundQty(row.jumlah_diterima),
            roundQty(row.jumlah_ditolak),
            roundQty(row.jumlah_diterima),
            payload.tanggal_terima,
            row.tanggal_kedaluwarsa || payload.tanggal_terima,
            row.catatan.trim(),
          ]
        );

        if (row.jumlah_diterima > 0) {
          await client.query(
            `INSERT INTO persediaan (id, dapur_id, bahan_id, stok_tersedia, stok_minimum, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (dapur_id, bahan_id)
             DO UPDATE SET stok_tersedia = persediaan.stok_tersedia + EXCLUDED.stok_tersedia, updated_at = EXCLUDED.updated_at`,
            [
              uid("prs"),
              payload.dapur_id,
              detailPo.bahan_id,
              roundQty(row.jumlah_diterima),
              bahan?.stok_minimum_default ?? 20,
              payload.tanggal_terima,
            ]
          );
        }
      }

      const allDpg = await client.query<DetailPengadaan>(
        "SELECT jumlah_diminta, jumlah_diterima FROM detail_pengadaan WHERE pengadaan_id = $1",
        [po.id]
      );
      const allComplete = allDpg.rows.every(
        (d) => d.jumlah_diterima >= d.jumlah_diminta - 0.001
      );
      await client.query("UPDATE pengadaan SET status = $1 WHERE id = $2", [
        allComplete ? "Selesai" : "Sebagian Diterima",
        po.id,
      ]);
    });
  },

  async recordQC(payload: {
    dapur_id: string;
    jenis: "Bahan Baku" | "Makanan Matang";
    batch_id: string | null;
    produksi_id: string | null;
    suhu_makanan: number | null;
    hasil: HasilQCBahan | HasilQCMakanan;
    catatan: string;
    pemeriksa: string;
    tanggal_periksa: string;
  }) {
    if (payload.jenis === "Bahan Baku") {
      if (!payload.batch_id || payload.produksi_id !== null) {
        throw new Error(
          "QC Bahan Baku wajib memilih batch penerimaan dan tidak boleh terhubung ke produksi."
        );
      }
    } else {
      if (!payload.produksi_id || payload.batch_id !== null) {
        throw new Error(
          "QC Makanan Matang wajib memilih produksi dan tidak boleh terhubung ke batch bahan baku."
        );
      }
      if (payload.suhu_makanan === null || Number.isNaN(payload.suhu_makanan)) {
        throw new Error("Suhu makanan (°C) wajib diisi untuk QC Makanan Matang.");
      }
      if (payload.hasil === "Lolos Sebagian") {
        throw new Error("QC Makanan Matang hanya mendukung hasil Lolos atau Ditolak.");
      }
    }

    await getPool().query(
      `INSERT INTO pemeriksaan_kualitas (id, dapur_id, jenis, batch_id, produksi_id, suhu_makanan, hasil, catatan, pemeriksa, tanggal_periksa)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        uid("qc"),
        payload.dapur_id,
        payload.jenis,
        payload.jenis === "Bahan Baku" ? payload.batch_id : null,
        payload.jenis === "Makanan Matang" ? payload.produksi_id : null,
        payload.jenis === "Makanan Matang" ? payload.suhu_makanan : null,
        payload.hasil,
        payload.catatan.trim() || "-",
        payload.pemeriksa.trim() || "Tim QC",
        payload.tanggal_periksa,
      ]
    );
  },

  async createProduksi(payload: {
    dapur_id: string;
    menu_id: string;
    tanggal_produksi: string;
    jumlah_porsi: number;
    catatan: string;
    created_by: string;
  }) {
    if (!payload.menu_id) throw new Error("Menu masakan wajib dipilih.");
    if (payload.jumlah_porsi <= 0) {
      throw new Error("Jumlah porsi produksi harus lebih dari 0.");
    }

    await withTransaction(async (client) => {
      const dprRes = await client.query<Dapur>("SELECT * FROM dapur WHERE id = $1", [
        payload.dapur_id,
      ]);
      const dapur = dprRes.rows[0];
      if (!dapur) throw new Error("Dapur SPPG tidak ditemukan.");

      const sumRes = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(jumlah_porsi), 0) AS total FROM produksi WHERE dapur_id = $1 AND tanggal_produksi = $2`,
        [payload.dapur_id, payload.tanggal_produksi]
      );
      const existingTotal = Number(sumRes.rows[0]?.total ?? 0);

      if (existingTotal + payload.jumlah_porsi > dapur.kapasitas_porsi_harian) {
        const sisa = Math.max(0, dapur.kapasitas_porsi_harian - existingTotal);
        throw new Error(
          `Melebihi kapasitas harian dapur (${dapur.kapasitas_porsi_harian} porsi). Sisa kapasitas tanggal ${payload.tanggal_produksi}: ${sisa} porsi.`
        );
      }

      const countRes = await client.query<{ count: string }>("SELECT COUNT(*) AS count FROM produksi");
      const seq = String(Number(countRes.rows[0]?.count ?? 0) + 1).padStart(2, "0");
      const kode = `PRD-${dapur.kode.split("-")[1] ?? "SPPG"}-${payload.tanggal_produksi.replace(/-/g, "")}-${seq}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

      await client.query(
        `INSERT INTO produksi (id, kode_produksi, dapur_id, menu_id, tanggal_produksi, jumlah_porsi, status, catatan, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,'Dijadwalkan',$7,$8)`,
        [
          uid("prd"),
          kode,
          payload.dapur_id,
          payload.menu_id,
          payload.tanggal_produksi,
          payload.jumlah_porsi,
          payload.catatan.trim(),
          payload.created_by,
        ]
      );
    });
  },

  async startProduksi(produksiId: string, scopedDapurId?: string | null) {
    await withTransaction(async (client) => {
      const prdRes = await client.query<Produksi>(
        "SELECT * FROM produksi WHERE id = $1 FOR UPDATE",
        [produksiId]
      );
      const prd = prdRes.rows[0];
      if (!prd) throw new Error("Jadwal produksi tidak ditemukan.");
      if (scopedDapurId && prd.dapur_id !== scopedDapurId) {
        throw new Error("Akses ditolak untuk produksi dapur lain.");
      }
      if (prd.status !== "Dijadwalkan") {
        throw new Error("Hanya produksi berstatus Dijadwalkan yang dapat dimulai.");
      }

      const rspRes = await client.query<Resep>(
        "SELECT * FROM resep WHERE menu_id = $1",
        [prd.menu_id]
      );
      const requiredByBahan = new Map<string, number>();
      for (const rsp of rspRes.rows) {
        const needed = roundQty(rsp.jumlah_per_porsi * prd.jumlah_porsi);
        requiredByBahan.set(
          rsp.bahan_id,
          roundQty((requiredByBahan.get(rsp.bahan_id) ?? 0) + needed)
        );
      }

      for (const [bahanId, needed] of requiredByBahan.entries()) {
        const stockRes = await client.query<Persediaan>(
          "SELECT * FROM persediaan WHERE dapur_id = $1 AND bahan_id = $2 FOR UPDATE",
          [prd.dapur_id, bahanId]
        );
        const stock = stockRes.rows[0];
        const avail = stock?.stok_tersedia ?? 0;
        if (avail < needed - 0.001) {
          const bhnRes = await client.query<BahanMakanan>(
            "SELECT nama, satuan FROM bahan_makanan WHERE id = $1",
            [bahanId]
          );
          const b = bhnRes.rows[0];
          throw new Error(
            `Stok ${b?.nama ?? bahanId} tidak cukup. Dibutuhkan ${needed} ${b?.satuan ?? ""}, tersedia ${avail}.`
          );
        }
      }

      for (const [bahanId, needed] of requiredByBahan.entries()) {
        let remainingToDeduct = needed;
        const batchRes = await client.query<BatchPersediaan>(
          `SELECT * FROM batch_persediaan
           WHERE dapur_id = $1 AND bahan_id = $2 AND jumlah_sisa > 0
           ORDER BY tanggal_kedaluwarsa ASC
           FOR UPDATE`,
          [prd.dapur_id, bahanId]
        );

        for (const batch of batchRes.rows) {
          if (remainingToDeduct <= 0) break;
          const take = Math.min(batch.jumlah_sisa, remainingToDeduct);
          await client.query(
            "UPDATE batch_persediaan SET jumlah_sisa = $1 WHERE id = $2",
            [roundQty(batch.jumlah_sisa - take), batch.id]
          );
          remainingToDeduct = roundQty(remainingToDeduct - take);
        }

        await client.query(
          `UPDATE persediaan SET stok_tersedia = GREATEST(0, stok_tersedia - $1), updated_at = $2
           WHERE dapur_id = $3 AND bahan_id = $4`,
          [needed, DEMO_TODAY, prd.dapur_id, bahanId]
        );
      }

      await client.query("UPDATE produksi SET status = 'Diproses' WHERE id = $1", [prd.id]);
    });
  },

  async completeProduksi(produksiId: string, scopedDapurId?: string | null) {
    await withTransaction(async (client) => {
      const prdRes = await client.query<Produksi>(
        "SELECT * FROM produksi WHERE id = $1 FOR UPDATE",
        [produksiId]
      );
      const prd = prdRes.rows[0];
      if (!prd) throw new Error("Data produksi tidak ditemukan.");
      if (scopedDapurId && prd.dapur_id !== scopedDapurId) {
        throw new Error("Akses ditolak untuk produksi dapur lain.");
      }
      if (prd.status !== "Diproses") {
        throw new Error("Hanya produksi berstatus Diproses yang dapat diselesaikan.");
      }
      await client.query("UPDATE produksi SET status = 'Selesai' WHERE id = $1", [prd.id]);
    });
  },

  async createDistribusi(payload: {
    dapur_id: string;
    produksi_id: string;
    sekolah_id: string;
    tanggal_kirim: string;
    waktu_kirim: string;
    jumlah_porsi_dikirim: number;
    catatan: string;
  }) {
    if (payload.jumlah_porsi_dikirim <= 0) {
      throw new Error("Jumlah porsi dikirim harus lebih dari 0.");
    }

    await withTransaction(async (client) => {
      const prdRes = await client.query<Produksi>(
        "SELECT * FROM produksi WHERE id = $1 FOR UPDATE",
        [payload.produksi_id]
      );
      const prd = prdRes.rows[0];
      if (!prd) throw new Error("Data produksi tidak ditemukan.");
      if (prd.dapur_id !== payload.dapur_id) throw new Error("Produksi tidak sesuai dengan dapur.");
      if (prd.status !== "Selesai") {
        throw new Error("Distribusi hanya bisa dibuat dari produksi berstatus Selesai.");
      }

      const qcRes = await client.query<PemeriksaanKualitas>(
        `SELECT * FROM pemeriksaan_kualitas
         WHERE jenis = 'Makanan Matang' AND produksi_id = $1
         ORDER BY tanggal_periksa DESC, id DESC
         LIMIT 1`,
        [prd.id]
      );
      const latestQc = qcRes.rows[0];
      if (!latestQc) {
        throw new Error(
          "Produksi belum melalui QC Makanan Matang. Lakukan QC Makanan terlebih dahulu."
        );
      }
      if (latestQc.hasil === "Ditolak") {
        throw new Error(
          "Distribusi diblokir: hasil QC Makanan Matang untuk produksi ini berstatus Ditolak."
        );
      }

      const sentRes = await client.query<{ sent: string }>(
        "SELECT COALESCE(SUM(jumlah_porsi_dikirim), 0) AS sent FROM distribusi WHERE produksi_id = $1",
        [prd.id]
      );
      const alreadySent = Number(sentRes.rows[0]?.sent ?? 0);
      const remaining = prd.jumlah_porsi - alreadySent;
      if (payload.jumlah_porsi_dikirim > remaining) {
        throw new Error(
          `Jumlah kirim (${payload.jumlah_porsi_dikirim}) melebihi sisa porsi hasil produksi (${remaining} porsi).`
        );
      }

      const countRes = await client.query<{ count: string }>("SELECT COUNT(*) AS count FROM distribusi");
      const seq = String(Number(countRes.rows[0]?.count ?? 0) + 1).padStart(2, "0");
      const kode = `DST-${payload.tanggal_kirim.replace(/-/g, "")}-${seq}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

      await client.query(
        `INSERT INTO distribusi (id, kode_distribusi, dapur_id, produksi_id, sekolah_id, tanggal_kirim, waktu_kirim, waktu_tiba, jumlah_porsi_dikirim, jumlah_porsi_diterima, status, penerima_sekolah, catatan)
         VALUES ($1,$2,$3,$4,$5,$6,$7,NULL,$8,NULL,'Dikirim',NULL,$9)`,
        [
          uid("dst"),
          kode,
          payload.dapur_id,
          payload.produksi_id,
          payload.sekolah_id,
          payload.tanggal_kirim,
          payload.waktu_kirim,
          payload.jumlah_porsi_dikirim,
          payload.catatan.trim(),
        ]
      );
    });
  },

  async confirmDistribusi(
    payload: {
      distribusi_id: string;
      waktu_tiba: string;
      jumlah_porsi_diterima: number;
      penerima_sekolah: string;
      catatan: string;
    },
    scopedSekolahId?: string | null
  ) {
    if (!payload.waktu_tiba.trim() || !payload.penerima_sekolah.trim()) {
      throw new Error("Waktu tiba dan nama penerima sekolah wajib diisi.");
    }

    await withTransaction(async (client) => {
      const dstRes = await client.query<Distribusi>(
        "SELECT * FROM distribusi WHERE id = $1 FOR UPDATE",
        [payload.distribusi_id]
      );
      const dist = dstRes.rows[0];
      if (!dist) throw new Error("Data pengiriman tidak ditemukan.");
      if (scopedSekolahId && dist.sekolah_id !== scopedSekolahId) {
        throw new Error("Akses ditolak untuk pengiriman sekolah lain.");
      }
      if (dist.status !== "Dikirim") {
        throw new Error("Pengiriman ini sudah dikonfirmasi diterima.");
      }
      if (
        payload.jumlah_porsi_diterima < 0 ||
        payload.jumlah_porsi_diterima > dist.jumlah_porsi_dikirim
      ) {
        throw new Error(
          `Jumlah porsi diterima harus antara 0 hingga ${dist.jumlah_porsi_dikirim}.`
        );
      }

      await client.query(
        `UPDATE distribusi
         SET waktu_tiba = $1,
             jumlah_porsi_diterima = $2,
             penerima_sekolah = $3,
             catatan = CASE WHEN $4 <> '' THEN $4 ELSE catatan END,
             status = 'Diterima'
         WHERE id = $5`,
        [
          payload.waktu_tiba,
          payload.jumlah_porsi_diterima,
          payload.penerima_sekolah.trim(),
          payload.catatan.trim(),
          dist.id,
        ]
      );
    });
  },

  async createKeluhan(payload: {
    sekolah_id: string;
    dapur_id: string;
    distribusi_id: string | null;
    kategori: KategoriKeluhan;
    judul: string;
    deskripsi: string;
    tanggal_lapor: string;
  }) {
    if (!payload.judul.trim() || !payload.deskripsi.trim()) {
      throw new Error("Judul dan deskripsi keluhan wajib diisi.");
    }
    const pool = getPool();
    const countRes = await pool.query<{ count: string }>("SELECT COUNT(*) AS count FROM keluhan");
    const seq = String(Number(countRes.rows[0]?.count ?? 0) + 1).padStart(2, "0");
    const kode = `KLH-${payload.tanggal_lapor.replace(/-/g, "").slice(0, 6)}-${seq}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

    await pool.query(
      `INSERT INTO keluhan (id, kode_keluhan, sekolah_id, dapur_id, distribusi_id, kategori, judul, deskripsi, status, balasan_dapur, catatan_eskalasi_pusat, dieskalasi, tanggal_lapor, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Menunggu',NULL,NULL,FALSE,$9,$9)`,
      [
        uid("klh"),
        kode,
        payload.sekolah_id,
        payload.dapur_id,
        payload.distribusi_id,
        payload.kategori,
        payload.judul.trim(),
        payload.deskripsi.trim(),
        payload.tanggal_lapor,
      ]
    );
  },

  async replyKeluhan(
    payload: { keluhan_id: string; balasan_dapur: string; status: StatusKeluhan },
    scopedDapurId?: string | null
  ) {
    if (!payload.balasan_dapur.trim()) {
      throw new Error("Balasan dapur tidak boleh kosong.");
    }
    const pool = getPool();
    const res = await pool.query<Keluhan>("SELECT * FROM keluhan WHERE id = $1", [
      payload.keluhan_id,
    ]);
    const item = res.rows[0];
    if (!item) throw new Error("Data keluhan tidak ditemukan.");
    if (scopedDapurId && item.dapur_id !== scopedDapurId) {
      throw new Error("Akses ditolak untuk keluhan dapur lain.");
    }

    await pool.query(
      `UPDATE keluhan SET balasan_dapur=$1, status=$2, updated_at=$3 WHERE id=$4`,
      [payload.balasan_dapur.trim(), payload.status, DEMO_TODAY, item.id]
    );
  },

  async escalateKeluhan(payload: {
    keluhan_id: string;
    dieskalasi: boolean;
    catatan_eskalasi_pusat: string;
    status?: StatusKeluhan;
  }) {
    const pool = getPool();
    const res = await pool.query<Keluhan>("SELECT * FROM keluhan WHERE id = $1", [
      payload.keluhan_id,
    ]);
    const item = res.rows[0];
    if (!item) throw new Error("Data keluhan tidak ditemukan.");

    await pool.query(
      `UPDATE keluhan
       SET dieskalasi = $1,
           catatan_eskalasi_pusat = $2,
           status = COALESCE($3, status),
           updated_at = $4
       WHERE id = $5`,
      [
        payload.dieskalasi,
        payload.catatan_eskalasi_pusat.trim() || null,
        payload.status ?? null,
        DEMO_TODAY,
        item.id,
      ]
    );
  },
};
