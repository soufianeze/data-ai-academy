"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { AdminGuard, linesToList, PageHeader } from "@/components/admin/admin-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Skeleton, Table, Td, Th } from "@/components/ui/misc";
import { api, ApiError } from "@/lib/api";
import { keys, useRules } from "@/lib/queries";

interface TreeModule {
  id: number;
  order: number;
  week: number;
  title: string;
  slug: string;
  color: string;
  icon: string;
  description_md: string;
  objectives: string[];
  skills: string[];
  duration_hours: number;
  chapters: { id: number; order: number; title: string; slug: string; status: string; pass_threshold: number | null; lessons: number; has_final_quiz: boolean }[];
}

const ICONS = ["braces", "database", "sigma", "chart", "brain", "network", "message", "sparkles", "plug", "bot", "rocket", "trophy"];

export default function ContentPage() {
  return (
    <AdminGuard>
      <ContentTree />
    </AdminGuard>
  );
}

function ContentTree() {
  const tree = useQuery({ queryKey: keys.admin.tree, queryFn: () => api.get<TreeModule[]>("/admin/content/tree") });
  const rules = useRules();
  const queryClient = useQueryClient();
  const [moduleDialog, setModuleDialog] = useState<TreeModule | "new" | null>(null);
  const [chapterFor, setChapterFor] = useState<TreeModule | null>(null);

  async function removeModule(m: TreeModule) {
    if (!window.confirm(`Supprimer définitivement le module « ${m.title} », ses chapitres et la progression associée ?`)) return;
    try {
      await api.del(`/admin/modules/${m.id}`);
      toast.success("Module supprimé");
      queryClient.invalidateQueries({ queryKey: keys.admin.tree });
      queryClient.invalidateQueries({ queryKey: keys.modules });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Suppression impossible.");
    }
  }

  return (
    <div>
      <PageHeader
        title="Contenus pédagogiques"
        description="Modules, chapitres, leçons, vidéos, exercices, quiz, TP et projets. Un chapitre en brouillon reste visible mais ne peut pas être validé."
        actions={
          <Button onClick={() => setModuleDialog("new")}>
            <Plus /> Ajouter un module
          </Button>
        }
      />
      {tree.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <div className="space-y-4">
          {(tree.data ?? []).map((m) => (
            <section key={m.id} className="rounded-xl border bg-card">
              <header className="flex flex-wrap items-center gap-3 border-b p-4">
                <span className="size-3 rounded-full" style={{ backgroundColor: m.color }} aria-hidden />
                <h2 className="min-w-0 flex-1 font-semibold">
                  Module {m.order} : {m.title}
                  <span className="ml-2 text-sm font-normal text-muted-foreground">semaine {m.week}</span>
                </h2>
                <Button size="sm" variant="ghost" onClick={() => setModuleDialog(m)}>
                  <Pencil /> Modifier
                </Button>
                <Button size="sm" variant="outline" onClick={() => setChapterFor(m)}>
                  <Plus /> Chapitre
                </Button>
                <Button size="icon" variant="ghost" onClick={() => removeModule(m)} aria-label={`Supprimer le module ${m.title}`}>
                  <Trash2 className="text-destructive" />
                </Button>
              </header>
              <Table>
                <thead>
                  <tr>
                    <Th className="w-12">N°</Th>
                    <Th>Chapitre</Th>
                    <Th>Publication</Th>
                    <Th className="text-right">Leçons</Th>
                    <Th>Évaluation</Th>
                    <Th className="text-right">Seuil</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {m.chapters.map((c) => (
                    <tr key={c.id}>
                      <Td className="tabular text-muted-foreground">{c.order}</Td>
                      <Td>{c.title}</Td>
                      <Td>
                        <Badge variant={c.status === "published" ? "success" : "muted"}>{c.status === "published" ? "Publié" : "Brouillon"}</Badge>
                      </Td>
                      <Td className="text-right tabular">{c.lessons}</Td>
                      <Td>{c.has_final_quiz ? <Check className="size-4 text-success" aria-label="Oui" /> : <span className="text-muted-foreground">Aucune</span>}</Td>
                      <Td className="text-right tabular">
                        {c.pass_threshold ?? rules.data?.pass_threshold} %{c.pass_threshold === null ? <span className="ml-1 text-xs text-muted-foreground">(global)</span> : null}
                      </Td>
                      <Td className="text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/admin/contenus/chapitres/${c.id}`}>Éditer</Link>
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </section>
          ))}
        </div>
      )}
      {moduleDialog ? <ModuleDialog module={moduleDialog === "new" ? null : moduleDialog} onClose={() => setModuleDialog(null)} /> : null}
      {chapterFor ? <NewChapterDialog module={chapterFor} onClose={() => setChapterFor(null)} /> : null}
    </div>
  );
}

function ModuleDialog({ module, onClose }: { module: TreeModule | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    title: module?.title ?? "",
    week: module?.week ?? 13,
    description_md: module?.description_md ?? "",
    objectives: (module?.objectives ?? []).join("\n"),
    skills: (module?.skills ?? []).join(", "),
    icon: module?.icon ?? "braces",
    color: module?.color ?? "#2952E3",
    duration_hours: module?.duration_hours ?? 40,
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const payload = {
      ...form,
      objectives: linesToList(form.objectives),
      skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (module) await api.put(`/admin/modules/${module.id}`, payload);
      else await api.post("/admin/modules", payload);
      toast.success(module ? "Module modifié" : "Module créé");
      queryClient.invalidateQueries({ queryKey: keys.admin.tree });
      queryClient.invalidateQueries({ queryKey: keys.modules });
      onClose();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>{module ? `Modifier le module ${module.order}` : "Nouveau module"}</DialogTitle>
          <DialogDescription>Le module est ajouté à la fin du parcours.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_8rem_8rem]">
          <Field label="Titre" htmlFor="m-title">
            <Input id="m-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label="Semaine" htmlFor="m-week">
            <Input id="m-week" type="number" min={1} value={form.week} onChange={(e) => setForm({ ...form, week: Number(e.target.value) })} />
          </Field>
          <Field label="Durée (h)" htmlFor="m-hours">
            <Input id="m-hours" type="number" min={1} value={form.duration_hours} onChange={(e) => setForm({ ...form, duration_hours: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Description" htmlFor="m-desc">
          <Textarea id="m-desc" rows={3} value={form.description_md} onChange={(e) => setForm({ ...form, description_md: e.target.value })} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Objectifs" hint="Un objectif par ligne." htmlFor="m-obj">
            <Textarea id="m-obj" rows={4} value={form.objectives} onChange={(e) => setForm({ ...form, objectives: e.target.value })} />
          </Field>
          <div className="grid grid-cols-1 gap-4">
            <Field label="Compétences" hint="Séparées par des virgules." htmlFor="m-skills">
              <Input id="m-skills" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Icône" htmlFor="m-icon">
                <NativeSelect id="m-icon" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}>
                  {ICONS.map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Couleur" htmlFor="m-color">
                <Input id="m-color" type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value.toUpperCase() })} className="h-10 p-1" />
              </Field>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={save} disabled={saving || form.title.trim().length < 3}>
            {saving ? <LoaderCircle className="animate-spin" /> : null} Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NewChapterDialog({ module, onClose }: { module: TreeModule; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [objectives, setObjectives] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const created = await api.post<{ id: number }>(`/admin/modules/${module.id}/chapters`, {
        title,
        summary,
        objectives: linesToList(objectives),
        status: "draft",
      });
      toast.success("Chapitre créé en brouillon");
      queryClient.invalidateQueries({ queryKey: keys.admin.tree });
      queryClient.invalidateQueries({ queryKey: keys.modules });
      window.location.assign(`/admin/contenus/chapitres/${created.id}`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Création impossible.");
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouveau chapitre</DialogTitle>
          <DialogDescription>
            Ajouté à la fin du module {module.order}. Il reste en brouillon jusqu'à sa publication.
          </DialogDescription>
        </DialogHeader>
        <Field label="Titre" htmlFor="c-title">
          <Input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Résumé" htmlFor="c-summary">
          <Textarea id="c-summary" rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </Field>
        <Field label="Objectifs" hint="Un objectif par ligne." htmlFor="c-obj">
          <Textarea id="c-obj" rows={3} value={objectives} onChange={(e) => setObjectives(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={save} disabled={saving || title.trim().length < 3}>
            {saving ? <LoaderCircle className="animate-spin" /> : null} Créer et éditer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
