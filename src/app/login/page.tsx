"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertBanner, PrimaryButton, labelClass } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal masuk ke sistem.");
        setSubmitting(false);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Tidak dapat menghubungi server aplikasi.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#1C1B18] grid grid-cols-1 lg:grid-cols-12">
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#FBFBFA] border-r border-[#E4E3DD] p-12 xl:p-16">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
          <span className="text-[14px] font-semibold tracking-tight text-[#1C1B18]">
            GIZORA
          </span>
        </div>

        <div className="max-w-md space-y-8 my-auto">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#6E6D68]">
              Sistem Operasional Makan Sekolah
            </p>
            <h1 className="mt-2 text-[26px] leading-[1.25] font-semibold tracking-[-0.02em] text-[#1C1B18]">
              Satu catatan terhubung dari pengadaan dapur sampai porsi tiba di kelas.
            </h1>
          </div>

          <div className="border-t border-[#E4E3DD] divide-y divide-[#E4E3DD]">
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <span className="text-[12px] font-medium text-[#1C1B18]">Admin Pusat</span>
              <span className="text-[12px] text-[#6E6D68] text-right">
                Master data, persetujuan PO, evaluasi, eskalasi
              </span>
            </div>
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <span className="text-[12px] font-medium text-[#1C1B18]">Admin SPPG</span>
              <span className="text-[12px] text-[#6E6D68] text-right">
                Resep, stok FEFO, produksi harian, QC &amp; distribusi
              </span>
            </div>
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <span className="text-[12px] font-medium text-[#1C1B18]">Admin Sekolah</span>
              <span className="text-[12px] text-[#6E6D68] text-right">
                Konfirmasi terima porsi &amp; pelaporan keluhan
              </span>
            </div>
          </div>
        </div>

        <div className="text-[12px] text-[#6E6D68] border-t border-[#E4E3DD] pt-4 flex items-center justify-between">
          <span>GIZORA</span>
          <span>PostgreSQL Session</span>
        </div>
      </aside>

      <main className="lg:col-span-7 flex flex-col justify-between bg-[#FFFFFF] px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center justify-between lg:justify-end border-b border-[#E4E3DD] lg:border-b-0 pb-4 lg:pb-0">
          <div className="flex items-center gap-2 lg:hidden">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
            <span className="text-[14px] font-semibold tracking-tight text-[#1C1B18]">
              GIZORA
            </span>
          </div>
          <span className="text-[12px] text-[#6E6D68]">
            Portal Operasional
          </span>
        </div>

        <div className="w-full max-w-[360px] mx-auto my-auto py-10">
          <div className="mb-6">
            <h1 className="text-[22px] leading-snug font-semibold tracking-[-0.02em] text-[#1C1B18]">
              Masuk ke akun
            </h1>
            <p className="mt-1 text-[13px] text-[#6E6D68]">
              Dasbor akan menyesuaikan peran akun Anda secara otomatis.
            </p>
          </div>

          {error ? <AlertBanner message={error} onClose={() => setError(null)} /> : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className={labelClass}>
                Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded border border-[#E4E3DD] bg-[#FFFFFF] px-3 py-2 text-[14px] text-[#1C1B18] placeholder:text-[#6E6D68]/65 focus:border-[#16A34A] focus:outline-none"
                placeholder="nama@gizora.id"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="login-password" className="text-[12px] font-medium text-[#1C1B18]">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-[12px] font-medium text-[#6E6D68] hover:text-[#1C1B18] cursor-pointer"
                >
                  {showPassword ? "Sembunyikan" : "Tampilkan"}
                </button>
              </div>
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded border border-[#E4E3DD] bg-[#FFFFFF] px-3 py-2 text-[14px] text-[#1C1B18] placeholder:text-[#6E6D68]/65 focus:border-[#16A34A] focus:outline-none"
                placeholder="Masukkan kata sandi"
              />
            </div>

            <div className="pt-1">
              <PrimaryButton
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 text-[14px]"
              >
                {submitting ? "Memeriksa akun..." : "Masuk"}
              </PrimaryButton>
            </div>
          </form>

          <p className="mt-5 text-[12px] text-[#6E6D68] leading-relaxed">
            Pengelolaan dan aktivasi akun dilakukan oleh Admin Pusat.
          </p>
        </div>

        <div className="text-[12px] text-[#6E6D68] lg:text-right">
          Produksi &amp; Distribusi Makan Sekolah
        </div>
      </main>
    </div>
  );
}
