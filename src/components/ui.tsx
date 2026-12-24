"use client";

import React, { useEffect, useId, useRef } from "react";
import { IconClose } from "./icons";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 mb-6 border-b border-[#E4E3DD]">
      <div className="min-w-0">
        {eyebrow ? (
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#6E6D68] mb-1">
            {eyebrow}
          </div>
        ) : null}
        <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.02em] text-[#1C1B18]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-[13px] text-[#6E6D68] leading-relaxed max-w-2xl">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
    </div>
  );
}

export interface MetricItem {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "accent" | "warn" | "critical";
  progress?: number;
}

export function MetricStrip({ items }: { items: MetricItem[] }) {
  return (
    <div className="mb-6 rounded-md border border-[#E4E3DD] bg-[#FFFFFF] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E3DD]">
      {items.map((item) => {
        const valueColor =
          item.tone === "accent"
            ? "text-[#15803D]"
            : item.tone === "warn"
              ? "text-[#B45309]"
              : item.tone === "critical"
                ? "text-[#B91C1C]"
                : "text-[#1C1B18]";
        const barColor =
          item.tone === "critical"
            ? "bg-[#B91C1C]"
            : item.tone === "warn"
              ? "bg-[#D97706]"
              : "bg-[#16A34A]";

        return (
          <div key={item.label} className="px-4 py-3.5 flex flex-col justify-between">
            <div className="text-[12px] font-medium text-[#6E6D68]">{item.label}</div>
            <div className={`mt-1.5 text-[22px] leading-none font-semibold tabular-nums tracking-[-0.02em] ${valueColor}`}>
              {item.value}
            </div>
            {typeof item.progress === "number" ? (
              <div className="mt-2.5 h-1.5 w-full rounded-sm bg-[#ECECE7] overflow-hidden">
                <div
                  className={`h-full ${barColor}`}
                  style={{ width: `${Math.max(0, Math.min(100, item.progress))}%` }}
                />
              </div>
            ) : null}
            {item.hint ? (
              <div className="mt-2 text-[11px] text-[#6E6D68] truncate">{item.hint}</div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export interface PipelineStep {
  id: string;
  step: string;
  label: string;
  count: number;
  detail: string;
  statusTone?: "default" | "accent" | "warn";
  onClick?: () => void;
}

export function WorkflowPipeline({ steps }: { steps: PipelineStep[] }) {
  return (
    <div className="mb-6 rounded-md border border-[#E4E3DD] bg-[#FFFFFF] overflow-hidden">
      <div className="px-4 py-2 border-b border-[#E4E3DD] bg-[#FBFBFA] flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#6E6D68]">
          Alur Operasional Harian
        </span>
        <span className="text-[11px] text-[#6E6D68]">Klik tahap untuk membuka modul</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E3DD]">
        {steps.map((s) => {
          const dotColor =
            s.statusTone === "warn"
              ? "bg-[#D97706]"
              : s.statusTone === "accent"
                ? "bg-[#16A34A]"
                : "bg-[#A8A69E]";
          return (
            <button
              key={s.id}
              type="button"
              onClick={s.onClick}
              className="text-left px-4 py-3 hover:bg-[#FBFBFA] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#6E6D68] tabular-nums">
                  {s.step}
                </span>
                <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
              </div>
              <div className="mt-1 text-[13px] font-semibold text-[#1C1B18] group-hover:text-[#15803D] transition-colors">
                {s.label}
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-[18px] font-semibold tabular-nums text-[#1C1B18]">
                  {s.count}
                </span>
                <span className="text-[11px] text-[#6E6D68] truncate">{s.detail}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ProgressMeter({
  value,
  max,
  tone = "accent",
}: {
  value: number;
  max: number;
  tone?: "accent" | "warn" | "critical";
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  const bar =
    tone === "critical"
      ? "bg-[#B91C1C]"
      : tone === "warn"
        ? "bg-[#D97706]"
        : "bg-[#16A34A]";
  return (
    <div className="h-1.5 w-full rounded-sm bg-[#ECECE7] overflow-hidden">
      <div className={`h-full ${bar}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  actions,
  children,
  noPadding = false,
  className = "",
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  noPadding?: boolean;
  className?: string;
}) {
  return (
    <section className={`rounded-md border border-[#E4E3DD] bg-[#FFFFFF] ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#E4E3DD] bg-[#FBFBFA] rounded-t-md">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold text-[#1C1B18]">{title}</h2>
          {subtitle ? <p className="text-[12px] text-[#6E6D68] mt-0.5">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex items-center gap-2 shrink-0">{actions}</div> : null}
      </div>
      <div className={noPadding ? "" : "p-4"}>{children}</div>
    </section>
  );
}

const SUCCESS_STATUSES = new Set(["Aktif", "Dipesan", "Selesai", "Lolos", "Diterima"]);
const WARN_STATUSES = new Set([
  "Menunggu Persetujuan",
  "Sebagian Diterima",
  "Diproses",
  "Menunggu",
  "Lolos Sebagian",
  "Dikirim",
]);
const CRITICAL_STATUSES = new Set(["Ditolak", "Kritis", "Eskalasi"]);
const MUTED_STATUSES = new Set(["Nonaktif", "Arsip", "Dibatalkan", "Dijadwalkan"]);

export function StatusBadge({ status }: { status: string }) {
  if (SUCCESS_STATUSES.has(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium bg-[#ECFDF3] text-[#15803D] border border-[#BBF7D0] whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
        {status}
      </span>
    );
  }
  if (CRITICAL_STATUSES.has(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
        {status}
      </span>
    );
  }
  if (WARN_STATUSES.has(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" aria-hidden="true" />
        {status}
      </span>
    );
  }
  if (MUTED_STATUSES.has(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium bg-[#F2F2EE] text-[#6E6D68] border border-[#E4E3DD] whitespace-nowrap">
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium bg-[#F2F2EE] text-[#1C1B18] border border-[#E4E3DD] whitespace-nowrap">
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
          ? "border-[#FECACA] border-l-[3px] border-l-[#DC2626] bg-[#FEF2F2] text-[#991B1B]"
          : "border-[#BBF7D0] border-l-[3px] border-l-[#16A34A] bg-[#ECFDF3] text-[#14532D]"
      }`}
    >
      <span>{message}</span>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemberitahuan"
          className="text-current/70 hover:text-current p-0.5 rounded cursor-pointer"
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
      ? "border-[#BBF7D0] bg-[#ECFDF3] text-[#15803D]"
      : tone === "warn"
        ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
        : "border-[#E4E3DD] bg-[#F7F7F5] text-[#6E6D68]";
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
      className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium bg-[#FFFFFF] text-[#1C1B18] border border-[#E4E3DD] hover:bg-[#F2F2EE] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export const inputClass =
  "w-full rounded border border-[#E4E3DD] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] text-[#1C1B18] placeholder:text-[#6E6D68]/70 focus:border-[#16A34A] focus:outline-none";

export const labelClass = "block text-[12px] font-medium text-[#1C1B18] mb-1";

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
      className={`w-[calc(100%-2rem)] ${maxWidth} rounded-md border border-[#E4E3DD] bg-[#FFFFFF] p-0 text-[#1C1B18]`}
    >
      {open ? (
        <div className="flex flex-col max-h-[85vh]">
          <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E4E3DD] bg-[#FBFBFA]">
            <div>
              <h1 id={titleId} className="text-[16px] font-semibold text-[#1C1B18]">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-0.5 text-[12px] text-[#6E6D68]">{subtitle}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
              className="rounded p-1 text-[#6E6D68] hover:bg-[#ECECE7] hover:text-[#1C1B18] cursor-pointer"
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
  embedded = false,
}: {
  caption: string;
  headers: string[];
  children: React.ReactNode;
  emptyText?: string;
  isEmpty?: boolean;
  embedded?: boolean;
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption}
      className={`table-wrapper bg-[#FFFFFF] ${
        embedded ? "" : "rounded-md border border-[#E4E3DD]"
      }`}
    >
      <table className="text-[13px] text-left">
        <caption className="visually-hidden">{caption}</caption>
        <thead className="bg-[#F7F7F5] border-b border-[#E4E3DD]">
          <tr>
            {headers.map((h) => (
              <th
                key={h}
                scope="col"
                className="px-3.5 py-2.5 text-[11px] font-medium uppercase tracking-[0.04em] text-[#6E6D68] whitespace-nowrap border-b border-[#E4E3DD]"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E4E3DD]">
          {isEmpty ? (
            <tr>
              <td
                colSpan={headers.length}
                className="px-3.5 py-8 text-center text-[13px] text-[#6E6D68]"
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
