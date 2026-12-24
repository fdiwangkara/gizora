"use client";

import React, { useState } from "react";
import type { Distribusi, GizoraDatabase, KategoriKeluhan, User } from "@/lib/types";
import { formatAngka, formatTanggal, nowTimeHm } from "@/lib/format";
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
import { IconPlus } from "@/components/icons";

interface Props {
  db: GizoraDatabase;
  activeUser: User;
  activeTab: string;
  onNavigate: (tab: string) => void;
  onAction: (action: string, payload: Record<string, unknown>, successMsg?: string) => Promise<void>;
}

export function AdminSekolahView({
  db,
  activeUser,
  activeTab,
  onNavigate,
  onAction,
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
  const totalPorsiDikirim = myDistribusi.reduce(
    (a, d) => a + d.jumlah_porsi_dikirim,
    0
  );
  const confirmRate =
    totalPorsiDikirim > 0 ? Math.round((totalPorsiDiterima / totalPorsiDikirim) * 100) : 0;

  if (activeTab === "dashboard") {
    return (
      <div>
        <PageHeader
          eyebrow={`NPSN ${sekolah.npsn} • Jenjang ${sekolah.jenjang}`}
          title={sekolah.nama}
          description={`Dipasok oleh ${dapur?.nama ?? "-"} (${dapur?.kode ?? "-"}) • ${formatAngka(sekolah.jumlah_siswa)} siswa sasaran`}
          actions={
            <SecondaryButton onClick={() => { setFormError(null); setKeluhanModal(true); }}>
              <IconPlus className="w-3.5 h-3.5" />
              <span>Laporkan Keluhan</span>
            </SecondaryButton>
          }
        />

        <MetricStrip
          items={[
            {
              label: "Menunggu Konfirmasi",
              value: pendingConfirm.length,
              tone: pendingConfirm.length > 0 ? "warn" : "default",
              hint: "Pengiriman berstatus Dikirim",
            },
            {
              label: "Total Porsi Diterima",
              value: formatAngka(totalPorsiDiterima),
              progress: confirmRate,
              tone: "accent",
              hint: `${confirmRate}% dari total ${formatAngka(totalPorsiDikirim)} porsi`,
            },
            {
              label: "Target Siswa Harian",
              value: formatAngka(sekolah.jumlah_siswa),
              hint: `Jenjang ${sekolah.jenjang}`,
            },
            {
              label: "Keluhan Aktif",
              value: myKeluhan.filter((k) => k.status !== "Selesai").length,
              tone: myKeluhan.some((k) => k.status !== "Selesai") ? "warn" : "default",
              hint: `${myKeluhan.length} total laporan`,
            },
          ]}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            <SectionCard
              title="Pengiriman Dalam Perjalanan"
              subtitle="Konfirmasi begitu armada makanan tiba di sekolah"
              noPadding
              actions={
                <SecondaryButton onClick={() => onNavigate("konfirmasi")}>
                  Semua Antrean
                </SecondaryButton>
              }
            >
              <DataTable
                embedded
                caption="Pengiriman menunggu konfirmasi sekolah"
                headers={["Kode", "Tanggal & Kirim", "Dikirim", "Aksi"]}
                isEmpty={pendingConfirm.length === 0}
                emptyText="Tidak ada pengiriman yang menunggu konfirmasi."
              >
                {pendingConfirm.map((d) => (
                  <tr key={d.id} className="hover:bg-[#FBFBFA]">
                    <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode_distribusi}</td>
                    <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">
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
              title="Riwayat Penerimaan Terbaru"
              subtitle="Pengiriman yang sudah ditandatangani sekolah"
              noPadding
              actions={
                <SecondaryButton onClick={() => onNavigate("riwayat")}>
                  Lihat Riwayat
                </SecondaryButton>
              }
            >
              <DataTable
                embedded
                caption="Riwayat penerimaan terbaru"
                headers={["Kode", "Tanggal", "Jam Tiba", "Diterima", "Penerima"]}
                isEmpty={confirmedList.length === 0}
                emptyText="Belum ada riwayat penerimaan."
              >
                {confirmedList.slice(0, 4).map((d) => (
                  <tr key={d.id} className="hover:bg-[#FBFBFA]">
                    <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{d.kode_distribusi}</td>
                    <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(d.tanggal_kirim)}</td>
                    <td className="px-3.5 py-2.5 tabular-nums">{d.waktu_tiba ?? "-"}</td>
                    <td className="px-3.5 py-2.5 tabular-nums font-medium">{formatAngka(d.jumlah_porsi_diterima ?? 0)}</td>
                    <td className="px-3.5 py-2.5 text-[#6E6D68]">{d.penerima_sekolah ?? "-"}</td>
                  </tr>
                ))}
              </DataTable>
            </SectionCard>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <SectionCard
              title="Unit Dapur Pengampu"
              subtitle="Informasi pemasok harian sekolah"
            >
              {dapur ? (
                <div className="space-y-3 text-[13px]">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6E6D68]">Nama Dapur</span>
                    <span className="font-medium text-right">{dapur.nama} ({dapur.kode})</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6E6D68]">Wilayah</span>
                    <span className="text-right">{dapur.wilayah}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6E6D68]">Penanggung Jawab</span>
                    <span className="text-right">{dapur.penanggung_jawab}</span>
                  </div>
                  <div className="pt-2 border-t border-[#E4E3DD] space-y-1.5">
                    <div className="flex justify-between text-[12px]">
                      <span className="text-[#6E6D68]">Porsi Terkonfirmasi</span>
                      <span className="tabular-nums font-medium">{confirmRate}%</span>
                    </div>
                    <ProgressMeter value={totalPorsiDiterima} max={totalPorsiDikirim || 1} tone="accent" />
                  </div>
                </div>
              ) : (
                <p className="text-[13px] text-[#6E6D68]">Dapur belum ditentukan.</p>
              )}
            </SectionCard>

            <SectionCard
              title="Status Keluhan Sekolah"
              subtitle="Tanggapan dapur &amp; catatan pusat"
              actions={
                <SecondaryButton onClick={() => onNavigate("keluhan")}>
                  Semua Keluhan
                </SecondaryButton>
              }
            >
              <div className="space-y-2.5">
                {myKeluhan.length === 0 ? (
                  <p className="text-[13px] text-[#6E6D68]">Belum ada keluhan diajukan.</p>
                ) : (
                  myKeluhan.slice(0, 4).map((k) => (
                    <div key={k.id} className="rounded border border-[#E4E3DD] bg-[#FBFBFA] px-3 py-2.5 text-[12px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#1C1B18]">{k.kode_keluhan} • {k.kategori}</span>
                        <StatusBadge status={k.status} />
                      </div>
                      <p className="mt-1 text-[#1C1B18]">{k.judul}</p>
                      {k.balasan_dapur ? (
                        <p className="mt-1 text-[#15803D] border-l-2 border-[#16A34A] pl-2">
                          {k.balasan_dapur}
                        </p>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </SectionCard>
          </div>
        </div>

        {renderConfirmModal()}
        {renderKeluhanModal()}
      </div>
    );
  }

  if (activeTab === "pengiriman") {
    return (
      <div>
        <PageHeader
          eyebrow={`Penerimaan • ${sekolah.nama}`}
          title="Pengiriman Makanan"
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
              <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(d.tanggal_kirim)}</td>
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
                  <span className="text-[12px] text-[#6E6D68]">Selesai</span>
                )}
              </td>
            </tr>
          ))}
        </DataTable>

        {renderConfirmModal()}
      </div>
    );
  }

  if (activeTab === "konfirmasi") {
    return (
      <div>
        <PageHeader
          eyebrow={`Penerimaan • ${sekolah.nama}`}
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
              <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(d.tanggal_kirim)}</td>
              <td className="px-3.5 py-2.5 tabular-nums">{d.waktu_kirim}</td>
              <td className="px-3.5 py-2.5 tabular-nums font-medium whitespace-nowrap">{formatAngka(d.jumlah_porsi_dikirim)} porsi</td>
              <td className="px-3.5 py-2.5 text-[#6E6D68]">{d.catatan || "—"}</td>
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

  if (activeTab === "keluhan") {
    return (
      <div>
        <PageHeader
          eyebrow={`Layanan • ${sekolah.nama}`}
          title="Keluhan Sekolah"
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
              <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(k.tanggal_lapor)}</td>
              <td className="px-3.5 py-2.5 whitespace-nowrap">{k.kategori}</td>
              <td className="px-3.5 py-2.5 max-w-md">
                <div className="font-medium">{k.judul}</div>
                <div className="text-[12px] text-[#6E6D68] mt-0.5">{k.deskripsi}</div>
                {k.balasan_dapur ? (
                  <div className="mt-1.5 text-[12px] border-l-2 border-[#16A34A] pl-2">
                    Dapur: {k.balasan_dapur}
                  </div>
                ) : null}
                {k.catatan_eskalasi_pusat ? (
                  <div className="mt-1 text-[12px] border-l-2 border-[#1C1B18] pl-2">
                    Pusat: {k.catatan_eskalasi_pusat}
                  </div>
                ) : null}
              </td>
              <td className="px-3.5 py-2.5"><StatusBadge status={k.status} /></td>
            </tr>
          ))}
        </DataTable>

        {renderKeluhanModal()}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow={`Layanan • ${sekolah.nama}`}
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
            <td className="px-3.5 py-2.5 text-[#6E6D68] whitespace-nowrap">{formatTanggal(d.tanggal_kirim)}</td>
            <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">{d.waktu_kirim} / {d.waktu_tiba ?? "-"}</td>
            <td className="px-3.5 py-2.5 tabular-nums">{formatAngka(d.jumlah_porsi_dikirim)}</td>
            <td className="px-3.5 py-2.5 tabular-nums font-medium">{formatAngka(d.jumlah_porsi_diterima ?? 0)}</td>
            <td className="px-3.5 py-2.5">{d.penerima_sekolah ?? "—"}</td>
            <td className="px-3.5 py-2.5 text-[#6E6D68]">{d.catatan || "—"}</td>
          </tr>
        ))}
      </DataTable>
    </div>
  );

  function renderKeluhanModal() {
    return (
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
          onSubmit={async (payload) => {
            await onAction(
              "createKeluhan",
              payload,
              "Keluhan berhasil dikirim ke dapur SPPG."
            );
            setKeluhanModal(false);
          }}
        />
      </NotionModal>
    );
  }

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
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              try {
                await onAction(
                  "confirmDistribusi",
                  {
                    distribusi_id: dist.id,
                    waktu_tiba: String(fd.get("waktu_tiba") ?? ""),
                    jumlah_porsi_diterima: Number(fd.get("jumlah_porsi_diterima") ?? 0),
                    penerima_sekolah: String(fd.get("penerima_sekolah") ?? ""),
                    catatan: String(fd.get("catatan") ?? ""),
                  },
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
  }) => Promise<void>;
}) {
  const [kategori, setKategori] = useState<KategoriKeluhan>("Kualitas Makanan");
  const [distribusiId, setDistribusiId] = useState("");
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSubmit({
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
