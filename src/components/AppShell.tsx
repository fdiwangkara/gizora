"use client";

import React, { useEffect, useState } from "react";
import type { GizoraDatabase, Role, User } from "@/lib/types";
import { DEMO_TODAY } from "@/lib/seed";
import { formatTanggal } from "@/lib/format";
import { IconClose, IconMenu, IconReset } from "./icons";

export interface NavItem {
  id: string;
  label: string;
  group: string;
  icon: React.ReactNode;
  badge?: number;
}

const ROLE_LABELS: Record<Role, string> = {
  admin_pusat: "Admin Pusat",
  admin_sppg: "Admin SPPG",
  admin_sekolah: "Admin Sekolah",
};

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppShell({
  db,
  activeUser,
  navItems,
  activeTab,
  onSelectTab,
  onLogout,
  onResetDemo,
  children,
}: {
  db: GizoraDatabase;
  activeUser: User;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onLogout: () => void;
  onResetDemo?: () => void;
  children: React.ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeDapur = activeUser.dapur_id
    ? db.dapur.find((d) => d.id === activeUser.dapur_id)
    : null;
  const activeSekolah = activeUser.sekolah_id
    ? db.sekolah.find((s) => s.id === activeUser.sekolah_id)
    : null;

  const scopeLabel = activeDapur
    ? `${activeDapur.nama} (${activeDapur.kode})`
    : activeSekolah
      ? `${activeSekolah.nama} (${activeSekolah.jenjang})`
      : "Pusat Nasional";

  const activeNav = navItems.find((n) => n.id === activeTab);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const groups: string[] = [];
  for (const item of navItems) {
    if (!groups.includes(item.group)) groups.push(item.group);
  }

  const sidebarContent = (
    <>
      <div className="h-12 px-4 border-b border-[#E4E3DD] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" aria-hidden="true" />
          <span className="text-[14px] font-semibold tracking-tight text-[#1C1B18]">
            GIZORA
          </span>
          <span className="text-[11px] text-[#6E6D68] border-l border-[#E4E3DD] pl-2 truncate">
            MBG
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Tutup menu"
          className="md:hidden rounded p-1 text-[#6E6D68] hover:bg-[#ECECE7] hover:text-[#1C1B18] cursor-pointer"
        >
          <IconClose className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 py-3 border-b border-[#E4E3DD] shrink-0 bg-[#FFFFFF]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#15803D]">
            {ROLE_LABELS[activeUser.role]}
          </span>
          <span className="text-[11px] text-[#6E6D68] tabular-nums">
            {formatTanggal(DEMO_TODAY)}
          </span>
        </div>
        <div className="text-[12px] font-medium text-[#1C1B18] truncate mt-1">
          {scopeLabel}
        </div>
      </div>

      <nav aria-label="Menu Utama" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {groups.map((groupName) => (
          <div key={groupName}>
            <div className="px-2.5 mb-1 text-[11px] font-medium uppercase tracking-[0.05em] text-[#6E6D68]">
              {groupName}
            </div>
            <div className="space-y-0.5">
              {navItems
                .filter((i) => i.group === groupName)
                .map((item) => {
                  const isActive = item.id === activeTab;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        setDrawerOpen(false);
                      }}
                      aria-current={isActive ? "page" : undefined}
                      className={`w-full flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-[13px] transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? "bg-[#FFFFFF] text-[#1C1B18] font-medium border border-[#E4E3DD]"
                          : "text-[#6E6D68] hover:bg-[#ECECE7] hover:text-[#1C1B18] font-normal border border-transparent"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className={isActive ? "text-[#16A34A]" : "text-[#6E6D68]"}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === "number" && item.badge > 0 ? (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                            isActive
                              ? "bg-[#ECFDF3] text-[#15803D] border border-[#BBF7D0]"
                              : "bg-[#ECECE7] text-[#1C1B18]"
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#E4E3DD] space-y-2.5 shrink-0 bg-[#FFFFFF]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-full bg-[#F2F2EE] border border-[#E4E3DD] flex items-center justify-center text-[11px] font-semibold text-[#1C1B18] shrink-0">
            {initials(activeUser.nama)}
          </div>
          <div className="min-w-0">
            <div className="text-[12px] font-medium text-[#1C1B18] truncate">
              {activeUser.nama}
            </div>
            <div className="text-[11px] text-[#6E6D68] truncate">
              {activeUser.email}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLogout}
            className="flex-1 rounded border border-[#E4E3DD] bg-[#F7F7F5] px-2.5 py-1.5 text-[12px] font-medium text-[#1C1B18] hover:bg-[#ECECE7] cursor-pointer"
          >
            Keluar
          </button>
          {onResetDemo ? (
            <button
              type="button"
              onClick={onResetDemo}
              title="Reset data contoh PostgreSQL"
              className="inline-flex items-center gap-1 rounded border border-[#E4E3DD] bg-[#FFFFFF] px-2 py-1.5 text-[12px] font-medium text-[#6E6D68] hover:bg-[#ECECE7] hover:text-[#1C1B18] shrink-0 cursor-pointer"
            >
              <IconReset className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          ) : null}
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden flex bg-[#F7F7F5] text-[#1C1B18] overflow-x-hidden">
      <a
        href="#main-content"
        className="visually-hidden focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-[#16A34A] focus:px-3 focus:py-1.5 focus:text-[13px] focus:text-[#FFFFFF]"
      >
        Lewati ke konten utama
      </a>

      <aside className="hidden md:flex md:w-64 md:h-full shrink-0 bg-[#FBFBFA] border-r border-[#E4E3DD] flex-col">
        {sidebarContent}
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#1C1B18]/25"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            aria-label="Navigasi seluler"
            className="relative z-10 w-72 max-w-[85vw] h-full bg-[#FBFBFA] border-r border-[#E4E3DD] flex flex-col"
          >
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 flex flex-col min-w-0 md:h-full md:overflow-hidden">
        <header className="h-12 px-4 md:px-8 border-b border-[#E4E3DD] bg-[#FFFFFF] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-[12px] text-[#6E6D68]">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={drawerOpen}
              className="md:hidden rounded border border-[#E4E3DD] p-1.5 text-[#1C1B18] hover:bg-[#ECECE7] cursor-pointer"
            >
              <IconMenu className="w-4 h-4" />
            </button>
            <span className="font-medium text-[#1C1B18] shrink-0">
              {scopeLabel}
            </span>
            <span aria-hidden="true">/</span>
            <span className="truncate">{activeNav?.label ?? "Dashboard"}</span>
          </div>

          <div className="flex items-center gap-3 text-[12px] text-[#6E6D68] shrink-0">
            <span className="hidden sm:inline rounded bg-[#F7F7F5] border border-[#E4E3DD] px-2 py-0.5 text-[11px] tabular-nums">
              {formatTanggal(DEMO_TODAY)}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="rounded border border-[#E4E3DD] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#1C1B18] hover:bg-[#F2F2EE] cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <main
            id="main-content"
            tabIndex={-1}
            className="px-4 py-6 md:px-8 md:py-7 max-w-6xl w-full mx-auto"
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
