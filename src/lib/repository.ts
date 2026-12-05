import { createSeedDatabase, DEMO_TODAY } from "./seed";
import {
  APPROVAL_THRESHOLD_IDR,
  type ActiveStatus,
  type BahanMakanan,
  type BatchPersediaan,
  type Dapur,
  type DetailPengadaan,
  type DetailPenerimaan,
  type DetailProduksi,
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

const STORAGE_KEY = "gizora_db_v1";
const SERVER_SEED: GizoraDatabase = createSeedDatabase();
let cachedDb: GizoraDatabase | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function roundQty(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Repository layer abstracting all GIZORA persistence & domain rules.
 * Currently backed by localStorage + seed data; swap methods to async PostgreSQL/SQL queries later.
 */
export const repository = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getServerSnapshot(): GizoraDatabase {
    return SERVER_SEED;
  },

  getSnapshot(): GizoraDatabase {
    if (typeof window === "undefined") {
      return SERVER_SEED;
    }
    if (cachedDb) return cachedDb;
    cachedDb = this.load();
    return cachedDb;
  },

  load(): GizoraDatabase {
    if (typeof window === "undefined") {
      return SERVER_SEED;
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedDatabase();
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        cachedDb = seed;
        return seed;
      }
      const parsed = JSON.parse(raw) as GizoraDatabase;
      cachedDb = parsed;
      return parsed;
    } catch {
      const seed = createSeedDatabase();
      cachedDb = seed;
      return seed;
    }
  },

  save(db: GizoraDatabase): GizoraDatabase {
    cachedDb = db;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    }
    notifyListeners();
    return db;
  },

  resetDemoData(): GizoraDatabase {
    const seed = createSeedDatabase();
    return this.save(seed);
  },

  setActiveUser(db: GizoraDatabase, userId: string): GizoraDatabase {
    const exists = db.users.some((u) => u.id === userId && u.status === "Aktif");
    if (!exists) throw new Error("Akun pengguna tidak aktif atau tidak ditemukan.");
    return this.save({ ...db, activeUserId: userId });
  },

  // --- MASTER DATA (admin_pusat) ---

  upsertDapur(
    db: GizoraDatabase,
    payload: Omit<Dapur, "id"> & { id?: string }
  ): GizoraDatabase {
    if (!payload.nama.trim() || !payload.kode.trim()) {
      throw new Error("Kode dan nama dapur wajib diisi.");
    }
    if (payload.kapasitas_porsi_harian <= 0) {
      throw new Error("Kapasitas porsi harian harus lebih dari 0.");
    }
    const next = structuredClone(db);
    if (payload.id) {
      next.dapur = next.dapur.map((d) =>
        d.id === payload.id ? { ...payload, id: payload.id } : d
      );
    } else {
      next.dapur.push({ ...payload, id: uid("dpr") });
    }
    return this.save(next);
  },

  upsertSekolah(
    db: GizoraDatabase,
    payload: Omit<Sekolah, "id"> & { id?: string }
  ): GizoraDatabase {
    if (!payload.nama.trim() || !payload.npsn.trim()) {
      throw new Error("NPSN dan nama sekolah wajib diisi.");
    }
    if (payload.jumlah_siswa <= 0) {
      throw new Error("Jumlah siswa harus lebih dari 0.");
    }
    const next = structuredClone(db);
    if (payload.id) {
      next.sekolah = next.sekolah.map((s) =>
        s.id === payload.id ? { ...payload, id: payload.id } : s
      );
    } else {
      next.sekolah.push({ ...payload, id: uid("sek") });
    }
    return this.save(next);
  },

  upsertPemasok(
    db: GizoraDatabase,
    payload: Omit<Pemasok, "id"> & { id?: string }
  ): GizoraDatabase {
    if (!payload.nama.trim()) {
      throw new Error("Nama pemasok wajib diisi.");
    }
    const next = structuredClone(db);
    if (payload.id) {
      next.pemasok = next.pemasok.map((p) =>
        p.id === payload.id ? { ...payload, id: payload.id } : p
      );
    } else {
      next.pemasok.push({ ...payload, id: uid("pms") });
    }
    return this.save(next);
  },

  togglePemasokStatus(db: GizoraDatabase, pemasokId: string): GizoraDatabase {
    const next = structuredClone(db);
    next.pemasok = next.pemasok.map((p) =>
      p.id === pemasokId
        ? { ...p, status: p.status === "Aktif" ? "Nonaktif" : "Aktif" }
        : p
    );
    return this.save(next);
  },

  upsertBahan(
    db: GizoraDatabase,
    payload: Omit<BahanMakanan, "id"> & { id?: string }
  ): GizoraDatabase {
    if (!payload.nama.trim() || !payload.kode.trim() || !payload.satuan.trim()) {
      throw new Error("Kode, nama, dan satuan bahan wajib diisi.");
    }
    const next = structuredClone(db);
    if (payload.id) {
      next.bahan_makanan = next.bahan_makanan.map((b) =>
        b.id === payload.id ? { ...payload, id: payload.id } : b
      );
    } else {
      next.bahan_makanan.push({ ...payload, id: uid("bhn") });
    }
    return this.save(next);
  },

  upsertUser(
    db: GizoraDatabase,
    payload: {
      id?: string;
      nama: string;
      email: string;
      role: Role;
      dapur_id: string | null;
      sekolah_id: string | null;
      status: ActiveStatus;
    }
  ): GizoraDatabase {
    if (!payload.nama.trim() || !payload.email.trim()) {
      throw new Error("Nama dan email akun wajib diisi.");
    }
    if (payload.role === "admin_sppg" && !payload.dapur_id) {
      throw new Error("Akun Admin SPPG wajib terhubung ke Dapur.");
    }
    if (payload.role === "admin_sekolah" && !payload.sekolah_id) {
      throw new Error("Akun Admin Sekolah wajib terhubung ke Sekolah.");
    }
    const normalized: User = {
      id: payload.id || uid("usr"),
      nama: payload.nama.trim(),
      email: payload.email.trim(),
      role: payload.role,
      dapur_id: payload.role === "admin_sppg" ? payload.dapur_id : null,
      sekolah_id: payload.role === "admin_sekolah" ? payload.sekolah_id : null,
      status: payload.status,
    };
    const next = structuredClone(db);
    if (payload.id) {
      next.users = next.users.map((u) => (u.id === payload.id ? normalized : u));
    } else {
      next.users.push(normalized);
    }
    return this.save(next);
  },

  // --- MENU & RESEP (admin_sppg) ---

  createMenu(
    db: GizoraDatabase,
    payload: {
      nama: string;
      kategori_usia: JenjangSekolah;
      kalori_kkal: number;
      protein_g: number;
    }
  ): GizoraDatabase {
    if (!payload.nama.trim()) throw new Error("Nama menu wajib diisi.");
    if (payload.kalori_kkal <= 0 || payload.protein_g <= 0) {
      throw new Error("Nilai kalori dan protein harus lebih dari 0.");
    }
    const next = structuredClone(db);
    const created: Menu = {
      id: uid("mnu"),
      nama: payload.nama.trim(),
      kategori_usia: payload.kategori_usia,
      kalori_kkal: payload.kalori_kkal,
      protein_g: payload.protein_g,
      status: "Aktif",
    };
    next.menu.push(created);
    return this.save(next);
  },

  addResepItem(
    db: GizoraDatabase,
    payload: { menu_id: string; bahan_id: string; jumlah_per_porsi: number }
  ): GizoraDatabase {
    if (payload.jumlah_per_porsi <= 0) {
      throw new Error("Takaran per porsi harus lebih dari 0.");
    }
    const duplicate = db.resep.some(
      (r) => r.menu_id === payload.menu_id && r.bahan_id === payload.bahan_id
    );
    if (duplicate) {
      throw new Error("Bahan makanan sudah terdaftar pada resep menu ini (unik menu + bahan).");
    }
    const bahan = db.bahan_makanan.find((b) => b.id === payload.bahan_id);
    if (!bahan) throw new Error("Bahan makanan tidak ditemukan.");
    const next = structuredClone(db);
    const item: Resep = {
      id: uid("rsp"),
      menu_id: payload.menu_id,
      bahan_id: payload.bahan_id,
      jumlah_per_porsi: roundQty(payload.jumlah_per_porsi),
      satuan: bahan.satuan,
    };
    next.resep.push(item);
    return this.save(next);
  },

  deleteResepItem(db: GizoraDatabase, resepId: string): GizoraDatabase {
    const next = structuredClone(db);
    next.resep = next.resep.filter((r) => r.id !== resepId);
    return this.save(next);
  },

  // --- PENGADAAN & PERSETUJUAN ---

  createPengadaan(
    db: GizoraDatabase,
    payload: {
      dapur_id: string;
      pemasok_id: string;
      tanggal_pengadaan: string;
      catatan_pengajuan: string;
      created_by: string;
      items: { bahan_id: string; jumlah_diminta: number; harga_satuan: number }[];
    }
  ): GizoraDatabase {
    const pemasok = db.pemasok.find((p) => p.id === payload.pemasok_id);
    if (!pemasok) throw new Error("Pemasok tidak ditemukan.");
    if (pemasok.status === "Nonaktif") {
      throw new Error(
        `Pemasok "${pemasok.nama}" berstatus Nonaktif dan tidak dapat digunakan pada pengadaan baru.`
      );
    }
    if (payload.items.length === 0) {
      throw new Error("Tambahkan minimal 1 item bahan makanan.");
    }
    const seenBahan = new Set<string>();
    for (const item of payload.items) {
      if (item.jumlah_diminta <= 0 || item.harga_satuan <= 0) {
        throw new Error("Jumlah dan harga satuan setiap item harus lebih dari 0.");
      }
      if (seenBahan.has(item.bahan_id)) {
        throw new Error("Terdapat bahan makanan duplikat dalam satu pengajuan PO.");
      }
      seenBahan.add(item.bahan_id);
    }

    const next = structuredClone(db);
    const pengadaanId = uid("pgd");
    const details: DetailPengadaan[] = payload.items.map((item) => ({
      id: uid("dpg"),
      pengadaan_id: pengadaanId,
      bahan_id: item.bahan_id,
      jumlah_diminta: roundQty(item.jumlah_diminta),
      jumlah_diterima: 0,
      harga_satuan: Math.round(item.harga_satuan),
      subtotal: Math.round(item.jumlah_diminta * item.harga_satuan),
    }));

    const totalBiaya = details.reduce((acc, d) => acc + d.subtotal, 0);
    const needsApproval = totalBiaya > APPROVAL_THRESHOLD_IDR;
    const seq = String(next.pengadaan.length + 1).padStart(3, "0");

    const po: Pengadaan = {
      id: pengadaanId,
      nomor_po: `PO-${payload.tanggal_pengadaan.replace(/-/g, "").slice(0, 6)}-${seq}`,
      dapur_id: payload.dapur_id,
      pemasok_id: payload.pemasok_id,
      tanggal_pengadaan: payload.tanggal_pengadaan,
      status: needsApproval ? "Menunggu Persetujuan" : "Dipesan",
      total_biaya: totalBiaya,
      catatan_pengajuan: payload.catatan_pengajuan.trim() || "Pengadaan rutin dapur SPPG",
      catatan_persetujuan: needsApproval
        ? null
        : "Otomatis disetujui (di bawah batas persetujuan pusat)",
      disetujui_oleh: null,
      created_by: payload.created_by,
      created_at: DEMO_TODAY,
    };

    next.pengadaan.unshift(po);
    next.detail_pengadaan.push(...details);
    return this.save(next);
  },

  approveOrRejectPengadaan(
    db: GizoraDatabase,
    payload: {
      pengadaan_id: string;
      decision: "approve" | "reject";
      catatan_persetujuan: string;
      user_id: string;
    }
  ): GizoraDatabase {
    const next = structuredClone(db);
    const po = next.pengadaan.find((p) => p.id === payload.pengadaan_id);
    if (!po) throw new Error("Data pengadaan tidak ditemukan.");
    if (po.status !== "Menunggu Persetujuan") {
      throw new Error("Hanya pengadaan berstatus Menunggu Persetujuan yang dapat diputuskan.");
    }
    po.status = payload.decision === "approve" ? "Dipesan" : "Ditolak";
    po.catatan_persetujuan =
      payload.catatan_persetujuan.trim() ||
      (payload.decision === "approve" ? "Disetujui Admin Pusat" : "Ditolak Admin Pusat");
    po.disetujui_oleh = payload.user_id;
    return this.save(next);
  },

  cancelPengadaan(db: GizoraDatabase, pengadaanId: string): GizoraDatabase {
    const next = structuredClone(db);
    const po = next.pengadaan.find((p) => p.id === pengadaanId);
    if (!po) throw new Error("Data pengadaan tidak ditemukan.");
    if (po.status !== "Menunggu Persetujuan" && po.status !== "Dipesan") {
      throw new Error("Pengadaan yang sudah diterima sebagian atau selesai tidak dapat dibatalkan.");
    }
    po.status = "Dibatalkan";
    return this.save(next);
  },

  // --- PENERIMAAN BAHAN & BATCH PERSEDIAAN ---

  recordPenerimaanBahan(
    db: GizoraDatabase,
    payload: {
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
    }
  ): GizoraDatabase {
    const next = structuredClone(db);
    const po = next.pengadaan.find((p) => p.id === payload.pengadaan_id);
    if (!po) throw new Error("PO pengadaan tidak ditemukan.");
    if (po.status !== "Dipesan" && po.status !== "Sebagian Diterima") {
      throw new Error("Penerimaan hanya dapat dicatat untuk PO berstatus Dipesan atau Sebagian Diterima.");
    }
    if (!payload.nomor_surat_jalan.trim()) {
      throw new Error("Nomor surat jalan wajib diisi.");
    }

    const activeItems = payload.items.filter(
      (i) => i.jumlah_diterima > 0 || i.jumlah_ditolak > 0
    );
    if (activeItems.length === 0) {
      throw new Error("Masukkan minimal 1 item jumlah diterima atau ditolak.");
    }

    const penerimaanId = uid("pnm");
    const header: PenerimaanBahan = {
      id: penerimaanId,
      pengadaan_id: po.id,
      dapur_id: payload.dapur_id,
      tanggal_terima: payload.tanggal_terima,
      nomor_surat_jalan: payload.nomor_surat_jalan.trim(),
      diterima_oleh: payload.diterima_oleh,
      catatan: payload.catatan.trim(),
    };
    next.penerimaan_bahan.unshift(header);

    for (const row of activeItems) {
      const detailPo = next.detail_pengadaan.find(
        (d) => d.id === row.detail_pengadaan_id && d.pengadaan_id === po.id
      );
      if (!detailPo) throw new Error("Baris detail PO tidak valid.");

      const sisaBelumDiterima = roundQty(detailPo.jumlah_diminta - detailPo.jumlah_diterima);
      if (row.jumlah_diterima < 0 || row.jumlah_ditolak < 0) {
        throw new Error("Jumlah diterima dan ditolak tidak boleh negatif.");
      }
      if (row.jumlah_diterima > sisaBelumDiterima + 0.001) {
        throw new Error("Jumlah diterima melebihi sisa pesanan pada PO.");
      }
      if (row.jumlah_diterima > 0 && !row.tanggal_kedaluwarsa) {
        throw new Error("Tanggal kedaluwarsa wajib diisi untuk bahan yang diterima.");
      }

      const detailPnmId = uid("dpn");
      const detailPnm: DetailPenerimaan = {
        id: detailPnmId,
        penerimaan_id: penerimaanId,
        detail_pengadaan_id: detailPo.id,
        bahan_id: detailPo.bahan_id,
        jumlah_diterima: roundQty(row.jumlah_diterima),
        jumlah_ditolak: roundQty(row.jumlah_ditolak),
        tanggal_kedaluwarsa: row.tanggal_kedaluwarsa || payload.tanggal_terima,
        catatan: row.catatan.trim(),
      };
      next.detail_penerimaan.push(detailPnm);

      detailPo.jumlah_diterima = roundQty(detailPo.jumlah_diterima + row.jumlah_diterima);

      // Batch persediaan dibuat HANYA untuk item yang diterima (> 0)
      if (row.jumlah_diterima > 0) {
        const bahan = next.bahan_makanan.find((b) => b.id === detailPo.bahan_id);
        const batch: BatchPersediaan = {
          id: uid("btc"),
          dapur_id: payload.dapur_id,
          bahan_id: detailPo.bahan_id,
          detail_penerimaan_id: detailPnmId,
          kode_batch: `BTC-${bahan?.kode ?? "BHN"}-${String(next.batch_persediaan.length + 1).padStart(2, "0")}`,
          jumlah_awal: roundQty(row.jumlah_diterima),
          jumlah_sisa: roundQty(row.jumlah_diterima),
          tanggal_masuk: payload.tanggal_terima,
          tanggal_kedaluwarsa: row.tanggal_kedaluwarsa,
        };
        next.batch_persediaan.push(batch);

        // Enforce unique (dapur_id, bahan_id) in persediaan
        const existingStock = next.persediaan.find(
          (s) => s.dapur_id === payload.dapur_id && s.bahan_id === detailPo.bahan_id
        );
        if (existingStock) {
          existingStock.stok_tersedia = roundQty(
            existingStock.stok_tersedia + row.jumlah_diterima
          );
          existingStock.updated_at = payload.tanggal_terima;
        } else {
          const newStock: Persediaan = {
            id: uid("prs"),
            dapur_id: payload.dapur_id,
            bahan_id: detailPo.bahan_id,
            stok_tersedia: roundQty(row.jumlah_diterima),
            stok_minimum: bahan?.stok_minimum_default ?? 20,
            updated_at: payload.tanggal_terima,
          };
          next.persediaan.push(newStock);
        }
      }
    }

    const poDetails = next.detail_pengadaan.filter((d) => d.pengadaan_id === po.id);
    const allComplete = poDetails.every((d) => d.jumlah_diterima >= d.jumlah_diminta - 0.001);
    po.status = allComplete ? "Selesai" : "Sebagian Diterima";

    return this.save(next);
  },

  // --- PEMERIKSAAN KUALITAS (QC) ---

  recordQC(
    db: GizoraDatabase,
    payload: {
      dapur_id: string;
      jenis: "Bahan Baku" | "Makanan Matang";
      detail_penerimaan_id: string | null;
      produksi_id: string | null;
      suhu_makanan: number | null;
      hasil: HasilQCBahan | HasilQCMakanan;
      catatan: string;
      pemeriksa: string;
      tanggal_periksa: string;
    }
  ): GizoraDatabase {
    if (payload.jenis === "Bahan Baku") {
      if (!payload.detail_penerimaan_id || payload.produksi_id !== null) {
        throw new Error(
          "QC Bahan Baku wajib memilih detail penerimaan dan tidak boleh terhubung ke produksi."
        );
      }
    } else {
      if (!payload.produksi_id || payload.detail_penerimaan_id !== null) {
        throw new Error(
          "QC Makanan Matang wajib memilih produksi dan tidak boleh terhubung ke penerimaan bahan."
        );
      }
      if (payload.suhu_makanan === null || Number.isNaN(payload.suhu_makanan)) {
        throw new Error("Suhu makanan (°C) wajib diisi untuk QC Makanan Matang.");
      }
      if (payload.hasil === "Lolos Sebagian") {
        throw new Error("QC Makanan Matang hanya mendukung hasil Lolos atau Ditolak.");
      }
    }

    const next = structuredClone(db);
    const qc: PemeriksaanKualitas = {
      id: uid("qc"),
      dapur_id: payload.dapur_id,
      jenis: payload.jenis,
      detail_penerimaan_id:
        payload.jenis === "Bahan Baku" ? payload.detail_penerimaan_id : null,
      produksi_id: payload.jenis === "Makanan Matang" ? payload.produksi_id : null,
      suhu_makanan: payload.jenis === "Makanan Matang" ? payload.suhu_makanan : null,
      hasil: payload.hasil,
      catatan: payload.catatan.trim() || "-",
      pemeriksa: payload.pemeriksa.trim() || "Tim QC",
      tanggal_periksa: payload.tanggal_periksa,
    };
    next.pemeriksaan_kualitas.unshift(qc);
    return this.save(next);
  },

  // --- PRODUKSI & PEMAKAIAN BAHAN (FEFO) ---

  createProduksi(
    db: GizoraDatabase,
    payload: {
      dapur_id: string;
      tanggal_produksi: string;
      catatan: string;
      created_by: string;
      items: { menu_id: string; jumlah_porsi: number }[];
    }
  ): GizoraDatabase {
    const dapur = db.dapur.find((d) => d.id === payload.dapur_id);
    if (!dapur) throw new Error("Dapur SPPG tidak ditemukan.");

    const validItems = payload.items.filter((i) => i.jumlah_porsi > 0);
    if (validItems.length === 0) {
      throw new Error("Tambahkan minimal 1 menu dengan jumlah porsi > 0.");
    }

    const totalNewPortions = validItems.reduce((acc, i) => acc + i.jumlah_porsi, 0);
    const existingDayPortions = db.produksi
      .filter(
        (p) =>
          p.dapur_id === payload.dapur_id &&
          p.tanggal_produksi === payload.tanggal_produksi
      )
      .reduce((acc, p) => acc + p.total_porsi, 0);

    if (existingDayPortions + totalNewPortions > dapur.kapasitas_porsi_harian) {
      const sisaKapasitas = Math.max(
        0,
        dapur.kapasitas_porsi_harian - existingDayPortions
      );
      throw new Error(
        `Melebihi kapasitas harian dapur (${dapur.kapasitas_porsi_harian} porsi). Sisa kapasitas tanggal ${payload.tanggal_produksi}: ${sisaKapasitas} porsi.`
      );
    }

    const next = structuredClone(db);
    const produksiId = uid("prd");
    const seq = String(next.produksi.length + 1).padStart(2, "0");

    const prd: Produksi = {
      id: produksiId,
      kode_produksi: `PRD-${dapur.kode.split("-")[1] ?? "SPPG"}-${payload.tanggal_produksi.replace(/-/g, "")}-${seq}`,
      dapur_id: payload.dapur_id,
      tanggal_produksi: payload.tanggal_produksi,
      status: "Dijadwalkan",
      total_porsi: totalNewPortions,
      catatan: payload.catatan.trim(),
      created_by: payload.created_by,
    };

    const details: DetailProduksi[] = validItems.map((item) => ({
      id: uid("dpd"),
      produksi_id: produksiId,
      menu_id: item.menu_id,
      jumlah_porsi: item.jumlah_porsi,
    }));

    next.produksi.unshift(prd);
    next.detail_produksi.push(...details);
    return this.save(next);
  },

  startProduksi(db: GizoraDatabase, produksiId: string): GizoraDatabase {
    const next = structuredClone(db);
    const prd = next.produksi.find((p) => p.id === produksiId);
    if (!prd) throw new Error("Jadwal produksi tidak ditemukan.");
    if (prd.status !== "Dijadwalkan") {
      throw new Error("Hanya produksi berstatus Dijadwalkan yang dapat dimulai.");
    }

    const details = next.detail_produksi.filter((d) => d.produksi_id === prd.id);
    const requiredByBahan = new Map<string, number>();

    for (const det of details) {
      const resepList = next.resep.filter((r) => r.menu_id === det.menu_id);
      for (const rsp of resepList) {
        const needed = roundQty(rsp.jumlah_per_porsi * det.jumlah_porsi);
        requiredByBahan.set(
          rsp.bahan_id,
          roundQty((requiredByBahan.get(rsp.bahan_id) ?? 0) + needed)
        );
      }
    }

    // Validasi stok cukup sebelum memotong
    for (const [bahanId, needed] of requiredByBahan.entries()) {
      const stock = next.persediaan.find(
        (s) => s.dapur_id === prd.dapur_id && s.bahan_id === bahanId
      );
      const available = stock?.stok_tersedia ?? 0;
      if (available < needed - 0.001) {
        const bahan = next.bahan_makanan.find((b) => b.id === bahanId);
        throw new Error(
          `Stok ${bahan?.nama ?? bahanId} tidak cukup. Dibutuhkan ${needed} ${bahan?.satuan ?? ""}, tersedia ${available}.`
        );
      }
    }

    // Potong batch_persediaan (FEFO) & persediaan.stok_tersedia
    for (const [bahanId, needed] of requiredByBahan.entries()) {
      let remainingToDeduct = needed;
      const batches = next.batch_persediaan
        .filter(
          (b) =>
            b.dapur_id === prd.dapur_id &&
            b.bahan_id === bahanId &&
            b.jumlah_sisa > 0
        )
        .sort((a, b) => a.tanggal_kedaluwarsa.localeCompare(b.tanggal_kedaluwarsa));

      for (const batch of batches) {
        if (remainingToDeduct <= 0) break;
        const take = Math.min(batch.jumlah_sisa, remainingToDeduct);
        batch.jumlah_sisa = roundQty(batch.jumlah_sisa - take);
        remainingToDeduct = roundQty(remainingToDeduct - take);
      }

      const stock = next.persediaan.find(
        (s) => s.dapur_id === prd.dapur_id && s.bahan_id === bahanId
      );
      if (stock) {
        stock.stok_tersedia = roundQty(Math.max(0, stock.stok_tersedia - needed));
        stock.updated_at = DEMO_TODAY;
      }
    }

    prd.status = "Diproses";
    return this.save(next);
  },

  completeProduksi(db: GizoraDatabase, produksiId: string): GizoraDatabase {
    const next = structuredClone(db);
    const prd = next.produksi.find((p) => p.id === produksiId);
    if (!prd) throw new Error("Data produksi tidak ditemukan.");
    if (prd.status !== "Diproses") {
      throw new Error("Hanya produksi berstatus Diproses yang dapat diselesaikan.");
    }
    prd.status = "Selesai";
    return this.save(next);
  },

  // --- DISTRIBUSI & KONFIRMASI SEKOLAH ---

  getLatestFoodQC(
    db: GizoraDatabase,
    produksiId: string
  ): PemeriksaanKualitas | undefined {
    return db.pemeriksaan_kualitas.find(
      (qc) => qc.jenis === "Makanan Matang" && qc.produksi_id === produksiId
    );
  },

  createDistribusi(
    db: GizoraDatabase,
    payload: {
      dapur_id: string;
      produksi_id: string;
      sekolah_id: string;
      tanggal_kirim: string;
      waktu_kirim: string;
      jumlah_porsi_dikirim: number;
      catatan: string;
    }
  ): GizoraDatabase {
    const prd = db.produksi.find((p) => p.id === payload.produksi_id);
    if (!prd) throw new Error("Data produksi tidak ditemukan.");
    if (prd.status !== "Selesai") {
      throw new Error("Distribusi hanya bisa dibuat dari produksi berstatus Selesai.");
    }

    const latestQc = this.getLatestFoodQC(db, prd.id);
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

    if (payload.jumlah_porsi_dikirim <= 0) {
      throw new Error("Jumlah porsi dikirim harus lebih dari 0.");
    }

    const alreadySent = db.distribusi
      .filter((d) => d.produksi_id === prd.id)
      .reduce((acc, d) => acc + d.jumlah_porsi_dikirim, 0);
    const remaining = prd.total_porsi - alreadySent;

    if (payload.jumlah_porsi_dikirim > remaining) {
      throw new Error(
        `Jumlah kirim (${payload.jumlah_porsi_dikirim}) melebihi sisa porsi hasil produksi (${remaining} porsi).`
      );
    }

    const next = structuredClone(db);
    const seq = String(next.distribusi.length + 1).padStart(2, "0");
    const dist: Distribusi = {
      id: uid("dst"),
      kode_distribusi: `DST-${payload.tanggal_kirim.replace(/-/g, "")}-${seq}`,
      dapur_id: payload.dapur_id,
      produksi_id: payload.produksi_id,
      sekolah_id: payload.sekolah_id,
      tanggal_kirim: payload.tanggal_kirim,
      waktu_kirim: payload.waktu_kirim,
      waktu_tiba: null,
      jumlah_porsi_dikirim: payload.jumlah_porsi_dikirim,
      jumlah_porsi_diterima: null,
      status: "Dikirim",
      penerima_sekolah: null,
      catatan: payload.catatan.trim(),
    };
    next.distribusi.unshift(dist);
    return this.save(next);
  },

  confirmDistribusi(
    db: GizoraDatabase,
    payload: {
      distribusi_id: string;
      waktu_tiba: string;
      jumlah_porsi_diterima: number;
      penerima_sekolah: string;
      catatan: string;
    }
  ): GizoraDatabase {
    const next = structuredClone(db);
    const dist = next.distribusi.find((d) => d.id === payload.distribusi_id);
    if (!dist) throw new Error("Data pengiriman tidak ditemukan.");
    if (dist.status !== "Dikirim") {
      throw new Error("Pengiriman ini sudah dikonfirmasi diterima.");
    }
    if (!payload.waktu_tiba.trim() || !payload.penerima_sekolah.trim()) {
      throw new Error("Waktu tiba dan nama penerima sekolah wajib diisi.");
    }
    if (
      payload.jumlah_porsi_diterima < 0 ||
      payload.jumlah_porsi_diterima > dist.jumlah_porsi_dikirim
    ) {
      throw new Error(
        `Jumlah porsi diterima harus antara 0 hingga ${dist.jumlah_porsi_dikirim}.`
      );
    }

    dist.waktu_tiba = payload.waktu_tiba;
    dist.jumlah_porsi_diterima = payload.jumlah_porsi_diterima;
    dist.penerima_sekolah = payload.penerima_sekolah.trim();
    if (payload.catatan.trim()) {
      dist.catatan = payload.catatan.trim();
    }
    dist.status = "Diterima";
    return this.save(next);
  },

  // --- KELUHAN & ESKALASI ---

  createKeluhan(
    db: GizoraDatabase,
    payload: {
      sekolah_id: string;
      dapur_id: string;
      distribusi_id: string | null;
      kategori: KategoriKeluhan;
      judul: string;
      deskripsi: string;
      tanggal_lapor: string;
    }
  ): GizoraDatabase {
    if (!payload.judul.trim() || !payload.deskripsi.trim()) {
      throw new Error("Judul dan deskripsi keluhan wajib diisi.");
    }
    const next = structuredClone(db);
    const seq = String(next.keluhan.length + 1).padStart(2, "0");
    const item: Keluhan = {
      id: uid("klh"),
      kode_keluhan: `KLH-${payload.tanggal_lapor.replace(/-/g, "").slice(0, 6)}-${seq}`,
      sekolah_id: payload.sekolah_id,
      dapur_id: payload.dapur_id,
      distribusi_id: payload.distribusi_id,
      kategori: payload.kategori,
      judul: payload.judul.trim(),
      deskripsi: payload.deskripsi.trim(),
      status: "Menunggu",
      balasan_dapur: null,
      catatan_eskalasi_pusat: null,
      dieskalasi: false,
      tanggal_lapor: payload.tanggal_lapor,
      updated_at: payload.tanggal_lapor,
    };
    next.keluhan.unshift(item);
    return this.save(next);
  },

  replyKeluhan(
    db: GizoraDatabase,
    payload: {
      keluhan_id: string;
      balasan_dapur: string;
      status: StatusKeluhan;
    }
  ): GizoraDatabase {
    if (!payload.balasan_dapur.trim()) {
      throw new Error("Balasan dapur tidak boleh kosong.");
    }
    const next = structuredClone(db);
    const item = next.keluhan.find((k) => k.id === payload.keluhan_id);
    if (!item) throw new Error("Data keluhan tidak ditemukan.");
    item.balasan_dapur = payload.balasan_dapur.trim();
    item.status = payload.status;
    item.updated_at = DEMO_TODAY;
    return this.save(next);
  },

  escalateKeluhan(
    db: GizoraDatabase,
    payload: {
      keluhan_id: string;
      dieskalasi: boolean;
      catatan_eskalasi_pusat: string;
      status?: StatusKeluhan;
    }
  ): GizoraDatabase {
    const next = structuredClone(db);
    const item = next.keluhan.find((k) => k.id === payload.keluhan_id);
    if (!item) throw new Error("Data keluhan tidak ditemukan.");
    item.dieskalasi = payload.dieskalasi;
    item.catatan_eskalasi_pusat = payload.catatan_eskalasi_pusat.trim() || null;
    if (payload.status) {
      item.status = payload.status;
    }
    item.updated_at = DEMO_TODAY;
    return this.save(next);
  },
};
