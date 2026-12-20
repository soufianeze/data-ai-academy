import Link from "next/link";

import { cn } from "@/lib/utils";

/** Marque : un rail de progression (trois étapes, la dernière en cours). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="8" fill="#2952E3" />
      <path d="M9 23 L16 16 L23 9" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <circle cx="9" cy="23" r="3.2" fill="#fff" />
      <circle cx="16" cy="16" r="3.2" fill="#fff" />
      <circle cx="23" cy="9" r="3.6" fill="#FF8A3D" stroke="#2952E3" strokeWidth="1.4" />
    </svg>
  );
}

export function Brand({ href = "/", inverted = false, className }: { href?: string; inverted?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)} aria-label="DATA & AI ENGINEERING ACADEMY, accueil">
      <BrandMark />
      <span className="flex flex-col leading-none">
        <span className={cn("font-wide text-[0.95rem] font-bold tracking-tight", inverted ? "text-white" : "text-foreground")}>
          DATA &amp; AI
        </span>
        <span className={cn("mt-1 text-[0.7rem] font-medium", inverted ? "text-sidebar-muted" : "text-muted-foreground")}>
          Engineering Academy
        </span>
      </span>
    </Link>
  );
}
