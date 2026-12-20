"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Download, Eye, LoaderCircle, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Markdown } from "@/components/learning/markdown";
import { announceBadges, useAssignmentSolution } from "@/components/learning/sections";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/misc";
import { api, apiUrl, ApiError } from "@/lib/api";
import { keys } from "@/lib/queries";
import type { Assignment, Badge as BadgeT, Submission } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export const SUBMISSION_LABELS: Record<Submission["status"], string> = {
  soumis: "Rendu envoyé, en attente de correction",
  a_revoir: "À retravailler",
  valide: "Validé par le formateur",
};

export function AssignmentView({
  assignment,
  chapterId,
  canSubmit = true,
}: {
  assignment: Assignment;
  chapterId?: number;
  canSubmit?: boolean;
}) {
  const [solutionOpen, setSolutionOpen] = useState(false);
  const solution = useAssignmentSolution(assignment.id, solutionOpen);
  const totalPoints = assignment.criteria.reduce((sum, c) => sum + c.points, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{assignment.kind === "tp" ? "Travaux pratiques" : assignment.kind === "projet" ? "Projet du chapitre" : "Projet du module"}</Badge>
        <Badge variant="muted">Environ {assignment.estimated_hours} h</Badge>
        {assignment.dataset_url ? (
          <a href={apiUrl(assignment.dataset_url)} download className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            <Download className="size-4" /> {assignment.dataset_name}
          </a>
        ) : null}
      </div>

      <section>
        <h3 className="mb-3 text-h3 font-semibold font-wide">{assignment.title}</h3>
        <Markdown>{assignment.context_md}</Markdown>
      </section>

      {assignment.objectives.length ? (
        <section>
          <h4 className="mb-2 font-semibold">Objectifs</h4>
          <ul className="lesson list-disc pl-5">
            {assignment.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {assignment.steps.length ? (
        <section>
          <h4 className="mb-3 font-semibold">Étapes</h4>
          <ol className="relative space-y-4 border-l-2 border-border pl-6">
            {assignment.steps.map((step, i) => (
              <li key={step.title} className="relative">
                <span className="absolute -left-[35px] flex size-6 items-center justify-center rounded-full border-2 border-primary bg-card text-xs font-semibold text-primary">
                  {i + 1}
                </span>
                <p className="font-medium">{step.title}</p>
                <Markdown className="mt-1 text-[0.97rem] text-muted-foreground">{step.instructions}</Markdown>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {assignment.deliverables.length ? (
          <section>
            <h4 className="mb-2 font-semibold">Livrables</h4>
            <ul className="list-disc space-y-1 pl-5 text-[0.97rem]">
              {assignment.deliverables.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </section>
        ) : null}
        {assignment.criteria.length ? (
          <section>
            <h4 className="mb-2 font-semibold">Grille d'évaluation</h4>
            <table className="w-full text-sm">
              <tbody>
                {assignment.criteria.map((c) => (
                  <tr key={c.label} className="border-b">
                    <td className="py-1.5 pr-3">{c.label}</td>
                    <td className="py-1.5 text-right font-medium tabular">{c.points} pts</td>
                  </tr>
                ))}
                <tr>
                  <td className="py-1.5 pr-3 font-medium">Total</td>
                  <td className="py-1.5 text-right font-semibold tabular">{totalPoints} pts</td>
                </tr>
              </tbody>
            </table>
          </section>
        ) : null}
      </div>

      {assignment.kind !== "tp" ? (
        canSubmit ? (
          <SubmissionForm assignment={assignment} chapterId={chapterId} />
        ) : (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            Le rendu s'ouvre dès que le premier chapitre du module est débloqué.
          </p>
        )
      ) : null}

      {assignment.has_solution ? (
        <div>
          <Button variant="outline" onClick={() => setSolutionOpen(true)}>
            <Eye /> {assignment.kind === "tp" ? "Voir le corrigé du TP" : "Voir les éléments de correction"}
          </Button>
          <Dialog open={solutionOpen} onOpenChange={setSolutionOpen}>
            <DialogContent wide>
              <DialogHeader>
                <DialogTitle>Corrigé : {assignment.title}</DialogTitle>
                <DialogDescription>Comparez avec votre travail : une autre solution peut être tout aussi juste.</DialogDescription>
              </DialogHeader>
              {solution.data ? <Markdown className="max-w-none">{solution.data.solution_md}</Markdown> : <Skeleton className="h-64" />}
            </DialogContent>
          </Dialog>
        </div>
      ) : null}
    </div>
  );
}

export function SubmissionForm({ assignment, chapterId }: { assignment: Assignment; chapterId?: number }) {
  const queryClient = useQueryClient();
  const sub = assignment.submission;
  const [repo, setRepo] = useState(sub?.repo_url ?? "");
  const [demo, setDemo] = useState(sub?.demo_url ?? "");
  const [notes, setNotes] = useState(sub?.notes ?? "");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await api.post<{ new_badges: BadgeT[] }>(`/assignments/${assignment.id}/submissions`, {
        repo_url: repo.trim() || null,
        demo_url: demo.trim() || null,
        notes,
      });
      toast.success("Rendu envoyé", { description: "Votre formateur sera notifié dans l'espace administrateur." });
      announceBadges(res.new_badges);
      await Promise.all([
        chapterId ? queryClient.invalidateQueries({ queryKey: keys.chapter(chapterId) }) : null,
        queryClient.invalidateQueries({ queryKey: keys.projects }),
        queryClient.invalidateQueries({ queryKey: keys.dashboard }),
      ]);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Envoi impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">Rendre mon travail</h4>
        {sub ? <Badge variant={sub.status === "valide" ? "success" : sub.status === "a_revoir" ? "signal" : "default"}>{SUBMISSION_LABELS[sub.status]}</Badge> : null}
      </div>
      {sub?.feedback ? (
        <div className="rounded-md bg-muted px-4 py-3 text-sm">
          <p className="font-medium">
            Retour du formateur{sub.grade !== null ? ` : ${sub.grade}/100` : ""}
          </p>
          <p className="mt-1 text-muted-foreground">{sub.feedback}</p>
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Lien du dépôt Git" htmlFor={`repo-${assignment.id}`}>
          <Input id={`repo-${assignment.id}`} type="url" placeholder="https://github.com/…" value={repo} onChange={(e) => setRepo(e.target.value)} />
        </Field>
        <Field label="Lien de démonstration (facultatif)" htmlFor={`demo-${assignment.id}`}>
          <Input id={`demo-${assignment.id}`} type="url" placeholder="https://…" value={demo} onChange={(e) => setDemo(e.target.value)} />
        </Field>
      </div>
      <Field label="Note pour le formateur" htmlFor={`notes-${assignment.id}`}>
        <Textarea id={`notes-${assignment.id}`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ce que vous avez réalisé, vos difficultés, vos questions…" />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving || (!repo.trim() && !demo.trim() && !notes.trim())}>
          {saving ? <LoaderCircle className="animate-spin" /> : <Send />}
          {sub ? "Mettre à jour mon rendu" : "Envoyer mon rendu"}
        </Button>
        {sub ? <span className="text-xs text-muted-foreground">Dernier envoi le {formatDate(sub.submitted_at, true)}</span> : null}
      </div>
    </form>
  );
}
