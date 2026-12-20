"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { AdminGuard, PageHeader } from "@/components/admin/admin-ui";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, Skeleton, Table, Td, Th } from "@/components/ui/misc";
import { useAdminLearners } from "@/lib/queries";
import { formatDate, formatDuration, formatScore } from "@/lib/utils";

export default function LearnersPage() {
  return (
    <AdminGuard>
      <Learners />
    </AdminGuard>
  );
}

function Learners() {
  const learners = useAdminLearners();
  const [filter, setFilter] = useState("");
  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (learners.data ?? []).filter((r) => !q || r.full_name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q));
  }, [learners.data, filter]);

  return (
    <div>
      <PageHeader title="Apprenants" description="Progression individuelle, dernier score et chapitre en cours. Ouvrez une fiche pour débloquer un chapitre manuellement." />
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Rechercher par nom ou e-mail" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Rechercher un apprenant" />
      </div>
      {learners.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : learners.error ? (
        <ErrorState message="La liste n'a pas pu être chargée." onRetry={() => learners.refetch()} />
      ) : rows.length ? (
        <div className="rounded-xl border bg-card">
          <Table>
            <thead>
              <tr>
                <Th>Apprenant</Th>
                <Th className="w-48">Progression</Th>
                <Th className="text-right">Chapitres</Th>
                <Th className="text-right">Temps</Th>
                <Th className="text-right">Dernier score</Th>
                <Th>Chapitre en cours</Th>
                <Th>Dernière activité</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-muted/50">
                  <Td>
                    <Link href={`/admin/apprenants/${r.id}`} className="font-medium hover:text-primary">
                      {r.full_name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{r.email}</span>
                    {!r.is_active ? <Badge variant="destructive">Désactivé</Badge> : null}
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(r.progress_pct, r.chapters_validated ? 2 : 0)}%` }} />
                      </div>
                      <span className="w-12 text-right text-xs tabular">{r.progress_pct.toLocaleString("fr-FR")} %</span>
                    </div>
                  </Td>
                  <Td className="text-right tabular">
                    {r.chapters_validated}/{r.chapters_total}
                  </Td>
                  <Td className="text-right tabular">{formatDuration(r.time_spent_seconds)}</Td>
                  <Td className="text-right tabular">{r.last_score === null ? "" : formatScore(r.last_score)}</Td>
                  <Td className="max-w-56 truncate text-muted-foreground">{r.current_chapter}</Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{r.last_seen_at ? formatDate(r.last_seen_at) : "Jamais"}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : (
        <EmptyState title="Aucun apprenant ne correspond" />
      )}
    </div>
  );
}
