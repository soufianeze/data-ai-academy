"use client";

import { Award, CircleCheck, CircleX, Download, FolderKanban, GraduationCap, Lock, Play } from "lucide-react";
import Link from "next/link";

import { ActivityChart, ScoreTrendChart, StatTile } from "@/components/dashboard/charts";
import { ModulePipeline } from "@/components/dashboard/pipeline";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/misc";
import { Progress } from "@/components/ui/progress";
import { Tooltip } from "@/components/ui/tooltip";
import { badgeIcon } from "@/lib/icons";
import { useDashboard } from "@/lib/queries";
import { cn, firstName, formatDate, formatDuration, formatScore } from "@/lib/utils";

export default function DashboardPage() {
  const dashboard = useDashboard();
  if (dashboard.isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-48 w-full" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }
  if (dashboard.error || !dashboard.data) return <ErrorState message="Le tableau de bord n'a pas pu être chargé." onRetry={() => dashboard.refetch()} />;
  const d = dashboard.data;
  const next = d.next_chapter;
  const currentModule = d.module_progress.find((m) => m.order === next?.module_order);
  const earned = d.badges.filter((b) => b.earned).length;
  const threshold = d.recent_attempts[0]?.threshold ?? 80;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-wide text-h1 font-bold">Bonjour {firstName(d.user.full_name)}</h1>
          <p className="mt-1 text-muted-foreground">
            {currentModule ? `Semaine ${currentModule.order} sur 12 : ${currentModule.title}.` : "Votre parcours de 12 semaines."}
          </p>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {next ? (
          <div className="relative overflow-hidden rounded-xl border bg-sidebar p-6 text-white">
            <div className="blueprint pointer-events-none absolute inset-0 opacity-60" aria-hidden />
            <div className="relative">
              <p className="text-sm text-sidebar-muted">
                Prochain chapitre, module {next.module_order} : {next.module_title}
              </p>
              <h2 className="mt-2 max-w-2xl font-wide text-h2 font-bold">{next.title}</h2>
              <p className="mt-2 max-w-2xl text-sm text-sidebar-foreground">{next.summary}</p>
              {next.status !== "coming_soon" && next.status !== "locked" ? (
                <div className="mt-5 max-w-md">
                  <div className="mb-1.5 flex justify-between text-xs text-sidebar-muted">
                    <span>
                      {next.lessons_done} section{next.lessons_done > 1 ? "s" : ""} sur {next.lessons_total}
                    </span>
                    <span>{next.progress_pct} %</span>
                  </div>
                  <Progress value={next.progress_pct} className="bg-sidebar-accent" indicatorClassName="bg-[#ff8a3d]" />
                </div>
              ) : (
                <p className="mt-4 inline-flex rounded-md bg-sidebar-accent px-3 py-1.5 text-sm">
                  Débloqué : le contenu de ce chapitre est en cours de publication.
                </p>
              )}
              <Button asChild size="lg" className="mt-6 bg-white text-[#0d1b3e] hover:bg-white/90">
                <Link href={`/chapitres/${next.id}`}>
                  <Play /> {next.status === "coming_soon" ? "Voir le chapitre" : next.lessons_done ? "Continuer le chapitre" : "Commencer le chapitre"}
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <EmptyState icon={<GraduationCap />} title="Parcours terminé">
            Tous les chapitres sont validés. Téléchargez votre certificat ci-contre.
          </EmptyState>
        )}

        <div className="rounded-xl border bg-card p-6">
          <p className="text-sm text-muted-foreground">Progression globale</p>
          <p className="mt-1 text-[3.25rem] font-semibold leading-none">
            {d.global_progress_pct.toLocaleString("fr-FR")}
            <span className="ml-1 text-h3 text-muted-foreground">%</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {d.chapters_validated} chapitre{d.chapters_validated > 1 ? "s" : ""} validé{d.chapters_validated > 1 ? "s" : ""} sur {d.chapters_total}
          </p>
          <ModulePipeline modules={d.module_progress} className="mt-6" />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Indicateurs">
        <StatTile label="Modules terminés" value={`${d.modules_completed} / ${d.modules_total}`} />
        <StatTile label="Chapitres validés" value={`${d.chapters_validated} / ${d.chapters_total}`} />
        <StatTile label="Temps de formation" value={formatDuration(d.total_time_seconds)} caption="Temps actif dans les chapitres" />
        <StatTile label="Série en cours" value={`${d.streak_days} jour${d.streak_days > 1 ? "s" : ""}`} caption="Jours d'apprentissage consécutifs" />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Temps de formation</h2>
          <p className="mb-4 text-sm text-muted-foreground">Minutes par jour, sur les 14 derniers jours</p>
          <ActivityChart data={d.activity} />
        </div>
        <div className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Scores aux évaluations finales</h2>
          <p className="mb-4 text-sm text-muted-foreground">Chaque point est une tentative</p>
          {d.score_trend.length ? (
            <ScoreTrendChart data={d.score_trend} threshold={threshold} />
          ) : (
            <EmptyState title="Aucune évaluation passée">Vos scores apparaîtront ici après votre première évaluation finale.</EmptyState>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">Progression par module</h2>
          <ul className="space-y-3">
            {d.module_progress.map((m) => {
              const pct = m.total ? Math.round((100 * m.validated) / m.total) : 0;
              return (
                <li key={m.id}>
                  <Link href={`/modules/${m.id}`} className="group grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                    <span className="text-xs font-medium text-muted-foreground tabular">{String(m.order).padStart(2, "0")}</span>
                    <span className="truncate text-sm group-hover:text-primary">{m.title}</span>
                    <span className="text-xs text-muted-foreground tabular">
                      {m.validated}/{m.total}
                    </span>
                    <span />
                    <Progress value={pct} className="h-1.5" indicatorClassName={m.status === "completed" ? "bg-success" : undefined} />
                    <span />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">Derniers résultats</h2>
          {d.recent_attempts.length ? (
            <ul className="divide-y">
              {d.recent_attempts.map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-3">
                  {a.passed ? <CircleCheck className="size-5 shrink-0 text-success" /> : <CircleX className="size-5 shrink-0 text-destructive" />}
                  <div className="min-w-0 flex-1">
                    <Link href={`/chapitres/${a.chapter_id}`} className="block truncate text-sm font-medium hover:text-primary">
                      {a.chapter_title}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {a.kind === "final" ? "Évaluation finale" : "Quiz formatif"}, {formatDate(a.submitted_at, true)}
                    </p>
                  </div>
                  <span className={cn("text-sm font-semibold tabular", a.passed ? "text-success" : "text-foreground")}>{formatScore(a.score)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Aucun quiz pour l'instant">Terminez les sections d'un chapitre puis passez son évaluation.</EmptyState>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-semibold">Badges</h2>
            <span className="text-sm text-muted-foreground">
              {earned} sur {d.badges.length}
            </span>
          </div>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
            {d.badges.map((b) => {
              const Icon = badgeIcon(b.icon);
              return (
                <li key={b.code}>
                  <Tooltip content={<span>{b.description}{b.awarded_at ? `, obtenu le ${formatDate(b.awarded_at)}` : ""}</span>}>
                    <div className={cn("flex flex-col items-center gap-1.5 rounded-lg p-2 text-center", !b.earned && "opacity-45")} tabIndex={0}>
                      <span
                        className={cn(
                          "flex size-11 items-center justify-center rounded-full border-2",
                          b.earned ? "border-primary bg-secondary text-primary" : "border-dashed border-border text-muted-foreground",
                        )}
                      >
                        {b.earned ? <Icon className="size-5" /> : <Lock className="size-4" />}
                      </span>
                      <span className="text-[0.7rem] leading-tight">{b.title}</span>
                    </div>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div className="rounded-xl border bg-card p-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <FolderKanban className="size-4 text-muted-foreground" /> Projets réalisés
            </h2>
            <p className="mt-2 text-sm">
              <span className="text-h4 font-semibold">{d.projects.submitted}</span> rendu{d.projects.submitted > 1 ? "s" : ""},{" "}
              <span className="font-medium text-success">{d.projects.validated} validé{d.projects.validated > 1 ? "s" : ""}</span>
            </p>
            {d.projects.items.slice(0, 3).map((p) => (
              <p key={p.id} className="mt-2 truncate text-sm text-muted-foreground">
                {p.assignment_title}
              </p>
            ))}
            <Button asChild variant="link" className="mt-1 h-auto px-0">
              <Link href="/projets">Voir tous les projets</Link>
            </Button>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <Award className="size-4 text-muted-foreground" /> Certificat de fin de formation
            </h2>
            {d.certificate.eligible ? (
              <>
                <p className="mt-2 text-sm">Félicitations : tous les chapitres sont validés.</p>
                <Button asChild className="mt-3">
                  <a href="/api/certificates/me/pdf">
                    <Download /> Télécharger le certificat
                  </a>
                </Button>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  Disponible après la validation des {d.certificate.remaining_chapters} chapitre{d.certificate.remaining_chapters > 1 ? "s" : ""} restant
                  {d.certificate.remaining_chapters > 1 ? "s" : ""}.
                </p>
                <Progress value={d.global_progress_pct} className="mt-3 h-1.5" />
              </>
            )}
          </div>
        </div>
      </section>

    </div>
  );
}
