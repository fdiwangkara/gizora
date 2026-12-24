"use client";

import React, { useState } from "react";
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
  MetricStrip,
  NotionModal,
  PageHeader,
  PrimaryButton,
  ProgressMeter,
  SecondaryButton,
  SectionCard,
  StatusBadge,
  WorkflowPipeline,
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
  onAction: (action: string, payload: Record<string, unknown>, successMsg?: string) => Promise<void>;
}

function getLatestFoodQC(db: GizoraDatabase, produksiId: string) {
  return db.pemeriksaan_kualitas.find(
    (qc) => qc.jenis === "Makanan Matang" && qc.produksi_id === produksiId
  );
}

export function AdminSppgView({
  db,
  activeUser,
  activeTab,
  onNavigate,
  onAction,
}: Props) {
  const dapurId = activeUser.dapur_id ?? "";
  const dapur = db.dapur.find((d) => d.id === dapurId);
  const bahanMap = new Map(db.bahan_makanan.map((b) => [b.id, b]));
  const pemasokMap = new Map(db.pemasok.map((p) => [p.id, p]));
  const sekolahMap = new Map(db.sekolah.map((s) => [s.id, s]));
  const menuMap = new Map(db.menu.map((m) => [m.id, m]));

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
  const todayProdTotal = todayProd.reduce((a, p) => a + p.jumlah_porsi, 0);
  const todayDist = myDistribusi.filter((d) => d.tanggal_kirim === DEMO_TODAY);
  const newComplaints = myKeluhan.filter((k) => k.status === "Menunggu");

  const [gudangTab, setGudangTab] = useState<"ringkasan" | "batch">("ringkasan");
  const [penerimaanTab, setPenerimaanTab] = useState<"terima" | "qc">("terima");
  const [selectedMenuId, setSelectedMenuId] = useState<string>(db.menu[0]?.id ?? "");
  const [expandedPoId, setExpandedPoId] = useState<string | null>(null);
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

  if (activeTab === "dashboard") {
    const readyPoCount = myPengadaan.filter(
      (p) => p.status === "Dipesan" || p.status === "Sebagian Diterima"
    ).length;
    const uninspectedBatches = myBatches.filter(
      (b) => b.penerimaan_id !== null && !myQC.some((q) => q.batch_id === b.id)
    ).length;
    const pendingCook = myProduksi.filter((p) => p.status !== "Selesai").length;
    const needFoodQc = myProduksi.filter(
      (p) => p.status === "Selesai" && !getLatestFoodQC(db, p.id)
    ).length;
    const activeTransit = myDistribusi.filter((d) => d.status === "Dikirim").length;
    const capPct = Math.min(100, Math.round((todayProdTotal / dapur.kapasitas_porsi_harian) * 100));

    return (
      <div>
        <PageHeader
          eyebrow={`${dapur.kode} • ${dapur.wilayah}`}
          title={dapur.nama}
          description={`Penanggung jawab: ${dapur.penanggung_jawab} • ${mySekolah.length} sekolah binaan aktif`}
          actions={
            <PrimaryButton onClick={() => { setFormError(null); onNavigate("produksi"); }}>
              Buka Produksi Hari Ini
            </PrimaryButton>
          }
        />

        <WorkflowPipeline
          steps={[
            {
              id: "pengadaan",
              step: "01",
              label: "Pengadaan PO",
              count: myPengadaan.filter((p) => p.status === "Menunggu Persetujuan").length,
              detail: "menunggu pusat",
              statusTone: myPengadaan.some((p) => p.status === "Menunggu Persetujuan") ? "warn" : "accent",
              onClick: () => onNavigate("pengadaan"),
            },
            {
              id: "penerimaan",
              step: "02",
              label: "Terima & QC Bahan",
              count: readyPoCount,
              detail: `PO siap terima (${uninspectedBatches} belum QC)`,
              statusTone: readyPoCount > 0 ? "warn" : "accent",
              onClick: () => onNavigate("penerimaan"),
            },
            {
              id: "produksi",
              step: "03",
              label: "Produksi Dapur",
              count: pendingCook,
              detail: "batch belum selesai",
              statusTone: pendingCook > 0 ? "warn" : "accent",
              onClick: () => onNavigate("produksi"),
            },
            {
              id: "qc-makanan",
              step: "04",
              label: "QC Makanan",
              count: needFoodQc,
              detail: "batch tunggu uji suhu",
              statusTone: needFoodQc > 0 ? "warn" : "accent",
              onClick: () => onNavigate("qc-makanan"),
            },
            {
              id: "distribusi",
              step: "05",
              label: "Distribusi",
              count: activeTransit,
              detail: "dalam perjalanan",
              statusTone: "accent",
              onClick: () => onNavigate("distribusi"),
            },
          ]}
        />

        <MetricStrip
          items={[
            {
              label: "Kapasitas Produksi Hari Ini",
              value: `${formatAngka(todayProdTotal)} / ${formatAngka(dapur.kapasitas_porsi_harian)}`,
              progress: capPct,
              tone: capPct > 90 ? "warn" : "accent",
              hint: `${capPct}% terpakai pada ${formatTanggal(DEMO_TODAY)}`,
            },
            {
              label: "Stok Di Bawah Minimum",
              value: lowStocks.length,
              tone: lowStocks.length > 0 ? "critical" : "default",
              hint: `${myStocks.length} total bahan dipantau`,
            },
            {
              label: "Batch Dekat Kedaluwarsa",
              value: nearExpiryBatches.length,
              tone: nearExpiryBatches.length > 0 ? "warn" : "default",
              hint: "Batas <= 5 hari (FEFO)",
            },
            {
              label: "Keluhan Menunggu Respon",
              value: newComplaints.length,
              tone: newComplaints.length > 0 ? "warn" : "default",
              hint: `${todayDist.length} pengiriman hari ini`,
            },
          ]}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            <SectionCard
              title="Antrean Produksi Hari Ini"
              subtitle={`Jadwal masak tanggal ${formatTanggal(DEMO_TODAY)} beserta status QC`}
              noPadding
              actions={<SecondaryButton onClick={() => onNavigate("produksi")}>Semua Produksi</SecondaryButton>}
            >
              <DataTable
                embedded
                caption="Produksi hari ini"
                headers={["Kode", "Menu", "Porsi", "Status", "QC", "Aksi"]}
                isEmpty={todayProd.length === 0}
                emptyText="Belum ada jadwal produksi hari ini."
              >
                {todayProd.map((p) => {
                  const qc = getLatestFoodQC(db, p.id);
                  const menu = menuMap.get(p.menu_id);
                  return (
                    <tr key={p.id} className="hover:bg-[#FBFBFA]">
                      <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{p.kode_produksi}</td>
                      <td className="px-3.5 py-2.5 text-[12px]">{menu?.nama ?? p.menu_id}</td>
                      <td className="px-3.5 py-2.5 tabular-nums">{formatAngka(p.jumlah_porsi)}</td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={p.status} /></td>
                      <td className="px-3.5 py-2.5">
                        {qc ? <StatusBadge status={qc.hasil} /> : <span className="text-[#6E6D68] text-[12px]">Belum QC</span>}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {p.status === "Dijadwalkan" ? (
                          <PrimaryButton
                            onClick={() =>
                              void onAction(
                                "startProduksi",
                                { produksiId: p.id },
                                `Produksi ${p.kode_produksi} dimulai. Stok bahan dipotong secara FEFO.`
                              ).catch(() => {})
                            }
                          >
                            Mulai Masak
                          </PrimaryButton>
                        ) : p.status === "Diproses" ? (
                          <PrimaryButton
                            onClick={() =>
                              void onAction(
                                "completeProduksi",
                                { produksiId: p.id },
                                `Produksi ${p.kode_produksi} selesai.`
                              ).catch(() => {})
                            }
                          >
                            Selesai
                          </PrimaryButton>
                        ) : (
                          <span className="text-[12px] text-[#6E6D68]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </DataTable>
            </SectionCard>

            <SectionCard
              title="Keluhan Sekolah Terbaru"
              subtitle="Tanggapi laporan sekolah agar status tertangani"
              noPadding
              actions={<SecondaryButton onClick={() => onNavigate("keluhan")}>Kelola Keluhan</SecondaryButton>}
            >
              <DataTable
                embedded
                caption="Keluhan terbaru dapur"
                headers={["Kode", "Sekolah", "Judul", "Status"]}
                isEmpty={myKeluhan.length === 0}
                emptyText="Belum ada keluhan masuk."
              >
                {myKeluhan.slice(0, 5).map((k) => (
                  <tr key={k.id} className="hover:bg-[#FBFBFA]">
                    <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{k.kode_keluhan}</td>
                    <td className="px-3.5 py-2.5 text-[#6E6D68]">{sekolahMap.get(k.sekolah_id)?.nama ?? k.sekolah_id}</td>
                    <td className="px-3.5 py-2.5">{k.judul}</td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={k.status} /></td>
                  </tr>
                ))}
              </DataTable>
            </SectionCard>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <SectionCard
              title="Prioritas FEFO &amp; Stok Menipis"
              subtitle="Gunakan batch kedaluwarsa terdekat lebih dulu"
              actions={<SecondaryButton onClick={() => onNavigate("gudang")}>Gudang</SecondaryButton>}
            >
              <div className="space-y-3">
                {nearExpiryBatches.map((b) => {
                  const bhn = bahanMap.get(b.bahan_id);
                  const sisaHari = daysUntil(b.tanggal_kedaluwarsa, DEMO_TODAY);
                  return (
                    <div key={b.id} className="rounded border border-[#E4E3DD] bg-[#FBFBFA] px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-medium text-[#1C1B18]">{bhn?.nama ?? b.bahan_id}</span>
                        {sisaHari <= 2 ? (
                          <StatusBadge status="Kritis" />
                        ) : (
                          <span className="text-[#B45309] font-medium tabular-nums">
                            {sisaHari} hari lagi
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[#6E6D68]">
                        <span>{b.kode_batch}</span>
                        <span className="tabular-nums">
                          Sisa {formatAngka(b.jumlah_sisa)} {bhn?.satuan} • Exp {formatTanggal(b.tanggal_kedaluwarsa)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {lowStocks.length > 0 ? (
                  <div className="pt-2 border-t border-[#E4E3DD] space-y-2">
                    <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#6E6D68]">
                      Stok Di Bawah Minimum
                    </div>
                    {lowStocks.map((s) => {
                      const bhn = bahanMap.get(s.bahan_id);
                      return (
                        <div key={s.id} className="space-y-1">
                          <div className="flex justify-between text-[12px]">
                            <span className="font-medium">{bhn?.nama}</span>
                            <span className="tabular-nums text-[#B91C1C]">
                              {formatAngka(s.stok_tersedia)} / {formatAngka(s.stok_minimum)} {bhn?.satuan}
                            </span>
                          </div>
                          <ProgressMeter value={s.stok_tersedia} max={s.stok_minimum} tone="critical" />
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </SectionCard>

            <SectionCard
              title="Status Pengadaan Dapur"
              subtitle="PO berjalan &amp; persetujuan Pusat"
              noPadding
              actions={<SecondaryButton onClick={() => onNavigate("pengadaan")}>PO</SecondaryButton>}
            >
              <DataTable
                embedded
                caption="Status pengadaan dapur"
                headers={["No. PO", "Total", "Status"]}
                isEmpty={myPengadaan.length === 0}
              >
                {myPengadaan.slice(0, 4).map((po) => (
                  <tr key={po.id} className="hover:bg-[#FBFBFA]">
                    <td className="px-3.5 py-2 font-medium whitespace-nowrap">{po.nomor_po}</td>
                    <td className="px-3.5 py-2 tabular-nums whitespace-nowrap">{formatRupiah(po.total_biaya)}</td>
                    <td className="px-3.5 py-2"><StatusBadge status={po.status} /></td>
                  </tr>
                ))}
              </DataTable>
            </SectionCard>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === "menu") {
    const activeMenu = db.menu.find((m) => m.id === selectedMenuId) ?? db.menu[0];
    const activeResep = activeMenu ? db.resep.filter((r) => r.menu_id === activeMenu.id) : [];
    const activeCost = activeResep.reduce((acc, r) => {
      const b = bahanMap.get(r.bahan_id);
      return acc + (b ? b.harga_referensi * r.jumlah_per_porsi : 0);
    }, 0);

    return (
      <div>
        <PageHeader
          eyebrow="Rantai Pasok"
          title="Menu &amp; Resep"
          description="Pilih menu di panel kiri untuk meninjau dan mengatur takaran bahan per porsi (unik per menu dan bahan)."
          actions={
            <PrimaryButton onClick={() => { setFormError(null); setMenuModal(true); }}>
              <IconPlus className="w-3.5 h-3.5" />
              <span>Tambah Menu</span>
            </PrimaryButton>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5">
            <SectionCard title={`Daftar Menu (${db.menu.length})`} noPadding>
              <div className="divide-y divide-[#E4E3DD]">
                {db.menu.map((m) => {
                  const items = db.resep.filter((r) => r.menu_id === m.id);
                  const cost = items.reduce((acc, r) => {
                    const b = bahanMap.get(r.bahan_id);
                    return acc + (b ? b.harga_referensi * r.jumlah_per_porsi : 0);
                  }, 0);
                  const selected = activeMenu?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMenuId(m.id)}
                      className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#ECFDF3] border-l-[3px] border-l-[#16A34A]"
                          : "hover:bg-[#FBFBFA] border-l-[3px] border-l-transparent"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#1C1B18]">{m.nama}</span>
                        <span className="rounded bg-[#F2F2EE] border border-[#E4E3DD] px-1.5 py-0.5 text-[11px] font-medium text-[#1C1B18] shrink-0">
                          {m.kategori_usia}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[12px] text-[#6E6D68] tabular-nums">
                        <span>{m.kalori_kkal} kkal • {m.protein_g}g protein</span>
                        <span>{items.length} bahan • {formatRupiah(Math.round(cost))}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </SectionCard>
          </div>

          <div className="lg:col-span-7">
            {activeMenu ? (
              <SectionCard
                title={activeMenu.nama}
                subtitle={`Jenjang ${activeMenu.kategori_usia} • ${activeMenu.kalori_kkal} kkal • ${activeMenu.protein_g}g protein • Estimasi ${formatRupiah(Math.round(activeCost))}/porsi`}
                actions={
                  <PrimaryButton
                    onClick={() => {
                      setFormError(null);
                      setResepModal({ open: true, menuId: activeMenu.id });
                    }}
                  >
                    <IconPlus className="w-3.5 h-3.5" />
                    <span>Tambah Bahan</span>
                  </PrimaryButton>
                }
              >
                {activeResep.length === 0 ? (
                  <div className="mb-3">
                    <InlineHint tone="warn">
                      Menu ini belum memiliki bahan resep. Tambahkan minimal 1 bahan agar pemotongan stok gudang berjalan saat produksi.
                    </InlineHint>
                  </div>
                ) : null}

                <DataTable
                  caption={`Komposisi resep ${activeMenu.nama}`}
                  headers={["Bahan Makanan", "Takaran / Porsi", "Satuan", "Biaya / Porsi", "Aksi"]}
                  isEmpty={activeResep.length === 0}
                  emptyText="Belum ada bahan dalam resep ini."
                >
                  {activeResep.map((r) => {
                    const b = bahanMap.get(r.bahan_id);
                    const sub = b ? Math.round(b.harga_referensi * r.jumlah_per_porsi) : 0;
                    return (
                      <tr key={r.id} className="hover:bg-[#FBFBFA]">
                        <td className="px-3.5 py-2.5 font-medium">{b?.nama ?? r.bahan_id}</td>
                        <td className="px-3.5 py-2.5 tabular-nums">{r.jumlah_per_porsi}</td>
                        <td className="px-3.5 py-2.5 text-[#6E6D68]">{b?.satuan ?? "-"}</td>
                        <td className="px-3.5 py-2.5 tabular-nums text-[#6E6D68]">{formatRupiah(sub)}</td>
                        <td className="px-3.5 py-2.5">
                          <SecondaryButton
                            onClick={() =>
                              void onAction(
                                "deleteResepItem",
                                { resepId: r.id },
                                "Bahan dihapus dari resep."
                              ).catch(() => {})
                            }
                          >
                            Hapus
                          </SecondaryButton>
                        </td>
                      </tr>
                    );
                  })}
                </DataTable>
              </SectionCard>
            ) : null}
          </div>
        </div>

        <NotionModal open={menuModal} onClose={() => setMenuModal(false)} title="Tambah Menu Baru">
          <CreateMenuForm
            error={formError}
            onError={setFormError}
            onClose={() => setMenuModal(false)}
            onSubmit={async (payload) => {
              await onAction("createMenu", payload, "Menu baru berhasil ditambahkan.");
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
              onSubmit={async (payload) => {
                await onAction("addResepItem", payload, "Bahan ditambahkan ke resep.");
                setResepModal({ open: false });
              }}
            />
          ) : null}
        </NotionModal>
      </div>
    );
  }

  if (activeTab === "gudang") {
    return (
      <div>
        <PageHeader
          eyebrow={`Gudang • ${dapur.kode}`}
          title="Gudang &amp; Batch Persediaan"
          description="Stok agregat per bahan (unik per dapur &amp; bahan) serta jejak batch penerimaan berurut kedaluwarsa (FEFO)."
        />

        <div className="flex gap-1 mb-4 border-b border-[#E4E3DD] pb-2" role="tablist" aria-label="Tampilan gudang">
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
                  ? "bg-[#FFFFFF] text-[#1C1B18] border border-[#E4E3DD]"
                  : "text-[#6E6D68] hover:bg-[#ECECE7] hover:text-[#1C1B18] border border-transparent"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {gudangTab === "ringkasan" ? (
          <DataTable
            caption="Ringkasan stok gudang dapur"
            headers={["Kode", "Nama Bahan", "Stok Tersedia", "Stok Minimum", "Level Stok", "Kondisi", "Diperbarui"]}
            isEmpty={myStocks.length === 0}
          >
            {myStocks.map((s) => {
              const b = bahanMap.get(s.bahan_id);
              const isLow = s.stok_tersedia <= s.stok_minimum;
              return (
                <tr key={s.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{b?.kode ?? "-"}</td>
                  <td className="px-3.5 py-2.5 font-medium">{b?.nama ?? s.bahan_id}</td>
                  <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">
                    {formatAngka(s.stok_tersedia)} {b?.satuan}
                  </td>
                  <td className="px-3.5 py-2.5 tabular-nums text-[#6E6D68] whitespace-nowrap">
                    {formatAngka(s.stok_minimum)} {b?.satuan}
                  </td>
                  <td className="px-3.5 py-2.5 w-32">
                    <ProgressMeter value={s.stok_tersedia} max={s.stok_minimum * 2} tone={isLow ? "critical" : "accent"} />
                  </td>
                  <td className="px-3.5 py-2.5">
                    {isLow ? <StatusBadge status="Kritis" /> : <StatusBadge status="Aktif" />}
                  </td>
                  <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(s.updated_at)}</td>
                </tr>
              );
            })}
          </DataTable>
        ) : (
          <DataTable
            caption="Daftar batch persediaan FEFO"
            headers={["Kode Batch", "Bahan", "Diterima", "Ditolak", "Sisa Stok", "Kedaluwarsa", "Sisa Waktu"]}
            isEmpty={myBatches.length === 0}
          >
            {myBatches.map((b) => {
              const bhn = bahanMap.get(b.bahan_id);
              const days = daysUntil(b.tanggal_kedaluwarsa, DEMO_TODAY);
              return (
                <tr key={b.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{b.kode_batch}</td>
                  <td className="px-3.5 py-2.5">{bhn?.nama ?? b.bahan_id}</td>
                  <td className="px-3.5 py-2.5 tabular-nums text-[#6E6D68] whitespace-nowrap">{formatAngka(b.jumlah_diterima)} {bhn?.satuan}</td>
                  <td className="px-3.5 py-2.5 tabular-nums text-[#6E6D68] whitespace-nowrap">{formatAngka(b.jumlah_ditolak)} {bhn?.satuan}</td>
                  <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatAngka(b.jumlah_sisa)} {bhn?.satuan}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">{formatTanggal(b.tanggal_kedaluwarsa)}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap text-[12px]">
                    {b.jumlah_sisa <= 0 ? (
                      <span className="text-[#6E6D68]">Habis / Ditolak</span>
                    ) : days <= 2 ? (
                      <StatusBadge status="Kritis" />
                    ) : days <= 5 ? (
                      <span className="text-[#B45309] font-medium">{days} hari lagi</span>
                    ) : (
                      <span className="text-[#6E6D68]">{days} hari lagi</span>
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

  if (activeTab === "pengadaan") {
    return (
      <div>
        <PageHeader
          eyebrow={`Rantai Pasok • ${dapur.kode}`}
          title="Pengadaan Bahan (PO)"
          description={`PO > ${formatRupiah(APPROVAL_THRESHOLD_IDR)} otomatis menunggu persetujuan Pusat. Klik nomor PO untuk melihat rincian item.`}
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
            const isExpanded = expandedPoId === po.id;
            const items = db.detail_pengadaan.filter((d) => d.pengadaan_id === po.id);
            return (
              <React.Fragment key={po.id}>
                <tr className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setExpandedPoId(isExpanded ? null : po.id)}
                      className="text-left hover:text-[#15803D] underline decoration-[#E4E3DD] underline-offset-2 cursor-pointer"
                    >
                      {po.nomor_po}
                    </button>
                  </td>
                  <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(po.tanggal_pengadaan)}</td>
                  <td className="px-3.5 py-2.5">{pemasokMap.get(po.pemasok_id)?.nama ?? po.pemasok_id}</td>
                  <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatRupiah(po.total_biaya)}</td>
                  <td className="px-3.5 py-2.5"><StatusBadge status={po.status} /></td>
                  <td className="px-3.5 py-2.5 text-[#6E6D68] max-w-xs truncate">{po.catatan_persetujuan ?? po.catatan_pengajuan}</td>
                  <td className="px-3.5 py-2.5">
                    {canCancel ? (
                      <SecondaryButton
                        onClick={() =>
                          void onAction(
                            "cancelPengadaan",
                            { pengadaanId: po.id },
                            `PO ${po.nomor_po} dibatalkan.`
                          ).catch(() => {})
                        }
                      >
                        Batalkan
                      </SecondaryButton>
                    ) : (
                      <span className="text-[12px] text-[#6E6D68]">—</span>
                    )}
                  </td>
                </tr>
                {isExpanded ? (
                  <tr className="bg-[#FBFBFA]">
                    <td colSpan={7} className="px-5 py-3">
                      <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#6E6D68] mb-2">
                        Rincian Item PO ({items.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {items.map((it) => {
                          const b = bahanMap.get(it.bahan_id);
                          return (
                            <div key={it.id} className="rounded border border-[#E4E3DD] bg-[#FFFFFF] px-3 py-2 text-[12px]">
                              <div className="font-medium text-[#1C1B18]">{b?.nama ?? it.bahan_id}</div>
                              <div className="mt-1 flex justify-between text-[#6E6D68] tabular-nums">
                                <span>Diminta {formatAngka(it.jumlah_diminta)} {b?.satuan}</span>
                                <span>Diterima {formatAngka(it.jumlah_diterima)}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ) : null}
              </React.Fragment>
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
            error={formError}
            onError={setFormError}
            onClose={() => setPoModal(false)}
            onSubmit={async (payload) => {
              await onAction("createPengadaan", payload, "Pengajuan pengadaan berhasil dibuat.");
              setPoModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  if (activeTab === "penerimaan") {
    const myPenerimaanIds = new Set(myPenerimaan.map((p) => p.id));
    const receivedBatches = myBatches.filter(
      (b) => b.penerimaan_id !== null && myPenerimaanIds.has(b.penerimaan_id)
    );
    const qcBahanList = myQC.filter((q) => q.jenis === "Bahan Baku");
    const readyPos = myPengadaan.filter(
      (p) => p.status === "Dipesan" || p.status === "Sebagian Diterima"
    );

    return (
      <div>
        <PageHeader
          eyebrow={`Rantai Pasok • ${dapur.kode}`}
          title="Penerimaan &amp; QC Bahan Baku"
          description="Catat penerimaan surat jalan sekaligus membentuk batch stok FEFO, lalu catat hasil pemeriksaan mutu bahan."
          actions={
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                disabled={receivedBatches.length === 0}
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

        <div className="flex gap-1 mb-4 border-b border-[#E4E3DD] pb-2" role="tablist" aria-label="Penerimaan dan QC bahan">
          {(
            [
              ["terima", `Riwayat Penerimaan & Batch (${receivedBatches.length})`],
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
                  ? "bg-[#FFFFFF] text-[#1C1B18] border border-[#E4E3DD]"
                  : "text-[#6E6D68] hover:bg-[#ECECE7] hover:text-[#1C1B18] border border-transparent"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {penerimaanTab === "terima" ? (
          <DataTable
            caption="Rincian penerimaan dan batch bahan baku"
            headers={["Surat Jalan", "Kode Batch", "Tanggal", "Bahan", "Diterima", "Ditolak", "Kedaluwarsa", "QC"]}
            isEmpty={receivedBatches.length === 0}
          >
            {receivedBatches.map((bt) => {
              const hdr = myPenerimaan.find((h) => h.id === bt.penerimaan_id);
              const bhn = bahanMap.get(bt.bahan_id);
              const qc = qcBahanList.find((q) => q.batch_id === bt.id);
              return (
                <tr key={bt.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{hdr?.nomor_surat_jalan ?? "-"}</td>
                  <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{bt.kode_batch}</td>
                  <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(bt.tanggal_masuk)}</td>
                  <td className="px-3.5 py-2.5">{bhn?.nama ?? bt.bahan_id}</td>
                  <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatAngka(bt.jumlah_diterima)} {bhn?.satuan}</td>
                  <td className="px-3.5 py-2.5 tabular-nums text-[#6E6D68] whitespace-nowrap">{formatAngka(bt.jumlah_ditolak)} {bhn?.satuan}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">{formatTanggal(bt.tanggal_kedaluwarsa)}</td>
                  <td className="px-3.5 py-2.5">
                    {qc ? <StatusBadge status={qc.hasil} /> : <span className="text-[#6E6D68] text-[12px]">Belum QC</span>}
                  </td>
                </tr>
              );
            })}
          </DataTable>
        ) : (
          <DataTable
            caption="Daftar pemeriksaan kualitas bahan baku"
            headers={["Tanggal", "Kode Batch", "Surat Jalan", "Bahan", "Hasil", "Pemeriksa", "Catatan"]}
            isEmpty={qcBahanList.length === 0}
          >
            {qcBahanList.map((q) => {
              const bt = myBatches.find((b) => b.id === q.batch_id);
              const hdr = bt?.penerimaan_id ? myPenerimaan.find((h) => h.id === bt.penerimaan_id) : null;
              const bhn = bt ? bahanMap.get(bt.bahan_id) : null;
              return (
                <tr key={q.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(q.tanggal_periksa)}</td>
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{bt?.kode_batch ?? q.batch_id}</td>
                  <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{hdr?.nomor_surat_jalan ?? "-"}</td>
                  <td className="px-3.5 py-2.5">{bhn?.nama ?? "-"}</td>
                  <td className="px-3.5 py-2.5"><StatusBadge status={q.hasil} /></td>
                  <td className="px-3.5 py-2.5 text-[#6E6D68]">{q.pemeriksa}</td>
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
          subtitle="Batch stok gudang (FEFO) otomatis tercatat dengan jumlah diterima &amp; ditolak."
          maxWidth="max-w-2xl"
        >
          <PenerimaanForm
            db={db}
            dapurId={dapurId}
            error={formError}
            onError={setFormError}
            onClose={() => setTerimaModal(false)}
            onSubmit={async (payload) => {
              await onAction(
                "recordPenerimaanBahan",
                payload,
                "Penerimaan bahan tercatat dan batch stok ditambahkan."
              );
              setTerimaModal(false);
            }}
          />
        </NotionModal>

        <NotionModal
          open={qcBahanModal}
          onClose={() => setQcBahanModal(false)}
          title="QC Bahan Baku"
          subtitle="Terhubung ke Batch Penerimaan (produksi_id: null)."
        >
          <QcBahanForm
            db={db}
            myPenerimaan={myPenerimaan}
            receivedBatches={receivedBatches}
            defaultInspector={activeUser.nama}
            error={formError}
            onError={setFormError}
            onClose={() => setQcBahanModal(false)}
            onSubmit={async (payload) => {
              await onAction("recordQC", payload, "Hasil QC Bahan Baku tersimpan.");
              setQcBahanModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  if (activeTab === "produksi") {
    const pctCap = Math.min(100, Math.round((todayProdTotal / dapur.kapasitas_porsi_harian) * 100));
    return (
      <div>
        <PageHeader
          eyebrow={`Dapur & Mutu • ${dapur.kode}`}
          title="Produksi Harian"
          description="Setiap jadwal terikat ke 1 menu dan jumlah porsi. Menekan Mulai Masak otomatis memotong batch stok secara FEFO."
          actions={
            <PrimaryButton onClick={() => { setFormError(null); setProdModal(true); }}>
              <IconPlus className="w-3.5 h-3.5" />
              <span>Jadwalkan Produksi</span>
            </PrimaryButton>
          }
        />

        <div className="mb-5 rounded-md border border-[#E4E3DD] bg-[#FFFFFF] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] mb-2">
            <span className="font-medium">Kapasitas Terpakai Hari Ini ({formatTanggal(DEMO_TODAY)})</span>
            <span className="tabular-nums font-semibold">
              {formatAngka(todayProdTotal)} / {formatAngka(dapur.kapasitas_porsi_harian)} porsi ({pctCap}%)
            </span>
          </div>
          <ProgressMeter value={todayProdTotal} max={dapur.kapasitas_porsi_harian} tone={pctCap > 90 ? "warn" : "accent"} />
        </div>

        <DataTable
          caption="Daftar produksi dapur"
          headers={["Kode Produksi", "Tanggal", "Menu Masakan", "Jumlah Porsi", "Status", "QC Makanan", "Aksi"]}
          isEmpty={myProduksi.length === 0}
        >
          {myProduksi.map((p) => {
            const menu = menuMap.get(p.menu_id);
            const qc = getLatestFoodQC(db, p.id);
            return (
              <tr key={p.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{p.kode_produksi}</td>
                <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(p.tanggal_produksi)}</td>
                <td className="px-3.5 py-2.5">
                  <div className="font-medium">{menu?.nama ?? p.menu_id}</div>
                  {p.catatan ? <div className="text-[11px] text-[#6E6D68]">{p.catatan}</div> : null}
                </td>
                <td className="px-3.5 py-2.5 tabular-nums font-medium">{formatAngka(p.jumlah_porsi)}</td>
                <td className="px-3.5 py-2.5"><StatusBadge status={p.status} /></td>
                <td className="px-3.5 py-2.5">
                  {qc ? <StatusBadge status={qc.hasil} /> : <span className="text-[12px] text-[#6E6D68]">Belum QC</span>}
                </td>
                <td className="px-3.5 py-2.5">
                  {p.status === "Dijadwalkan" ? (
                    <PrimaryButton
                      onClick={() =>
                        void onAction(
                          "startProduksi",
                          { produksiId: p.id },
                          `Produksi ${p.kode_produksi} dimulai. Stok bahan dipotong secara FEFO.`
                        ).catch(() => {})
                      }
                    >
                      Mulai Masak
                    </PrimaryButton>
                  ) : p.status === "Diproses" ? (
                    <PrimaryButton
                      onClick={() =>
                        void onAction(
                          "completeProduksi",
                          { produksiId: p.id },
                          `Produksi ${p.kode_produksi} selesai. Lanjutkan ke QC Makanan sebelum kirim.`
                        ).catch(() => {})
                      }
                    >
                      Tandai Selesai
                    </PrimaryButton>
                  ) : (
                    <span className="text-[12px] text-[#6E6D68]">Selesai</span>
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
            error={formError}
            onError={setFormError}
            onClose={() => setProdModal(false)}
            onSubmit={async (payload) => {
              await onAction("createProduksi", payload, "Jadwal produksi berhasil dibuat.");
              setProdModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  if (activeTab === "qc-makanan") {
    const qcMakananList = myQC.filter((q) => q.jenis === "Makanan Matang");
    const completedProds = myProduksi.filter((p) => p.status === "Selesai");

    return (
      <div>
        <PageHeader
          eyebrow={`Dapur & Mutu • ${dapur.kode}`}
          title="QC Makanan Matang"
          description="Catat suhu inti (>= 60°C) dan kelayakan makanan dari produksi Selesai. Hasil Ditolak memblokir pembuatan distribusi."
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
          headers={["Tanggal", "Kode Produksi", "Menu", "Suhu Inti", "Hasil", "Status Kirim", "Pemeriksa", "Catatan"]}
          isEmpty={qcMakananList.length === 0}
        >
          {qcMakananList.map((q) => {
            const prd = myProduksi.find((p) => p.id === q.produksi_id);
            const menu = prd ? menuMap.get(prd.menu_id) : undefined;
            const lowTemp = q.suhu_makanan !== null && q.suhu_makanan < 60;
            return (
              <tr key={q.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(q.tanggal_periksa)}</td>
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{prd?.kode_produksi ?? q.produksi_id}</td>
                <td className="px-3.5 py-2.5 text-[12px]">{menu?.nama ?? "-"}</td>
                <td className={`px-3.5 py-2.5 tabular-nums font-semibold ${lowTemp ? "text-[#B91C1C]" : "text-[#15803D]"}`}>
                  {q.suhu_makanan !== null ? `${q.suhu_makanan}°C` : "-"}
                </td>
                <td className="px-3.5 py-2.5"><StatusBadge status={q.hasil} /></td>
                <td className="px-3.5 py-2.5 text-[12px] text-[#6E6D68] whitespace-nowrap">
                  {q.hasil === "Ditolak" ? "Distribusi Diblokir" : "Layak Dikirim"}
                </td>
                <td className="px-3.5 py-2.5 text-[#6E6D68]">{q.pemeriksa}</td>
                <td className="px-3.5 py-2.5">{q.catatan}</td>
              </tr>
            );
          })}
        </DataTable>

        <NotionModal
          open={qcMakananModal}
          onClose={() => setQcMakananModal(false)}
          title="Catat QC Makanan Matang"
          subtitle="Terhubung ke Produksi Selesai (batch_id: null). Hasil Ditolak memblokir distribusi."
        >
          <QcMakananForm
            completedProds={completedProds}
            defaultInspector={activeUser.nama}
            error={formError}
            onError={setFormError}
            onClose={() => setQcMakananModal(false)}
            onSubmit={async (payload) => {
              await onAction("recordQC", payload, "Hasil QC Makanan Matang tersimpan.");
              setQcMakananModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  if (activeTab === "distribusi") {
    const completedProds = myProduksi.filter((p) => p.status === "Selesai");
    return (
      <div>
        <PageHeader
          eyebrow={`Pengiriman • ${dapur.kode}`}
          title="Distribusi ke Sekolah"
          description="Syarat kirim: produksi berstatus Selesai, QC Makanan Matang Lolos, dan jumlah tidak melebihi sisa porsi hasil produksi."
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
                <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">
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
            onSubmit={async (payload) => {
              await onAction("createDistribusi", payload, "Pengiriman distribusi berhasil dibuat.");
              setDistModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow={`Pengiriman • ${dapur.kode}`}
        title="Keluhan Sekolah"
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
            <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(k.tanggal_lapor)}</td>
            <td className="px-3.5 py-2.5">{sekolahMap.get(k.sekolah_id)?.nama ?? k.sekolah_id}</td>
            <td className="px-3.5 py-2.5 max-w-md">
              <div className="text-[11px] uppercase tracking-wide text-[#6E6D68]">{k.kategori}</div>
              <div className="font-medium mt-0.5">{k.judul}</div>
              <div className="text-[12px] text-[#6E6D68] mt-0.5">{k.deskripsi}</div>
              {k.balasan_dapur ? (
                <div className="mt-1.5 text-[12px] border-l-2 border-[#16A34A] pl-2">
                  Balasan Dapur: {k.balasan_dapur}
                </div>
              ) : null}
              {k.catatan_eskalasi_pusat ? (
                <div className="mt-1 text-[12px] border-l-2 border-[#1C1B18] pl-2 text-[#1C1B18]">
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
            onSubmit={async (payload) => {
              await onAction("replyKeluhan", payload, "Balasan dapur tersimpan.");
              setReplyModal({ open: false });
            }}
          />
        ) : null}
      </NotionModal>
    </div>
  );
}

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
  }) => Promise<void>;
}) {
  const [nama, setNama] = useState("");
  const [jenjang, setJenjang] = useState<JenjangSekolah>("SD");
  const [kalori, setKalori] = useState(550);
  const [protein, setProtein] = useState(22);

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSubmit({ nama, kategori_usia: jenjang, kalori_kkal: kalori, protein_g: protein });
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
  onSubmit: (payload: { menu_id: string; bahan_id: string; jumlah_per_porsi: number }) => Promise<void>;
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
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSubmit({ menu_id: menuId, bahan_id: bahanId, jumlah_per_porsi: jumlah });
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
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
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
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSubmit({
            pemasok_id: pemasokId,
            tanggal_pengadaan: DEMO_TODAY,
            catatan_pengajuan: catatan,
            items: lines,
          });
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
          <span className="text-[12px] font-medium text-[#1C1B18]">Daftar Bahan Makanan</span>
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
          <div key={idx} className="grid grid-cols-12 gap-2 items-end rounded border border-[#E4E3DD] bg-[#FBFBFA] p-2.5">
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

      <div className="rounded border border-[#E4E3DD] bg-[#F7F7F5] p-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <div>
          <span className="text-[#6E6D68]">Total Otomatis: </span>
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
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  dapurId: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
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
      onSubmit={async (e) => {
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
          await onSubmit({
            pengadaan_id: selectedPoId,
            tanggal_terima: DEMO_TODAY,
            nomor_surat_jalan: suratJalan,
            catatan,
            items,
          });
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
            <div key={d.id} className="rounded border border-[#E4E3DD] bg-[#FBFBFA] p-3 space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium">{b?.nama ?? d.bahan_id}</span>
                <span className="text-[12px] text-[#6E6D68] tabular-nums">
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
  receivedBatches,
  defaultInspector,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  myPenerimaan: GizoraDatabase["penerimaan_bahan"];
  receivedBatches: GizoraDatabase["batch_persediaan"];
  defaultInspector: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const bahanMap = new Map(db.bahan_makanan.map((b) => [b.id, b]));
  const [batchId, setBatchId] = useState(receivedBatches[0]?.id ?? "");
  const [hasil, setHasil] = useState<HasilQCBahan>("Lolos");
  const [pemeriksa, setPemeriksa] = useState(defaultInspector);
  const [catatan, setCatatan] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSubmit({
            jenis: "Bahan Baku",
            batch_id: batchId,
            produksi_id: null,
            suhu_makanan: null,
            hasil,
            catatan,
            pemeriksa,
            tanggal_periksa: DEMO_TODAY,
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menyimpan QC.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="qcb-dpn" className={labelClass}>Batch Penerimaan</label>
        <Select
          id="qcb-dpn"
          value={batchId}
          onChange={setBatchId}
          options={receivedBatches.map((bt) => {
            const hdr = myPenerimaan.find((h) => h.id === bt.penerimaan_id);
            const bhn = bahanMap.get(bt.bahan_id);
            return {
              value: bt.id,
              label: `${bt.kode_batch} — ${bhn?.nama ?? bt.bahan_id}`,
              hint: `${hdr?.nomor_surat_jalan ?? "-"} (${bt.jumlah_diterima} ${bhn?.satuan ?? ""})`,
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
  defaultInspector,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  completedProds: GizoraDatabase["produksi"];
  defaultInspector: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [produksiId, setProduksiId] = useState(completedProds[0]?.id ?? "");
  const [suhu, setSuhu] = useState(68.0);
  const [hasil, setHasil] = useState<HasilQCMakanan>("Lolos");
  const [pemeriksa, setPemeriksa] = useState(defaultInspector);
  const [catatan, setCatatan] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSubmit({
            jenis: "Makanan Matang",
            batch_id: null,
            produksi_id: produksiId,
            suhu_makanan: suhu,
            hasil,
            catatan,
            pemeriksa,
            tanggal_periksa: DEMO_TODAY,
          });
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
            hint: `${formatAngka(p.jumlah_porsi)} porsi`,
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
  error,
  onError,
  onClose,
  onSubmit,
}: {
  db: GizoraDatabase;
  dapurId: string;
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [tanggal, setTanggal] = useState(DEMO_TODAY);
  const [menuId, setMenuId] = useState(db.menu[0]?.id ?? "");
  const [porsi, setPorsi] = useState(100);
  const [catatan, setCatatan] = useState("");

  const dapur = db.dapur.find((d) => d.id === dapurId);
  const used = db.produksi
    .filter((p) => p.dapur_id === dapurId && p.tanggal_produksi === tanggal)
    .reduce((a, p) => a + p.jumlah_porsi, 0);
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
      return { name: b?.nama ?? r.bahan_id, satuan: b?.satuan ?? "", needed, avail };
    })
    .filter((x) => x.avail < x.needed);

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSubmit({
            menu_id: menuId,
            tanggal_produksi: tanggal,
            jumlah_porsi: porsi,
            catatan,
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal membuat jadwal produksi.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <InlineHint tone={overCapacity ? "warn" : "neutral"}>
        Sisa kapasitas tanggal {formatTanggal(tanggal)}: <strong className="text-[#1C1B18]">{formatAngka(remainingCap)} porsi</strong>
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
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const completedProds = db.produksi.filter((p) => p.dapur_id === dapurId && p.status === "Selesai");
  const [produksiId, setProduksiId] = useState(completedProds[0]?.id ?? "");
  const [sekolahId, setSekolahId] = useState(sekolahList[0]?.id ?? "");
  const [porsi, setPorsi] = useState(100);
  const [waktuKirim, setWaktuKirim] = useState(nowTimeHm());
  const [catatan, setCatatan] = useState("");

  const selectedProd = completedProds.find((p) => p.id === produksiId);
  const latestQc = selectedProd ? getLatestFoodQC(db, selectedProd.id) : undefined;
  const sentAlready = db.distribusi
    .filter((d) => d.produksi_id === produksiId)
    .reduce((a, d) => a + d.jumlah_porsi_dikirim, 0);
  const remaining = selectedProd ? Math.max(0, selectedProd.jumlah_porsi - sentAlready) : 0;

  const qcBlocked = !latestQc || latestQc.hasil !== "Lolos";
  const overRemaining = porsi > remaining;

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSubmit({
            produksi_id: produksiId,
            sekolah_id: sekolahId,
            tanggal_kirim: DEMO_TODAY,
            waktu_kirim: waktuKirim,
            jumlah_porsi_dikirim: porsi,
            catatan,
          });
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
            const qc = getLatestFoodQC(db, p.id);
            const sent = db.distribusi
              .filter((d) => d.produksi_id === p.id)
              .reduce((a, d) => a + d.jumlah_porsi_dikirim, 0);
            const rem = Math.max(0, p.jumlah_porsi - sent);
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
  onSubmit: (payload: { keluhan_id: string; balasan_dapur: string; status: StatusKeluhan }) => Promise<void>;
}) {
  const [status, setStatus] = useState<StatusKeluhan>(
    keluhan.status === "Menunggu" ? "Diproses" : keluhan.status
  );
  const [balasan, setBalasan] = useState(keluhan.balasan_dapur ?? "");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSubmit({ keluhan_id: keluhan.id, balasan_dapur: balasan, status });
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
