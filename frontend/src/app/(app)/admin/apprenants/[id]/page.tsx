"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, FileText, Lock, LockOpen } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";

import { AdminGuard } from "@/components/admin/admin-ui";
import { StatTile } from "@/components/dashboard/charts";
import { StatusNode, StatusPill } from "@/components/learning/status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton, Table, Td, Th } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { api, ApiError } from "@/lib/api";
import { keys } from "@/lib/queries";
import type { Badge as BadgeT, ChapterNav, ModuleStatus, Submission } from "@/lib/types";
import { formatDate, formatDuration, formatScore, MODULE_STATUS_LABELS } from "@/lib/utils";

interface LearnerDetail {
  user: { id: number; full_name: string; email: string; role: string; is_active: boolean; created_at: string; last_seen_at: string | null };
  progress_pct: number;
  chapters_validated: number;
  chapters_total: number;
  time_spent_seconds: number;
  modules: { id: number; order: number; title: string; status: ModuleStatus; chapters: ChapterNav[] }[];
  attempts: { id: number; chapter_title: string; kind: string; score: number; passed: boolean; threshold: number; submitted_at: string }[];
  submissions: (Submission & { assignment_title: string })[];
  badges: BadgeT[];
}

export default function LearnerDetailPage() {
  return (
    <AdminGuard>
      <Detail />
    </AdminGuard>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: keys.admin.learner(Number(id)), queryFn: () => api.get<LearnerDetail>(`/admin/learners/${id}`) });

  async function setUnlock(chapter: ChapterNav, unlock: boolean) {
    try {
      if (unlock) await api.post(`/admin/learners/${id}/unlock`, { chapter_id: chapter.id });
      else await api.del(`/admin/learners/${id}/unlock/${chapter.id}`);
      toast.success(unlock ? `« ${chapter.title} » débloqué` : `« ${chapter.title} » reverrouillé`);
      await queryClient.invalidateQueries({ queryKey: keys.admin.learner(Number(id)) });
      queryClient.invalidateQueries({ queryKey: keys.admin.learners });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action impossible.");
    }
  }

  async function setActive(active: boolean) {
    try {
      await api.patch(`/admin/users/${id}`, { is_active: active });
      toast.success(active ? "Compte réactivé" : "Compte désactivé : la connexion est refusée");
      await queryClient.invalidateQueries({ queryKey: keys.admin.learner(Number(id)) });
      queryClient.invalidateQueries({ queryKey: keys.admin.learners });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action impossible.");
    }
  }

  if (query.isLoading) return <Skeleton className="h-[60vh] w-full" />;
  if (query.error || !query.data) return <ErrorState message="Apprenant introuvable." onRetry={() => query.refetch()} />;
  const d = query.data;

  return (
    <div className="space-y-8">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/admin/apprenants" className="hover:text-foreground">
          Apprenants
        </Link>
        <ChevronRight className="size-3.5" />
        <span className="text-foreground">{d.user.full_name}</span>
      </nav>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-wide text-h1 font-bold">{d.user.full_name}</h1>
          <p className="mt-1 text-muted-foreground">
            {d.user.email}, inscrit le {formatDate(d.user.created_at)}
            {d.user.last_seen_at ? `, dernière activité le ${formatDate(d.user.last_seen_at, true)}` : ""}
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={`/api/admin/learners/${d.user.id}/certificate.pdf`} target="_blank" rel="noreferrer">
            <FileText /> Aperçu du certificat
          </a>
        </Button>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="font-semibold">Accès au compte</h2>
          <p className="text-sm text-muted-foreground">
            {d.user.is_active
              ? "Le compte peut se connecter. Sa progression reste conservée s'il est désactivé."
              : "Compte désactivé : la connexion est refusée, la progression est conservée."}
          </p>
        </div>
        <label className="flex items-center gap-3 text-sm font-medium">
          Compte actif
          <Switch checked={d.user.is_active} onCheckedChange={setActive} aria-label="Compte actif" />
        </label>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Progression" value={`${d.progress_pct.toLocaleString("fr-FR")} %`} />
        <StatTile label="Chapitres validés" value={`${d.chapters_validated} / ${d.chapters_total}`} />
        <StatTile label="Temps de formation" value={formatDuration(d.time_spent_seconds)} />
        <StatTile label="Badges" value={String(d.badges.length)} caption={d.badges.map((b) => b.title).join(", ")} />
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-semibold">Progression par chapitre</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Un déblocage manuel ouvre un chapitre sans validation du précédent. Il est enregistré dans le journal d'administration.
        </p>
        <div className="space-y-2">
          {d.modules.map((m) => (
            <details key={m.id} open={m.status !== "locked"} className="rounded-lg border">
              <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
                <span className="font-medium">
                  Module {m.order} : {m.title}
                </span>
                <Badge variant={m.status === "completed" ? "success" : m.status === "in_progress" ? "signal" : "muted"}>{MODULE_STATUS_LABELS[m.status]}</Badge>
              </summary>
              <ul className="divide-y border-t">
                {m.chapters.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                    <StatusNode status={c.status} progress={c.progress_pct} size={20} />
                    <span className="min-w-0 flex-1 text-sm">{c.title}</span>
                    {c.status === "validated" ? (
                      <span className="text-xs text-muted-foreground">
                        {formatScore(c.validation_score ?? c.best_score)} le {formatDate(c.validated_at)}
                      </span>
                    ) : c.attempts ? (
                      <span className="text-xs text-muted-foreground">
                        {c.attempts} tentative{c.attempts > 1 ? "s" : ""}, meilleur score {formatScore(c.best_score)}
                      </span>
                    ) : null}
                    <StatusPill status={c.status} />
                    {c.manually_unlocked ? (
                      <Button size="sm" variant="ghost" onClick={() => setUnlock(c, false)}>
                        <Lock /> Reverrouiller
                      </Button>
                    ) : c.status === "locked" ? (
                      <Button size="sm" variant="outline" onClick={() => setUnlock(c, true)}>
                        <LockOpen /> Débloquer
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-3 font-semibold">Historique des quiz</h2>
          {d.attempts.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Chapitre</Th>
                  <Th>Type</Th>
                  <Th className="text-right">Score</Th>
                  <Th>Date</Th>
                </tr>
              </thead>
              <tbody>
                {d.attempts.map((a) => (
                  <tr key={a.id}>
                    <Td className="max-w-48 truncate">{a.chapter_title}</Td>
                    <Td className="text-muted-foreground">{a.kind === "final" ? "Évaluation" : "Formatif"}</Td>
                    <Td className={`text-right font-medium tabular ${a.passed ? "text-success" : ""}`}>{formatScore(a.score)}</Td>
                    <Td className="whitespace-nowrap text-muted-foreground">{formatDate(a.submitted_at, true)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="Aucune tentative" />
          )}
        </div>
        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-3 font-semibold">Rendus de projets</h2>
          {d.submissions.length ? (
            <ul className="divide-y">
              {d.submissions.map((s) => (
                <li key={s.id} className="py-3 text-sm">
                  <p className="font-medium">{s.assignment_title}</p>
                  <p className="text-muted-foreground">
                    {s.status === "valide" ? "Validé" : s.status === "a_revoir" ? "À retravailler" : "En attente de correction"}
                    {s.grade !== null ? `, ${s.grade}/100` : ""}
                  </p>
                  {s.repo_url ? (
                    <a href={s.repo_url} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">
                      {s.repo_url}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Aucun rendu" />
          )}
          <Button asChild variant="link" className="mt-2 h-auto px-0">
            <Link href="/admin/projets">Corriger les projets</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
