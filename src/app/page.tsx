"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { GizoraDatabase, Role, User } from "@/lib/types";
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

export default function HomePage() {
  const router = useRouter();
  const [db, setDb] = useState<GizoraDatabase | null>(null);
  const [activeUser, setActiveUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [banner, setBanner] = useState<{ type: "error" | "info"; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/gizora", { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const data = (await res.json()) as {
          db?: GizoraDatabase;
          user?: User;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.db || !data.user) {
          setLoadError(data.error ?? "Gagal memuat data dari PostgreSQL.");
          setLoading(false);
          return;
        }
        setDb(data.db);
        setActiveUser(data.user);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setLoadError("Tidak dapat terhubung ke server aplikasi.");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleAction = async (
    action: string,
    payload: Record<string, unknown>,
    successMsg?: string
  ) => {
    const res = await fetch("/api/gizora", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
    if (res.status === 401) {
      router.replace("/login");
      throw new Error("Sesi berakhir. Silakan masuk kembali.");
    }
    const data = (await res.json()) as { db?: GizoraDatabase; error?: string };
    if (!res.ok || !data.db) {
      const msg = data.error ?? "Terjadi kesalahan saat menyimpan ke database.";
      setBanner({ type: "error", text: msg });
      throw new Error(msg);
    }
    setDb(data.db);
    if (successMsg) {
      setBanner({ type: "info", text: successMsg });
    } else {
      setBanner(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  };

  const handleResetDemo = async () => {
    try {
      await handleAction(
        "resetDemoData",
        {},
        "Data PostgreSQL berhasil dikembalikan ke data awal."
      );
      setActiveTab("dashboard");
    } catch {
      setActiveTab("dashboard");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center px-4">
        <div className="text-[13px] text-[#6E6D68]">Memuat sesi dan data GIZORA...</div>
      </div>
    );
  }

  if (loadError || !db || !activeUser) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-md border border-[#E4E3DD] bg-[#FFFFFF] p-5 space-y-3">
          <h1 className="text-[16px] font-semibold text-[#1C1B18]">
            Koneksi Database PostgreSQL Terkendala
          </h1>
          <AlertBanner message={loadError ?? "Data tidak tersedia."} />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => router.replace("/login")}
              className="rounded border border-[#E4E3DD] bg-[#FFFFFF] px-3 py-1.5 text-[13px] font-medium text-[#1C1B18] hover:bg-[#F2F2EE] cursor-pointer"
            >
              Ke Halaman Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: NavItem[] = buildNavItems(
    db,
    activeUser.role,
    activeUser.dapur_id,
    activeUser.sekolah_id
  );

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
      onLogout={handleLogout}
      onResetDemo={activeUser.role === "admin_pusat" ? handleResetDemo : undefined}
    >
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
          activeTab={activeTab}
          onNavigate={setActiveTab}
          onAction={handleAction}
        />
      ) : activeUser.role === "admin_sppg" ? (
        <AdminSppgView
          db={db}
          activeUser={activeUser}
          activeTab={activeTab}
          onNavigate={setActiveTab}
          onAction={handleAction}
        />
      ) : (
        <AdminSekolahView
          db={db}
          activeUser={activeUser}
          activeTab={activeTab}
          onNavigate={setActiveTab}
          onAction={handleAction}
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
      { id: "dashboard", label: "Dashboard", group: "Ringkasan", icon: <IconDashboard /> },
      { id: "evaluasi", label: "Evaluasi SPPG", group: "Ringkasan", icon: <IconChart /> },
      { id: "laporan", label: "Laporan Periodik", group: "Ringkasan", icon: <IconFile /> },
      { id: "master", label: "Data Master", group: "Administrasi", icon: <IconDatabase /> },
      { id: "akun", label: "Manajemen Akun", group: "Administrasi", icon: <IconUsers /> },
      { id: "persetujuan", label: "Persetujuan PO", group: "Pengawasan", icon: <IconCheckSquare />, badge: pendingPo },
      { id: "keluhan", label: "Keluhan & Eskalasi", group: "Pengawasan", icon: <IconAlert />, badge: escalated },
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
      { id: "dashboard", label: "Dashboard", group: "Ringkasan", icon: <IconDashboard /> },
      { id: "menu", label: "Menu & Resep", group: "Rantai Pasok", icon: <IconUtensils /> },
      { id: "gudang", label: "Gudang & Batch", group: "Rantai Pasok", icon: <IconPackage />, badge: lowStock },
      { id: "pengadaan", label: "Pengadaan (PO)", group: "Rantai Pasok", icon: <IconCart /> },
      { id: "penerimaan", label: "Penerimaan & QC Bahan", group: "Rantai Pasok", icon: <IconClipboard /> },
      { id: "produksi", label: "Produksi Harian", group: "Dapur & Mutu", icon: <IconUtensils /> },
      { id: "qc-makanan", label: "QC Makanan Matang", group: "Dapur & Mutu", icon: <IconShield /> },
      { id: "distribusi", label: "Distribusi Sekolah", group: "Pengiriman", icon: <IconTruck /> },
      { id: "keluhan", label: "Keluhan Sekolah", group: "Pengiriman", icon: <IconAlert />, badge: openKlh },
    ];
  }

  const pendingConfirm = db.distribusi.filter(
    (d) => d.sekolah_id === sekolahId && d.status === "Dikirim"
  ).length;
  return [
    { id: "dashboard", label: "Dashboard", group: "Ringkasan", icon: <IconDashboard /> },
    { id: "pengiriman", label: "Pengiriman Masuk", group: "Penerimaan", icon: <IconTruck /> },
    { id: "konfirmasi", label: "Konfirmasi Terima", group: "Penerimaan", icon: <IconCheckSquare />, badge: pendingConfirm },
    { id: "keluhan", label: "Keluhan", group: "Layanan", icon: <IconAlert /> },
    { id: "riwayat", label: "Riwayat Penerimaan", group: "Layanan", icon: <IconHistory /> },
  ];
}
