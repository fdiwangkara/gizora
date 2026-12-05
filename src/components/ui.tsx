"use client";

import React, { useEffect, useId, useRef } from "react";
import { IconClose } from "./icons";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-[#E6E5E0] pb-4 mb-6">
      <div>
        <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.01em] text-[#37352F]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-[13px] text-[#787774] leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  highlight = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-md border p-4 bg-[#FFFFFF] ${
        highlight ? "border-[#16A34A]/45 bg-[#F0FDF4]" : "border-[#E6E5E0]"
      }`}
    >
      <div className="text-[12px] font-medium text-[#787774]">{label}</div>
      <div className="mt-1.5 text-[24px] leading-none font-semibold tabular-nums text-[#37352F]">
        {value}
      </div>
      {hint ? <div className="mt-2 text-[12px] text-[#787774]">{hint}</div> : null}
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  actions,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-md border border-[#E6E5E0] bg-[#FFFFFF] ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#E6E5E0] bg-[#FBFBFA] rounded-t-md">
        <div>
          <h2 className="text-[14px] font-semibold text-[#37352F]">{title}</h2>
          {subtitle ? <p className="text-[12px] text-[#787774] mt-0.5">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

const ACCENT_STATUSES = new Set([
  "Aktif",
  "Dipesan",
  "Selesai",
  "Lolos",
  "Diterima",
]);

const MUTED_STATUSES = new Set([
  "Nonaktif",
  "Arsip",
  "Dibatalkan",
]);

const CRITICAL_STATUSES = new Set([
  "Ditolak",
  "Kritis",
  "Eskalasi",
]);

export function StatusBadge({ status }: { status: string }) {
  if (ACCENT_STATUSES.has(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[12px] font-medium bg-[#F0FDF4] text-[#15803D] border border-[#16A34A]/25 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
        {status}
      </span>
    );
  }
  if (CRITICAL_STATUSES.has(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[12px] font-medium bg-[#EFEFED] text-[#37352F] border border-[#37352F]/35 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-[#37352F]" aria-hidden="true" />
        {status}
      </span>
    );
  }
  if (MUTED_STATUSES.has(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[12px] font-medium bg-[#F6F6F4] text-[#787774] border border-[#E6E5E0] whitespace-nowrap">
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[12px] font-medium bg-[#F6F6F4] text-[#37352F] border border-[#E6E5E0] whitespace-nowrap">
      <span className="w-1.5 h-1.5 rounded-full bg-[#787774]" aria-hidden="true" />
      {status}
    </span>
  );
}

export function AlertBanner({
  type = "error",
  message,
  onClose,
}: {
  type?: "error" | "info";
  message: string;
  onClose?: () => void;
}) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`mb-4 flex items-start justify-between gap-3 rounded-md border px-3.5 py-2.5 text-[13px] ${
        type === "error"
          ? "border-[#37352F]/30 border-l-[3px] border-l-[#37352F] bg-[#EFEFED] text-[#37352F]"
          : "border-[#16A34A]/30 border-l-[3px] border-l-[#16A34A] bg-[#F0FDF4] text-[#37352F]"
      }`}
    >
      <span>{message}</span>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemberitahuan"
          className="text-[#787774] hover:text-[#37352F] p-0.5 rounded"
        >
          <IconClose className="w-3.5 h-3.5" />
        </button>
      ) : null}
    </div>
  );
}

export function InlineHint({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "accent" | "warn";
}) {
  const styles =
    tone === "accent"
      ? "border-[#16A34A]/25 bg-[#F0FDF4] text-[#15803D]"
      : tone === "warn"
        ? "border-[#37352F]/30 bg-[#EFEFED] text-[#37352F]"
        : "border-[#E6E5E0] bg-[#F6F6F4] text-[#787774]";
  return (
    <div className={`rounded border px-3 py-2 text-[12px] leading-relaxed ${styles}`}>
      {children}
    </div>
  );
}

export function PrimaryButton({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium bg-[#16A34A] text-[#FFFFFF] hover:bg-[#15803D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium bg-[#FFFFFF] text-[#37352F] border border-[#E6E5E0] hover:bg-[#EFEFED] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export const inputClass =
  "w-full rounded border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] text-[#37352F] placeholder:text-[#787774]/70 focus:border-[#16A34A] focus:outline-none";

export const labelClass = "block text-[12px] font-medium text-[#37352F] mb-1";

export function NotionModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.returnValue = "";
      dialog.close();
    }
  }, [open]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = "";
        }
        onClose();
      }}
      onPointerDown={(e) => {
        if (dialogRef.current) {
          pressedOutsideRef.current = isOutside(e, dialogRef.current);
        }
      }}
      onPointerUp={(e) => {
        if (
          pressedOutsideRef.current &&
          dialogRef.current &&
          isOutside(e, dialogRef.current)
        ) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className={`w-[calc(100%-2rem)] ${maxWidth} rounded-md border border-[#E6E5E0] bg-[#FFFFFF] p-0 text-[#37352F]`}
    >
      {open ? (
        <div className="flex flex-col max-h-[85vh]">
          <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E6E5E0] bg-[#FBFBFA]">
            <div>
              <h1 id={titleId} className="text-[16px] font-semibold text-[#37352F]">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-0.5 text-[12px] text-[#787774]">{subtitle}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
              className="rounded p-1 text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F] cursor-pointer"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      ) : null}
    </dialog>
  );
}

export function DataTable({
  caption,
  headers,
  children,
  emptyText = "Belum ada data.",
  isEmpty = false,
}: {
  caption: string;
  headers: string[];
  children: React.ReactNode;
  emptyText?: string;
  isEmpty?: boolean;
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption}
      className="table-wrapper rounded-md border border-[#E6E5E0] bg-[#FFFFFF]"
    >
      <table className="text-[13px] text-left">
        <caption className="visually-hidden">{caption}</caption>
        <thead className="bg-[#F6F6F4] border-b border-[#E6E5E0]">
          <tr>
            {headers.map((h) => (
              <th
                key={h}
                scope="col"
                className="px-3.5 py-2.5 text-[12px] font-medium text-[#787774] whitespace-nowrap border-b border-[#E6E5E0]"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E6E5E0]">
          {isEmpty ? (
            <tr>
              <td
                colSpan={headers.length}
                className="px-3.5 py-8 text-center text-[13px] text-[#787774]"
              >
                {emptyText}
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}
