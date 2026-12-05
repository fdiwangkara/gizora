import React from "react";

interface IconProps {
  className?: string;
}

const base = "w-4 h-4 shrink-0";

export function IconDashboard({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <rect x="2" y="2" width="5" height="5" rx="1" />
      <rect x="9" y="2" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="5" height="5" rx="1" />
      <rect x="9" y="9" width="5" height="5" rx="1" />
    </svg>
  );
}

export function IconDatabase({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <ellipse cx="8" cy="3.5" rx="5.5" ry="2" />
      <path d="M2.5 3.5v4.5c0 1.1 2.46 2 5.5 2s5.5-.9 5.5-2V3.5" />
      <path d="M2.5 8v4.5c0 1.1 2.46 2 5.5 2s5.5-.9 5.5-2V8" />
    </svg>
  );
}

export function IconUsers({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <circle cx="6" cy="5" r="2.25" />
      <path d="M1.75 13.5c.35-2.1 2-3.5 4.25-3.5s3.9 1.4 4.25 3.5" />
      <circle cx="11.5" cy="5.5" r="1.75" />
      <path d="M11.5 9.75c1.5 0 2.65.9 3 2.5" />
    </svg>
  );
}

export function IconCheckSquare({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <rect x="2" y="2" width="12" height="12" rx="2" />
      <path d="M5.25 8.25 7.1 10.1l3.65-4" />
    </svg>
  );
}

export function IconChart({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M2.5 13.5h11" />
      <path d="M4.5 13.5V8.5M8 13.5V4.5M11.5 13.5V6.5" />
    </svg>
  );
}

export function IconAlert({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 5v3.5M8 11.25h.01" />
    </svg>
  );
}

export function IconFile({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M4 2h5.5L13 5.5V14H4V2Z" />
      <path d="M9.5 2v3.5H13" />
      <path d="M6 8.5h4M6 11h4" />
    </svg>
  );
}

export function IconUtensils({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M4.5 2v4.5a2 2 0 0 0 4 0V2M6.5 2v12M11.5 2v12M11.5 2c1.5 1.2 2 3 2 5h-2" />
    </svg>
  );
}

export function IconPackage({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M8 1.75 13.5 4.75v6.5L8 14.25l-5.5-3v-6.5L8 1.75Z" />
      <path d="M2.5 4.75 8 7.75l5.5-3M8 7.75v6.5" />
    </svg>
  );
}

export function IconCart({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M2 3h2l1.4 7h6.8l1.3-5H4.5" />
      <circle cx="6.25" cy="12.75" r="1" />
      <circle cx="11.5" cy="12.75" r="1" />
    </svg>
  );
}

export function IconClipboard({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <rect x="3" y="3" width="10" height="11" rx="1.5" />
      <path d="M6 2h4v2H6V2Z" />
      <path d="M5.5 7.5h5M5.5 10.5h3.5" />
    </svg>
  );
}

export function IconShield({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M8 2 13 4v4c0 3.2-2.1 5.2-5 6-2.9-.8-5-2.8-5-6V4l5-2Z" />
      <path d="M5.75 8.25 7.25 9.75l3-3.25" />
    </svg>
  );
}

export function IconTruck({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <rect x="1.5" y="4" width="8.5" height="7" rx="1" />
      <path d="M10 6h2.75l1.75 2.25V11H10V6Z" />
      <circle cx="4.5" cy="12.25" r="1.25" />
      <circle cx="12" cy="12.25" r="1.25" />
    </svg>
  );
}

export function IconHistory({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M2.5 8a5.5 5.5 0 1 0 1.4-3.7L2.5 5.5" />
      <path d="M2.5 2.75V5.5h2.75" />
      <path d="M8 5.25V8l2 1.25" />
    </svg>
  );
}

export function IconReset({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M13.5 8a5.5 5.5 0 1 1-1.45-3.75" />
      <path d="M13.5 2.5v3h-3" />
    </svg>
  );
}

export function IconPlus({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M8 3.5v9M3.5 8h9" />
    </svg>
  );
}

export function IconClose({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

export function IconDownload({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M8 2.5v8M5 7.5l3 3 3-3M3 13.5h10" />
    </svg>
  );
}

export function IconChevronDown({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M4.25 6.25 8 10l3.75-3.75" />
    </svg>
  );
}

export function IconMenu({ className = base }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
    </svg>
  );
}
