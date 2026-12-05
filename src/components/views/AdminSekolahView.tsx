"use client";

import React, { useState } from "react";
import { repository } from "@/lib/repository";
import { DEMO_TODAY } from "@/lib/seed";
import type { Distribusi, GizoraDatabase, KategoriKeluhan, User } from "@/lib/types";
import { formatAngka, formatTanggal, nowTimeHm } from "@/lib/format";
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

export function AdminSekolahView({
  db,
  activeUser,
  activeTab,
  onNavigate,
  onMutate,
}: Props) {
  const sekolahId = activeUser.sekolah_id ?? "";
  const sekolah = db.sekolah.find((s) => s.id === sekolahId);
  const dapur = sekolah ? db.dapur.find((d) => d.id === sekolah.dapur_id) : undefined;

  const myDistribusi = db.distribusi.filter((d) => d.sekolah_id === sekolahId);
  const pendingConfirm = myDistribusi.filter((d) => d.status === "Dikirim");
  const confirmedList = myDistribusi.filter((d) => d.status === "Diterima");
  const myKeluhan = db.keluhan.filter((k) => k.sekolah_id === sekolahId);

  const [confirmModal, setConfirmModal] = useState<{ open: boolean; dist?: Distribusi }>({ open: false });
  const [keluhanModal, setKeluhanModal] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!sekolah) {
    return (
      <AlertBanner message="Akun Admin Sekolah ini belum terhubung ke data sekolah." />
    );
  }

  const totalPorsiDiterima = confirmedList.reduce(
    (a, d) => a + (d.jumlah_porsi_diterima ?? 0),
    0
  );

  // --- DASHBOARD ---
  if (activeTab === "dashboard") {
    return (
      <div>
        <PageHeader
          title={sekolah.nama}
          description={`NPSN ${sekolah.npsn} • Jenjang ${sekolah.jenjang} • ${formatAngka(sekolah.jumlah_siswa)} siswa • Dipasok oleh ${dapur?.nama ?? "-"} (${dapur?.kode ?? "-"})`}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <StatCard
            label="Menunggu Konfirmasi"
            value={pendingConfirm.length}
            hint="Pengiriman berstatus Dikirim"
            highlight={pendingConfirm.length > 0}
          />
          <StatCard
            label="Total Porsi Diterima"
            value={formatAngka(totalPorsiDiterima)}
            hint={`Dari ${confirmedList.length} pengiriman selesai`}
          />
          <StatCard
            label="Target Siswa Harian"
            value={formatAngka(sekolah.jumlah_siswa)}
            hint={`Jenjang ${sekolah.jenjang}`}
          />
          <StatCard
            label="Keluhan Aktif"
            value={myKeluhan.filter((k) => k.status !== "Selesai").length}
            hint={`Total ${myKeluhan.length} laporan`}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SectionCard
            title="Pengiriman Dalam Perjalanan"
            subtitle="Konfirmasi saat armada tiba di sekolah"
            actions={
              <SecondaryButton onClick={() => onNavigate("konfirmasi")}>
                Buka Konfirmasi
              </SecondaryButton>
            }
          >
            <DataTable
              caption="Pengiriman menunggu konfirmasi sekolah"
              headers={["Kode", "Tanggal & Kirim", "Dikirim", "Aksi"]}
              isEmpty={pendingConfirm.length === 0}
              emptyText="Tidak ada pengiriman yang menunggu konfirmasi."
            >
              {pendingConfirm.map((d) => (
                <tr key={d.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode_distribusi}</td>
                  <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">
                    {formatTanggal(d.tanggal_kirim)} • {d.waktu_kirim}
                  </td>
                  <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">
                    {formatAngka(d.jumlah_porsi_dikirim)} porsi
                  </td>
                  <td className="px-3.5 py-2.5">
                    <PrimaryButton
                      onClick={() => {
                        setFormError(null);
                        setConfirmModal({ open: true, dist: d });
                      }}
                    >
                      Konfirmasi
                    </PrimaryButton>
                  </td>
                </tr>
              ))}
            </DataTable>
          </SectionCard>

          <SectionCard
            title="Status Keluhan Sekolah"
            subtitle="Pantauan tanggapan dapur SPPG &amp; eskalasi pusat"
            actions={
              <SecondaryButton onClick={() => onNavigate("keluhan")}>
                Kelola Keluhan
              </SecondaryButton>
            }
          >
            <DataTable
              caption="Keluhan sekolah"
              headers={["Kode", "Kategori", "Judul", "Status"]}
              isEmpty={myKeluhan.length === 0}
              emptyText="Belum ada keluhan yang diajukan."
            >
              {myKeluhan.slice(0, 5).map((k) => (
                <tr key={k.id} className="hover:bg-[#FBFBFA]">
                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{k.kode_keluhan}</td>
                  <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{k.kategori}</td>
                  <td className="px-3.5 py-2.5">{k.judul}</td>
                  <td className="px-3.5 py-2.5"><StatusBadge status={k.status} /></td>
                </tr>
              ))}
            </DataTable>
          </SectionCard>
        </div>

        {renderConfirmModal()}
      </div>
    );
  }

  // --- PENGIRIMAN ---
  if (activeTab === "pengiriman") {
    return (
      <div>
        <PageHeader
          title={`Pengiriman Makanan — ${sekolah.nama}`}
          description={`Daftar pengiriman dari ${dapur?.nama ?? "Dapur SPPG"} (${dapur?.kode ?? "-"}) ke sekolah ini.`}
        />

        <DataTable
          caption="Daftar pengiriman ke sekolah"
          headers={["Kode", "Tanggal", "Jam Kirim", "Jam Tiba", "Dikirim", "Diterima", "Status", "Aksi"]}
          isEmpty={myDistribusi.length === 0}
        >
          {myDistribusi.map((d) => (
            <tr key={d.id} className="hover:bg-[#FBFBFA]">
              <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode_distribusi}</td>
              <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(d.tanggal_kirim)}</td>
              <td className="px-3.5 py-2.5 tabular-nums">{d.waktu_kirim}</td>
              <td className="px-3.5 py-2.5 tabular-nums">{d.waktu_tiba ?? "—"}</td>
              <td className="px-3.5 py-2.5 tabular-nums">{formatAngka(d.jumlah_porsi_dikirim)}</td>
              <td className="px-3.5 py-2.5 tabular-nums font-medium">
                {d.jumlah_porsi_diterima !== null ? formatAngka(d.jumlah_porsi_diterima) : "—"}
              </td>
              <td className="px-3.5 py-2.5"><StatusBadge status={d.status} /></td>
              <td className="px-3.5 py-2.5">
                {d.status === "Dikirim" ? (
                  <PrimaryButton
                    onClick={() => {
                      setFormError(null);
                      setConfirmModal({ open: true, dist: d });
                    }}
                  >
                    Konfirmasi
                  </PrimaryButton>
                ) : (
                  <span className="text-[12px] text-[#787774]">Selesai</span>
                )}
              </td>
            </tr>
          ))}
        </DataTable>

        {renderConfirmModal()}
      </div>
    );
  }

  // --- KONFIRMASI PENERIMAAN ---
  if (activeTab === "konfirmasi") {
    return (
      <div>
        <PageHeader
          title="Konfirmasi Penerimaan"
          description="Isi waktu tiba dan jumlah porsi aktual yang diterima di sekolah untuk menyelesaikan pengiriman."
        />

        {pendingConfirm.length === 0 ? (
          <div className="mb-4">
            <InlineHint>
              Semua pengiriman dari {dapur?.nama ?? "dapur SPPG"} telah dikonfirmasi diterima. Pengiriman baru akan muncul di sini saat dapur mengirim porsi.
            </InlineHint>
          </div>
        ) : null}

        <DataTable
          caption="Antrean konfirmasi penerimaan sekolah"
          headers={["Kode", "Tanggal", "Waktu Kirim", "Porsi Dikirim", "Catatan Dapur", "Status", "Aksi"]}
          isEmpty={pendingConfirm.length === 0}
          emptyText="Tidak ada pengiriman berstatus Dikirim."
        >
          {pendingConfirm.map((d) => (
            <tr key={d.id} className="hover:bg-[#FBFBFA]">
              <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode_distribusi}</td>
              <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(d.tanggal_kirim)}</td>
              <td className="px-3.5 py-2.5 tabular-nums">{d.waktu_kirim}</td>
              <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatAngka(d.jumlah_porsi_dikirim)} porsi</td>
              <td className="px-3.5 py-2.5 text-[#787774]">{d.catatan || "—"}</td>
              <td className="px-3.5 py-2.5"><StatusBadge status={d.status} /></td>
              <td className="px-3.5 py-2.5">
                <PrimaryButton
                  onClick={() => {
                    setFormError(null);
                    setConfirmModal({ open: true, dist: d });
                  }}
                >
                  Konfirmasi Terima
                </PrimaryButton>
              </td>
            </tr>
          ))}
        </DataTable>

        {renderConfirmModal()}
      </div>
    );
  }

  // --- KELUHAN ---
  if (activeTab === "keluhan") {
    return (
      <div>
        <PageHeader
          title={`Keluhan Sekolah — ${sekolah.nama}`}
          description={`Ajukan kendala kualitas, keterlambatan, atau jumlah porsi ke ${dapur?.nama ?? "Dapur SPPG"}.`}
          actions={
            <PrimaryButton onClick={() => { setFormError(null); setKeluhanModal(true); }}>
              <IconPlus className="w-3.5 h-3.5" />
              <span>Buat Keluhan</span>
            </PrimaryButton>
          }
        />

        <DataTable
          caption="Daftar keluhan sekolah"
          headers={["Kode", "Tanggal", "Kategori", "Judul & Tanggapan", "Status"]}
          isEmpty={myKeluhan.length === 0}
        >
          {myKeluhan.map((k) => (
            <tr key={k.id} className="hover:bg-[#FBFBFA] align-top">
              <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{k.kode_keluhan}</td>
              <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(k.tanggal_lapor)}</td>
              <td className="px-3.5 py-2.5 whitespace-nowrap">{k.kategori}</td>
              <td className="px-3.5 py-2.5 max-w-md">
                <div className="font-medium">{k.judul}</div>
                <div className="text-[12px] text-[#787774] mt-0.5">{k.deskripsi}</div>
                {k.balasan_dapur ? (
                  <div className="mt-1.5 text-[12px] border-l-2 border-[#16A34A] pl-2">
                    Dapur: {k.balasan_dapur}
                  </div>
                ) : null}
                {k.catatan_eskalasi_pusat ? (
                  <div className="mt-1 text-[12px] border-l-2 border-[#37352F] pl-2">
                    Pusat: {k.catatan_eskalasi_pusat}
                  </div>
                ) : null}
              </td>
              <td className="px-3.5 py-2.5"><StatusBadge status={k.status} /></td>
            </tr>
          ))}
        </DataTable>

        <NotionModal
          open={keluhanModal}
          onClose={() => setKeluhanModal(false)}
          title="Laporkan Keluhan Baru"
          subtitle={`Ditujukan ke ${dapur?.nama ?? "Dapur SPPG"}`}
        >
          <CreateKeluhanForm
            myDistribusi={myDistribusi}
            error={formError}
            onError={setFormError}
            onClose={() => setKeluhanModal(false)}
            onSubmit={(payload) => {
              onMutate(
                (cur) =>
                  repository.createKeluhan(cur, {
                    sekolah_id: sekolah.id,
                    dapur_id: sekolah.dapur_id,
                    ...payload,
                    tanggal_lapor: DEMO_TODAY,
                  }),
                "Keluhan berhasil dikirim ke dapur SPPG."
              );
              setKeluhanModal(false);
            }}
          />
        </NotionModal>
      </div>
    );
  }

  // --- RIWAYAT ---
  return (
    <div>
      <PageHeader
        title="Riwayat Penerimaan"
        description={`Rekam jejak seluruh pengiriman yang telah diterima oleh ${sekolah.nama}.`}
      />

      <DataTable
        caption="Riwayat penerimaan makanan sekolah"
        headers={["Kode", "Tanggal", "Jam Kirim / Tiba", "Porsi Dikirim", "Porsi Diterima", "Penerima", "Catatan"]}
        isEmpty={confirmedList.length === 0}
        emptyText="Belum ada riwayat penerimaan."
      >
        {confirmedList.map((d) => (
          <tr key={d.id} className="hover:bg-[#FBFBFA]">
            <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode_distribusi}</td>
            <td className="px-3.5 py-2.5 text-[#787774] whitespace-nowrap">{formatTanggal(d.tanggal_kirim)}</td>
            <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">{d.waktu_kirim} / {d.waktu_tiba ?? "-"}</td>
            <td className="px-3.5 py-2.5 tabular-nums">{formatAngka(d.jumlah_porsi_dikirim)}</td>
            <td className="px-3.5 py-2.5 tabular-nums font-medium">{formatAngka(d.jumlah_porsi_diterima ?? 0)}</td>
            <td className="px-3.5 py-2.5">{d.penerima_sekolah ?? "—"}</td>
            <td className="px-3.5 py-2.5 text-[#787774]">{d.catatan || "—"}</td>
          </tr>
        ))}
      </DataTable>
    </div>
  );

  function renderConfirmModal() {
    const dist = confirmModal.dist;
    return (
      <NotionModal
        open={confirmModal.open}
        onClose={() => setConfirmModal({ open: false })}
        title={`Konfirmasi Penerimaan — ${dist?.kode_distribusi ?? ""}`}
        subtitle={
          dist
            ? `Dikirim ${formatAngka(dist.jumlah_porsi_dikirim)} porsi pada pukul ${dist.waktu_kirim}`
            : undefined
        }
      >
        {formError ? <AlertBanner message={formError} /> : null}
        {dist ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              try {
                onMutate(
                  (cur) =>
                    repository.confirmDistribusi(cur, {
                      distribusi_id: dist.id,
                      waktu_tiba: String(fd.get("waktu_tiba") ?? ""),
                      jumlah_porsi_diterima: Number(fd.get("jumlah_porsi_diterima") ?? 0),
                      penerima_sekolah: String(fd.get("penerima_sekolah") ?? ""),
                      catatan: String(fd.get("catatan") ?? ""),
                    }),
                  `Pengiriman ${dist.kode_distribusi} dikonfirmasi Diterima.`
                );
                setConfirmModal({ open: false });
              } catch (err) {
                setFormError(err instanceof Error ? err.message : "Gagal konfirmasi penerimaan.");
              }
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cnf-waktu" className={labelClass}>Waktu Tiba</label>
                <input id="cnf-waktu" name="waktu_tiba" type="time" required defaultValue={nowTimeHm()} className={inputClass} />
              </div>
              <div>
                <label htmlFor="cnf-qty" className={labelClass}>Jumlah Porsi Diterima</label>
                <input
                  id="cnf-qty"
                  name="jumlah_porsi_diterima"
                  type="number"
                  min={0}
                  max={dist.jumlah_porsi_dikirim}
                  required
                  defaultValue={dist.jumlah_porsi_dikirim}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label htmlFor="cnf-pic" className={labelClass}>Nama Penerima di Sekolah</label>
              <input id="cnf-pic" name="penerima_sekolah" required defaultValue={activeUser.nama} className={inputClass} />
            </div>
            <div>
              <label htmlFor="cnf-cat" className={labelClass}>Catatan Penerimaan</label>
              <textarea id="cnf-cat" name="catatan" rows={2} className={inputClass} placeholder="Kondisi kemasan dan kelengkapan porsi..." />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setConfirmModal({ open: false })}>Batal</SecondaryButton>
              <PrimaryButton type="submit">Konfirmasi Diterima</PrimaryButton>
            </div>
          </form>
        ) : null}
      </NotionModal>
    );
  }
}

function CreateKeluhanForm({
  myDistribusi,
  error,
  onError,
  onClose,
  onSubmit,
}: {
  myDistribusi: Distribusi[];
  error: string | null;
  onError: (m: string | null) => void;
  onClose: () => void;
  onSubmit: (payload: {
    distribusi_id: string | null;
    kategori: KategoriKeluhan;
    judul: string;
    deskripsi: string;
  }) => void;
}) {
  const [kategori, setKategori] = useState<KategoriKeluhan>("Kualitas Makanan");
  const [distribusiId, setDistribusiId] = useState("");
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSubmit({
            distribusi_id: distribusiId || null,
            kategori,
            judul,
            deskripsi,
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Gagal mengirim keluhan.");
        }
      }}
    >
      {error ? <AlertBanner message={error} /> : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="klh-kat" className={labelClass}>Kategori</label>
          <Select
            id="klh-kat"
            value={kategori}
            onChange={(v) => setKategori(v as KategoriKeluhan)}
            searchable={false}
            options={[
              { value: "Kualitas Makanan", label: "Kualitas Makanan" },
              { value: "Keterlambatan", label: "Keterlambatan" },
              { value: "Porsi Kurang", label: "Porsi Kurang" },
              { value: "Kebersihan", label: "Kebersihan" },
              { value: "Lainnya", label: "Lainnya" },
            ]}
          />
        </div>
        <div>
          <label htmlFor="klh-dst" className={labelClass}>Terkait Pengiriman (Opsional)</label>
          <Select
            id="klh-dst"
            value={distribusiId}
            onChange={setDistribusiId}
            options={[
              { value: "", label: "Tidak spesifik pengiriman" },
              ...myDistribusi.map((d) => ({
                value: d.id,
                label: d.kode_distribusi,
                hint: formatTanggal(d.tanggal_kirim),
              })),
            ]}
          />
        </div>
      </div>
      <div>
        <label htmlFor="klh-judul" className={labelClass}>Judul Keluhan</label>
        <input id="klh-judul" required value={judul} onChange={(e) => setJudul(e.target.value)} className={inputClass} placeholder="Ringkasan kendala di lapangan" />
      </div>
      <div>
        <label htmlFor="klh-desk" className={labelClass}>Deskripsi Lengkap</label>
        <textarea id="klh-desk" rows={3} required value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} className={inputClass} placeholder="Jelaskan waktu kejadian, jumlah porsi terdampak, dan kondisi..." />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <SecondaryButton type="button" onClick={onClose}>Batal</SecondaryButton>
        <PrimaryButton type="submit">Kirim Keluhan</PrimaryButton>
      </div>
    </form>
  );
}
