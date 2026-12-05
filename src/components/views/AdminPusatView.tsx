"use client";

import React, { useState } from "react";
import { repository } from "@/lib/repository";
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
import { IconDownload, IconPlus } from "@/components/icons";

interface Props {
  db: GizoraDatabase;
  activeUser: User;
  activeTab: string;
  onNavigate: (tab: string) => void;
  onMutate: (fn: (current: GizoraDatabase) => GizoraDatabase, successMsg?: string) => void;
}

export function AdminPusatView({
  db,
  activeUser,
  activeTab,
  onNavigate,
  onMutate,
}: Props) {
  const [masterTab, setMasterTab] = useState<"dapur" | "sekolah" | "pemasok" | "bahan">("dapur");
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
  const pendingApproval = db.pengadaan.filter((p) => p.status === "Menunggu Persetujuan");
  const criticalStocks = db.persediaan.filter((s) => s.stok_tersedia <= s.stok_minimum);
  const rejectedQC = db.pemeriksaan_kualitas.filter((q) => q.hasil === "Ditolak");
  const escalatedComplaints = db.keluhan.filter((k) => k.dieskalasi && k.status !== "Selesai");

  // --- DASHBOARD ---
  if (activeTab === "dashboard") {
    return (
      <div>
        <PageHeader
          title="Ringkasan Nasional"
          description="Pantauan operasional seluruh SPPG, penerimaan sekolah, persetujuan pengadaan, mutu pangan, dan eskalasi keluhan."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <StatCard label="SPPG &amp; Sekolah Aktif" value={`${activeDapurCount} / ${activeSekolahCount}`} hint="Dapur SPPG / Sekolah penerima" />
          <StatCard
            label="Porsi Dikirim vs Diterima"
            value={`${formatAngka(totalDikirim)} / ${formatAngka(totalDiterima)}`}
            hint={`${totalDikirim > 0 ? Math.round((totalDiterima / totalDikirim) * 100) : 0}% terkonfirmasi sekolah`}
          />
          <StatCard
            label="Menunggu Persetujuan"
            value={pendingApproval.length}
            hint={`PO > ${formatRupiah(APPROVAL_THRESHOLD_IDR)}`}
            highlight={pendingApproval.length > 0}
          />
          <StatCard
            label="Stok Kritis &amp; Eskalasi"
            value={`${criticalStocks.length} / ${escalatedComplaints.length}`}
            hint="Stok minimum / Keluhan eskalasi"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <SectionCard
            title="Persetujuan Pengadaan Menunggu"
            subtitle="Pengajuan di atas batas persetujuan pusat"
            actions={
              <SecondaryButton onClick={() => onNavigate("persetujuan")}>
                Kelola Semua
              </SecondaryButton>
            }
          >
            <DataTable
              caption="Daftar pengadaan menunggu persetujuan"
              headers={["No. PO", "Dapur", "Total Biaya", "Aksi"]}
              isEmpty={pendingApproval.length === 0}
              emptyText="Semua pengadaan di atas ambang batas sudah diputuskan."
            >
              {pendingApproval.map((po) => (
                <tr key={po.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{po.nomor_po}</td>
                  <td className="px-3.5 py-2.5 text-[#787774]">
                    {dapurMap.get(po.dapur_id)?.nama ?? po.dapur_id}
                  </td>
                  <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">
                    {formatRupiah(po.total_biaya)}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <SecondaryButton
                      onClick={() => {
                        setFormError(null);
                        setApprovalNote("");
                        setApprovalModal({ open: true, po });
                      }}
                    >
                      Tinjau
                    </SecondaryButton>
                  </td>
                </tr>
              ))}
            </DataTable>
          </SectionCard>

          <SectionCard
            title="Stok Kritis Lintas SPPG"
            subtitle="Bahan dengan stok tersedia <= batas minimum"
          >
            <DataTable
              caption="Daftar stok kritis nasional"
              headers={["Dapur", "Bahan", "Tersedia", "Minimum"]}
              isEmpty={criticalStocks.length === 0}
              emptyText="Seluruh persediaan bahan di atas batas minimum."
            >
              {criticalStocks.map((s) => {
                const b = bahanMap.get(s.bahan_id);
                return (
                  <tr key={s.id} className="hover:bg-[#FBFBFA]">
                    <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">
                      {dapurMap.get(s.dapur_id)?.kode ?? s.dapur_id}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium">{b?.nama ?? s.bahan_id}</td>
                    <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">
                      {formatAngka(s.stok_tersedia)} {b?.satuan}
                    </td>
                    <td className="px-3.5 py-2.5 tabular-nums text-[#787774] whitespace-nowrap">
                      {formatAngka(s.stok_minimum)} {b?.satuan}
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          </SectionCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SectionCard
            title="Pemeriksaan Mutu (QC) Terbaru"
            subtitle={`Tercatat ${rejectedQC.length} temuan berstatus Ditolak`}
          >
            <DataTable
              caption="Daftar pemeriksaan kualitas terbaru"
              headers={["Tanggal", "Dapur", "Jenis", "Hasil"]}
              isEmpty={db.pemeriksaan_kualitas.length === 0}
            >
              {db.pemeriksaan_kualitas.slice(0, 5).map((q) => (
                <tr key={q.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">
                    {formatTanggal(q.tanggal_periksa)}
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">{dapurMap.get(q.dapur_id)?.kode ?? q.dapur_id}</td>
                  <td className="px-3.5 py-2.5">
                    {q.jenis}
                    {q.suhu_makanan !== null ? ` (${q.suhu_makanan}°C)` : ""}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <StatusBadge status={q.hasil} />
                  </td>
                </tr>
              ))}
            </DataTable>
          </SectionCard>

          <SectionCard
            title="Keluhan Eskalasi Pusat"
            subtitle="Laporan sekolah dengan pemantauan pusat"
            actions={
              <SecondaryButton onClick={() => onNavigate("keluhan")}>
                Buka Keluhan
              </SecondaryButton>
            }
          >
            <DataTable
              caption="Daftar keluhan eskalasi"
              headers={["Kode", "Sekolah", "Judul", "Status"]}
              isEmpty={db.keluhan.filter((k) => k.dieskalasi).length === 0}
              emptyText="Belum ada keluhan yang dieskalasi."
            >
              {db.keluhan
                .filter((k) => k.dieskalasi)
                .map((k) => (
                  <tr key={k.id} className="hover:bg-[#FBFBFA]">
                    <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{k.kode_keluhan}</td>
                    <td className="px-3.5 py-2.5 text-[#787774]">
                      {sekolahMap.get(k.sekolah_id)?.nama ?? k.sekolah_id}
                    </td>
                    <td className="px-3.5 py-2.5">{k.judul}</td>
                    <td className="px-3.5 py-2.5">
                      <StatusBadge status={k.status} />
                    </td>
                  </tr>
                ))}
            </DataTable>
          </SectionCard>
        </div>

        {renderApprovalModal()}
      </div>
    );
  }

  // --- DATA MASTER ---
  if (activeTab === "master") {
    return (
      <div>
        <PageHeader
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

        <div className="flex flex-wrap gap-1 mb-4 border-b border-[#E6E5E0] pb-2" role="tablist" aria-label="Kategori data master">
          {(
            [
              ["dapur", `Dapur SPPG (${db.dapur.length})`],
              ["sekolah", `Sekolah (${db.sekolah.length})`],
              ["pemasok", `Pemasok (${db.pemasok.length})`],
              ["bahan", `Bahan Makanan (${db.bahan_makanan.length})`],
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
                  ? "bg-[#F0FDF4] text-[#15803D]"
                  : "text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {masterTab === "pemasok" ? (
          <div className="mb-4">
            <InlineHint>
              Pemasok berstatus <strong>Nonaktif</strong> tidak dapat dipilih saat dapur membuat pengadaan (PO) baru.
            </InlineHint>
          </div>
        ) : null}

        {masterTab === "dapur" && (
          <DataTable
            caption="Daftar dapur SPPG"
            headers={["Kode", "Nama Dapur", "Wilayah", "Penanggung Jawab", "Kapasitas / Hari", "Status", "Aksi"]}
            isEmpty={db.dapur.length === 0}
          >
            {db.dapur.map((d) => (
              <tr key={d.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode}</td>
                <td className="px-3.5 py-2.5">{d.nama}</td>
                <td className="px-3.5 py-2.5 text-[#787774]">{d.wilayah}</td>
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
            isEmpty={db.sekolah.length === 0}
          >
            {db.sekolah.map((s) => (
              <tr key={s.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium tabular-nums">{s.npsn}</td>
                <td className="px-3.5 py-2.5">{s.nama}</td>
                <td className="px-3.5 py-2.5">{s.jenjang}</td>
                <td className="px-3.5 py-2.5 tabular-nums">{formatAngka(s.jumlah_siswa)}</td>
                <td className="px-3.5 py-2.5 text-[#787774]">{dapurMap.get(s.dapur_id)?.nama ?? s.dapur_id}</td>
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
            isEmpty={db.pemasok.length === 0}
          >
            {db.pemasok.map((p) => (
              <tr key={p.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium">{p.nama}</td>
                <td className="px-3.5 py-2.5 text-[#787774]">{p.kategori}</td>
                <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">{p.kontak}</td>
                <td className="px-3.5 py-2.5 text-[#787774]">{p.alamat}</td>
                <td className="px-3.5 py-2.5"><StatusBadge status={p.status} /></td>
                <td className="px-3.5 py-2.5 flex items-center gap-1.5">
                  <SecondaryButton onClick={() => { setFormError(null); setPemasokModal({ open: true, editing: p }); }}>
                    Ubah
                  </SecondaryButton>
                  <SecondaryButton
                    onClick={() =>
                      onMutate(
                        (cur) => repository.togglePemasokStatus(cur, p.id),
                        `Status pemasok "${p.nama}" diperbarui.`
                      )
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
            isEmpty={db.bahan_makanan.length === 0}
          >
            {db.bahan_makanan.map((b) => (
              <tr key={b.id} className="hover:bg-[#FBFBFA]">
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{b.kode}</td>
                <td className="px-3.5 py-2.5">{b.nama}</td>
                <td className="px-3.5 py-2.5 text-[#787774]">{b.kategori}</td>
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
            onSave={(payload) => {
              onMutate(
                (cur) => repository.upsertDapur(cur, payload),
                "Data dapur SPPG tersimpan."
              );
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
            onSave={(payload) => {
              onMutate(
                (cur) => repository.upsertSekolah(cur, payload),
                "Data sekolah tersimpan."
              );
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
            onSave={(payload) => {
              onMutate(
                (cur) => repository.upsertPemasok(cur, payload),
                "Data pemasok tersimpan."
              );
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
            onSave={(payload) => {
              onMutate(
                (cur) => repository.upsertBahan(cur, payload),
                "Data bahan makanan tersimpan."
              );
              setBahanModal({ open: false });
            }}
          />
        </NotionModal>
      </div>
    );
  }

  // --- MANAJEMEN AKUN ---
  if (activeTab === "akun") {
    return (
      <div>
        <PageHeader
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
                <td className="px-3.5 py-2.5 text-[#787774]">{u.email}</td>
                <td className="px-3.5 py-2.5 whitespace-nowrap">{u.role}</td>
                <td className="px-3.5 py-2.5 text-[#787774]">{unit}</td>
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
            onSave={(payload) => {
              onMutate(
                (cur) => repository.upsertUser(cur, payload),
                "Akun pengguna tersimpan."
              );
              setUserModal({ open: false });
            }}
          />
        </NotionModal>
      </div>
    );
  }

  // --- PERSETUJUAN PENGADAAN ---
  if (activeTab === "persetujuan") {
    return (
      <div>
        <PageHeader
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
              <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(po.tanggal_pengadaan)}</td>
              <td className="px-3.5 py-2.5">{dapurMap.get(po.dapur_id)?.nama ?? po.dapur_id}</td>
              <td className="px-3.5 py-2.5 text-[#787774]">{pemasokMap.get(po.pemasok_id)?.nama ?? po.pemasok_id}</td>
              <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatRupiah(po.total_biaya)}</td>
              <td className="px-3.5 py-2.5"><StatusBadge status={po.status} /></td>
              <td className="px-3.5 py-2.5 text-[#787774] max-w-[220px] truncate">{po.catatan_persetujuan ?? po.catatan_pengajuan}</td>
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

  // --- EVALUASI ---
  if (activeTab === "evaluasi") {
    return (
      <div>
        <PageHeader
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
              .reduce((a, p) => a + p.total_porsi, 0);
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
                  <div className="text-[12px] text-[#787774]">{d.kode} — {d.wilayah}</div>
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

  // --- KELUHAN & ESKALASI ---
  if (activeTab === "keluhan") {
    const filtered = db.keluhan.filter((k) => {
      if (keluhanFilter === "escalated") return k.dieskalasi;
      if (keluhanFilter === "open") return k.status !== "Selesai";
      return true;
    });

    return (
      <div>
        <PageHeader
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
                  ? "bg-[#F0FDF4] text-[#15803D] border-[#16A34A]/30"
                  : "bg-[#FFFFFF] text-[#787774] border-[#E6E5E0] hover:bg-[#EFEFED]"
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
              <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(k.tanggal_lapor)}</td>
              <td className="px-3.5 py-2.5">{sekolahMap.get(k.sekolah_id)?.nama ?? k.sekolah_id}</td>
              <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{dapurMap.get(k.dapur_id)?.kode ?? k.dapur_id}</td>
              <td className="px-3.5 py-2.5 max-w-sm">
                <div className="font-medium">{k.judul}</div>
                <div className="text-[12px] text-[#787774] mt-0.5">{k.deskripsi}</div>
                {k.balasan_dapur ? (
                  <div className="mt-1.5 text-[12px] border-l-2 border-[#E6E5E0] pl-2 text-[#37352F]">
                    Dapur: {k.balasan_dapur}
                  </div>
                ) : null}
                {k.catatan_eskalasi_pusat ? (
                  <div className="mt-1 text-[12px] border-l-2 border-[#16A34A] pl-2 text-[#15803D]">
                    Pusat: {k.catatan_eskalasi_pusat}
                  </div>
                ) : null}
              </td>
              <td className="px-3.5 py-2.5 text-[12px] text-[#787774] whitespace-nowrap">
                {k.dieskalasi ? "Dieskalasi" : "—"}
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
            onSubmit={(e) => {
              e.preventDefault();
              if (!escalateModal.item) return;
              const targetId = escalateModal.item.id;
              onMutate(
                (cur) =>
                  repository.escalateKeluhan(cur, {
                    keluhan_id: targetId,
                    dieskalasi: escalateFlag,
                    catatan_eskalasi_pusat: escalateNote,
                    status: escalateStatus,
                  }),
                "Catatan eskalasi pusat diperbarui."
              );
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
              <label htmlFor="esc-flag" className="text-[13px] font-medium text-[#37352F]">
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

  // --- LAPORAN ---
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

      <div className="flex flex-wrap items-end gap-3 mb-6 rounded-md border border-[#E6E5E0] bg-[#FBFBFA] p-3.5">
        <div>
          <label htmlFor="rep-start" className={labelClass}>Tanggal Mulai</label>
          <input id="rep-start" type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="rep-end" className={labelClass}>Tanggal Selesai</label>
          <input id="rep-end" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className={inputClass} />
        </div>
        <div className="text-[12px] text-[#787774] pb-1.5">
          Menampilkan {periodDistribusi.length} pengiriman &amp; {periodPengadaan.length} pengadaan.
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard label="Total Porsi Diproduksi" value={formatAngka(periodProduksi.reduce((a, p) => a + p.total_porsi, 0))} />
        <StatCard label="Porsi Dikirim / Diterima" value={`${formatAngka(periodSent)} / ${formatAngka(periodRecv)}`} />
        <StatCard label="Realisasi Pengadaan" value={formatRupiah(periodSpend)} />
        <StatCard label="Keluhan Masuk" value={periodKeluhan.length} />
      </div>

      <DataTable
        caption="Rincian distribusi pada periode terpilih"
        headers={["Kode", "Tanggal", "Dapur", "Sekolah", "Dikirim", "Diterima", "Status"]}
        isEmpty={periodDistribusi.length === 0}
        emptyText="Tidak ada data distribusi pada rentang tanggal ini."
      >
        {periodDistribusi.map((d) => (
          <tr key={d.id} className="hover:bg-[#FBFBFA]">
            <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode_distribusi}</td>
            <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(d.tanggal_kirim)}</td>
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
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] rounded border border-[#E6E5E0] bg-[#FBFBFA] p-3">
              <div>
                <div className="text-[#787774] text-[12px]">Total Biaya PO</div>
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

            <div className="text-[12px] text-[#787774]">
              Catatan pengajuan: <span className="text-[#37352F]">{po.catatan_pengajuan}</span>
            </div>

            {po.status === "Menunggu Persetujuan" ? (
              <div className="space-y-3 pt-2 border-t border-[#E6E5E0]">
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
                    onClick={() => {
                      onMutate(
                        (cur) =>
                          repository.approveOrRejectPengadaan(cur, {
                            pengadaan_id: po.id,
                            decision: "reject",
                            catatan_persetujuan: approvalNote,
                            user_id: activeUser.id,
                          }),
                        `PO ${po.nomor_po} ditolak.`
                      );
                      setApprovalModal({ open: false });
                    }}
                  >
                    Tolak PO
                  </SecondaryButton>
                  <PrimaryButton
                    type="button"
                    onClick={() => {
                      onMutate(
                        (cur) =>
                          repository.approveOrRejectPengadaan(cur, {
                            pengadaan_id: po.id,
                            decision: "approve",
                            catatan_persetujuan: approvalNote,
                            user_id: activeUser.id,
                          }),
                        `PO ${po.nomor_po} disetujui (status: Dipesan).`
                      );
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
  onSave: (payload: Omit<Dapur, "id"> & { id?: string }) => void;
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
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSave({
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
  onSave: (payload: Omit<Sekolah, "id"> & { id?: string }) => void;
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
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSave({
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
  onSave: (payload: Omit<Pemasok, "id"> & { id?: string }) => void;
}) {
  const [nama, setNama] = useState(editing?.nama ?? "");
  const [kategori, setKategori] = useState(editing?.kategori ?? "Bahan Pokok");
  const [kontak, setKontak] = useState(editing?.kontak ?? "");
  const [alamat, setAlamat] = useState(editing?.alamat ?? "");
  const [status, setStatus] = useState<ActiveStatus>(editing?.status ?? "Aktif");

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSave({ id: editing?.id, nama, kategori, kontak, alamat, status });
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
  onSave: (payload: Omit<BahanMakanan, "id"> & { id?: string }) => void;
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
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSave({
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
    role: Role;
    dapur_id: string | null;
    sekolah_id: string | null;
    status: ActiveStatus;
  }) => void;
}) {
  const [role, setRole] = useState<Role>(editing?.role ?? "admin_sppg");
  const [nama, setNama] = useState(editing?.nama ?? "");
  const [email, setEmail] = useState(editing?.email ?? "");
  const [dapurId, setDapurId] = useState(editing?.dapur_id ?? db.dapur[0]?.id ?? "");
  const [sekolahId, setSekolahId] = useState(editing?.sekolah_id ?? db.sekolah[0]?.id ?? "");
  const [status, setStatus] = useState<ActiveStatus>(editing?.status ?? "Aktif");

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSave({
            id: editing?.id,
            nama,
            email,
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
      <div>
        <label htmlFor="usr-email" className={labelClass}>Email</label>
        <input id="usr-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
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
