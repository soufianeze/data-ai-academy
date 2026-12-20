"use client";

import { Clock, Layers } from "lucide-react";
import Link from "next/link";

import { moduleToNode } from "@/components/dashboard/pipeline";
import { StatusNode } from "@/components/learning/status";
import { Badge } from "@/components/ui/badge";
import { ErrorState, Skeleton } from "@/components/ui/misc";
import { Progress } from "@/components/ui/progress";
import { moduleIcon, PHASES } from "@/lib/icons";
import { useModules } from "@/lib/queries";
import { cn, MODULE_STATUS_LABELS } from "@/lib/utils";

export default function ProgrammePage() {
  const modules = useModules();
  if (modules.isLoading) return <Skeleton className="h-[60vh] w-full" />;
  if (modules.error || !modules.data) return <ErrorState message="Le programme n'a pas pu être chargé." onRetry={() => modules.refetch()} />;

  return (
    <div className="space-y-10">
      <header className="max-w-3xl">
        <h1 className="font-wide text-h1 font-bold">Programme du bootcamp</h1>
        <p className="mt-2 text-[1.05rem] text-muted-foreground">
          Douze modules, un par semaine, regroupés en quatre étapes. Chaque chapitre se débloque lorsque le précédent est validé.
        </p>
      </header>

      {PHASES.map((phase) => {
        const items = modules.data.filter((m) => phase.modules.includes(m.order));
        return (
          <section key={phase.label} aria-labelledby={`phase-${phase.label}`}>
            <h2 id={`phase-${phase.label}`} className="mb-4 flex items-baseline gap-3 text-h4 font-semibold">
              {phase.label}
              <span className="text-sm font-normal text-muted-foreground">
                Semaines {phase.modules[0]} à {phase.modules[phase.modules.length - 1]}
              </span>
            </h2>
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {items.map((m) => {
                const Icon = moduleIcon(m.icon);
                const locked = m.status === "locked";
                return (
                  <li key={m.id}>
                    <Link
                      href={`/modules/${m.id}`}
                      className={cn(
                        "group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-primary/60",
                        locked && "bg-card/60",
                      )}
                    >
                      <div className="flex items-start gap-4">
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg text-white" style={{ backgroundColor: m.color }}>
                          <Icon className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-muted-foreground">
                            Module {m.order}, semaine {m.week}
                          </p>
                          <h3 className="mt-0.5 text-[1.1rem] font-semibold leading-snug group-hover:text-primary">{m.title}</h3>
                        </div>
                        <StatusNode status={moduleToNode(m.status)} progress={m.progress_pct} size={22} />
                      </div>
                      <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{m.description_md}</p>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {m.skills.slice(0, 5).map((s) => (
                          <Badge key={s} variant="muted">
                            {s}
                          </Badge>
                        ))}
                      </div>
                      <div className="mt-auto pt-5">
                        <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
                          <span className="flex items-center gap-3">
                            <span className="flex items-center gap-1">
                              <Layers className="size-3.5" /> {m.chapters_total} chapitres
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="size-3.5" /> {m.duration_hours} h
                            </span>
                          </span>
                          <span>
                            {MODULE_STATUS_LABELS[m.status]}, {m.chapters_validated}/{m.chapters_total}
                          </span>
                        </div>
                        <Progress value={m.progress_pct} className="h-1.5" indicatorClassName={m.status === "completed" ? "bg-success" : undefined} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
