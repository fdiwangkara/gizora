"use client";

import React, { useEffect, useState } from "react";
import type { GizoraDatabase, Role, User } from "@/lib/types";
import { IconClose, IconMenu, IconReset } from "./icons";
import { Select, type SelectOption } from "./Select";

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

const ROLE_LABELS: Record<Role, string> = {
  admin_pusat: "Admin Pusat",
  admin_sppg: "Admin SPPG",
  admin_sekolah: "Admin Sekolah",
};

export function AppShell({
  db,
  activeUser,
  navItems,
  activeTab,
  onSelectTab,
  onSwitchUser,
  onResetDemo,
  children,
}: {
  db: GizoraDatabase;
  activeUser: User;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onSwitchUser: (userId: string) => void;
  onResetDemo: () => void;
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

  const userOptions: SelectOption[] = db.users
    .filter((u) => u.status === "Aktif")
    .map((u) => {
      const unit = u.dapur_id
        ? db.dapur.find((d) => d.id === u.dapur_id)?.kode
        : u.sekolah_id
          ? db.sekolah.find((s) => s.id === u.sekolah_id)?.nama
          : "Nasional";
      return {
        value: u.id,
        label: `${ROLE_LABELS[u.role]} — ${u.nama}`,
        hint: unit,
      };
    });

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const sidebarContent = (
    <>
      <div className="px-4 py-3.5 border-b border-[#E6E5E0] flex items-center justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#16A34A] text-[11px] font-semibold text-[#FFFFFF]">
              G
            </span>
            <span className="text-[14px] font-semibold tracking-tight text-[#37352F]">
              GIZORA
            </span>
          </div>
          <p className="text-[11px] text-[#787774] mt-0.5">
            Operasional MBG Sekolah
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Tutup menu"
          className="md:hidden rounded p-1 text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F] cursor-pointer"
        >
          <IconClose className="w-4 h-4" />
        </button>
      </div>

      {/* Role & Scope Switcher */}
      <div className="p-3 border-b border-[#E6E5E0] shrink-0">
        <label
          htmlFor="role-switcher-select"
          className="block text-[11px] font-medium uppercase tracking-wider text-[#787774] mb-1.5"
        >
          Akun &amp; Cakupan
        </label>
        <Select
          id="role-switcher-select"
          value={activeUser.id}
          onChange={(nextId) => {
            onSwitchUser(nextId);
            setDrawerOpen(false);
          }}
          options={userOptions}
          searchable={false}
          triggerClassName="text-[12px] font-medium"
        />
        <div className="mt-2 rounded bg-[#F6F6F4] border border-[#E6E5E0] px-2 py-1 text-[11px] text-[#37352F] truncate">
          {scopeLabel}
        </div>
      </div>

      {/* Scrollable Navigation inside fixed sidebar */}
      <nav aria-label="Menu Utama" className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {navItems.map((item) => {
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
                  ? "bg-[#F0FDF4] text-[#15803D] font-medium"
                  : "text-[#37352F] hover:bg-[#EFEFED] font-normal"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className={isActive ? "text-[#16A34A]" : "text-[#787774]"}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === "number" && item.badge > 0 ? (
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                    isActive
                      ? "bg-[#16A34A] text-[#FFFFFF]"
                      : "bg-[#EFEFED] text-[#37352F]"
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Bottom account & Reset */}
      <div className="p-3 border-t border-[#E6E5E0] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-[12px] font-medium text-[#37352F] truncate">
            {activeUser.nama}
          </div>
          <div className="text-[11px] text-[#787774] truncate">
            {activeUser.email}
          </div>
        </div>
        <button
          type="button"
          onClick={onResetDemo}
          title="Kembalikan data contoh awal"
          className="inline-flex items-center gap-1 rounded border border-[#E6E5E0] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F] shrink-0 cursor-pointer"
        >
          <IconReset className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden flex bg-[#FFFFFF] text-[#37352F] overflow-x-hidden">
      <a
        href="#main-content"
        className="visually-hidden focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-[#16A34A] focus:px-3 focus:py-1.5 focus:text-[13px] focus:text-[#FFFFFF]"
      >
        Lewati ke konten utama
      </a>

      {/* Fixed desktop sidebar */}
      <aside className="hidden md:flex md:w-64 md:h-full shrink-0 bg-[#FBFBFA] border-r border-[#E6E5E0] flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#37352F]/25"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            aria-label="Navigasi seluler"
            className="relative z-10 w-72 max-w-[85vw] h-full bg-[#FBFBFA] border-r border-[#E6E5E0] flex flex-col"
          >
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Column: Fixed header + independently scrollable content */}
      <div className="flex-1 flex flex-col min-w-0 md:h-full md:overflow-hidden">
        <header className="h-12 px-4 md:px-8 border-b border-[#E6E5E0] bg-[#FFFFFF] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 text-[12px] text-[#787774]">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={drawerOpen}
              className="md:hidden rounded border border-[#E6E5E0] p-1.5 text-[#37352F] hover:bg-[#EFEFED] cursor-pointer"
            >
              <IconMenu className="w-4 h-4" />
            </button>
            <span className="font-medium text-[#37352F] shrink-0">
              {ROLE_LABELS[activeUser.role]}
            </span>
            <span aria-hidden="true">/</span>
            <span className="truncate">{scopeLabel}</span>
          </div>

          <div className="hidden lg:flex items-center gap-1" role="group" aria-label="Pindah peran cepat">
            {(["admin_pusat", "admin_sppg", "admin_sekolah"] as Role[]).map((role) => {
              const firstOfRole = db.users.find((u) => u.role === role && u.status === "Aktif");
              if (!firstOfRole) return null;
              const active = activeUser.role === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => onSwitchUser(firstOfRole.id)}
                  className={`rounded px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[#16A34A] text-[#FFFFFF]"
                      : "bg-[#F6F6F4] text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F] border border-[#E6E5E0]"
                  }`}
                >
                  {ROLE_LABELS[role]}
                </button>
              );
            })}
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
