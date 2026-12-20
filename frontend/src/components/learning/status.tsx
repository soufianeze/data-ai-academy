import { Check, Lock } from "lucide-react";

import type { ChapterStatus } from "@/lib/types";
import { cn, STATUS_LABELS } from "@/lib/utils";

/** Nœud du rail : un même code visuel pour chaque statut, partout dans l'application. */
export function StatusNode({
  status,
  progress = 0,
  size = 20,
  label,
  className,
  tone = "light",
}: {
  status: ChapterStatus;
  progress?: number;
  size?: number;
  label?: string | number;
  className?: string;
  tone?: "light" | "dark";
}) {
  const stroke = 2;
  const r = size / 2 - stroke;
  const circumference = 2 * Math.PI * r;
  const muted = tone === "dark" ? "var(--sidebar-rail)" : "var(--border)";
  const title = STATUS_LABELS[status];

  if (status === "validated") {
    return (
      <span
        title={title}
        className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-success text-white", className)}
        style={{ width: size, height: size }}
      >
        <Check strokeWidth={3} style={{ width: size * 0.55, height: size * 0.55 }} className="dark:text-[#06210f]" />
      </span>
    );
  }
  if (status === "locked") {
    return (
      <span
        title={title}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full border",
          tone === "dark" ? "border-sidebar-rail text-sidebar-muted" : "border-border bg-muted text-muted-foreground",
          className,
        )}
        style={{ width: size, height: size }}
      >
        <Lock style={{ width: size * 0.5, height: size * 0.5 }} />
      </span>
    );
  }
  const dashed = status === "coming_soon";
  const active = status === "in_progress";
  return (
    <span title={title} className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={muted} strokeWidth={stroke} strokeDasharray={dashed ? "3 3" : undefined} />
        {!dashed ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={active ? "var(--signal)" : "var(--primary)"}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={active ? circumference * (1 - Math.max(progress, 8) / 100) : 0}
          />
        ) : null}
      </svg>
      {label !== undefined ? (
        <span className="absolute text-[0.65rem] font-semibold tabular">{label}</span>
      ) : active ? (
        <span className="absolute size-1.5 rounded-full bg-signal" />
      ) : null}
    </span>
  );
}

export function StatusPill({ status }: { status: ChapterStatus }) {
  const styles: Record<ChapterStatus, string> = {
    locked: "bg-muted text-muted-foreground",
    coming_soon: "bg-muted text-muted-foreground",
    available: "bg-secondary text-secondary-foreground",
    in_progress: "bg-signal-soft text-signal",
    validated: "bg-success-soft text-success",
  };
  const short: Record<ChapterStatus, string> = {
    locked: "Verrouillé",
    coming_soon: "En préparation",
    available: "Disponible",
    in_progress: "En cours",
    validated: "Validé",
  };
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", styles[status])}>
      {status === "locked" ? <Lock className="size-3" /> : status === "validated" ? <Check className="size-3" /> : null}
      {short[status]}
    </span>
  );
}
