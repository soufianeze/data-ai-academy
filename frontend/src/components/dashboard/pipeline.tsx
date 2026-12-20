import Link from "next/link";

import { StatusNode } from "@/components/learning/status";
import type { ChapterStatus, ModuleStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export function moduleToNode(status: ModuleStatus): ChapterStatus {
  return status === "completed" ? "validated" : status === "in_progress" ? "in_progress" : status === "available" ? "available" : "locked";
}

/** Rail horizontal des 12 modules : la signature visuelle du parcours. */
export function ModulePipeline({
  modules,
  className,
  linkable = true,
}: {
  modules: { id: number; order: number; title: string; status: ModuleStatus; validated: number; total: number }[];
  className?: string;
  linkable?: boolean;
}) {
  return (
    <ol className={cn("grid grid-cols-12 items-start", className)} aria-label="Avancement des 12 modules">
      {modules.map((m, i) => {
        const pct = m.total ? (100 * m.validated) / m.total : 0;
        const node = (
          <span className="flex flex-col items-center gap-1.5">
            <StatusNode status={moduleToNode(m.status)} label={m.status === "completed" ? undefined : m.order} progress={pct} size={24} className="bg-card" />
            <span className="hidden text-[0.65rem] text-muted-foreground sm:block">S{m.order}</span>
          </span>
        );
        return (
          <li key={m.id} className="relative flex justify-center" title={`Module ${m.order} : ${m.title} (${m.validated}/${m.total} chapitres)`}>
            {i < modules.length - 1 ? (
              <span aria-hidden className={cn("absolute left-1/2 top-3 h-0.5 w-full", m.status === "completed" ? "bg-success" : "bg-border")} />
            ) : null}
            <span className="relative">
              {linkable ? (
                <Link href={`/modules/${m.id}`} aria-label={`Module ${m.order} : ${m.title}`}>
                  {node}
                </Link>
              ) : (
                node
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
