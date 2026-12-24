"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { IconChevronDown } from "./icons";

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

export function Select({
  id,
  name,
  value,
  onChange,
  options,
  placeholder = "Pilih...",
  searchable,
  disabled = false,
  className = "",
  triggerClassName = "",
  ariaLabel,
}: {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  }>({ top: 0, left: 0, width: 220, openUp: false });

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value);
  const showSearch = searchable ?? options.length >= 6;
  const filtered = query.trim()
    ? options.filter(
        (o) =>
          o.label.toLowerCase().includes(query.toLowerCase()) ||
          (o.hint && o.hint.toLowerCase().includes(query.toLowerCase()))
      )
    : options;

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 230 && rect.top > 230;
    setMenuPos({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 180),
      openUp,
    });
  };

  const openMenu = () => {
    if (disabled) return;
    updatePosition();
    setQuery("");
    const currentIdx = Math.max(
      0,
      options.findIndex((o) => o.value === value && !o.disabled)
    );
    setHighlightIdx(currentIdx);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    if (showSearch) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleScrollOrResize = () => updatePosition();

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open, showSearch]);

  const moveHighlight = (delta: number) => {
    if (filtered.length === 0) return;
    let next = highlightIdx;
    for (let i = 0; i < filtered.length; i += 1) {
      next = (next + delta + filtered.length) % filtered.length;
      if (!filtered[next].disabled) {
        setHighlightIdx(next);
        return;
      }
    }
  };

  const commitOption = (opt: SelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
      return;
    }
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveHighlight(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveHighlight(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[highlightIdx];
      if (target && !target.disabled) {
        commitOption(target);
      }
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`} onKeyDown={handleKeyDown}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className={`w-full flex items-center justify-between gap-2 rounded border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 py-1.5 text-left text-[13px] text-[#37352F] hover:bg-[#F6F6F4] focus:border-[#16A34A] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer ${triggerClassName}`}
      >
        <span className={`truncate ${selected ? "text-[#37352F]" : "text-[#787774]"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <IconChevronDown
          className={`w-3.5 h-3.5 text-[#787774] shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open ? (
        <div
          style={{
            position: "fixed",
            top: menuPos.openUp ? undefined : menuPos.top,
            bottom: menuPos.openUp ? window.innerHeight - menuPos.top : undefined,
            left: menuPos.left,
            width: menuPos.width,
          }}
          className="z-50 rounded-md border border-[#E6E5E0] bg-[#FFFFFF] py-1"
        >
          {showSearch ? (
            <div className="px-2 pb-1.5 pt-1 border-b border-[#E6E5E0]">
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightIdx(0);
                }}
                placeholder="Cari pilihan..."
                aria-label="Cari pilihan"
                className="w-full rounded border border-[#E6E5E0] bg-[#FBFBFA] px-2 py-1 text-[12px] text-[#37352F] placeholder:text-[#787774] focus:border-[#16A34A] focus:outline-none"
              />
            </div>
          ) : null}

          <ul
            id={listboxId}
            role="listbox"
            className="max-h-56 overflow-y-auto py-0.5"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-[12px] text-[#787774]">
                Tidak ada pilihan yang cocok.
              </li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightIdx;
                return (
                  <li
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={opt.disabled}
                    onMouseEnter={() => !opt.disabled && setHighlightIdx(idx)}
                    onClick={() => commitOption(opt)}
                    className={`px-3 py-1.5 text-[13px] flex items-center justify-between gap-2 ${
                      opt.disabled
                        ? "text-[#787774]/60 cursor-not-allowed bg-[#FBFBFA]"
                        : isSelected
                          ? "bg-[#F0FDF4] text-[#15803D] font-medium cursor-pointer"
                          : isHighlighted
                            ? "bg-[#F6F6F4] text-[#37352F] cursor-pointer"
                            : "text-[#37352F] hover:bg-[#F6F6F4] cursor-pointer"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {opt.hint ? (
                      <span className="text-[11px] text-[#787774] shrink-0">
                        {opt.hint}
                      </span>
                    ) : null}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

