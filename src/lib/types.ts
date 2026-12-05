export type Role = "admin_pusat" | "admin_sppg" | "admin_sekolah";

export type ActiveStatus = "Aktif" | "Nonaktif";
export type JenjangSekolah = "SD" | "SMP" | "SMA";

export interface User {
  id: string;
  nama: string;
  email: string;
  role: Role;
  dapur_id: string | null;
  sekolah_id: string | null;
  status: ActiveStatus;
}

export interface Dapur {
  id: string;
  kode: string;
  nama: string;
  wilayah: string;
  alamat: string;
  penanggung_jawab: string;
  kapasitas_porsi_harian: number;
  status: ActiveStatus;
}

export interface Sekolah {
  id: string;
  npsn: string;
  nama: string;
  jenjang: JenjangSekolah;
  alamat: string;
  jumlah_siswa: number;
  dapur_id: string;
  status: ActiveStatus;
}

export interface Pemasok {
  id: string;
  nama: string;
  kategori: string;
  kontak: string;
  alamat: string;
  status: ActiveStatus;
}

export interface BahanMakanan {
  id: string;
  kode: string;
  nama: string;
  satuan: string;
  kategori: "Pokok" | "Protein" | "Sayur & Buah" | "Pelengkap";
  stok_minimum_default: number;
  harga_referensi: number;
}

export interface Menu {
  id: string;
  nama: string;
  kategori_usia: JenjangSekolah;
  kalori_kkal: number;
  protein_g: number;
  status: "Aktif" | "Arsip";
}

export interface Resep {
  id: string;
  menu_id: string;
  bahan_id: string;
  jumlah_per_porsi: number;
  satuan: string;
}

export interface Persediaan {
  id: string;
  dapur_id: string;
  bahan_id: string;
  stok_tersedia: number;
  stok_minimum: number;
  updated_at: string;
}

export type StatusPengadaan =
  | "Menunggu Persetujuan"
  | "Dipesan"
  | "Sebagian Diterima"
  | "Selesai"
  | "Ditolak"
  | "Dibatalkan";

export interface Pengadaan {
  id: string;
  nomor_po: string;
  dapur_id: string;
  pemasok_id: string;
  tanggal_pengadaan: string;
  status: StatusPengadaan;
  total_biaya: number;
  catatan_pengajuan: string;
  catatan_persetujuan: string | null;
  disetujui_oleh: string | null;
  created_by: string;
  created_at: string;
}

export interface DetailPengadaan {
  id: string;
  pengadaan_id: string;
  bahan_id: string;
  jumlah_diminta: number;
  jumlah_diterima: number;
  harga_satuan: number;
  subtotal: number;
}

export interface PenerimaanBahan {
  id: string;
  pengadaan_id: string;
  dapur_id: string;
  tanggal_terima: string;
  nomor_surat_jalan: string;
  diterima_oleh: string;
  catatan: string;
}

export interface DetailPenerimaan {
  id: string;
  penerimaan_id: string;
  detail_pengadaan_id: string;
  bahan_id: string;
  jumlah_diterima: number;
  jumlah_ditolak: number;
  tanggal_kedaluwarsa: string;
  catatan: string;
}

export interface BatchPersediaan {
  id: string;
  dapur_id: string;
  bahan_id: string;
  detail_penerimaan_id: string;
  kode_batch: string;
  jumlah_awal: number;
  jumlah_sisa: number;
  tanggal_masuk: string;
  tanggal_kedaluwarsa: string;
}

export type StatusProduksi = "Dijadwalkan" | "Diproses" | "Selesai";

export interface Produksi {
  id: string;
  kode_produksi: string;
  dapur_id: string;
  tanggal_produksi: string;
  status: StatusProduksi;
  total_porsi: number;
  catatan: string;
  created_by: string;
}

export interface DetailProduksi {
  id: string;
  produksi_id: string;
  menu_id: string;
  jumlah_porsi: number;
}

export type JenisQC = "Bahan Baku" | "Makanan Matang";
export type HasilQCBahan = "Lolos" | "Lolos Sebagian" | "Ditolak";
export type HasilQCMakanan = "Lolos" | "Ditolak";

export interface PemeriksaanKualitas {
  id: string;
  dapur_id: string;
  jenis: JenisQC;
  detail_penerimaan_id: string | null;
  produksi_id: string | null;
  suhu_makanan: number | null;
  hasil: HasilQCBahan | HasilQCMakanan;
  catatan: string;
  pemeriksa: string;
  tanggal_periksa: string;
}

export type StatusDistribusi = "Dikirim" | "Diterima";

export interface Distribusi {
  id: string;
  kode_distribusi: string;
  dapur_id: string;
  produksi_id: string;
  sekolah_id: string;
  tanggal_kirim: string;
  waktu_kirim: string;
  waktu_tiba: string | null;
  jumlah_porsi_dikirim: number;
  jumlah_porsi_diterima: number | null;
  status: StatusDistribusi;
  penerima_sekolah: string | null;
  catatan: string;
}

export type StatusKeluhan = "Menunggu" | "Diproses" | "Selesai";
export type KategoriKeluhan =
  | "Kualitas Makanan"
  | "Keterlambatan"
  | "Porsi Kurang"
  | "Kebersihan"
  | "Lainnya";

export interface Keluhan {
  id: string;
  kode_keluhan: string;
  sekolah_id: string;
  dapur_id: string;
  distribusi_id: string | null;
  kategori: KategoriKeluhan;
  judul: string;
  deskripsi: string;
  status: StatusKeluhan;
  balasan_dapur: string | null;
  catatan_eskalasi_pusat: string | null;
  dieskalasi: boolean;
  tanggal_lapor: string;
  updated_at: string;
}

export interface GizoraDatabase {
  users: User[];
  dapur: Dapur[];
  sekolah: Sekolah[];
  pemasok: Pemasok[];
  bahan_makanan: BahanMakanan[];
  menu: Menu[];
  resep: Resep[];
  persediaan: Persediaan[];
  pengadaan: Pengadaan[];
  detail_pengadaan: DetailPengadaan[];
  penerimaan_bahan: PenerimaanBahan[];
  detail_penerimaan: DetailPenerimaan[];
  batch_persediaan: BatchPersediaan[];
  produksi: Produksi[];
  detail_produksi: DetailProduksi[];
  pemeriksaan_kualitas: PemeriksaanKualitas[];
  distribusi: Distribusi[];
  keluhan: Keluhan[];
  activeUserId: string;
}

export const APPROVAL_THRESHOLD_IDR = 5_000_000;
