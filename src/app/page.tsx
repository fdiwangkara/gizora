"use client";

import React, { useState, useSyncExternalStore } from "react";
import { repository } from "@/lib/repository";
import type { GizoraDatabase, Role } from "@/lib/types";
import { AppShell, type NavItem } from "@/components/AppShell";
import { AlertBanner } from "@/components/ui";
import { AdminPusatView } from "@/components/views/AdminPusatView";
import { AdminSppgView } from "@/components/views/AdminSppgView";
import { AdminSekolahView } from "@/components/views/AdminSekolahView";
import {
  IconAlert,
  IconCart,
  IconChart,
  IconCheckSquare,
  IconClipboard,
  IconDashboard,
  IconDatabase,
  IconFile,
  IconHistory,
  IconPackage,
  IconShield,
  IconTruck,
  IconUsers,
  IconUtensils,
} from "@/components/icons";

const DEFAULT_TAB: Record<Role, string> = {
  admin_pusat: "dashboard",
  admin_sppg: "dashboard",
  admin_sekolah: "dashboard",
};

const emptySubscribe = () => () => {};

export default function HomePage() {
  const db = useSyncExternalStore(
    repository.subscribe,
    () => repository.getSnapshot(),
    () => repository.getServerSnapshot()
  );
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [banner, setBanner] = useState<{ type: "error" | "info"; text: string } | null>(null);

  const activeUser =
    db.users.find((u) => u.id === db.activeUserId) ?? db.users[0];

  const handleMutate = (
    fn: (current: GizoraDatabase) => GizoraDatabase,
    successMsg?: string
  ) => {
    try {
      fn(db);
      if (successMsg) {
        setBanner({ type: "info", text: successMsg });
      } else {
        setBanner(null);
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Terjadi kesalahan saat memproses data.",
      });
    }
  };

  const handleSwitchUser = (userId: string) => {
    try {
      const next = repository.setActiveUser(db, userId);
      const nextUser = next.users.find((u) => u.id === userId);
      if (nextUser) {
        setActiveTab(DEFAULT_TAB[nextUser.role]);
      }
      setBanner(null);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal berpindah akun.",
      });
    }
  };

  const handleResetDemo = () => {
    repository.resetDemoData();
    setActiveTab("dashboard");
    setBanner({ type: "info", text: "Data demo GIZORA telah dikembalikan ke kondisi awal." });
  };

  const navItems: NavItem[] = buildNavItems(db, activeUser.role, activeUser.dapur_id, activeUser.sekolah_id);

  return (
    <AppShell
      db={db}
      activeUser={activeUser}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(tab) => {
        setActiveTab(tab);
        setBanner(null);
      }}
      onSwitchUser={handleSwitchUser}
      onResetDemo={handleResetDemo}
    >
      {!hydrated ? (
        <div className="text-[13px] text-[#787774] py-4">Memuat data prototipe...</div>
      ) : null}

      {banner ? (
        <AlertBanner
          type={banner.type}
          message={banner.text}
          onClose={() => setBanner(null)}
        />
      ) : null}

      {activeUser.role === "admin_pusat" ? (
        <AdminPusatView
          db={db}
          activeUser={activeUser}
          activeTab={activeTab}
          onNavigate={setActiveTab}
          onMutate={handleMutate}
        />
      ) : activeUser.role === "admin_sppg" ? (
        <AdminSppgView
          db={db}
          activeUser={activeUser}
          activeTab={activeTab}
          onNavigate={setActiveTab}
          onMutate={handleMutate}
        />
      ) : (
        <AdminSekolahView
          db={db}
          activeUser={activeUser}
          activeTab={activeTab}
          onNavigate={setActiveTab}
          onMutate={handleMutate}
        />
      )}
    </AppShell>
  );
}

function buildNavItems(
  db: GizoraDatabase,
  role: Role,
  dapurId: string | null,
  sekolahId: string | null
): NavItem[] {
  if (role === "admin_pusat") {
    const pendingPo = db.pengadaan.filter((p) => p.status === "Menunggu Persetujuan").length;
    const escalated = db.keluhan.filter((k) => k.dieskalasi && k.status !== "Selesai").length;
    return [
      { id: "dashboard", label: "Dashboard", icon: <IconDashboard /> },
      { id: "master", label: "Data Master", icon: <IconDatabase /> },
      { id: "akun", label: "Manajemen Akun", icon: <IconUsers /> },
      { id: "persetujuan", label: "Persetujuan Pengadaan", icon: <IconCheckSquare />, badge: pendingPo },
      { id: "evaluasi", label: "Evaluasi SPPG", icon: <IconChart /> },
      { id: "keluhan", label: "Keluhan & Eskalasi", icon: <IconAlert />, badge: escalated },
      { id: "laporan", label: "Laporan", icon: <IconFile /> },
    ];
  }

  if (role === "admin_sppg") {
    const lowStock = db.persediaan.filter(
      (s) => s.dapur_id === dapurId && s.stok_tersedia <= s.stok_minimum
    ).length;
    const openKlh = db.keluhan.filter(
      (k) => k.dapur_id === dapurId && k.status === "Menunggu"
    ).length;
    return [
      { id: "dashboard", label: "Dashboard", icon: <IconDashboard /> },
      { id: "menu", label: "Menu & Resep", icon: <IconUtensils /> },
      { id: "gudang", label: "Gudang & Batch", icon: <IconPackage />, badge: lowStock },
      { id: "pengadaan", label: "Pengadaan", icon: <IconCart /> },
      { id: "penerimaan", label: "Penerimaan & QC Bahan", icon: <IconClipboard /> },
      { id: "produksi", label: "Produksi", icon: <IconUtensils /> },
      { id: "qc-makanan", label: "QC Makanan", icon: <IconShield /> },
      { id: "distribusi", label: "Distribusi", icon: <IconTruck /> },
      { id: "keluhan", label: "Keluhan", icon: <IconAlert />, badge: openKlh },
    ];
  }

  const pendingConfirm = db.distribusi.filter(
    (d) => d.sekolah_id === sekolahId && d.status === "Dikirim"
  ).length;
  return [
    { id: "dashboard", label: "Dashboard", icon: <IconDashboard /> },
    { id: "pengiriman", label: "Pengiriman", icon: <IconTruck /> },
    { id: "konfirmasi", label: "Konfirmasi Penerimaan", icon: <IconCheckSquare />, badge: pendingConfirm },
    { id: "keluhan", label: "Keluhan", icon: <IconAlert /> },
    { id: "riwayat", label: "Riwayat", icon: <IconHistory /> },
  ];
}
