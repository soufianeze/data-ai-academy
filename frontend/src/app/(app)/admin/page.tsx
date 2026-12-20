"use client";

import { FileDown } from "lucide-react";
import Link from "next/link";

import { AdminGuard, PageHeader } from "@/components/admin/admin-ui";
import { ActivityChart, DistributionChart, StatTile } from "@/components/dashboard/charts";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton, Table, Td, Th } from "@/components/ui/misc";
import { useAdminStats } from "@/lib/queries";
import { formatScore } from "@/lib/utils";

export default function AdminOverviewPage() {
  return (
    <AdminGuard>
      <Overview />
    </AdminGuard>
  );
}

function Overview() {
  const stats = useAdminStats();
  return (
    <div>
      <PageHeader
        title="Vue d'ensemble"
        description="Suivi de la promotion : engagement, réussite aux évaluations et chapitres qui posent problème."
        actions={
          <>
            <Button asChild variant="outline">
              <a href="/api/admin/export/progress.csv">
                <FileDown /> Exporter la progression
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href="/api/admin/export/attempts.csv">
                <FileDown /> Exporter les résultats
              </a>
            </Button>
          </>
        }
      />
      {stats.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : stats.error || !stats.data ? (
        <ErrorState message="Les statistiques n'ont pas pu être chargées." onRetry={() => stats.refetch()} />
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatTile label="Apprenants" value={String(stats.data.learners)} />
            <StatTile label="Actifs sur 7 jours" value={String(stats.data.active_7d)} />
            <StatTile label="Progression moyenne" value={`${stats.data.avg_progress_pct.toLocaleString("fr-FR")} %`} />
            <StatTile
              label="Réussite aux évaluations"
              value={stats.data.pass_rate === null ? "Aucune" : formatScore(stats.data.pass_rate)}
              caption={`${stats.data.final_attempts} tentatives`}
            />
            <StatTile label="Heures de formation" value={`${stats.data.total_hours.toLocaleString("fr-FR")} h`} caption="Cumul de la promotion" />
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border bg-card p-5">
              <h2 className="font-semibold">Activité de la promotion</h2>
              <p className="mb-4 text-sm text-muted-foreground">Minutes de formation cumulées par jour</p>
              <ActivityChart data={stats.data.activity} />
            </div>
            <div className="rounded-xl border bg-card p-5">
              <h2 className="font-semibold">Répartition des scores</h2>
              <p className="mb-4 text-sm text-muted-foreground">Toutes les tentatives d'évaluation finale</p>
              <DistributionChart data={stats.data.score_distribution} />
            </div>
          </section>

          <section className="rounded-xl border bg-card p-5">
            <h2 className="mb-4 font-semibold">Réussite par chapitre publié</h2>
            {stats.data.chapters.length ? (
              <Table>
                <thead>
                  <tr>
                    <Th>Chapitre</Th>
                    <Th className="text-right">Validations</Th>
                    <Th className="text-right">Tentatives</Th>
                    <Th className="text-right">Score moyen</Th>
                    <Th className="w-56">Taux de réussite</Th>
                  </tr>
                </thead>
                <tbody>
                  {stats.data.chapters.map((c) => (
                    <tr key={c.chapter_id}>
                      <Td>
                        <span className="mr-2 text-xs text-muted-foreground tabular">{c.label}</span>
                        <Link href={`/admin/contenus/chapitres/${c.chapter_id}`} className="hover:text-primary">
                          {c.title}
                        </Link>
                      </Td>
                      <Td className="text-right tabular">{c.validated}</Td>
                      <Td className="text-right tabular">{c.attempts}</Td>
                      <Td className="text-right tabular">{c.avg_score === null ? "" : formatScore(c.avg_score)}</Td>
                      <Td>
                        {c.pass_rate === null ? (
                          <span className="text-muted-foreground">Aucune tentative</span>
                        ) : (
                          <div className="flex items-center gap-3">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-primary" style={{ width: `${c.pass_rate}%` }} />
                            </div>
                            <span className="w-14 text-right text-sm tabular">{formatScore(c.pass_rate)}</span>
                          </div>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Aucun chapitre publié" />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
