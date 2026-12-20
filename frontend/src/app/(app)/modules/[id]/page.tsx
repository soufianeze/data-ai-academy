"use client";

import { ChevronRight, Clock, Lock } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { AssignmentView } from "@/components/learning/assignment";
import { StatusNode, StatusPill } from "@/components/learning/status";
import { Badge } from "@/components/ui/badge";
import { ErrorState, Skeleton } from "@/components/ui/misc";
import { Progress } from "@/components/ui/progress";
import { moduleIcon } from "@/lib/icons";
import { useModule } from "@/lib/queries";
import { cn, formatDate, formatMinutes, formatScore } from "@/lib/utils";

export default function ModulePage() {
  const { id } = useParams<{ id: string }>();
  const query = useModule(Number(id));
  if (query.isLoading) return <Skeleton className="h-[60vh] w-full" />;
  if (query.error || !query.data) return <ErrorState message="Module introuvable." onRetry={() => query.refetch()} />;
  const m = query.data;
  const Icon = moduleIcon(m.icon);

  return (
    <div className="space-y-10">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground" aria-label="Fil d'Ariane">
        <Link href="/programme" className="hover:text-foreground">
          Programme
        </Link>
        <ChevronRight className="size-3.5" />
        <span className="text-foreground">Module {m.order}</span>
      </nav>

      <header className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-xl text-white" style={{ backgroundColor: m.color }}>
              <Icon className="size-6" />
            </span>
            <p className="text-sm text-muted-foreground">
              Module {m.order}, semaine {m.week} sur 12
            </p>
          </div>
          <h1 className="mt-4 font-wide text-[1.85rem] font-bold leading-tight sm:text-h1">{m.title}</h1>
          <p className="mt-3 max-w-3xl text-[1.05rem] text-muted-foreground">{m.description_md}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {m.skills.map((s) => (
              <Badge key={s} variant="muted">
                {s}
              </Badge>
            ))}
          </div>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Avancement du module</p>
          <p className="mt-1 text-h2 font-semibold">
            {m.chapters_validated} <span className="text-h4 text-muted-foreground">/ {m.chapters_total} chapitres</span>
          </p>
          <Progress value={m.progress_pct} className="mt-3" indicatorClassName={m.status === "completed" ? "bg-success" : undefined} />
          <h2 className="mt-5 text-sm font-semibold">Objectifs du module</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {m.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </div>
      </header>

      <section aria-labelledby="chapitres">
        <h2 id="chapitres" className="mb-4 text-h3 font-semibold">
          Chapitres
        </h2>
        <ol className="relative">
          {m.chapters.map((c, i) => {
            const locked = c.status === "locked";
            const last = i === m.chapters.length - 1;
            return (
              <li key={c.id} className="relative pb-4 pl-12">
                {!last ? (
                  <span aria-hidden className={cn("absolute left-[15px] top-9 h-[calc(100%-28px)] w-0.5", c.status === "validated" ? "bg-success" : "bg-border")} />
                ) : null}
                <span className="absolute left-0 top-4">
                  <StatusNode status={c.status} progress={c.progress_pct} size={32} label={c.status === "validated" || c.status === "locked" ? undefined : c.order} />
                </span>
                <Link
                  href={`/chapitres/${c.id}`}
                  className={cn("block rounded-xl border bg-card p-5 transition-colors hover:border-primary/60", locked && "bg-card/60")}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 max-w-3xl">
                      <p className="text-xs text-muted-foreground">Chapitre {c.order}</p>
                      <h3 className={cn("mt-0.5 text-[1.1rem] font-semibold leading-snug", locked && "text-muted-foreground")}>{c.title}</h3>
                      <p className="mt-1.5 text-sm text-muted-foreground">{c.summary}</p>
                    </div>
                    <StatusPill status={c.status} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="size-3.5" /> {formatMinutes(c.duration_minutes)}
                    </span>
                    {c.status === "validated" ? (
                      <span className="font-medium text-success">
                        Validé le {formatDate(c.validated_at)} avec {formatScore(c.validation_score ?? c.best_score)}
                      </span>
                    ) : null}
                    {c.status === "in_progress" ? (
                      <span>
                        {c.lessons_done}/{c.lessons_total} sections terminées
                        {c.best_score !== null && c.best_score !== undefined ? `, meilleur score ${formatScore(c.best_score)}` : ""}
                      </span>
                    ) : null}
                    {locked ? (
                      <span className="flex items-center gap-1">
                        <Lock className="size-3.5" /> Validez le chapitre précédent pour y accéder
                      </span>
                    ) : null}
                  </div>
                  {c.status === "in_progress" ? <Progress value={c.progress_pct} className="mt-3 h-1.5" indicatorClassName="bg-signal" /> : null}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {m.projects?.length ? (
        <section aria-labelledby="projet-module" className="rounded-xl border bg-card p-6">
          <h2 id="projet-module" className="mb-4 text-sm font-medium text-muted-foreground">
            Projet majeur du module
          </h2>
          {m.projects.map((p) => (
            <AssignmentView key={p.id} assignment={p} canSubmit={m.status !== "locked"} />
          ))}
        </section>
      ) : null}
    </div>
  );
}
