"use client";

import React, { useState } from "react";
import {
  APPROVAL_THRESHOLD_IDR,
  type ActiveStatus,
  type BahanMakanan,
  type Dapur,
  type GizoraDatabase,
  type JenjangSekolah,
  type Keluhan,
  type Pemasok,
  type Pengadaan,
  type Role,
  type Sekolah,
  type StatusKeluhan,
  type User,
} from "@/lib/types";
import { downloadCsv, formatAngka, formatRupiah, formatTanggal } from "@/lib/format";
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
  inputClass,
  labelClass,
} from "@/components/ui";
import { Select } from "@/components/Select";
import { IconDownload, IconPlus } from "@/components/icons";

interface Props {
  db: GizoraDatabase;
  activeTab: string;
  onNavigate: (tab: string) => void;
  onAction: (action: string, payload: Record<string, unknown>, successMsg?: string) => Promise<void>;
}

export function AdminPusatView({
  db,
  activeTab,
  onNavigate,
  onAction,
}: Props) {
  const [masterTab, setMasterTab] = useState<"dapur" | "sekolah" | "pemasok" | "bahan">("dapur");
  const [masterSearch, setMasterSearch] = useState("");
  const [keluhanFilter, setKeluhanFilter] = useState<"all" | "escalated" | "open">("all");
  const [periodStart, setPeriodStart] = useState("2026-12-01");
  const [periodEnd, setPeriodEnd] = useState("2026-12-31");

  const [dapurModal, setDapurModal] = useState<{ open: boolean; editing?: Dapur }>({ open: false });
  const [sekolahModal, setSekolahModal] = useState<{ open: boolean; editing?: Sekolah }>({ open: false });
  const [pemasokModal, setPemasokModal] = useState<{ open: boolean; editing?: Pemasok }>({ open: false });
  const [bahanModal, setBahanModal] = useState<{ open: boolean; editing?: BahanMakanan }>({ open: false });
  const [userModal, setUserModal] = useState<{ open: boolean; editing?: User }>({ open: false });
  const [approvalModal, setApprovalModal] = useState<{ open: boolean; po?: Pengadaan }>({ open: false });
  const [approvalNote, setApprovalNote] = useState("");
  const [escalateModal, setEscalateModal] = useState<{ open: boolean; item?: Keluhan }>({ open: false });
  const [escalateFlag, setEscalateFlag] = useState(true);
  const [escalateNote, setEscalateNote] = useState("");
  const [escalateStatus, setEscalateStatus] = useState<StatusKeluhan>("Diproses");
  const [formError, setFormError] = useState<string | null>(null);

  const dapurMap = new Map(db.dapur.map((d) => [d.id, d]));
  const sekolahMap = new Map(db.sekolah.map((s) => [s.id, s]));
  const pemasokMap = new Map(db.pemasok.map((p) => [p.id, p]));
  const bahanMap = new Map(db.bahan_makanan.map((b) => [b.id, b]));

  const activeDapurCount = db.dapur.filter((d) => d.status === "Aktif").length;
  const activeSekolahCount = db.sekolah.filter((s) => s.status === "Aktif").length;
  const totalDikirim = db.distribusi.reduce((a, d) => a + d.jumlah_porsi_dikirim, 0);
  const totalDiterima = db.distribusi.reduce((a, d) => a + (d.jumlah_porsi_diterima ?? 0), 0);
  const fulfillmentPct = totalDikirim > 0 ? Math.round((totalDiterima / totalDikirim) * 100) : 0;
  const pendingApproval = db.pengadaan.filter((p) => p.status === "Menunggu Persetujuan");
  const criticalStocks = db.persediaan.filter((s) => s.stok_tersedia <= s.stok_minimum);
  const rejectedQC = db.pemeriksaan_kualitas.filter((q) => q.hasil === "Ditolak");
  const escalatedComplaints = db.keluhan.filter((k) => k.dieskalasi && k.status !== "Selesai");

  if (activeTab === "dashboard") {
    return (
      <div>
        <PageHeader
          eyebrow="Pusat Nasional"
          title="Ringkasan Operasional"
          description="Pantauan lintas dapur SPPG, konfirmasi sekolah, persetujuan pengadaan, mutu pangan, dan eskalasi keluhan."
        />

        <MetricStrip
          items={[
            {
              label: "Unit Aktif (SPPG / Sekolah)",
              value: `${activeDapurCount} / ${activeSekolahCount}`,
              hint: `${formatAngka(db.sekolah.reduce((a, s) => a + s.jumlah_siswa, 0))} total siswa sasaran`,
            },
            {
              label: "Porsi Diterima / Dikirim",
              value: `${formatAngka(totalDiterima)} / ${formatAngka(totalDikirim)}`,
              progress: fulfillmentPct,
              tone: "accent",
              hint: `${fulfillmentPct}% terkonfirmasi sekolah`,
            },
            {
              label: "Persetujuan PO Menunggu",
              value: pendingApproval.length,
              tone: pendingApproval.length > 0 ? "warn" : "default",
              hint: `Ambang batas > ${formatRupiah(APPROVAL_THRESHOLD_IDR)}`,
            },
            {
              label: "Stok Kritis & QC Ditolak",
              value: `${criticalStocks.length} / ${rejectedQC.length}`,
              tone: criticalStocks.length + rejectedQC.length > 0 ? "critical" : "default",
              hint: `${escalatedComplaints.length} keluhan eskalasi aktif`,
            },
          ]}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            <SectionCard
              title="Persetujuan Pengadaan Menunggu"
              subtitle="Pengajuan di atas batas persetujuan pusat yang butuh keputusan"
              noPadding
              actions={
                <SecondaryButton onClick={() => onNavigate("persetujuan")}>
                  Semua PO
                </SecondaryButton>
              }
            >
              <DataTable
                embedded
                caption="Daftar pengadaan menunggu persetujuan"
                headers={["No. PO", "Dapur", "Total Biaya", "Aksi"]}
                isEmpty={pendingApproval.length === 0}
                emptyText="Semua pengadaan di atas ambang batas sudah diputuskan."
              >
                {pendingApproval.map((po) => (
                  <tr key={po.id} className="hover:bg-[#FBFBFA]">
                    <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{po.nomor_po}</td>
                    <td className="px-3.5 py-2.5 text-[#6E6D68]">
                      {dapurMap.get(po.dapur_id)?.nama ?? po.dapur_id}
                    </td>
                    <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">
                      {formatRupiah(po.total_biaya)}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <PrimaryButton
                        onClick={() => {
                          setFormError(null);
                          setApprovalNote("");
                          setApprovalModal({ open: true, po });
                        }}
                      >
                        Tinjau
                      </PrimaryButton>
                    </td>
                  </tr>
                ))}
              </DataTable>
            </SectionCard>

            <SectionCard
              title="Ringkasan Produksi &amp; Mutu per SPPG"
              subtitle="Perbandingan produksi terhadap kapasitas harian dan kelulusan QC"
              actions={
                <SecondaryButton onClick={() => onNavigate("evaluasi")}>
                  Evaluasi Detail
                </SecondaryButton>
              }
            >
              <div className="divide-y divide-[#E4E3DD]">
                {db.dapur.map((d) => {
                  const totalProd = db.produksi
                    .filter((p) => p.dapur_id === d.id)
                    .reduce((a, p) => a + p.jumlah_porsi, 0);
                  const qcs = db.pemeriksaan_kualitas.filter((q) => q.dapur_id === d.id);
                  const qcPass = qcs.filter((q) => q.hasil === "Lolos").length;
                  const qcPct = qcs.length > 0 ? Math.round((qcPass / qcs.length) * 100) : 0;
                  return (
                    <div key={d.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <div>
                          <span className="font-medium text-[#1C1B18]">{d.nama}</span>
                          <span className="ml-2 text-[12px] text-[#6E6D68]">{d.wilayah}</span>
                        </div>
                        <span className="text-[12px] tabular-nums text-[#6E6D68]">
                          {formatAngka(totalProd)} porsi • QC {qcPct}% lolos
                        </span>
                      </div>
                      <ProgressMeter
                        value={totalProd}
                        max={d.kapasitas_porsi_harian * 2}
                        tone={qcPct < 75 ? "warn" : "accent"}
                      />
                    </div>
                  );
                })}
              </div>
            </SectionCard>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <SectionCard
              title="Stok Kritis Lintas SPPG"
              subtitle="Bahan di bawah atau sama dengan stok minimum"
              noPadding
            >
              <DataTable
                embedded
                caption="Daftar stok kritis nasional"
                headers={["SPPG", "Bahan", "Tersedia", "Min."]}
                isEmpty={criticalStocks.length === 0}
                emptyText="Seluruh persediaan di atas batas minimum."
              >
                {criticalStocks.map((s) => {
                  const b = bahanMap.get(s.bahan_id);
                  return (
                    <tr key={s.id} className="hover:bg-[#FBFBFA]">
                      <td className="px-3.5 py-2 text-[#6E6D68] whitespace-nowrap text-[12px]">
                        {dapurMap.get(s.dapur_id)?.kode ?? s.dapur_id}
                      </td>
                      <td className="px-3.5 py-2 font-medium">{b?.nama ?? s.bahan_id}</td>
                      <td className="px-3.5 py-2 tabular-nums font-medium text-[#B91C1C] whitespace-nowrap">
                        {formatAngka(s.stok_tersedia)} {b?.satuan}
                      </td>
                      <td className="px-3.5 py-2 tabular-nums text-[#6E6D68] whitespace-nowrap">
                        {formatAngka(s.stok_minimum)}
                      </td>
                    </tr>
                  );
                })}
              </DataTable>
            </SectionCard>

            <SectionCard
              title="Temuan QC &amp; Keluhan Eskalasi"
              subtitle="Butuh tindak lanjut pengawasan pusat"
              actions={
                <SecondaryButton onClick={() => onNavigate("keluhan")}>
                  Keluhan
                </SecondaryButton>
              }
            >
              <div className="space-y-3">
                {rejectedQC.map((q) => (
                  <div key={q.id} className="rounded border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#991B1B]">
                        QC Ditolak • {dapurMap.get(q.dapur_id)?.kode}
                      </span>
                      <span className="text-[#991B1B] tabular-nums">
                        {q.suhu_makanan !== null ? `${q.suhu_makanan}°C` : formatTanggal(q.tanggal_periksa)}
                      </span>
                    </div>
                    <p className="mt-1 text-[#7F1D1D]">{q.catatan}</p>
                  </div>
                ))}

                {db.keluhan
                  .filter((k) => k.dieskalasi)
                  .map((k) => (
                    <div key={k.id} className="rounded border border-[#E4E3DD] bg-[#FBFBFA] px-3 py-2.5 text-[12px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#1C1B18]">
                          {k.kode_keluhan} • {sekolahMap.get(k.sekolah_id)?.nama}
                        </span>
                        <StatusBadge status={k.status} />
                      </div>
                      <p className="mt-1 text-[#6E6D68]">{k.judul}</p>
                    </div>
                  ))}
              </div>
            </SectionCard>
          </div>
        </div>

        {renderApprovalModal()}
      </div>
    );
  }

  if (activeTab === "master") {
    const q = masterSearch.trim().toLowerCase();
    const filteredDapur = db.dapur.filter(
      (d) =>
        !q ||
        d.nama.toLowerCase().includes(q) ||
        d.kode.toLowerCase().includes(q) ||
        d.wilayah.toLowerCase().includes(q)
    );
    const filteredSekolah = db.sekolah.filter(
      (s) =>
        !q ||
        s.nama.toLowerCase().includes(q) ||
        s.npsn.toLowerCase().includes(q) ||
        s.jenjang.toLowerCase().includes(q)
    );
    const filteredPemasok = db.pemasok.filter(
      (p) =>
        !q ||
        p.nama.toLowerCase().includes(q) ||
        p.kategori.toLowerCase().includes(q)
    );
    const filteredBahan = db.bahan_makanan.filter(
      (b) =>
        !q ||
        b.nama.toLowerCase().includes(q) ||
        b.kode.toLowerCase().includes(q) ||
        b.kategori.toLowerCase().includes(q)
    );

    return (
      <div>
        <PageHeader
          eyebrow="Administrasi"
          title="Data Master Nasional"
          description="Kelola dapur SPPG, sekolah penerima, pemasok bahan, dan katalog bahan makanan."
          actions={
            <PrimaryButton
              onClick={() => {
                setFormError(null);
                if (masterTab === "dapur") setDapurModal({ open: true });
                if (masterTab === "sekolah") setSekolahModal({ open: true });
                if (masterTab === "pemasok") setPemasokModal({ open: true });
                if (masterTab === "bahan") setBahanModal({ open: true });
              }}
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>
                Tambah{" "}
                {masterTab === "dapur"
                  ? "Dapur"
                  : masterTab === "sekolah"
                    ? "Sekolah"
                    : masterTab === "pemasok"
                      ? "Pemasok"
                      : "Bahan"}
              </span>
            </PrimaryButton>
          }
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-[#E4E3DD] pb-3">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Kategori data master">
            {(
              [
                ["dapur", `Dapur SPPG (${db.dapur.length})`],
                ["sekolah", `Sekolah (${db.sekolah.length})`],
                ["pemasok", `Pemasok (${db.pemasok.length})`],
                ["bahan", `Bahan (${db.bahan_makanan.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={masterTab === id}
                onClick={() => setMasterTab(id)}
                className={`rounded px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                  masterTab === id
                    ? "bg-[#FFFFFF] text-[#1C1B18] border border-[#E4E3DD]"
                    : "text-[#6E6D68] hover:bg-[#ECECE7] hover:text-[#1C1B18] border border-transparent"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <search className="w-full sm:w-64">
            <input
              type="search"
              aria-label="Cari data master"
              value={masterSearch}
              onChange={(e) => setMasterSearch(e.target.value)}
              placeholder="Cari nama, kode, wilayah..."
              className={inputClass}
            />
          </search>
        </div>

        {masterTab === "pemasok" ? (
          <div className="mb-4">
            <InlineHint>
              Pemasok berstatus <strong>Nonaktif</strong> otomatis diblokir pada pembuatan pengadaan (PO) baru.
            </InlineHint>
          </div>
        ) : null}

        {masterTab === "dapur" && (
          <DataTable
            caption="Daftar dapur SPPG"
            headers={["Kode", "Nama Dapur", "Wilayah", "Penanggung Jawab", "Kapasitas / Hari", "Status", "Aksi"]}
            isEmpty={filteredDapur.length === 0}
          >
            {filteredDapur.map((d) => (
              <tr key={d.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode}</td>
                <td className="px-3.5 py-2.5">{d.nama}</td>
                <td className="px-3.5 py-2.5 text-[#6E6D68]">{d.wilayah}</td>
                <td className="px-3.5 py-2.5">{d.penanggung_jawab}</td>
                <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">{formatAngka(d.kapasitas_porsi_harian)} porsi</td>
                <td className="px-3.5 py-2.5"><StatusBadge status={d.status} /></td>
                <td className="px-3.5 py-2.5">
                  <SecondaryButton onClick={() => { setFormError(null); setDapurModal({ open: true, editing: d }); }}>
                    Ubah
                  </SecondaryButton>
                </td>
              </tr>
            ))}
          </DataTable>
        )}

        {masterTab === "sekolah" && (
          <DataTable
            caption="Daftar sekolah penerima"
            headers={["NPSN", "Nama Sekolah", "Jenjang", "Jumlah Siswa", "Dapur Pengampu", "Status", "Aksi"]}
            isEmpty={filteredSekolah.length === 0}
          >
            {filteredSekolah.map((s) => (
              <tr key={s.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium tabular-nums">{s.npsn}</td>
                <td className="px-3.5 py-2.5">{s.nama}</td>
                <td className="px-3.5 py-2.5">{s.jenjang}</td>
                <td className="px-3.5 py-2.5 tabular-nums">{formatAngka(s.jumlah_siswa)}</td>
                <td className="px-3.5 py-2.5 text-[#6E6D68]">{dapurMap.get(s.dapur_id)?.nama ?? s.dapur_id}</td>
                <td className="px-3.5 py-2.5"><StatusBadge status={s.status} /></td>
                <td className="px-3.5 py-2.5">
                  <SecondaryButton onClick={() => { setFormError(null); setSekolahModal({ open: true, editing: s }); }}>
                    Ubah
                  </SecondaryButton>
                </td>
              </tr>
            ))}
          </DataTable>
        )}

        {masterTab === "pemasok" && (
          <DataTable
            caption="Daftar pemasok bahan"
            headers={["Nama Pemasok", "Kategori", "Kontak", "Alamat", "Status", "Aksi"]}
            isEmpty={filteredPemasok.length === 0}
          >
            {filteredPemasok.map((p) => (
              <tr key={p.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium">{p.nama}</td>
                <td className="px-3.5 py-2.5 text-[#6E6D68]">{p.kategori}</td>
                <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">{p.kontak}</td>
                <td className="px-3.5 py-2.5 text-[#6E6D68]">{p.alamat}</td>
                <td className="px-3.5 py-2.5"><StatusBadge status={p.status} /></td>
                <td className="px-3.5 py-2.5 flex items-center gap-1.5">
                  <SecondaryButton onClick={() => { setFormError(null); setPemasokModal({ open: true, editing: p }); }}>
                    Ubah
                  </SecondaryButton>
                  <SecondaryButton
                    onClick={() =>
                      void onAction(
                        "togglePemasokStatus",
                        { pemasokId: p.id },
                        `Status pemasok "${p.nama}" diperbarui.`
                      ).catch(() => {})
                    }
                  >
                    {p.status === "Aktif" ? "Nonaktifkan" : "Aktifkan"}
                  </SecondaryButton>
                </td>
              </tr>
            ))}
          </DataTable>
        )}

        {masterTab === "bahan" && (
          <DataTable
            caption="Daftar bahan makanan"
            headers={["Kode", "Nama Bahan", "Kategori", "Satuan", "Stok Min.", "Harga Referensi", "Aksi"]}
            isEmpty={filteredBahan.length === 0}
          >
            {filteredBahan.map((b) => (
              <tr key={b.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{b.kode}</td>
                <td className="px-3.5 py-2.5">{b.nama}</td>
                <td className="px-3.5 py-2.5 text-[#6E6D68]">{b.kategori}</td>
                <td className="px-3.5 py-2.5">{b.satuan}</td>
                <td className="px-3.5 py-2.5 tabular-nums">{formatAngka(b.stok_minimum_default)}</td>
                <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">{formatRupiah(b.harga_referensi)}</td>
                <td className="px-3.5 py-2.5">
                  <SecondaryButton onClick={() => { setFormError(null); setBahanModal({ open: true, editing: b }); }}>
                    Ubah
                  </SecondaryButton>
                </td>
              </tr>
            ))}
          </DataTable>
        )}

        <NotionModal
          open={dapurModal.open}
          onClose={() => setDapurModal({ open: false })}
          title={dapurModal.editing ? "Ubah Data Dapur SPPG" : "Tambah Dapur SPPG"}
        >
          <DapurFormBody
            editing={dapurModal.editing}
            error={formError}
            onError={setFormError}
            onClose={() => setDapurModal({ open: false })}
            onSave={async (payload) => {
              await onAction("upsertDapur", payload, "Data dapur SPPG tersimpan.");
              setDapurModal({ open: false });
            }}
          />
        </NotionModal>

        <NotionModal
          open={sekolahModal.open}
          onClose={() => setSekolahModal({ open: false })}
          title={sekolahModal.editing ? "Ubah Data Sekolah" : "Tambah Sekolah"}
        >
          <SekolahFormBody
            db={db}
            editing={sekolahModal.editing}
            error={formError}
            onError={setFormError}
            onClose={() => setSekolahModal({ open: false })}
            onSave={async (payload) => {
              await onAction("upsertSekolah", payload, "Data sekolah tersimpan.");
              setSekolahModal({ open: false });
            }}
          />
        </NotionModal>

        <NotionModal
          open={pemasokModal.open}
          onClose={() => setPemasokModal({ open: false })}
          title={pemasokModal.editing ? "Ubah Data Pemasok" : "Tambah Pemasok"}
        >
          <PemasokFormBody
            editing={pemasokModal.editing}
            error={formError}
            onError={setFormError}
            onClose={() => setPemasokModal({ open: false })}
            onSave={async (payload) => {
              await onAction("upsertPemasok", payload, "Data pemasok tersimpan.");
              setPemasokModal({ open: false });
            }}
          />
        </NotionModal>

        <NotionModal
          open={bahanModal.open}
          onClose={() => setBahanModal({ open: false })}
          title={bahanModal.editing ? "Ubah Bahan Makanan" : "Tambah Bahan Makanan"}
        >
          <BahanFormBody
            editing={bahanModal.editing}
            error={formError}
            onError={setFormError}
            onClose={() => setBahanModal({ open: false })}
            onSave={async (payload) => {
              await onAction("upsertBahan", payload, "Data bahan makanan tersimpan.");
              setBahanModal({ open: false });
            }}
          />
        </NotionModal>
      </div>
    );
  }

  if (activeTab === "akun") {
    return (
      <div>
        <PageHeader
          eyebrow="Administrasi"
          title="Manajemen Akun Pengguna"
          description="Atur peran dan keterikatan unit dapur (admin_sppg) atau sekolah (admin_sekolah)."
          actions={
            <PrimaryButton onClick={() => { setFormError(null); setUserModal({ open: true }); }}>
              <IconPlus className="w-3.5 h-3.5" />
              <span>Tambah Akun</span>
            </PrimaryButton>
          }
        />

        <DataTable
          caption="Daftar akun pengguna GIZORA"
          headers={["Nama", "Email", "Peran", "Cakupan Unit", "Status", "Aksi"]}
          isEmpty={db.users.length === 0}
        >
          {db.users.map((u) => {
            const unit = u.dapur_id
              ? dapurMap.get(u.dapur_id)?.nama ?? u.dapur_id
              : u.sekolah_id
                ? sekolahMap.get(u.sekolah_id)?.nama ?? u.sekolah_id
                : "Pusat (Nasional)";
            return (
              <tr key={u.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium">{u.nama}</td>
                <td className="px-3.5 py-2.5 text-[#6E6D68]">{u.email}</td>
                <td className="px-3.5 py-2.5 whitespace-nowrap">{u.role}</td>
                <td className="px-3.5 py-2.5 text-[#6E6D68]">{unit}</td>
                <td className="px-3.5 py-2.5"><StatusBadge status={u.status} /></td>
                <td className="px-3.5 py-2.5">
                  <SecondaryButton onClick={() => { setFormError(null); setUserModal({ open: true, editing: u }); }}>
                    Ubah
                  </SecondaryButton>
                </td>
              </tr>
            );
          })}
        </DataTable>

        <NotionModal
          open={userModal.open}
          onClose={() => setUserModal({ open: false })}
          title={userModal.editing ? "Ubah Akun Pengguna" : "Tambah Akun Pengguna"}
        >
          <UserFormModalBody
            db={db}
            editing={userModal.editing}
            error={formError}
            onError={setFormError}
            onClose={() => setUserModal({ open: false })}
            onSave={async (payload) => {
              await onAction("upsertUser", payload, "Akun pengguna tersimpan.");
              setUserModal({ open: false });
            }}
          />
        </NotionModal>
      </div>
    );
  }

  if (activeTab === "persetujuan") {
    return (
      <div>
        <PageHeader
          eyebrow="Pengawasan"
          title="Persetujuan Pengadaan"
          description={`Pengajuan dengan total di atas ${formatRupiah(APPROVAL_THRESHOLD_IDR)} menunggu persetujuan Pusat sebelum status berubah menjadi Dipesan.`}
        />

        <DataTable
          caption="Daftar pengadaan lintas dapur"
          headers={["No. PO", "Tanggal", "Dapur", "Pemasok", "Total Biaya", "Status", "Catatan", "Aksi"]}
          isEmpty={db.pengadaan.length === 0}
        >
          {db.pengadaan.map((po) => (
            <tr key={po.id} className="hover:bg-[#FBFBFA]">
              <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{po.nomor_po}</td>
              <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(po.tanggal_pengadaan)}</td>
              <td className="px-3.5 py-2.5">{dapurMap.get(po.dapur_id)?.nama ?? po.dapur_id}</td>
              <td className="px-3.5 py-2.5 text-[#6E6D68]">{pemasokMap.get(po.pemasok_id)?.nama ?? po.pemasok_id}</td>
              <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatRupiah(po.total_biaya)}</td>
              <td className="px-3.5 py-2.5"><StatusBadge status={po.status} /></td>
              <td className="px-3.5 py-2.5 text-[#6E6D68] max-w-[220px] truncate">{po.catatan_persetujuan ?? po.catatan_pengajuan}</td>
              <td className="px-3.5 py-2.5">
                <SecondaryButton
                  onClick={() => {
                    setFormError(null);
                    setApprovalNote(po.catatan_persetujuan ?? "");
                    setApprovalModal({ open: true, po });
                  }}
                >
                  {po.status === "Menunggu Persetujuan" ? "Putuskan" : "Detail"}
                </SecondaryButton>
              </td>
            </tr>
          ))}
        </DataTable>

        {renderApprovalModal()}
      </div>
    );
  }

  if (activeTab === "evaluasi") {
    return (
      <div>
        <PageHeader
          eyebrow="Ringkasan"
          title="Evaluasi Kinerja SPPG"
          description="Rekap kapasitas, total porsi diproduksi, penerimaan sekolah, kelulusan QC, dan keluhan per dapur."
        />

        <DataTable
          caption="Evaluasi kinerja per dapur SPPG"
          headers={["Dapur SPPG", "Kapasitas / Hari", "Total Produksi", "Porsi Diterima", "Kelulusan QC", "Keluhan Aktif", "Total Pengadaan"]}
          isEmpty={db.dapur.length === 0}
        >
          {db.dapur.map((d) => {
            const totalProd = db.produksi
              .filter((p) => p.dapur_id === d.id)
              .reduce((a, p) => a + p.jumlah_porsi, 0);
            const distList = db.distribusi.filter((x) => x.dapur_id === d.id);
            const sent = distList.reduce((a, x) => a + x.jumlah_porsi_dikirim, 0);
            const recv = distList.reduce((a, x) => a + (x.jumlah_porsi_diterima ?? 0), 0);
            const qcs = db.pemeriksaan_kualitas.filter((q) => q.dapur_id === d.id);
            const qcPass = qcs.filter((q) => q.hasil === "Lolos").length;
            const openKlh = db.keluhan.filter((k) => k.dapur_id === d.id && k.status !== "Selesai").length;
            const poTotal = db.pengadaan
              .filter((p) => p.dapur_id === d.id && p.status !== "Ditolak" && p.status !== "Dibatalkan")
              .reduce((a, p) => a + p.total_biaya, 0);

            return (
              <tr key={d.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5">
                  <div className="font-medium">{d.nama}</div>
                  <div className="text-[12px] text-[#6E6D68]">{d.kode} — {d.wilayah}</div>
                </td>
                <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">{formatAngka(d.kapasitas_porsi_harian)} porsi</td>
                <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatAngka(totalProd)} porsi</td>
                <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">
                  {formatAngka(recv)} / {formatAngka(sent)} ({sent > 0 ? Math.round((recv / sent) * 100) : 0}%)
                </td>
                <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">
                  {qcPass}/{qcs.length} ({qcs.length > 0 ? Math.round((qcPass / qcs.length) * 100) : 0}%)
                </td>
                <td className="px-3.5 py-2.5 tabular-nums">{openKlh}</td>
                <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatRupiah(poTotal)}</td>
              </tr>
            );
          })}
        </DataTable>
      </div>
    );
  }

  if (activeTab === "keluhan") {
    const filtered = db.keluhan.filter((k) => {
      if (keluhanFilter === "escalated") return k.dieskalasi;
      if (keluhanFilter === "open") return k.status !== "Selesai";
      return true;
    });

    return (
      <div>
        <PageHeader
          eyebrow="Pengawasan"
          title="Keluhan &amp; Eskalasi Pusat"
          description="Pantau keluhan dari sekolah, balasan dapur SPPG, serta tambahkan catatan eskalasi pusat."
        />

        <div className="flex flex-wrap gap-1 mb-4">
          {(
            [
              ["all", `Semua (${db.keluhan.length})`],
              ["escalated", `Dieskalasi (${db.keluhan.filter((k) => k.dieskalasi).length})`],
              ["open", `Belum Selesai (${db.keluhan.filter((k) => k.status !== "Selesai").length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setKeluhanFilter(id)}
              className={`rounded px-3 py-1.5 text-[12px] font-medium border cursor-pointer ${
                keluhanFilter === id
                  ? "bg-[#FFFFFF] text-[#1C1B18] border-[#1C1B18]/40"
                  : "bg-[#FBFBFA] text-[#6E6D68] border-[#E4E3DD] hover:bg-[#ECECE7]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <DataTable
          caption="Daftar keluhan nasional"
          headers={["Kode", "Tanggal", "Sekolah", "Dapur", "Judul & Tanggapan", "Eskalasi", "Status", "Aksi"]}
          isEmpty={filtered.length === 0}
        >
          {filtered.map((k) => (
            <tr key={k.id} className="hover:bg-[#FBFBFA] align-top">
              <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{k.kode_keluhan}</td>
              <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(k.tanggal_lapor)}</td>
              <td className="px-3.5 py-2.5">{sekolahMap.get(k.sekolah_id)?.nama ?? k.sekolah_id}</td>
              <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{dapurMap.get(k.dapur_id)?.kode ?? k.dapur_id}</td>
              <td className="px-3.5 py-2.5 max-w-sm">
                <div className="font-medium">{k.judul}</div>
                <div className="text-[12px] text-[#6E6D68] mt-0.5">{k.deskripsi}</div>
                {k.balasan_dapur ? (
                  <div className="mt-1.5 text-[12px] border-l-2 border-[#E4E3DD] pl-2 text-[#1C1B18]">
                    Dapur: {k.balasan_dapur}
                  </div>
                ) : null}
                {k.catatan_eskalasi_pusat ? (
                  <div className="mt-1 text-[12px] border-l-2 border-[#16A34A] pl-2 text-[#15803D]">
                    Pusat: {k.catatan_eskalasi_pusat}
                  </div>
                ) : null}
              </td>
              <td className="px-3.5 py-2.5 whitespace-nowrap">
                {k.dieskalasi ? <StatusBadge status="Eskalasi" /> : <span className="text-[#6E6D68]">—</span>}
              </td>
              <td className="px-3.5 py-2.5"><StatusBadge status={k.status} /></td>
              <td className="px-3.5 py-2.5">
                <SecondaryButton
                  onClick={() => {
                    setFormError(null);
                    setEscalateFlag(k.dieskalasi || true);
                    setEscalateNote(k.catatan_eskalasi_pusat ?? "");
                    setEscalateStatus(k.status);
                    setEscalateModal({ open: true, item: k });
                  }}
                >
                  Eskalasi
                </SecondaryButton>
              </td>
            </tr>
          ))}
        </DataTable>

        <NotionModal
          open={escalateModal.open}
          onClose={() => setEscalateModal({ open: false })}
          title={`Catatan Pusat — ${escalateModal.item?.kode_keluhan ?? ""}`}
          subtitle={escalateModal.item?.judul}
        >
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!escalateModal.item) return;
              const targetId = escalateModal.item.id;
              await onAction(
                "escalateKeluhan",
                {
                  keluhan_id: targetId,
                  dieskalasi: escalateFlag,
                  catatan_eskalasi_pusat: escalateNote,
                  status: escalateStatus,
                },
                "Catatan eskalasi pusat diperbarui."
              ).catch(() => {});
              setEscalateModal({ open: false });
            }}
          >
            <div className="flex items-center gap-2">
              <input
                id="esc-flag"
                type="checkbox"
                checked={escalateFlag}
                onChange={(e) => setEscalateFlag(e.target.checked)}
                className="h-4 w-4 accent-[#16A34A]"
              />
              <label htmlFor="esc-flag" className="text-[13px] font-medium text-[#1C1B18]">
                Tandai sebagai keluhan dieskalasi ke Pusat
              </label>
            </div>
            <div>
              <label htmlFor="esc-status" className={labelClass}>Status Penanganan</label>
              <Select
                id="esc-status"
                value={escalateStatus}
                onChange={(val) => setEscalateStatus(val as StatusKeluhan)}
                searchable={false}
                options={[
                  { value: "Menunggu", label: "Menunggu" },
                  { value: "Diproses", label: "Diproses" },
                  { value: "Selesai", label: "Selesai" },
                ]}
              />
            </div>
            <div>
              <label htmlFor="esc-note" className={labelClass}>Catatan Eskalasi Pusat</label>
              <textarea
                id="esc-note"
                rows={3}
                value={escalateNote}
                onChange={(e) => setEscalateNote(e.target.value)}
                className={inputClass}
                placeholder="Arahan tindak lanjut untuk dapur SPPG..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setEscalateModal({ open: false })}>Batal</SecondaryButton>
              <PrimaryButton type="submit">Simpan Catatan</PrimaryButton>
            </div>
          </form>
        </NotionModal>
      </div>
    );
  }

  const inPeriod = (dateStr: string) =>
    (!periodStart || dateStr >= periodStart) && (!periodEnd || dateStr <= periodEnd);

  const periodDistribusi = db.distribusi.filter((d) => inPeriod(d.tanggal_kirim));
  const periodPengadaan = db.pengadaan.filter((p) => inPeriod(p.tanggal_pengadaan));
  const periodProduksi = db.produksi.filter((p) => inPeriod(p.tanggal_produksi));
  const periodKeluhan = db.keluhan.filter((k) => inPeriod(k.tanggal_lapor));

  const periodSent = periodDistribusi.reduce((a, d) => a + d.jumlah_porsi_dikirim, 0);
  const periodRecv = periodDistribusi.reduce((a, d) => a + (d.jumlah_porsi_diterima ?? 0), 0);
  const periodSpend = periodPengadaan
    .filter((p) => p.status !== "Ditolak" && p.status !== "Dibatalkan")
    .reduce((a, p) => a + p.total_biaya, 0);

  return (
    <div>
      <PageHeader
        eyebrow="Ringkasan"
        title="Laporan Periodik"
        description="Filter rentang tanggal produksi, distribusi, pengadaan, serta ekspor rekap distribusi ke CSV."
        actions={
          <PrimaryButton
            onClick={() => {
              downloadCsv(
                `laporan-distribusi-gizora-${periodStart}_${periodEnd}.csv`,
                ["Kode Distribusi", "Tanggal", "Dapur SPPG", "Sekolah", "Porsi Dikirim", "Porsi Diterima", "Status", "Waktu Kirim", "Waktu Tiba"],
                periodDistribusi.map((d) => [
                  d.kode_distribusi,
                  d.tanggal_kirim,
                  dapurMap.get(d.dapur_id)?.nama ?? d.dapur_id,
                  sekolahMap.get(d.sekolah_id)?.nama ?? d.sekolah_id,
                  d.jumlah_porsi_dikirim,
                  d.jumlah_porsi_diterima ?? 0,
                  d.status,
                  d.waktu_kirim,
                  d.waktu_tiba ?? "-",
                ])
              );
            }}
          >
            <IconDownload className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </PrimaryButton>
        }
      />

      <div className="flex flex-wrap items-end gap-3 mb-5 rounded-md border border-[#E4E3DD] bg-[#FFFFFF] p-3.5">
        <div>
          <label htmlFor="rep-start" className={labelClass}>Tanggal Mulai</label>
          <input id="rep-start" type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="rep-end" className={labelClass}>Tanggal Selesai</label>
          <input id="rep-end" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className={inputClass} />
        </div>
        <div className="text-[12px] text-[#6E6D68] pb-1.5">
          Menampilkan {periodDistribusi.length} pengiriman &amp; {periodPengadaan.length} pengadaan.
        </div>
      </div>

      <MetricStrip
        items={[
          { label: "Total Porsi Diproduksi", value: formatAngka(periodProduksi.reduce((a, p) => a + p.jumlah_porsi, 0)) },
          {
            label: "Porsi Diterima / Dikirim",
            value: `${formatAngka(periodRecv)} / ${formatAngka(periodSent)}`,
            progress: periodSent > 0 ? Math.round((periodRecv / periodSent) * 100) : 0,
            tone: "accent",
          },
          { label: "Realisasi Pengadaan", value: formatRupiah(periodSpend) },
          { label: "Keluhan Masuk", value: periodKeluhan.length },
        ]}
      />

      <DataTable
        caption="Rincian distribusi pada periode terpilih"
        headers={["Kode", "Tanggal", "Dapur", "Sekolah", "Dikirim", "Diterima", "Status"]}
        isEmpty={periodDistribusi.length === 0}
        emptyText="Tidak ada data distribusi pada rentang tanggal ini."
      >
        {periodDistribusi.map((d) => (
          <tr key={d.id} className="hover:bg-[#FBFBFA]">
            <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode_distribusi}</td>
            <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(d.tanggal_kirim)}</td>
            <td className="px-3.5 py-2.5">{dapurMap.get(d.dapur_id)?.nama ?? d.dapur_id}</td>
            <td className="px-3.5 py-2.5">{sekolahMap.get(d.sekolah_id)?.nama ?? d.sekolah_id}</td>
            <td className="px-3.5 py-2.5 tabular-nums">{formatAngka(d.jumlah_porsi_dikirim)}</td>
            <td className="px-3.5 py-2.5 tabular-nums">{d.jumlah_porsi_diterima !== null ? formatAngka(d.jumlah_porsi_diterima) : "—"}</td>
            <td className="px-3.5 py-2.5"><StatusBadge status={d.status} /></td>
          </tr>
        ))}
      </DataTable>
    </div>
  );

  function renderApprovalModal() {
    const po = approvalModal.po;
    const poDetails = po ? db.detail_pengadaan.filter((d) => d.pengadaan_id === po.id) : [];

    return (
      <NotionModal
        open={approvalModal.open}
        onClose={() => setApprovalModal({ open: false })}
        title={`Tinjau Pengadaan ${po?.nomor_po ?? ""}`}
        subtitle={
          po
            ? `${dapurMap.get(po.dapur_id)?.nama ?? ""} • ${pemasokMap.get(po.pemasok_id)?.nama ?? ""}`
            : undefined
        }
      >
        {formError ? <AlertBanner message={formError} /> : null}
        {po ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] rounded border border-[#E4E3DD] bg-[#FBFBFA] p-3">
              <div>
                <div className="text-[#6E6D68] text-[12px]">Total Biaya PO</div>
                <div className="text-[16px] font-semibold tabular-nums">{formatRupiah(po.total_biaya)}</div>
              </div>
              <StatusBadge status={po.status} />
            </div>

            <DataTable
              caption="Item pengadaan"
              headers={["Bahan", "Diminta", "Harga Satuan", "Subtotal"]}
            >
              {poDetails.map((d) => {
                const b = bahanMap.get(d.bahan_id);
                return (
                  <tr key={d.id}>
                    <td className="px-3 py-2 font-medium">{b?.nama ?? d.bahan_id}</td>
                    <td className="px-3 py-2 tabular-nums">{formatAngka(d.jumlah_diminta)} {b?.satuan}</td>
                    <td className="px-3 py-2 tabular-nums">{formatRupiah(d.harga_satuan)}</td>
                    <td className="px-3 py-2 tabular-nums font-medium">{formatRupiah(d.subtotal)}</td>
                  </tr>
                );
              })}
            </DataTable>

            <div className="text-[12px] text-[#6E6D68]">
              Catatan pengajuan: <span className="text-[#1C1B18]">{po.catatan_pengajuan}</span>
            </div>

            {po.status === "Menunggu Persetujuan" ? (
              <div className="space-y-3 pt-2 border-t border-[#E4E3DD]">
                <div>
                  <label htmlFor="apr-note" className={labelClass}>Catatan Keputusan Pusat</label>
                  <textarea
                    id="apr-note"
                    rows={2}
                    value={approvalNote}
                    onChange={(e) => setApprovalNote(e.target.value)}
                    className={inputClass}
                    placeholder="Contoh: Disetujui sesuai pagu belanja mingguan"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <SecondaryButton
                    type="button"
                    onClick={async () => {
                      await onAction(
                        "approveOrRejectPengadaan",
                        {
                          pengadaan_id: po.id,
                          decision: "reject",
                          catatan_persetujuan: approvalNote,
                        },
                        `PO ${po.nomor_po} ditolak.`
                      ).catch(() => {});
                      setApprovalModal({ open: false });
                    }}
                  >
                    Tolak PO
                  </SecondaryButton>
                  <PrimaryButton
                    type="button"
                    onClick={async () => {
                      await onAction(
                        "approveOrRejectPengadaan",
                        {
                          pengadaan_id: po.id,
                          decision: "approve",
                          catatan_persetujuan: approvalNote,
                        },
                        `PO ${po.nomor_po} disetujui (status: Dipesan).`
                      ).catch(() => {});
                      setApprovalModal({ open: false });
                    }}
                  >
                    Setujui &amp; Pesan
                  </PrimaryButton>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </NotionModal>
    );
  }
}

function DapurFormBody({
  editing,
  error,
  onError,
  onClose,
  onSave,
}: {
  editing?: Dapur;
  error: string | null;
  onError: (msg: string | null) => void;
  onClose: () => void;
  onSave: (payload: Omit<Dapur, "id"> & { id?: string }) => Promise<void>;
}) {
  const [kode, setKode] = useState(editing?.kode ?? "");
  const [nama, setNama] = useState(editing?.nama ?? "");
  const [wilayah, setWilayah] = useState(editing?.wilayah ?? "");
  const [kapasitas, setKapasitas] = useState(editing?.kapasitas_porsi_harian ?? 1000);
  const [pj, setPj] = useState(editing?.penanggung_jawab ?? "");
  const [alamat, setAlamat] = useState(editing?.alamat ?? "");
  const [status, setStatus] = useState<ActiveStatus>(editing?.status ?? "Aktif");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSave({
            id: editing?.id,
            kode,
            nama,
            wilayah,
            alamat,
            penanggung_jawab: pj,
            kapasitas_porsi_harian: kapasitas,
            status,
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menyimpan.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="dpr-kode" className={labelClass}>Kode SPPG</label>
          <input id="dpr-kode" required value={kode} onChange={(e) => setKode(e.target.value)} className={inputClass} placeholder="SPPG-SBY-01" />
        </div>
        <div>
          <label htmlFor="dpr-status" className={labelClass}>Status</label>
          <Select
            id="dpr-status"
            value={status}
            onChange={(v) => setStatus(v as ActiveStatus)}
            searchable={false}
            options={[
              { value: "Aktif", label: "Aktif" },
              { value: "Nonaktif", label: "Nonaktif" },
            ]}
          />
        </div>
      </div>
      <div>
        <label htmlFor="dpr-nama" className={labelClass}>Nama Dapur</label>
        <input id="dpr-nama" required value={nama} onChange={(e) => setNama(e.target.value)} className={inputClass} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="dpr-wilayah" className={labelClass}>Wilayah</label>
          <input id="dpr-wilayah" required value={wilayah} onChange={(e) => setWilayah(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="dpr-kapasitas" className={labelClass}>Kapasitas Porsi / Hari</label>
          <input id="dpr-kapasitas" type="number" min={1} required value={kapasitas} onChange={(e) => setKapasitas(Number(e.target.value))} className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="dpr-pj" className={labelClass}>Penanggung Jawab</label>
        <input id="dpr-pj" required value={pj} onChange={(e) => setPj(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor="dpr-alamat" className={labelClass}>Alamat</label>
        <textarea id="dpr-alamat" rows={2} value={alamat} onChange={(e) => setAlamat(e.target.value)} className={inputClass} />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Simpan</PrimaryButton>
      </div>
    </form>
  );
}

function SekolahFormBody({
  db,
  editing,
  error,
  onError,
  onClose,
  onSave,
}: {
  db: GizoraDatabase;
  editing?: Sekolah;
  error: string | null;
  onError: (msg: string | null) => void;
  onClose: () => void;
  onSave: (payload: Omit<Sekolah, "id"> & { id?: string }) => Promise<void>;
}) {
  const [npsn, setNpsn] = useState(editing?.npsn ?? "");
  const [nama, setNama] = useState(editing?.nama ?? "");
  const [jenjang, setJenjang] = useState<JenjangSekolah>(editing?.jenjang ?? "SD");
  const [siswa, setSiswa] = useState(editing?.jumlah_siswa ?? 300);
  const [dapurId, setDapurId] = useState(editing?.dapur_id ?? db.dapur[0]?.id ?? "");
  const [alamat, setAlamat] = useState(editing?.alamat ?? "");
  const [status, setStatus] = useState<ActiveStatus>(editing?.status ?? "Aktif");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSave({
            id: editing?.id,
            npsn,
            nama,
            jenjang,
            alamat,
            jumlah_siswa: siswa,
            dapur_id: dapurId,
            status,
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menyimpan.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="sek-npsn" className={labelClass}>NPSN</label>
          <input id="sek-npsn" required value={npsn} onChange={(e) => setNpsn(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="sek-jenjang" className={labelClass}>Jenjang</label>
          <Select
            id="sek-jenjang"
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
      </div>
      <div>
        <label htmlFor="sek-nama" className={labelClass}>Nama Sekolah</label>
        <input id="sek-nama" required value={nama} onChange={(e) => setNama(e.target.value)} className={inputClass} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="sek-siswa" className={labelClass}>Jumlah Siswa</label>
          <input id="sek-siswa" type="number" min={1} required value={siswa} onChange={(e) => setSiswa(Number(e.target.value))} className={inputClass} />
        </div>
        <div>
          <label htmlFor="sek-status" className={labelClass}>Status</label>
          <Select
            id="sek-status"
            value={status}
            onChange={(v) => setStatus(v as ActiveStatus)}
            searchable={false}
            options={[
              { value: "Aktif", label: "Aktif" },
              { value: "Nonaktif", label: "Nonaktif" },
            ]}
          />
        </div>
      </div>
      <div>
        <label htmlFor="sek-dapur" className={labelClass}>Dapur SPPG Pengampu</label>
        <Select
          id="sek-dapur"
          value={dapurId}
          onChange={setDapurId}
          options={db.dapur.map((d) => ({
            value: d.id,
            label: `${d.nama} (${d.wilayah})`,
            hint: d.kode,
          }))}
        />
      </div>
      <div>
        <label htmlFor="sek-alamat" className={labelClass}>Alamat</label>
        <textarea id="sek-alamat" rows={2} value={alamat} onChange={(e) => setAlamat(e.target.value)} className={inputClass} />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Simpan</PrimaryButton>
      </div>
    </form>
  );
}

function PemasokFormBody({
  editing,
  error,
  onError,
  onClose,
  onSave,
}: {
  editing?: Pemasok;
  error: string | null;
  onError: (msg: string | null) => void;
  onClose: () => void;
  onSave: (payload: Omit<Pemasok, "id"> & { id?: string }) => Promise<void>;
}) {
  const [nama, setNama] = useState(editing?.nama ?? "");
  const [kategori, setKategori] = useState(editing?.kategori ?? "Bahan Pokok");
  const [kontak, setKontak] = useState(editing?.kontak ?? "");
  const [alamat, setAlamat] = useState(editing?.alamat ?? "");
  const [status, setStatus] = useState<ActiveStatus>(editing?.status ?? "Aktif");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSave({ id: editing?.id, nama, kategori, kontak, alamat, status });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menyimpan.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="pms-nama" className={labelClass}>Nama Pemasok</label>
        <input id="pms-nama" required value={nama} onChange={(e) => setNama(e.target.value)} className={inputClass} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="pms-kat" className={labelClass}>Kategori</label>
          <input id="pms-kat" required value={kategori} onChange={(e) => setKategori(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="pms-status" className={labelClass}>Status</label>
          <Select
            id="pms-status"
            value={status}
            onChange={(v) => setStatus(v as ActiveStatus)}
            searchable={false}
            options={[
              { value: "Aktif", label: "Aktif" },
              { value: "Nonaktif", label: "Nonaktif" },
            ]}
          />
        </div>
      </div>
      <div>
        <label htmlFor="pms-kontak" className={labelClass}>Kontak</label>
        <input id="pms-kontak" required value={kontak} onChange={(e) => setKontak(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor="pms-alamat" className={labelClass}>Alamat</label>
        <textarea id="pms-alamat" rows={2} value={alamat} onChange={(e) => setAlamat(e.target.value)} className={inputClass} />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Simpan</PrimaryButton>
      </div>
    </form>
  );
}

function BahanFormBody({
  editing,
  error,
  onError,
  onClose,
  onSave,
}: {
  editing?: BahanMakanan;
  error: string | null;
  onError: (msg: string | null) => void;
  onClose: () => void;
  onSave: (payload: Omit<BahanMakanan, "id"> & { id?: string }) => Promise<void>;
}) {
  const [kode, setKode] = useState(editing?.kode ?? "");
  const [kategori, setKategori] = useState<BahanMakanan["kategori"]>(editing?.kategori ?? "Pokok");
  const [nama, setNama] = useState(editing?.nama ?? "");
  const [satuan, setSatuan] = useState(editing?.satuan ?? "kg");
  const [stokMin, setStokMin] = useState(editing?.stok_minimum_default ?? 20);
  const [harga, setHarga] = useState(editing?.harga_referensi ?? 15000);

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSave({
            id: editing?.id,
            kode,
            nama,
            satuan,
            kategori,
            stok_minimum_default: stokMin,
            harga_referensi: harga,
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menyimpan.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="bhn-kode" className={labelClass}>Kode Bahan</label>
          <input id="bhn-kode" required value={kode} onChange={(e) => setKode(e.target.value)} className={inputClass} placeholder="BHN-009" />
        </div>
        <div>
          <label htmlFor="bhn-kat" className={labelClass}>Kategori</label>
          <Select
            id="bhn-kat"
            value={kategori}
            onChange={(v) => setKategori(v as BahanMakanan["kategori"])}
            searchable={false}
            options={[
              { value: "Pokok", label: "Pokok" },
              { value: "Protein", label: "Protein" },
              { value: "Sayur & Buah", label: "Sayur & Buah" },
              { value: "Pelengkap", label: "Pelengkap" },
            ]}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="bhn-nama" className={labelClass}>Nama Bahan</label>
          <input id="bhn-nama" required value={nama} onChange={(e) => setNama(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="bhn-satuan" className={labelClass}>Satuan</label>
          <input id="bhn-satuan" required value={satuan} onChange={(e) => setSatuan(e.target.value)} className={inputClass} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="bhn-min" className={labelClass}>Stok Minimum Default</label>
          <input id="bhn-min" type="number" min={1} required value={stokMin} onChange={(e) => setStokMin(Number(e.target.value))} className={inputClass} />
        </div>
        <div>
          <label htmlFor="bhn-harga" className={labelClass}>Harga Referensi (IDR)</label>
          <input id="bhn-harga" type="number" min={100} required value={harga} onChange={(e) => setHarga(Number(e.target.value))} className={inputClass} />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Simpan</PrimaryButton>
      </div>
    </form>
  );
}

function UserFormModalBody({
  db,
  editing,
  error,
  onError,
  onClose,
  onSave,
}: {
  db: GizoraDatabase;
  editing?: User;
  error: string | null;
  onError: (msg: string | null) => void;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    nama: string;
    email: string;
    password?: string;
    role: Role;
    dapur_id: string | null;
    sekolah_id: string | null;
    status: ActiveStatus;
  }) => Promise<void>;
}) {
  const [role, setRole] = useState<Role>(editing?.role ?? "admin_sppg");
  const [nama, setNama] = useState(editing?.nama ?? "");
  const [email, setEmail] = useState(editing?.email ?? "");
  const [password, setPassword] = useState("");
  const [dapurId, setDapurId] = useState(editing?.dapur_id ?? db.dapur[0]?.id ?? "");
  const [sekolahId, setSekolahId] = useState(editing?.sekolah_id ?? db.sekolah[0]?.id ?? "");
  const [status, setStatus] = useState<ActiveStatus>(editing?.status ?? "Aktif");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSave({
            id: editing?.id,
            nama,
            email,
            password: password.trim() || undefined,
            role,
            dapur_id: role === "admin_sppg" ? dapurId : null,
            sekolah_id: role === "admin_sekolah" ? sekolahId : null,
            status,
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal menyimpan akun.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div>
        <label htmlFor="usr-nama" className={labelClass}>Nama Lengkap</label>
        <input id="usr-nama" required value={nama} onChange={(e) => setNama(e.target.value)} className={inputClass} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="usr-email" className={labelClass}>Email</label>
          <input id="usr-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="usr-pass" className={labelClass}>
            {editing ? "Kata Sandi Baru (Opsional)" : "Kata Sandi (Default: gizora123)"}
          </label>
          <input
            id="usr-pass"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            placeholder={editing ? "Biarkan kosong jika tetap" : "gizora123"}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="usr-role" className={labelClass}>Peran</label>
          <Select
            id="usr-role"
            value={role}
            onChange={(v) => setRole(v as Role)}
            searchable={false}
            options={[
              { value: "admin_pusat", label: "Admin Pusat" },
              { value: "admin_sppg", label: "Admin SPPG" },
              { value: "admin_sekolah", label: "Admin Sekolah" },
            ]}
          />
        </div>
        <div>
          <label htmlFor="usr-status" className={labelClass}>Status</label>
          <Select
            id="usr-status"
            value={status}
            onChange={(v) => setStatus(v as ActiveStatus)}
            searchable={false}
            options={[
              { value: "Aktif", label: "Aktif" },
              { value: "Nonaktif", label: "Nonaktif" },
            ]}
          />
        </div>
      </div>
      {role === "admin_sppg" ? (
        <div>
          <label htmlFor="usr-dapur" className={labelClass}>Dapur SPPG</label>
          <Select
            id="usr-dapur"
            value={dapurId}
            onChange={setDapurId}
            options={db.dapur.map((d) => ({ value: d.id, label: d.nama, hint: d.kode }))}
          />
        </div>
      ) : null}
      {role === "admin_sekolah" ? (
        <div>
          <label htmlFor="usr-sekolah" className={labelClass}>Sekolah</label>
          <Select
            id="usr-sekolah"
            value={sekolahId}
            onChange={setSekolahId}
            options={db.sekolah.map((s) => ({ value: s.id, label: s.nama, hint: s.jenjang }))}
          />
        </div>
      ) : null}
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Simpan Akun</PrimaryButton>
      </div>
    </form>
  );
}
