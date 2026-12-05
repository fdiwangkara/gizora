"use client";

import React, { useState } from "react";
import { repository } from "@/lib/repository";
import { DEMO_TODAY } from "@/lib/seed";
import {
  APPROVAL_THRESHOLD_IDR,
  type GizoraDatabase,
  type HasilQCBahan,
  type HasilQCMakanan,
  type JenjangSekolah,
  type Keluhan,
  type StatusKeluhan,
  type User,
} from "@/lib/types";
import { daysUntil, formatAngka, formatRupiah, formatTanggal, nowTimeHm } from "@/lib/format";
import {
  AlertBanner,
  DataTable,
  InlineHint,
  NotionModal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
  StatusBadge,
  inputClass,
  labelClass,
} from "@/components/ui";
import { Select } from "@/components/Select";
import { IconPlus } from "@/components/icons";

interface Props {
  db: GizoraDatabase;
  activeUser: User;
  activeTab: string;
  onNavigate: (tab: string) => void;
  onMutate: (fn: (current: GizoraDatabase) => GizoraDatabase, successMsg?: string) => void;
}

export function AdminSppgView({
  db,
  activeUser,
  activeTab,
  onNavigate,
  onMutate,
}: Props) {
  const dapurId = activeUser.dapur_id ?? "";
  const dapur = db.dapur.find((d) => d.id === dapurId);
  const bahanMap = new Map(db.bahan_makanan.map((b) => [b.id, b]));
  const pemasokMap = new Map(db.pemasok.map((p) => [p.id, p]));
  const sekolahMap = new Map(db.sekolah.map((s) => [s.id, s]));
  const menuMap = new Map(db.menu.map((m) => [m.id, m]));

  // Scoped data per dapur_id
  const myStocks = db.persediaan.filter((s) => s.dapur_id === dapurId);
  const myBatches = db.batch_persediaan
    .filter((b) => b.dapur_id === dapurId)
    .sort((a, b) => a.tanggal_kedaluwarsa.localeCompare(b.tanggal_kedaluwarsa));
  const myPengadaan = db.pengadaan.filter((p) => p.dapur_id === dapurId);
  const myPenerimaan = db.penerimaan_bahan.filter((p) => p.dapur_id === dapurId);
  const myProduksi = db.produksi.filter((p) => p.dapur_id === dapurId);
  const myQC = db.pemeriksaan_kualitas.filter((q) => q.dapur_id === dapurId);
  const myDistribusi = db.distribusi.filter((d) => d.dapur_id === dapurId);
  const myKeluhan = db.keluhan.filter((k) => k.dapur_id === dapurId);
  const mySekolah = db.sekolah.filter((s) => s.dapur_id === dapurId && s.status === "Aktif");

  const lowStocks = myStocks.filter((s) => s.stok_tersedia <= s.stok_minimum);
  const nearExpiryBatches = myBatches.filter(
    (b) => b.jumlah_sisa > 0 && daysUntil(b.tanggal_kedaluwarsa, DEMO_TODAY) <= 5
  );
  const todayProd = myProduksi.filter((p) => p.tanggal_produksi === DEMO_TODAY);
  const todayProdTotal = todayProd.reduce((a, p) => a + p.total_porsi, 0);
  const todayDist = myDistribusi.filter((d) => d.tanggal_kirim === DEMO_TODAY);
  const newComplaints = myKeluhan.filter((k) => k.status === "Menunggu");

  const [gudangTab, setGudangTab] = useState<"ringkasan" | "batch">("ringkasan");
  const [penerimaanTab, setPenerimaanTab] = useState<"terima" | "qc">("terima");
  const [formError, setFormError] = useState<string | null>(null);

  const [menuModal, setMenuModal] = useState(false);
  const [resepModal, setResepModal] = useState<{ open: boolean; menuId?: string }>({ open: false });
  const [poModal, setPoModal] = useState(false);
  const [terimaModal, setTerimaModal] = useState(false);
  const [qcBahanModal, setQcBahanModal] = useState(false);
  const [prodModal, setProdModal] = useState(false);
  const [qcMakananModal, setQcMakananModal] = useState(false);
  const [distModal, setDistModal] = useState(false);
  const [replyModal, setReplyModal] = useState<{ open: boolean; keluhan?: Keluhan }>({ open: false });

  if (!dapur) {
    return (
      <AlertBanner message="Akun Admin SPPG ini belum terhubung ke dapur SPPG manapun." />
    );
  }

  // --- DASHBOARD ---
  if (activeTab === "dashboard") {
    return (
      <div>
        <PageHeader
          title={dapur.nama}
          description={`Cakupan: ${dapur.kode} (${dapur.wilayah}) • Kapasitas ${formatAngka(dapur.kapasitas_porsi_harian)} porsi/hari • ${mySekolah.length} sekolah binaan`}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <StatCard
            label="Stok Menipis"
            value={lowStocks.length}
            hint="Perlu pengadaan ulang"
            highlight={lowStocks.length > 0}
          />
          <StatCard
            label="Batch Hampir Kedaluwarsa"
            value={nearExpiryBatches.length}
            hint="<= 5 hari lagi (FEFO)"
            highlight={nearExpiryBatches.length > 0}
          />
          <StatCard
            label="Produksi Hari Ini"
            value={`${formatAngka(todayProdTotal)} / ${formatAngka(dapur.kapasitas_porsi_harian)}`}
            hint={`${todayDist.length} pengiriman hari ini`}
          />
          <StatCard
            label="Keluhan Baru"
            value={newComplaints.length}
            hint="Menunggu balasan dapur"
            highlight={newComplaints.length > 0}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <SectionCard
            title="Prioritas Batch Mendekati Kedaluwarsa"
            subtitle="Gunakan batch terdekat lebih dulu pada saat produksi"
            actions={<SecondaryButton onClick={() => onNavigate("gudang")}>Buka Gudang</SecondaryButton>}
          >
            <DataTable
              caption="Batch hampir kedaluwarsa"
              headers={["Kode Batch", "Bahan", "Sisa", "Kedaluwarsa"]}
              isEmpty={nearExpiryBatches.length === 0}
              emptyText="Belum ada batch yang mendekati kedaluwarsa."
            >
              {nearExpiryBatches.map((b) => {
                const bhn = bahanMap.get(b.bahan_id);
                const sisaHari = daysUntil(b.tanggal_kedaluwarsa, DEMO_TODAY);
                return (
                  <tr key={b.id} className="hover:bg-[#FBFBFA]">
                    <td className="px-3.5 py-2 font-medium whitespace-nowrap">{b.kode_batch}</td>
                    <td className="px-3.5 py-2">{bhn?.nama ?? b.bahan_id}</td>
                    <td className="px-3.5 py-2 tabular-nums whitespace-nowrap">{formatAngka(b.jumlah_sisa)} {bhn?.satuan}</td>
                    <td className="px-3.5 py-2 whitespace-nowrap text-[12px]">
                      {sisaHari <= 2 ? (
                        <StatusBadge status="Kritis" />
                      ) : (
                        <span className="text-[#787774]">{sisaHari} hari lagi</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          </SectionCard>

          <SectionCard
            title="Status Pengadaan Dapur"
            subtitle="Pantauan PO aktif &amp; persetujuan Pusat"
            actions={<SecondaryButton onClick={() => onNavigate("pengadaan")}>Kelola PO</SecondaryButton>}
          >
            <DataTable
              caption="Status pengadaan dapur"
              headers={["No. PO", "Pemasok", "Total", "Status"]}
              isEmpty={myPengadaan.length === 0}
            >
              {myPengadaan.slice(0, 5).map((po) => (
                <tr key={po.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2 font-medium whitespace-nowrap">{po.nomor_po}</td>
                  <td className="px-3.5 py-2 text-[#787774]">{pemasokMap.get(po.pemasok_id)?.nama ?? po.pemasok_id}</td>
                  <td className="px-3.5 py-2 tabular-nums whitespace-nowrap">{formatRupiah(po.total_biaya)}</td>
                  <td className="px-3.5 py-2"><StatusBadge status={po.status} /></td>
                </tr>
              ))}
            </DataTable>
          </SectionCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SectionCard
            title="Produksi Hari Ini"
            subtitle={`Tanggal operasional: ${formatTanggal(DEMO_TODAY)}`}
            actions={<SecondaryButton onClick={() => onNavigate("produksi")}>Produksi</SecondaryButton>}
          >
            <DataTable
              caption="Produksi hari ini"
              headers={["Kode", "Porsi", "Status", "QC Makanan"]}
              isEmpty={todayProd.length === 0}
              emptyText="Belum ada jadwal produksi hari ini."
            >
              {todayProd.map((p) => {
                const qc = repository.getLatestFoodQC(db, p.id);
                return (
                  <tr key={p.id} className="hover:bg-[#FBFBFA]">
                    <td className="px-3.5 py-2 font-medium whitespace-nowrap">{p.kode_produksi}</td>
                    <td className="px-3.5 py-2 tabular-nums">{formatAngka(p.total_porsi)}</td>
                    <td className="px-3.5 py-2"><StatusBadge status={p.status} /></td>
                    <td className="px-3.5 py-2">
                      {qc ? <StatusBadge status={qc.hasil} /> : <span className="text-[#787774] text-[12px]">Belum QC</span>}
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          </SectionCard>

          <SectionCard
            title="Keluhan Sekolah Terbaru"
            subtitle="Tanggapi laporan sekolah pengampu"
            actions={<SecondaryButton onClick={() => onNavigate("keluhan")}>Buka Keluhan</SecondaryButton>}
          >
            <DataTable
              caption="Keluhan terbaru dapur"
              headers={["Kode", "Sekolah", "Judul", "Status"]}
              isEmpty={myKeluhan.length === 0}
              emptyText="Belum ada keluhan masuk."
            >
              {myKeluhan.slice(0, 5).map((k) => (
                <tr key={k.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2 font-medium whitespace-nowrap">{k.kode_keluhan}</td>
                  <td className="px-3.5 py-2 text-[#787774]">{sekolahMap.get(k.sekolah_id)?.nama ?? k.sekolah_id}</td>
                  <td className="px-3.5 py-2">{k.judul}</td>
                  <td className="px-3.5 py-2"><StatusBadge status={k.status} /></td>
                </tr>
              ))}
            </DataTable>
          </SectionCard>
        </div>
      </div>
    );
  }

  // --- MENU & RESEP ---
  if (activeTab === "menu") {
    return (
      <div>
        <PageHeader
          title="Menu &amp; Resep"
          description="Standar menu harian dan komposisi bahan per porsi (unik per menu dan bahan)."
          actions={
            <PrimaryButton onClick={() => { setFormError(null); setMenuModal(true); }}>
              <IconPlus className="w-3.5 h-3.5" />
              <span>Tambah Menu</span>
            </PrimaryButton>
          }
        />

        <div className="space-y-4">
          {db.menu.map((m) => {
            const resepItems = db.resep.filter((r) => r.menu_id === m.id);
            const estCost = resepItems.reduce((acc, r) => {
              const b = bahanMap.get(r.bahan_id);
              return acc + (b ? b.harga_referensi * r.jumlah_per_porsi : 0);
            }, 0);

            return (
              <SectionCard
                key={m.id}
                title={m.nama}
                subtitle={`Jenjang ${m.kategori_usia} • ${m.kalori_kkal} kkal • ${m.protein_g}g protein • Estimasi bahan ${formatRupiah(Math.round(estCost))}/porsi`}
                actions={
                  <SecondaryButton
                    onClick={() => {
                      setFormError(null);
                      setResepModal({ open: true, menuId: m.id });
                    }}
                  >
                    <IconPlus className="w-3.5 h-3.5" />
                    <span>Tambah Bahan</span>
                  </SecondaryButton>
                }
              >
                {resepItems.length === 0 ? (
                  <div className="mb-3">
                    <InlineHint tone="warn">
                      Menu ini belum memiliki bahan resep. Tambahkan minimal 1 bahan agar pemotongan stok gudang berjalan saat produksi.
                    </InlineHint>
                  </div>
                ) : null}
                <DataTable
                  caption={`Komposisi resep ${m.nama}`}
                  headers={["Bahan Makanan", "Takaran / Porsi", "Satuan", "Aksi"]}
                  isEmpty={resepItems.length === 0}
                  emptyText="Belum ada bahan dalam resep ini."
                >
                  {resepItems.map((r) => (
                    <tr key={r.id} className="hover:bg-[#FBFBFA]">
                      <td className="px-3.5 py-2 font-medium">{bahanMap.get(r.bahan_id)?.nama ?? r.bahan_id}</td>
                      <td className="px-3.5 py-2 tabular-nums">{r.jumlah_per_porsi}</td>
                      <td className="px-3.5 py-2 text-[#787774]">{r.satuan}</td>
                      <td className="px-3.5 py-2">
                        <SecondaryButton
                          onClick={() =>
                            onMutate(
                              (cur) => repository.deleteResepItem(cur, r.id),
                              "Bahan dihapus dari resep."
                            )
                          }
                        >
                          Hapus
                        </SecondaryButton>
                      </td>
                    </tr>
                  ))}
                </DataTable>
              </SectionCard>
            );
          })}
        </div>

        <NotionModal open={menuModal} onClose={() => setMenuModal(false)} title="Tambah Menu Baru">
          <CreateMenuForm
            error={formError}
            onError={setFormError}
            onClose={() => setMenuModal(false)}
            onSubmit={(payload) => {
              onMutate(
                (cur) => repository.createMenu(cur, payload),
                "Menu baru berhasil ditambahkan."
              );
              setMenuModal(false);
            }}
          />
        </NotionModal>

        <NotionModal
          open={resepModal.open}
          onClose={() => setResepModal({ open: false })}
          title={`Tambah Bahan Resep — ${resepModal.menuId ? menuMap.get(resepModal.menuId)?.nama : ""}`}
        >
          {resepModal.menuId ? (
            <AddResepForm
              db={db}
              menuId={resepModal.menuId}
              error={formError}
              onError={setFormError}
              onClose={() => setResepModal({ open: false })}
              onSubmit={(payload) => {
                onMutate(
                  (cur) => repository.addResepItem(cur, payload),
                  "Bahan ditambahkan ke resep."
                );
                setResepModal({ open: false });
              }}
            />
          ) : null}
        </NotionModal>
      </div>
    );
  }

  // --- GUDANG ---
  if (activeTab === "gudang") {
    return (
      <div>
        <PageHeader
          title={`Gudang & Batch — ${dapur.kode}`}
          description="Total stok tersedia per bahan (unik per dapur &amp; bahan) serta daftar batch berdasarkan kedaluwarsa (FEFO)."
        />

        <div className="flex gap-1 mb-4 border-b border-[#E6E5E0] pb-2" role="tablist" aria-label="Tampilan gudang">
          {(
            [
              ["ringkasan", `Ringkasan Stok (${myStocks.length})`],
              ["batch", `Daftar Batch FEFO (${myBatches.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={gudangTab === id}
              onClick={() => setGudangTab(id)}
              className={`rounded px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                gudangTab === id
                  ? "bg-[#F0FDF4] text-[#15803D]"
                  : "text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {gudangTab === "ringkasan" ? (
          <DataTable
            caption="Ringkasan stok gudang dapur"
            headers={["Kode", "Nama Bahan", "Stok Tersedia", "Stok Minimum", "Kondisi", "Diperbarui"]}
            isEmpty={myStocks.length === 0}
          >
            {myStocks.map((s) => {
              const b = bahanMap.get(s.bahan_id);
              const isLow = s.stok_tersedia <= s.stok_minimum;
              return (
                <tr key={s.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{b?.kode ?? "-"}</td>
                  <td className="px-3.5 py-2.5 font-medium">{b?.nama ?? s.bahan_id}</td>
                  <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">
                    {formatAngka(s.stok_tersedia)} {b?.satuan}
                  </td>
                  <td className="px-3.5 py-2.5 tabular-nums text-[#787774] whitespace-nowrap">
                    {formatAngka(s.stok_minimum)} {b?.satuan}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {isLow ? (
                      <StatusBadge status="Kritis" />
                    ) : (
                      <span className="text-[12px] text-[#787774]">Cukup</span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(s.updated_at)}</td>
                </tr>
              );
            })}
          </DataTable>
        ) : (
          <DataTable
            caption="Daftar batch persediaan FEFO"
            headers={["Kode Batch", "Bahan", "Jumlah Awal", "Sisa Stok", "Tgl Masuk", "Kedaluwarsa", "Keterangan"]}
            isEmpty={myBatches.length === 0}
          >
            {myBatches.map((b) => {
              const bhn = bahanMap.get(b.bahan_id);
              const days = daysUntil(b.tanggal_kedaluwarsa, DEMO_TODAY);
              return (
                <tr key={b.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{b.kode_batch}</td>
                  <td className="px-3.5 py-2.5">{bhn?.nama ?? b.bahan_id}</td>
                  <td className="px-3.5 py-2.5 tabular-nums text-[#787774] whitespace-nowrap">{formatAngka(b.jumlah_awal)} {bhn?.satuan}</td>
                  <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatAngka(b.jumlah_sisa)} {bhn?.satuan}</td>
                  <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(b.tanggal_masuk)}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">{formatTanggal(b.tanggal_kedaluwarsa)}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap text-[12px]">
                    {b.jumlah_sisa <= 0 ? (
                      <span className="text-[#787774]">Habis terpakai</span>
                    ) : days <= 2 ? (
                      <StatusBadge status="Kritis" />
                    ) : days <= 5 ? (
                      <span className="text-[#37352F] font-medium">{days} hari lagi</span>
                    ) : (
                      <span className="text-[#787774]">Normal</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </DataTable>
        )}
      </div>
    );
  }

  // --- PENGADAAN ---
  if (activeTab === "pengadaan") {
    return (
      <div>
        <PageHeader
          title={`Pengadaan Bahan — ${dapur.kode}`}
          description={`PO > ${formatRupiah(APPROVAL_THRESHOLD_IDR)} otomatis berstatus Menunggu Persetujuan Pusat. Pemasok Nonaktif dinonaktifkan pada pilihan PO.`}
          actions={
            <PrimaryButton onClick={() => { setFormError(null); setPoModal(true); }}>
              <IconPlus className="w-3.5 h-3.5" />
              <span>Buat Pengadaan</span>
            </PrimaryButton>
          }
        />

        <DataTable
          caption="Daftar pengadaan dapur"
          headers={["No. PO", "Tanggal", "Pemasok", "Total Biaya", "Status", "Catatan", "Aksi"]}
          isEmpty={myPengadaan.length === 0}
        >
          {myPengadaan.map((po) => {
            const canCancel = po.status === "Menunggu Persetujuan" || po.status === "Dipesan";
            return (
              <tr key={po.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{po.nomor_po}</td>
                <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(po.tanggal_pengadaan)}</td>
                <td className="px-3.5 py-2.5">{pemasokMap.get(po.pemasok_id)?.nama ?? po.pemasok_id}</td>
                <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatRupiah(po.total_biaya)}</td>
                <td className="px-3.5 py-2.5"><StatusBadge status={po.status} /></td>
                <td className="px-3.5 py-2.5 text-[#787774] max-w-xs truncate">{po.catatan_persetujuan ?? po.catatan_pengajuan}</td>
                <td className="px-3.5 py-2.5">
                  {canCancel ? (
                    <SecondaryButton
                      onClick={() =>
                        onMutate(
                          (cur) => repository.cancelPengadaan(cur, po.id),
                          `PO ${po.nomor_po} dibatalkan.`
                        )
                      }
                    >
                      Batalkan
                    </SecondaryButton>
                  ) : (
                    <span className="text-[12px] text-[#787774]">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </DataTable>

        <NotionModal
          open={poModal}
          onClose={() => setPoModal(false)}
          title="Buat Purchase Order (PO)"
          subtitle={`Dapur ${dapur.nama} • Total > ${formatRupiah(APPROVAL_THRESHOLD_IDR)} butuh persetujuan Pusat.`}
          maxWidth="max-w-2xl"
        >
          <CreatePengadaanForm
            db={db}
            dapurId={dapurId}
            userId={activeUser.id}
            error={formError}
            onError={setFormError}
            onClose={() => setPoModal(false)}
            onSubmit={(nextFn) => {
              onMutate(nextFn, "Pengajuan pengadaan berhasil dibuat.");
              setPoModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  // --- PENERIMAAN & QC BAHAN ---
  if (activeTab === "penerimaan") {
    const myPenerimaanIds = new Set(myPenerimaan.map((p) => p.id));
    const myDetailPenerimaan = db.detail_penerimaan.filter((d) => myPenerimaanIds.has(d.penerimaan_id));
    const qcBahanList = myQC.filter((q) => q.jenis === "Bahan Baku");
    const readyPos = myPengadaan.filter(
      (p) => p.status === "Dipesan" || p.status === "Sebagian Diterima"
    );

    return (
      <div>
        <PageHeader
          title={`Penerimaan & QC Bahan — ${dapur.kode}`}
          description="Catat penerimaan dari PO berstatus Dipesan/Sebagian Diterima (batch dibuat hanya untuk item diterima), lalu periksa mutu bahan."
          actions={
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                disabled={myDetailPenerimaan.length === 0}
                onClick={() => { setFormError(null); setQcBahanModal(true); }}
              >
                Catat QC Bahan
              </SecondaryButton>
              <PrimaryButton
                disabled={readyPos.length === 0}
                onClick={() => { setFormError(null); setTerimaModal(true); }}
              >
                <IconPlus className="w-3.5 h-3.5" />
                <span>Catat Penerimaan</span>
              </PrimaryButton>
            </div>
          }
        />

        {readyPos.length === 0 ? (
          <div className="mb-4">
            <InlineHint>
              Saat ini tidak ada PO berstatus <strong>Dipesan</strong> atau <strong>Sebagian Diterima</strong>. Buat pengadaan baru atau tunggu persetujuan Pusat pada tab Pengadaan.
            </InlineHint>
          </div>
        ) : null}

        <div className="flex gap-1 mb-4 border-b border-[#E6E5E0] pb-2" role="tablist" aria-label="Penerimaan dan QC bahan">
          {(
            [
              ["terima", `Riwayat Penerimaan (${myDetailPenerimaan.length})`],
              ["qc", `QC Bahan Baku (${qcBahanList.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={penerimaanTab === id}
              onClick={() => setPenerimaanTab(id)}
              className={`rounded px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                penerimaanTab === id
                  ? "bg-[#F0FDF4] text-[#15803D]"
                  : "text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {penerimaanTab === "terima" ? (
          <DataTable
            caption="Rincian penerimaan bahan baku"
            headers={["Surat Jalan", "Tanggal", "Bahan", "Diterima (Masuk Batch)", "Ditolak", "Kedaluwarsa", "QC"]}
            isEmpty={myDetailPenerimaan.length === 0}
          >
            {myDetailPenerimaan.map((dp) => {
              const hdr = myPenerimaan.find((h) => h.id === dp.penerimaan_id);
              const bhn = bahanMap.get(dp.bahan_id);
              const qc = qcBahanList.find((q) => q.detail_penerimaan_id === dp.id);
              return (
                <tr key={dp.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{hdr?.nomor_surat_jalan ?? "-"}</td>
                  <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(hdr?.tanggal_terima)}</td>
                  <td className="px-3.5 py-2.5">{bhn?.nama ?? dp.bahan_id}</td>
                  <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatAngka(dp.jumlah_diterima)} {bhn?.satuan}</td>
                  <td className="px-3.5 py-2.5 tabular-nums text-[#787774] whitespace-nowrap">{formatAngka(dp.jumlah_ditolak)} {bhn?.satuan}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">{formatTanggal(dp.tanggal_kedaluwarsa)}</td>
                  <td className="px-3.5 py-2.5">
                    {qc ? <StatusBadge status={qc.hasil} /> : <span className="text-[#787774] text-[12px]">Belum QC</span>}
                  </td>
                </tr>
              );
            })}
          </DataTable>
        ) : (
          <DataTable
            caption="Daftar pemeriksaan kualitas bahan baku"
            headers={["Tanggal", "Surat Jalan", "Bahan", "Hasil", "Pemeriksa", "Catatan"]}
            isEmpty={qcBahanList.length === 0}
          >
            {qcBahanList.map((q) => {
              const dp = db.detail_penerimaan.find((d) => d.id === q.detail_penerimaan_id);
              const hdr = dp ? db.penerimaan_bahan.find((h) => h.id === dp.penerimaan_id) : null;
              const bhn = dp ? bahanMap.get(dp.bahan_id) : null;
              return (
                <tr key={q.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(q.tanggal_periksa)}</td>
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{hdr?.nomor_surat_jalan ?? q.detail_penerimaan_id}</td>
                  <td className="px-3.5 py-2.5">{bhn?.nama ?? "-"}</td>
                  <td className="px-3.5 py-2.5"><StatusBadge status={q.hasil} /></td>
                  <td className="px-3.5 py-2.5 text-[#787774]">{q.pemeriksa}</td>
                  <td className="px-3.5 py-2.5">{q.catatan}</td>
                </tr>
              );
            })}
          </DataTable>
        )}

        <NotionModal
          open={terimaModal}
          onClose={() => setTerimaModal(false)}
          title="Catat Penerimaan Bahan Baku"
          subtitle="Batch stok gudang hanya dibuat untuk item dengan jumlah diterima > 0."
          maxWidth="max-w-2xl"
        >
          <PenerimaanForm
            db={db}
            dapurId={dapurId}
            receiverName={activeUser.nama}
            error={formError}
            onError={setFormError}
            onClose={() => setTerimaModal(false)}
            onSubmit={(nextFn) => {
              onMutate(nextFn, "Penerimaan bahan tercatat dan batch stok ditambahkan.");
              setTerimaModal(false);
            }}
          />
        </NotionModal>

        <NotionModal
          open={qcBahanModal}
          onClose={() => setQcBahanModal(false)}
          title="QC Bahan Baku"
          subtitle="Terhubung ke Detail Penerimaan (produksi_id: null)."
        >
          <QcBahanForm
            db={db}
            myPenerimaan={myPenerimaan}
            myDetailPenerimaan={myDetailPenerimaan}
            dapurId={dapurId}
            defaultInspector={activeUser.nama}
            error={formError}
            onError={setFormError}
            onClose={() => setQcBahanModal(false)}
            onSubmit={(nextFn) => {
              onMutate(nextFn, "Hasil QC Bahan Baku tersimpan.");
              setQcBahanModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  // --- PRODUKSI ---
  if (activeTab === "produksi") {
    const pctCap = Math.min(100, Math.round((todayProdTotal / dapur.kapasitas_porsi_harian) * 100));
    return (
      <div>
        <PageHeader
          title={`Produksi Harian — ${dapur.kode}`}
          description="Jadwalkan produksi sesuai kapasitas harian dapur. Menekan Mulai Masak otomatis memotong batch persediaan secara FEFO."
          actions={
            <PrimaryButton onClick={() => { setFormError(null); setProdModal(true); }}>
              <IconPlus className="w-3.5 h-3.5" />
              <span>Jadwalkan Produksi</span>
            </PrimaryButton>
          }
        />

        <div className="mb-5 rounded-md border border-[#E6E5E0] bg-[#FBFBFA] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] mb-2">
            <span className="font-medium">Kapasitas Produksi Hari Ini ({formatTanggal(DEMO_TODAY)})</span>
            <span className="tabular-nums font-semibold">
              {formatAngka(todayProdTotal)} / {formatAngka(dapur.kapasitas_porsi_harian)} porsi ({pctCap}%)
            </span>
          </div>
          <div className="h-2 w-full rounded bg-[#E6E5E0] overflow-hidden">
            <div className="h-full bg-[#16A34A]" style={{ width: `${pctCap}%` }} />
          </div>
        </div>

        <DataTable
          caption="Daftar produksi dapur"
          headers={["Kode Produksi", "Tanggal", "Rincian Menu", "Total Porsi", "Status", "QC Makanan", "Aksi"]}
          isEmpty={myProduksi.length === 0}
        >
          {myProduksi.map((p) => {
            const dets = db.detail_produksi.filter((d) => d.produksi_id === p.id);
            const qc = repository.getLatestFoodQC(db, p.id);
            return (
              <tr key={p.id} className="hover:bg-[#FBFBFA] align-top">
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{p.kode_produksi}</td>
                <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(p.tanggal_produksi)}</td>
                <td className="px-3.5 py-2.5">
                  {dets.map((d) => (
                    <div key={d.id} className="text-[12px]">
                      {menuMap.get(d.menu_id)?.nama ?? d.menu_id} ({formatAngka(d.jumlah_porsi)})
                    </div>
                  ))}
                </td>
                <td className="px-3.5 py-2.5 tabular-nums font-medium">{formatAngka(p.total_porsi)}</td>
                <td className="px-3.5 py-2.5"><StatusBadge status={p.status} /></td>
                <td className="px-3.5 py-2.5">
                  {qc ? <StatusBadge status={qc.hasil} /> : <span className="text-[12px] text-[#787774]">Belum QC</span>}
                </td>
                <td className="px-3.5 py-2.5">
                  {p.status === "Dijadwalkan" ? (
                    <PrimaryButton
                      onClick={() =>
                        onMutate(
                          (cur) => repository.startProduksi(cur, p.id),
                          `Produksi ${p.kode_produksi} dimulai. Stok bahan dipotong secara FEFO.`
                        )
                      }
                    >
                      Mulai Masak
                    </PrimaryButton>
                  ) : p.status === "Diproses" ? (
                    <PrimaryButton
                      onClick={() =>
                        onMutate(
                          (cur) => repository.completeProduksi(cur, p.id),
                          `Produksi ${p.kode_produksi} selesai. Lanjutkan ke QC Makanan sebelum kirim.`
                        )
                      }
                    >
                      Tandai Selesai
                    </PrimaryButton>
                  ) : (
                    <span className="text-[12px] text-[#787774]">Selesai</span>
                  )}
                </td>
              </tr>
            );
          })}
        </DataTable>

        <NotionModal
          open={prodModal}
          onClose={() => setProdModal(false)}
          title="Jadwalkan Produksi Baru"
          subtitle={`Batas harian ${dapur.nama}: ${formatAngka(dapur.kapasitas_porsi_harian)} porsi.`}
        >
          <CreateProduksiForm
            db={db}
            dapurId={dapurId}
            userId={activeUser.id}
            error={formError}
            onError={setFormError}
            onClose={() => setProdModal(false)}
            onSubmit={(nextFn) => {
              onMutate(nextFn, "Jadwal produksi berhasil dibuat.");
              setProdModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  // --- QC MAKANAN MATANG ---
  if (activeTab === "qc-makanan") {
    const qcMakananList = myQC.filter((q) => q.jenis === "Makanan Matang");
    const completedProds = myProduksi.filter((p) => p.status === "Selesai");

    return (
      <div>
        <PageHeader
          title={`QC Makanan Matang — ${dapur.kode}`}
          description="Catat suhu inti dan kelayakan makanan dari produksi Selesai. Hasil Ditolak memblokir pembuatan distribusi."
          actions={
            <PrimaryButton
              disabled={completedProds.length === 0}
              onClick={() => { setFormError(null); setQcMakananModal(true); }}
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Catat QC Makanan</span>
            </PrimaryButton>
          }
        />

        {completedProds.length === 0 ? (
          <div className="mb-4">
            <InlineHint>
              Belum ada produksi berstatus <strong>Selesai</strong>. Selesaikan proses masak di menu Produksi terlebih dahulu sebelum mencatat QC Makanan.
            </InlineHint>
          </div>
        ) : null}

        <DataTable
          caption="Daftar pemeriksaan kualitas makanan matang"
          headers={["Tanggal", "Kode Produksi", "Suhu Inti", "Hasil", "Status Kirim", "Pemeriksa", "Catatan"]}
          isEmpty={qcMakananList.length === 0}
        >
          {qcMakananList.map((q) => {
            const prd = myProduksi.find((p) => p.id === q.produksi_id);
            return (
              <tr key={q.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(q.tanggal_periksa)}</td>
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{prd?.kode_produksi ?? q.produksi_id}</td>
                <td className="px-3.5 py-2.5 tabular-nums font-medium">{q.suhu_makanan !== null ? `${q.suhu_makanan}°C` : "-"}</td>
                <td className="px-3.5 py-2.5"><StatusBadge status={q.hasil} /></td>
                <td className="px-3.5 py-2.5 text-[12px] text-[#787774] whitespace-nowrap">
                  {q.hasil === "Ditolak" ? "Distribusi Diblokir" : "Layak Dikirim"}
                </td>
                <td className="px-3.5 py-2.5 text-[#787774]">{q.pemeriksa}</td>
                <td className="px-3.5 py-2.5">{q.catatan}</td>
              </tr>
            );
          })}
        </DataTable>

        <NotionModal
          open={qcMakananModal}
          onClose={() => setQcMakananModal(false)}
          title="Catat QC Makanan Matang"
          subtitle="Terhubung ke Produksi Selesai (detail_penerimaan_id: null). Hasil Ditolak memblokir distribusi."
        >
          <QcMakananForm
            completedProds={completedProds}
            dapurId={dapurId}
            defaultInspector={activeUser.nama}
            error={formError}
            onError={setFormError}
            onClose={() => setQcMakananModal(false)}
            onSubmit={(nextFn) => {
              onMutate(nextFn, "Hasil QC Makanan Matang tersimpan.");
              setQcMakananModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  // --- DISTRIBUSI ---
  if (activeTab === "distribusi") {
    const completedProds = myProduksi.filter((p) => p.status === "Selesai");
    return (
      <div>
        <PageHeader
          title={`Distribusi ke Sekolah — ${dapur.kode}`}
          description="Syarat kirim: produksi berstatus Selesai, QC Makanan Matang berstatus Lolos, dan jumlah tidak melebihi porsi hasil produksi."
          actions={
            <PrimaryButton
              disabled={completedProds.length === 0 || mySekolah.length === 0}
              onClick={() => { setFormError(null); setDistModal(true); }}
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Buat Pengiriman</span>
            </PrimaryButton>
          }
        />

        {completedProds.length === 0 ? (
          <div className="mb-4">
            <InlineHint>
              Belum ada produksi Selesai untuk dikirim. Selesaikan produksi dan pastikan QC Makanan Matang berstatus <strong>Lolos</strong>.
            </InlineHint>
          </div>
        ) : null}

        <DataTable
          caption="Daftar distribusi makanan"
          headers={["Kode", "Tanggal & Jam", "Produksi", "Sekolah Tujuan", "Dikirim", "Diterima", "Status"]}
          isEmpty={myDistribusi.length === 0}
        >
          {myDistribusi.map((d) => {
            const prd = myProduksi.find((p) => p.id === d.produksi_id);
            return (
              <tr key={d.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode_distribusi}</td>
                <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">
                  {formatTanggal(d.tanggal_kirim)} • {d.waktu_kirim}
                </td>
                <td className="px-3.5 py-2.5 whitespace-nowrap">{prd?.kode_produksi ?? d.produksi_id}</td>
                <td className="px-3.5 py-2.5">{sekolahMap.get(d.sekolah_id)?.nama ?? d.sekolah_id}</td>
                <td className="px-3.5 py-2.5 tabular-nums font-medium">{formatAngka(d.jumlah_porsi_dikirim)}</td>
                <td className="px-3.5 py-2.5 tabular-nums">
                  {d.jumlah_porsi_diterima !== null ? formatAngka(d.jumlah_porsi_diterima) : "—"}
                </td>
                <td className="px-3.5 py-2.5"><StatusBadge status={d.status} /></td>
              </tr>
            );
          })}
        </DataTable>

        <NotionModal
          open={distModal}
          onClose={() => setDistModal(false)}
          title="Buat Pengiriman Distribusi"
          subtitle="Hanya produksi Selesai dengan QC Makanan Lolos yang dapat dikirim."
        >
          <CreateDistribusiForm
            db={db}
            dapurId={dapurId}
            sekolahList={mySekolah}
            error={formError}
            onError={setFormError}
            onClose={() => setDistModal(false)}
            onSubmit={(nextFn) => {
              onMutate(nextFn, "Pengiriman distribusi berhasil dibuat.");
              setDistModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  // --- KELUHAN ---
  return (
    <div>
      <PageHeader
        title={`Keluhan Sekolah — ${dapur.kode}`}
        description="Berikan tanggapan resmi dapur untuk laporan dari sekolah pengampu."
      />

      <DataTable
        caption="Daftar keluhan untuk dapur SPPG"
        headers={["Kode", "Tanggal", "Sekolah", "Kategori & Keluhan", "Status", "Aksi"]}
        isEmpty={myKeluhan.length === 0}
      >
        {myKeluhan.map((k) => (
          <tr key={k.id} className="hover:bg-[#FBFBFA] align-top">
            <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{k.kode_keluhan}</td>
            <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(k.tanggal_lapor)}</td>
            <td className="px-3.5 py-2.5">{sekolahMap.get(k.sekolah_id)?.nama ?? k.sekolah_id}</td>
            <td className="px-3.5 py-2.5 max-w-md">
              <div className="text-[11px] uppercase tracking-wide text-[#787774]">{k.kategori}</div>
              <div className="font-medium mt-0.5">{k.judul}</div>
              <div className="text-[12px] text-[#787774] mt-0.5">{k.deskripsi}</div>
              {k.balasan_dapur ? (
                <div className="mt-1.5 text-[12px] border-l-2 border-[#16A34A] pl-2">
                  Balasan Dapur: {k.balasan_dapur}
                </div>
              ) : null}
              {k.catatan_eskalasi_pusat ? (
                <div className="mt-1 text-[12px] border-l-2 border-[#37352F] pl-2 text-[#37352F]">
                  Eskalasi Pusat: {k.catatan_eskalasi_pusat}
                </div>
              ) : null}
            </td>
            <td className="px-3.5 py-2.5"><StatusBadge status={k.status} /></td>
            <td className="px-3.5 py-2.5">
              <SecondaryButton onClick={() => { setFormError(null); setReplyModal({ open: true, keluhan: k }); }}>
                Tanggapi
              </SecondaryButton>
            </td>
          </tr>
        ))}
      </DataTable>

      <NotionModal
        open={replyModal.open}
        onClose={() => setReplyModal({ open: false })}
        title={`Tanggapi Keluhan ${replyModal.keluhan?.kode_keluhan ?? ""}`}
        subtitle={replyModal.keluhan?.judul}
      >
        {replyModal.keluhan ? (
          <ReplyKeluhanForm
            keluhan={replyModal.keluhan}
            error={formError}
            onError={setFormError}
            onClose={() => setReplyModal({ open: false })}
            onSubmit={(payload) => {
              onMutate(
                (cur) => repository.replyKeluhan(cur, payload),
                "Balasan dapur tersimpan."
              );
              setReplyModal({ open: false });
            }}
          />
        ) : null}
      </NotionModal>
    </div>
  );
}

// --- SUB-FORM COMPONENTS ---

function CreateMenuForm({
  error,
  onError,
  onClose,
  onSubmit,
}: {
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (payload: {
    nama: string;
    kategori_usia: JenjangSekolah;
    kalori_kkal: number;
    protein_g: number;
  }) => void;
}) {
  const [nama, setNama] = useState("");
  const [jenjang, setJenjang] = useState<JenjangSekolah>("SD");
  const [kalori, setKalori] = useState(550);
  const [protein, setProtein] = useState(22);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSubmit({ nama, kategori_usia: jenjang, kalori_kkal: kalori, protein_g: protein });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menambah menu.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="mnu-nama" className={labelClass}>Nama Menu</label>
        <input id="mnu-nama" required value={nama} onChange={(e) => setNama(e.target.value)} className={inputClass} placeholder="Nasi Ikan Fillet & Tumis Buncis" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="mnu-jenjang" className={labelClass}>Kategori Usia</label>
          <Select
            id="mnu-jenjang"
            value={jenjang}
            onChange={(v) => setJenjang(v as JenjangSekolah)}
            searchable={false}
            options={[
              { value: "SD", label: "SD" },
              { value: "SMP", label: "SMP" },
              { value: "SMA", label: "SMA" },
            ]}
          />
        </div>
        <div>
          <label htmlFor="mnu-kalori" className={labelClass}>Kalori (kkal)</label>
          <input id="mnu-kalori" type="number" min={100} required value={kalori} onChange={(e) => setKalori(Number(e.target.value))} className={inputClass} />
        </div>
        <div>
          <label htmlFor="mnu-protein" className={labelClass}>Protein (g)</label>
          <input id="mnu-protein" type="number" min={1} required value={protein} onChange={(e) => setProtein(Number(e.target.value))} className={inputClass} />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Simpan Menu</PrimaryButton>
      </div>
    </form>
  );
}

function AddResepForm({
  db,
  menuId,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  menuId: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (payload: { menu_id: string; bahan_id: string; jumlah_per_porsi: number }) => void;
}) {
  const existingBahanIds = new Set(
    db.resep.filter((r) => r.menu_id === menuId).map((r) => r.bahan_id)
  );
  const firstUnused = db.bahan_makanan.find((b) => !existingBahanIds.has(b.id));
  const [bahanId, setBahanId] = useState(firstUnused?.id ?? db.bahan_makanan[0]?.id ?? "");
  const [jumlah, setJumlah] = useState(0.05);
  const isDuplicate = existingBahanIds.has(bahanId);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSubmit({ menu_id: menuId, bahan_id: bahanId, jumlah_per_porsi: jumlah });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menambah bahan resep.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="rsp-bahan" className={labelClass}>Bahan Makanan</label>
        <Select
          id="rsp-bahan"
          value={bahanId}
          onChange={setBahanId}
          options={db.bahan_makanan.map((b) => {
            const used = existingBahanIds.has(b.id);
            return {
              value: b.id,
              label: `${b.nama} (${b.satuan})`,
              hint: used ? "Sudah ada" : b.kategori,
              disabled: used,
            };
          })}
        />
      </div>
      {isDuplicate ? (
        <InlineHint tone="warn">
          Semua bahan pada daftar sudah terdaftar di resep ini atau bahan terpilih sudah digunakan.
        </InlineHint>
      ) : null}
      <div>
        <label htmlFor="rsp-jumlah" className={labelClass}>Takaran per Porsi</label>
        <input
          id="rsp-jumlah"
          type="number"
          step="0.001"
          min="0.001"
          required
          value={jumlah}
          onChange={(e) => setJumlah(Number(e.target.value))}
          className={inputClass}
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit" disabled={isDuplicate}>Simpan Resep</PrimaryButton>
      </div>
    </form>
  );
}

function CreatePengadaanForm({
  db,
  dapurId,
  userId,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  dapurId: string;
  userId: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (fn: (cur: GizoraDatabase) => GizoraDatabase) => void;
}) {
  const activePemasok = db.pemasok.filter((p) => p.status === "Aktif");
  const [pemasokId, setPemasokId] = useState(activePemasok[0]?.id ?? "");
  const [catatan, setCatatan] = useState("");
  const [lines, setLines] = useState([
    {
      bahan_id: db.bahan_makanan[0]?.id ?? "",
      jumlah_diminta: 50,
      harga_satuan: db.bahan_makanan[0]?.harga_referensi ?? 15000,
    },
  ]);

  const totalBiaya = lines.reduce(
    (acc, l) => acc + Math.round((Number(l.jumlah_diminta) || 0) * (Number(l.harga_satuan) || 0)),
    0
  );
  const needsApproval = totalBiaya > APPROVAL_THRESHOLD_IDR;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSubmit((cur) =>
            repository.createPengadaan(cur, {
              dapur_id: dapurId,
              pemasok_id: pemasokId,
              tanggal_pengadaan: DEMO_TODAY,
              catatan_pengajuan: catatan,
              created_by: userId,
              items: lines,
            })
          );
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal membuat pengadaan.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="po-pemasok" className={labelClass}>Pemasok Bahan</label>
        <Select
          id="po-pemasok"
          value={pemasokId}
          onChange={setPemasokId}
          options={db.pemasok.map((p) => ({
            value: p.id,
            label: p.nama,
            hint: p.status === "Nonaktif" ? "Nonaktif (Diblokir)" : p.kategori,
            disabled: p.status === "Nonaktif",
          }))}
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-[#37352F]">Daftar Bahan Makanan</span>
          <SecondaryButton
            type="button"
            onClick={() => {
              const nextBahan =
                db.bahan_makanan.find((b) => !lines.some((l) => l.bahan_id === b.id)) ??
                db.bahan_makanan[0];
              if (!nextBahan) return;
              setLines([
                ...lines,
                {
                  bahan_id: nextBahan.id,
                  jumlah_diminta: 20,
                  harga_satuan: nextBahan.harga_referensi,
                },
              ]);
            }}
          >
            <IconPlus className="w-3.5 h-3.5" />
            <span>Tambah Baris</span>
          </SecondaryButton>
        </div>

        {lines.map((line, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-2 items-end rounded border border-[#E6E5E0] bg-[#FBFBFA] p-2.5">
            <div className="col-span-12 sm:col-span-5">
              <label htmlFor={`po-bhn-${idx}`} className={labelClass}>Bahan</label>
              <Select
                id={`po-bhn-${idx}`}
                value={line.bahan_id}
                onChange={(val) => {
                  const chosen = db.bahan_makanan.find((b) => b.id === val);
                  setLines(
                    lines.map((l, i) =>
                      i === idx
                        ? {
                            ...l,
                            bahan_id: val,
                            harga_satuan: chosen?.harga_referensi ?? l.harga_satuan,
                          }
                        : l
                    )
                  );
                }}
                options={db.bahan_makanan.map((b) => ({
                  value: b.id,
                  label: `${b.nama} (${b.satuan})`,
                  hint: formatRupiah(b.harga_referensi),
                }))}
              />
            </div>
            <div className="col-span-5 sm:col-span-3">
              <label htmlFor={`po-qty-${idx}`} className={labelClass}>Jumlah</label>
              <input
                id={`po-qty-${idx}`}
                type="number"
                step="0.1"
                min="0.1"
                value={line.jumlah_diminta}
                onChange={(e) =>
                  setLines(lines.map((l, i) => (i === idx ? { ...l, jumlah_diminta: Number(e.target.value) } : l)))
                }
                className={inputClass}
              />
            </div>
            <div className="col-span-5 sm:col-span-3">
              <label htmlFor={`po-hrg-${idx}`} className={labelClass}>Harga / Unit</label>
              <input
                id={`po-hrg-${idx}`}
                type="number"
                min="100"
                value={line.harga_satuan}
                onChange={(e) =>
                  setLines(lines.map((l, i) => (i === idx ? { ...l, harga_satuan: Number(e.target.value) } : l)))
                }
                className={inputClass}
              />
            </div>
            <div className="col-span-2 sm:col-span-1 flex justify-end">
              {lines.length > 1 ? (
                <SecondaryButton
                  type="button"
                  aria-label="Hapus baris"
                  onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                >
                  ×
                </SecondaryButton>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <div>
        <label htmlFor="po-cat" className={labelClass}>Catatan Pengajuan</label>
        <input
          id="po-cat"
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          className={inputClass}
          placeholder="Kebutuhan bahan produksi pekan berjalan"
        />
      </div>

      <div className="rounded border border-[#E6E5E0] bg-[#F6F6F4] p-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <div>
          <span className="text-[#787774]">Total Otomatis: </span>
          <span className="font-semibold tabular-nums">{formatRupiah(totalBiaya)}</span>
        </div>
        <StatusBadge status={needsApproval ? "Menunggu Persetujuan" : "Dipesan"} />
      </div>

      <div className="flex justify-end gap-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit" disabled={activePemasok.length === 0}>Kirim PO</PrimaryButton>
      </div>
    </form>
  );
}

function PenerimaanForm({
  db,
  dapurId,
  receiverName,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  dapurId: string;
  receiverName: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (fn: (cur: GizoraDatabase) => GizoraDatabase) => void;
}) {
  const eligiblePos = db.pengadaan.filter(
    (p) => p.dapur_id === dapurId && (p.status === "Dipesan" || p.status === "Sebagian Diterima")
  );
  const [selectedPoId, setSelectedPoId] = useState(eligiblePos[0]?.id ?? "");
  const [suratJalan, setSuratJalan] = useState(`SJ-${DEMO_TODAY.replace(/-/g, "")}`);
  const [catatan, setCatatan] = useState("");

  const poDetails = db.detail_pengadaan.filter((d) => d.pengadaan_id === selectedPoId);
  const bahanMap = new Map(db.bahan_makanan.map((b) => [b.id, b]));

  const [rowsState, setRowsState] = useState<
    Record<string, { diterima: number; ditolak: number; exp: string; catatan: string }>
  >({});

  if (eligiblePos.length === 0) {
    return (
      <div className="space-y-3">
        <InlineHint>
          Belum ada PO berstatus Dipesan atau Sebagian Diterima untuk dapur ini.
        </InlineHint>
        <div className="flex justify-end">
          <SecondaryButton type="button" onClick={onClose}>Tutup</SecondaryButton>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          const items = poDetails.map((d) => {
            const sisa = Math.max(0, Math.round((d.jumlah_diminta - d.jumlah_diterima) * 100) / 100);
            const state = rowsState[d.id] ?? {
              diterima: sisa,
              ditolak: 0,
              exp: "2026-12-20",
              catatan: "",
            };
            return {
              detail_pengadaan_id: d.id,
              jumlah_diterima: state.diterima,
              jumlah_ditolak: state.ditolak,
              tanggal_kedaluwarsa: state.exp,
              catatan: state.catatan,
            };
          });
          onSubmit((cur) =>
            repository.recordPenerimaanBahan(cur, {
              pengadaan_id: selectedPoId,
              dapur_id: dapurId,
              tanggal_terima: DEMO_TODAY,
              nomor_surat_jalan: suratJalan,
              diterima_oleh: receiverName,
              catatan,
              items,
            })
          );
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal mencatat penerimaan.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="trm-po" className={labelClass}>Pilih PO</label>
          <Select
            id="trm-po"
            value={selectedPoId}
            onChange={setSelectedPoId}
            options={eligiblePos.map((po) => ({
              value: po.id,
              label: po.nomor_po,
              hint: po.status,
            }))}
          />
        </div>
        <div>
          <label htmlFor="trm-sj" className={labelClass}>Nomor Surat Jalan</label>
          <input id="trm-sj" required value={suratJalan} onChange={(e) => setSuratJalan(e.target.value)} className={inputClass} />
        </div>
      </div>

      <div className="space-y-2">
        {poDetails.map((d) => {
          const b = bahanMap.get(d.bahan_id);
          const sisa = Math.max(0, Math.round((d.jumlah_diminta - d.jumlah_diterima) * 100) / 100);
          const st = rowsState[d.id] ?? {
            diterima: sisa,
            ditolak: 0,
            exp: "2026-12-20",
            catatan: "",
          };
          return (
            <div key={d.id} className="rounded border border-[#E6E5E0] bg-[#FBFBFA] p-3 space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium">{b?.nama ?? d.bahan_id}</span>
                <span className="text-[12px] text-[#787774] tabular-nums">
                  Sisa pesanan: {formatAngka(sisa)} {b?.satuan}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label htmlFor={`trm-acc-${d.id}`} className={labelClass}>Diterima (Masuk Batch)</label>
                  <input
                    id={`trm-acc-${d.id}`}
                    type="number"
                    step="0.1"
                    min="0"
                    max={sisa}
                    value={st.diterima}
                    onChange={(e) =>
                      setRowsState({
                        ...rowsState,
                        [d.id]: { ...st, diterima: Number(e.target.value) },
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor={`trm-rej-${d.id}`} className={labelClass}>Ditolak</label>
                  <input
                    id={`trm-rej-${d.id}`}
                    type="number"
                    step="0.1"
                    min="0"
                    value={st.ditolak}
                    onChange={(e) =>
                      setRowsState({
                        ...rowsState,
                        [d.id]: { ...st, ditolak: Number(e.target.value) },
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor={`trm-exp-${d.id}`} className={labelClass}>Kedaluwarsa</label>
                  <input
                    id={`trm-exp-${d.id}`}
                    type="date"
                    value={st.exp}
                    onChange={(e) =>
                      setRowsState({
                        ...rowsState,
                        [d.id]: { ...st, exp: e.target.value },
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div>
        <label htmlFor="trm-cat" className={labelClass}>Catatan Penerimaan</label>
        <input id="trm-cat" value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputClass} />
      </div>

      <div className="flex justify-end gap-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Simpan Penerimaan</PrimaryButton>
      </div>
    </form>
  );
}

function QcBahanForm({
  db,
  myPenerimaan,
  myDetailPenerimaan,
  dapurId,
  defaultInspector,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  myPenerimaan: GizoraDatabase["penerimaan_bahan"];
  myDetailPenerimaan: GizoraDatabase["detail_penerimaan"];
  dapurId: string;
  defaultInspector: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (fn: (cur: GizoraDatabase) => GizoraDatabase) => void;
}) {
  const bahanMap = new Map(db.bahan_makanan.map((b) => [b.id, b]));
  const [detailId, setDetailId] = useState(myDetailPenerimaan[0]?.id ?? "");
  const [hasil, setHasil] = useState<HasilQCBahan>("Lolos");
  const [pemeriksa, setPemeriksa] = useState(defaultInspector);
  const [catatan, setCatatan] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSubmit((cur) =>
            repository.recordQC(cur, {
              dapur_id: dapurId,
              jenis: "Bahan Baku",
              detail_penerimaan_id: detailId,
              produksi_id: null,
              suhu_makanan: null,
              hasil,
              catatan,
              pemeriksa,
              tanggal_periksa: DEMO_TODAY,
            })
          );
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menyimpan QC.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="qcb-dpn" className={labelClass}>Item Penerimaan</label>
        <Select
          id="qcb-dpn"
          value={detailId}
          onChange={setDetailId}
          options={myDetailPenerimaan.map((dp) => {
            const hdr = myPenerimaan.find((h) => h.id === dp.penerimaan_id);
            const bhn = bahanMap.get(dp.bahan_id);
            return {
              value: dp.id,
              label: `${hdr?.nomor_surat_jalan ?? "-"} — ${bhn?.nama ?? dp.bahan_id}`,
              hint: `${dp.jumlah_diterima} ${bhn?.satuan ?? ""}`,
            };
          })}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="qcb-hasil" className={labelClass}>Hasil Pemeriksaan</label>
          <Select
            id="qcb-hasil"
            value={hasil}
            onChange={(v) => setHasil(v as HasilQCBahan)}
            searchable={false}
            options={[
              { value: "Lolos", label: "Lolos" },
              { value: "Lolos Sebagian", label: "Lolos Sebagian" },
              { value: "Ditolak", label: "Ditolak" },
            ]}
          />
        </div>
        <div>
          <label htmlFor="qcb-pemeriksa" className={labelClass}>Pemeriksa</label>
          <input id="qcb-pemeriksa" value={pemeriksa} onChange={(e) => setPemeriksa(e.target.value)} className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="qcb-catatan" className={labelClass}>Catatan Pemeriksaan</label>
        <textarea id="qcb-catatan" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputClass} placeholder="Kondisi fisik, kesegaran, dan keutuhan kemasan" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Simpan QC Bahan</PrimaryButton>
      </div>
    </form>
  );
}

function QcMakananForm({
  completedProds,
  dapurId,
  defaultInspector,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  completedProds: GizoraDatabase["produksi"];
  dapurId: string;
  defaultInspector: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (fn: (cur: GizoraDatabase) => GizoraDatabase) => void;
}) {
  const [produksiId, setProduksiId] = useState(completedProds[0]?.id ?? "");
  const [suhu, setSuhu] = useState(68.0);
  const [hasil, setHasil] = useState<HasilQCMakanan>("Lolos");
  const [pemeriksa, setPemeriksa] = useState(defaultInspector);
  const [catatan, setCatatan] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSubmit((cur) =>
            repository.recordQC(cur, {
              dapur_id: dapurId,
              jenis: "Makanan Matang",
              detail_penerimaan_id: null,
              produksi_id: produksiId,
              suhu_makanan: suhu,
              hasil,
              catatan,
              pemeriksa,
              tanggal_periksa: DEMO_TODAY,
            })
          );
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menyimpan QC Makanan.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="qcm-prd" className={labelClass}>Batch Produksi (Selesai)</label>
        <Select
          id="qcm-prd"
          value={produksiId}
          onChange={setProduksiId}
          options={completedProds.map((p) => ({
            value: p.id,
            label: p.kode_produksi,
            hint: `${formatAngka(p.total_porsi)} porsi`,
          }))}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="qcm-suhu" className={labelClass}>Suhu Makanan (°C)</label>
          <input id="qcm-suhu" type="number" step="0.1" required value={suhu} onChange={(e) => setSuhu(Number(e.target.value))} className={inputClass} />
        </div>
        <div>
          <label htmlFor="qcm-hasil" className={labelClass}>Hasil QC</label>
          <Select
            id="qcm-hasil"
            value={hasil}
            onChange={(v) => setHasil(v as HasilQCMakanan)}
            searchable={false}
            options={[
              { value: "Lolos", label: "Lolos" },
              { value: "Ditolak", label: "Ditolak (Blokir Distribusi)" },
            ]}
          />
        </div>
      </div>
      <div>
        <label htmlFor="qcm-pemeriksa" className={labelClass}>Pemeriksa</label>
        <input id="qcm-pemeriksa" value={pemeriksa} onChange={(e) => setPemeriksa(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor="qcm-catatan" className={labelClass}>Catatan Organoleptik &amp; Suhu</label>
        <textarea id="qcm-catatan" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputClass} placeholder="Suhu inti >= 60°C, aroma dan tekstur sesuai standar" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Simpan QC Makanan</PrimaryButton>
      </div>
    </form>
  );
}

function CreateProduksiForm({
  db,
  dapurId,
  userId,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  dapurId: string;
  userId: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (fn: (cur: GizoraDatabase) => GizoraDatabase) => void;
}) {
  const [tanggal, setTanggal] = useState(DEMO_TODAY);
  const [menuId, setMenuId] = useState(db.menu[0]?.id ?? "");
  const [porsi, setPorsi] = useState(100);
  const [catatan, setCatatan] = useState("");

  const dapur = db.dapur.find((d) => d.id === dapurId);
  const used = db.produksi
    .filter((p) => p.dapur_id === dapurId && p.tanggal_produksi === tanggal)
    .reduce((a, p) => a + p.total_porsi, 0);
  const remainingCap = Math.max(0, (dapur?.kapasitas_porsi_harian ?? 0) - used);
  const overCapacity = porsi > remainingCap;

  const resepList = db.resep.filter((r) => r.menu_id === menuId);
  const bahanMap = new Map(db.bahan_makanan.map((b) => [b.id, b]));
  const stockShortages = resepList
    .map((r) => {
      const needed = Math.round(r.jumlah_per_porsi * porsi * 100) / 100;
      const avail =
        db.persediaan.find((s) => s.dapur_id === dapurId && s.bahan_id === r.bahan_id)
          ?.stok_tersedia ?? 0;
      const b = bahanMap.get(r.bahan_id);
      return { name: b?.nama ?? r.bahan_id, satuan: r.satuan, needed, avail };
    })
    .filter((x) => x.avail < x.needed);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSubmit((cur) =>
            repository.createProduksi(cur, {
              dapur_id: dapurId,
              tanggal_produksi: tanggal,
              catatan,
              created_by: userId,
              items: [{ menu_id: menuId, jumlah_porsi: porsi }],
            })
          );
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal membuat jadwal produksi.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <InlineHint tone={overCapacity ? "warn" : "neutral"}>
        Sisa kapasitas tanggal {formatTanggal(tanggal)}: <strong className="text-[#37352F]">{formatAngka(remainingCap)} porsi</strong>
        {overCapacity ? " — jumlah porsi melebihi batas harian dapur." : ""}
      </InlineHint>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="prd-tgl" className={labelClass}>Tanggal Produksi</label>
          <input id="prd-tgl" type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="prd-porsi" className={labelClass}>Jumlah Porsi</label>
          <input id="prd-porsi" type="number" min={1} required value={porsi} onChange={(e) => setPorsi(Number(e.target.value))} className={inputClass} />
        </div>
      </div>

      <div>
        <label htmlFor="prd-menu" className={labelClass}>Menu Masakan</label>
        <Select
          id="prd-menu"
          value={menuId}
          onChange={setMenuId}
          options={db.menu.map((m) => {
            const count = db.resep.filter((r) => r.menu_id === m.id).length;
            return {
              value: m.id,
              label: `${m.nama} (${m.kategori_usia})`,
              hint: count === 0 ? "Tanpa resep" : `${count} bahan`,
            };
          })}
        />
      </div>

      {resepList.length === 0 ? (
        <InlineHint tone="warn">
          Menu ini belum punya bahan resep. Tambahkan komposisi di Menu &amp; Resep agar stok gudang ikut terpotong.
        </InlineHint>
      ) : stockShortages.length > 0 ? (
        <InlineHint tone="warn">
          Stok bahan belum mencukupi untuk {formatAngka(porsi)} porsi:{" "}
          {stockShortages.map((s) => `${s.name} (butuh ${s.needed} ${s.satuan}, tersedia ${s.avail})`).join("; ")}.
        </InlineHint>
      ) : null}

      <div>
        <label htmlFor="prd-cat" className={labelClass}>Catatan Produksi</label>
        <input id="prd-cat" value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputClass} placeholder="Target sekolah atau jam masak" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit" disabled={overCapacity}>Buat Jadwal</PrimaryButton>
      </div>
    </form>
  );
}

function CreateDistribusiForm({
  db,
  dapurId,
  sekolahList,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  dapurId: string;
  sekolahList: GizoraDatabase["sekolah"];
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (fn: (cur: GizoraDatabase) => GizoraDatabase) => void;
}) {
  const completedProds = db.produksi.filter((p) => p.dapur_id === dapurId && p.status === "Selesai");
  const [produksiId, setProduksiId] = useState(completedProds[0]?.id ?? "");
  const [sekolahId, setSekolahId] = useState(sekolahList[0]?.id ?? "");
  const [porsi, setPorsi] = useState(100);
  const [waktuKirim, setWaktuKirim] = useState(nowTimeHm());
  const [catatan, setCatatan] = useState("");

  const selectedProd = completedProds.find((p) => p.id === produksiId);
  const latestQc = selectedProd ? repository.getLatestFoodQC(db, selectedProd.id) : undefined;
  const sentAlready = db.distribusi
    .filter((d) => d.produksi_id === produksiId)
    .reduce((a, d) => a + d.jumlah_porsi_dikirim, 0);
  const remaining = selectedProd ? Math.max(0, selectedProd.total_porsi - sentAlready) : 0;

  const qcBlocked = !latestQc || latestQc.hasil !== "Lolos";
  const overRemaining = porsi > remaining;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSubmit((cur) =>
            repository.createDistribusi(cur, {
              dapur_id: dapurId,
              produksi_id: produksiId,
              sekolah_id: sekolahId,
              tanggal_kirim: DEMO_TODAY,
              waktu_kirim: waktuKirim,
              jumlah_porsi_dikirim: porsi,
              catatan,
            })
          );
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal membuat pengiriman.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="dst-prd" className={labelClass}>Produksi Selesai</label>
        <Select
          id="dst-prd"
          value={produksiId}
          onChange={setProduksiId}
          options={completedProds.map((p) => {
            const qc = repository.getLatestFoodQC(db, p.id);
            const sent = db.distribusi
              .filter((d) => d.produksi_id === p.id)
              .reduce((a, d) => a + d.jumlah_porsi_dikirim, 0);
            const rem = Math.max(0, p.total_porsi - sent);
            return {
              value: p.id,
              label: `${p.kode_produksi} — sisa ${rem} porsi`,
              hint: `QC: ${qc?.hasil ?? "Belum QC"}`,
            };
          })}
        />
      </div>

      {selectedProd ? (
        <InlineHint tone={qcBlocked || overRemaining ? "warn" : "accent"}>
          {!latestQc
            ? "Produksi ini belum menjalani QC Makanan Matang. Catat QC Makanan terlebih dahulu."
            : latestQc.hasil === "Ditolak"
              ? "Distribusi diblokir: QC Makanan Matang berstatus Ditolak."
              : overRemaining
                ? `Jumlah kirim (${porsi}) melebihi sisa porsi tersedia (${remaining} porsi).`
                : `Siap kirim — QC Makanan Lolos (${latestQc.suhu_makanan}°C) • Sisa ${formatAngka(remaining)} porsi.`}
        </InlineHint>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="dst-sek" className={labelClass}>Sekolah Tujuan</label>
          <Select
            id="dst-sek"
            value={sekolahId}
            onChange={setSekolahId}
            options={sekolahList.map((s) => ({
              value: s.id,
              label: s.nama,
              hint: `${s.jumlah_siswa} siswa`,
            }))}
          />
        </div>
        <div>
          <label htmlFor="dst-porsi" className={labelClass}>Jumlah Porsi Dikirim</label>
          <input id="dst-porsi" type="number" min={1} required value={porsi} onChange={(e) => setPorsi(Number(e.target.value))} className={inputClass} />
        </div>
      </div>

      <div>
        <label htmlFor="dst-waktu" className={labelClass}>Waktu Kirim</label>
        <input id="dst-waktu" type="time" required value={waktuKirim} onChange={(e) => setWaktuKirim(e.target.value)} className={inputClass} />
      </div>

      <div>
        <label htmlFor="dst-cat" className={labelClass}>Catatan Pengiriman</label>
        <input id="dst-cat" value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputClass} placeholder="Armada / keterangan pengantaran" />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit" disabled={qcBlocked || overRemaining || remaining <= 0}>
          Kirim ke Sekolah
        </PrimaryButton>
      </div>
    </form>
  );
}

function ReplyKeluhanForm({
  keluhan,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  keluhan: Keluhan;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (payload: { keluhan_id: string; balasan_dapur: string; status: StatusKeluhan }) => void;
}) {
  const [status, setStatus] = useState<StatusKeluhan>(
    keluhan.status === "Menunggu" ? "Diproses" : keluhan.status
  );
  const [balasan, setBalasan] = useState(keluhan.balasan_dapur ?? "");

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSubmit({ keluhan_id: keluhan.id, balasan_dapur: balasan, status });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menyimpan balasan.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="rpl-status" className={labelClass}>Status Penanganan</label>
        <Select
          id="rpl-status"
          value={status}
          onChange={(v) => setStatus(v as StatusKeluhan)}
          searchable={false}
          options={[
            { value: "Diproses", label: "Diproses" },
            { value: "Selesai", label: "Selesai" },
          ]}
        />
      </div>
      <div>
        <label htmlFor="rpl-text" className={labelClass}>Balasan Resmi Dapur SPPG</label>
        <textarea
          id="rpl-text"
          rows={3}
          required
          value={balasan}
          onChange={(e) => setBalasan(e.target.value)}
          className={inputClass}
          placeholder="Jelaskan langkah perbaikan dari pihak dapur..."
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Kirim Balasan</PrimaryButton>
      </div>
    </form>
  );
}
