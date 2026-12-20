"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AdminGuard, PageHeader } from "@/components/admin/admin-ui";
import { SUBMISSION_LABELS } from "@/components/learning/assignment";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { EmptyState, Skeleton, Table, Td, Th } from "@/components/ui/misc";
import { api, ApiError } from "@/lib/api";
import { keys } from "@/lib/queries";
import type { Submission } from "@/lib/types";
import { formatDate } from "@/lib/utils";

type Row = Submission & { learner: string; email: string; assignment_title: string; assignment_kind: string; module_title: string | null };

export default function SubmissionsPage() {
  return (
    <AdminGuard>
      <Submissions />
    </AdminGuard>
  );
}

function Submissions() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: keys.admin.submissions, queryFn: () => api.get<Row[]>("/admin/submissions") });
  const [current, setCurrent] = useState<Row | null>(null);
  const [status, setStatus] = useState<Submission["status"]>("valide");
  const [grade, setGrade] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  function open(row: Row) {
    setCurrent(row);
    setStatus(row.status === "soumis" ? "valide" : row.status);
    setGrade(row.grade === null ? "" : String(row.grade));
    setFeedback(row.feedback);
  }

  async function save() {
    if (!current) return;
    setSaving(true);
    try {
      await api.patch(`/admin/submissions/${current.id}`, { status, grade: grade === "" ? null : Number(grade), feedback });
      toast.success("Correction enregistrée");
      setCurrent(null);
      queryClient.invalidateQueries({ queryKey: keys.admin.submissions });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader title="Projets à corriger" description="Rendus des projets de chapitre et des projets majeurs de module." />
      {query.isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : query.data?.length ? (
        <div className="rounded-xl border bg-card">
          <Table>
            <thead>
              <tr>
                <Th>Apprenant</Th>
                <Th>Projet</Th>
                <Th>Lien</Th>
                <Th>Statut</Th>
                <Th>Envoyé le</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {query.data.map((row) => (
                <tr key={row.id}>
                  <Td>
                    <span className="font-medium">{row.learner}</span>
                    <span className="block text-xs text-muted-foreground">{row.email}</span>
                  </Td>
                  <Td>
                    {row.assignment_title}
                    <span className="block text-xs text-muted-foreground">{row.module_title}</span>
                  </Td>
                  <Td className="max-w-56">
                    {row.repo_url ? (
                      <a href={row.repo_url} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">
                        {row.repo_url}
                      </a>
                    ) : (
                      <span className="text-muted-foreground">Aucun</span>
                    )}
                  </Td>
                  <Td>
                    <Badge variant={row.status === "valide" ? "success" : row.status === "a_revoir" ? "signal" : "default"}>
                      {row.status === "soumis" ? "À corriger" : SUBMISSION_LABELS[row.status]}
                    </Badge>
                  </Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{formatDate(row.submitted_at)}</Td>
                  <Td className="text-right">
                    <Button size="sm" variant="outline" onClick={() => open(row)}>
                      Corriger
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : (
        <EmptyState title="Aucun rendu pour l'instant">Les rendus des apprenants apparaîtront ici.</EmptyState>
      )}

      <Dialog open={Boolean(current)} onOpenChange={(v) => !v && setCurrent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{current?.assignment_title}</DialogTitle>
            <DialogDescription>Rendu de {current?.learner}</DialogDescription>
          </DialogHeader>
          {current?.notes ? <p className="rounded-md bg-muted p-3 text-sm">{current.notes}</p> : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Décision" htmlFor="status">
              <NativeSelect id="status" value={status} onChange={(e) => setStatus(e.target.value as Submission["status"])}>
                <option value="valide">Validé</option>
                <option value="a_revoir">À retravailler</option>
                <option value="soumis">En attente</option>
              </NativeSelect>
            </Field>
            <Field label="Note sur 100 (facultatif)" htmlFor="grade">
              <Input id="grade" type="number" min={0} max={100} value={grade} onChange={(e) => setGrade(e.target.value)} />
            </Field>
          </div>
          <Field label="Retour à l'apprenant" htmlFor="feedback">
            <Textarea id="feedback" value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={5} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCurrent(null)}>
              Annuler
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? <LoaderCircle className="animate-spin" /> : null} Enregistrer la correction
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
