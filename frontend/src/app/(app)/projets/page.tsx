"use client";

import { useQuery } from "@tanstack/react-query";
import { FolderKanban, Lock } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { AssignmentView, SUBMISSION_LABELS } from "@/components/learning/assignment";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/misc";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";
import type { Assignment } from "@/lib/types";

export default function ProjectsPage() {
  const query = useQuery({
    queryKey: keys.projects,
    queryFn: () => api.get<{ module_projects: Assignment[]; chapter_assignments: Assignment[] }>("/projects"),
  });
  const [selected, setSelected] = useState<Assignment | null>(null);
  if (query.isLoading) return <Skeleton className="h-[60vh] w-full" />;
  if (query.error || !query.data) return <ErrorState message="Les projets n'ont pas pu être chargés." onRetry={() => query.refetch()} />;
  const { module_projects, chapter_assignments } = query.data;
  const current = selected ? [...module_projects, ...chapter_assignments].find((a) => a.id === selected.id) ?? selected : null;

  return (
    <div className="space-y-10">
      <header className="max-w-3xl">
        <h1 className="font-wide text-h1 font-bold">Projets</h1>
        <p className="mt-2 text-[1.05rem] text-muted-foreground">
          Un projet majeur par module, plus les TP et projets de chaque chapitre débloqué. Rendez vos travaux ici : votre formateur les corrige depuis
          l'espace administrateur.
        </p>
      </header>

      <section>
        <h2 className="mb-4 text-h4 font-semibold">Travaux des chapitres débloqués</h2>
        {chapter_assignments.length ? (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {chapter_assignments.map((a) => (
              <ProjectRow key={a.id} assignment={a} subtitle={a.chapter_title ?? ""} onOpen={() => setSelected(a)} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={<FolderKanban />} title="Aucun TP pour l'instant">
            Les TP et projets apparaissent ici au fur et à mesure que vous débloquez les chapitres.
          </EmptyState>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-h4 font-semibold">Projets majeurs des 12 modules</h2>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {module_projects.map((a) => (
            <ProjectRow
              key={a.id}
              assignment={a}
              subtitle={`Module ${a.module_order} : ${a.module_title}`}
              onOpen={() => setSelected(a)}
              locked={!a.available}
            />
          ))}
        </ul>
      </section>

      <Dialog open={Boolean(current)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent wide>
          <DialogHeader>
            <DialogTitle className="sr-only">{current?.title}</DialogTitle>
            <DialogDescription className="sr-only">Consignes et rendu du projet</DialogDescription>
          </DialogHeader>
          {current ? <AssignmentView assignment={current} canSubmit={current.available !== false} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProjectRow({ assignment: a, subtitle, onOpen, locked = false }: { assignment: Assignment; subtitle: string; onOpen: () => void; locked?: boolean }) {
  return (
    <li className="flex flex-col rounded-xl border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          <h3 className="mt-0.5 font-semibold leading-snug">{a.title}</h3>
        </div>
        <Badge variant={a.kind === "tp" ? "muted" : "default"}>{a.kind === "tp" ? "TP" : a.kind === "projet" ? "Projet" : "Projet majeur"}</Badge>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{a.context_md.replace(/[*`#>]/g, "").split("\n")[0]}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        {a.submission ? (
          <Badge variant={a.submission.status === "valide" ? "success" : a.submission.status === "a_revoir" ? "signal" : "default"}>
            {SUBMISSION_LABELS[a.submission.status]}
          </Badge>
        ) : locked ? (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="size-3.5" /> Module pas encore commencé
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Pas encore rendu</span>
        )}
        <div className="flex gap-2">
          {a.chapter_id ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={`/chapitres/${a.chapter_id}`}>Chapitre</Link>
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={onOpen}>
            Ouvrir
          </Button>
        </div>
      </div>
    </li>
  );
}
