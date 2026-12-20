"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Eye, FlaskConical, LoaderCircle, Pencil, Plus, Save, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { AdminGuard, linesToList } from "@/components/admin/admin-ui";
import { Markdown } from "@/components/learning/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field, Label } from "@/components/ui/label";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, ApiError } from "@/lib/api";
import { getRunner } from "@/lib/python";
import { keys } from "@/lib/queries";
import type { LessonKind, Video } from "@/lib/types";
import { cn, DIFFICULTY_LABELS, LESSON_KIND_LABELS } from "@/lib/utils";

interface AdminLesson { id: number; order: number; kind: LessonKind; title: string; body_md: string; duration_minutes: number; is_required: boolean }
interface AdminExercise {
  id: number; order: number; title: string; difficulty: "facile" | "intermediaire" | "avance"; objective: string; statement_md: string;
  starter_code: string; hints: string[]; solution_code: string; solution_explanations: Record<string, string>; check_code: string | null;
  dataset_url: string | null; dataset_name: string | null;
}
interface AdminChoice { id?: number; text: string; is_correct: boolean }
interface AdminQuestion { id?: number; type: "single" | "multiple" | "truefalse"; prompt_md: string; code: string | null; explanation_md: string; review_kind: LessonKind | null; points: number; choices: AdminChoice[] }
interface AdminQuiz { id: number; kind: "validation" | "final"; title: string; description: string; questions: AdminQuestion[] }
interface AdminAssignment {
  id: number; order: number; kind: "tp" | "projet" | "projet_module"; title: string; context_md: string; objectives: string[];
  steps: { title: string; instructions: string }[]; deliverables: string[]; criteria: { label: string; points: number }[];
  dataset_url: string | null; dataset_name: string | null; solution_md: string; estimated_hours: number;
}
interface AdminChapter {
  id: number; module_id: number; module_title: string; order: number; slug: string; title: string; summary: string; objectives: string[];
  duration_minutes: number; status: "draft" | "published"; pass_threshold: number | null;
  lessons: AdminLesson[]; videos: Video[]; exercises: AdminExercise[]; quizzes: AdminQuiz[]; assignments: AdminAssignment[];
}

const KINDS = Object.keys(LESSON_KIND_LABELS) as LessonKind[];
const mono = "font-mono text-[0.8rem]";

function useRefresh(chapterId: number) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: keys.admin.chapter(chapterId) });
    queryClient.invalidateQueries({ queryKey: keys.chapter(chapterId) });
    queryClient.invalidateQueries({ queryKey: keys.admin.tree });
    queryClient.invalidateQueries({ queryKey: keys.modules });
  };
}

async function attempt(action: () => Promise<unknown>, success: string): Promise<boolean> {
  try {
    await action();
    toast.success(success);
    return true;
  } catch (error) {
    toast.error(error instanceof ApiError ? error.message : "Action impossible.");
    return false;
  }
}

export default function ChapterEditorPage() {
  return (
    <AdminGuard>
      <Editor />
    </AdminGuard>
  );
}

function Editor() {
  const { id } = useParams<{ id: string }>();
  const chapterId = Number(id);
  const query = useQuery({ queryKey: keys.admin.chapter(chapterId), queryFn: () => api.get<AdminChapter>(`/admin/chapters/${chapterId}`) });
  if (query.isLoading) return <Skeleton className="h-[60vh] w-full" />;
  if (query.error || !query.data) return <ErrorState message="Chapitre introuvable." onRetry={() => query.refetch()} />;
  const c = query.data;

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/admin/contenus" className="hover:text-foreground">
          Contenus
        </Link>
        <ChevronRight className="size-3.5" />
        <span>{c.module_title}</span>
        <ChevronRight className="size-3.5" />
        <span className="text-foreground">Chapitre {c.order}</span>
      </nav>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-wide text-h2 font-bold">{c.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {c.lessons.length} leçons, {c.videos.length} vidéos, {c.exercises.length} exercices, {c.quizzes.length} quiz, {c.assignments.length} TP ou projets
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={c.status === "published" ? "success" : "muted"}>{c.status === "published" ? "Publié" : "Brouillon"}</Badge>
          <Button asChild variant="outline" size="sm">
            <Link href={`/chapitres/${c.id}`}>
              <Eye /> Voir comme un apprenant
            </Link>
          </Button>
        </div>
      </header>
      <Tabs defaultValue="infos">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="infos">Informations</TabsTrigger>
          <TabsTrigger value="lessons">Leçons ({c.lessons.length})</TabsTrigger>
          <TabsTrigger value="videos">Vidéos ({c.videos.length})</TabsTrigger>
          <TabsTrigger value="exercises">Exercices ({c.exercises.length})</TabsTrigger>
          <TabsTrigger value="quizzes">Quiz</TabsTrigger>
          <TabsTrigger value="assignments">TP et projets ({c.assignments.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="infos">
          <InfoTab chapter={c} />
        </TabsContent>
        <TabsContent value="lessons">
          <LessonsTab chapter={c} />
        </TabsContent>
        <TabsContent value="videos">
          <VideosTab chapter={c} />
        </TabsContent>
        <TabsContent value="exercises">
          <ExercisesTab chapter={c} />
        </TabsContent>
        <TabsContent value="quizzes">
          <QuizzesTab chapter={c} />
        </TabsContent>
        <TabsContent value="assignments">
          <AssignmentsTab chapter={c} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ------------------------------------------------------------------------------------ Informations */

function InfoTab({ chapter }: { chapter: AdminChapter }) {
  const refresh = useRefresh(chapter.id);
  const [form, setForm] = useState({
    title: chapter.title,
    summary: chapter.summary,
    objectives: chapter.objectives.join("\n"),
    duration_minutes: chapter.duration_minutes,
    status: chapter.status,
    pass_threshold: chapter.pass_threshold === null ? "" : String(chapter.pass_threshold),
    order: chapter.order,
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const ok = await attempt(
      () =>
        api.put(`/admin/chapters/${chapter.id}`, {
          ...form,
          objectives: linesToList(form.objectives),
          pass_threshold: form.pass_threshold === "" ? null : Number(form.pass_threshold),
        }),
      "Chapitre enregistré",
    );
    if (ok) refresh();
    setSaving(false);
  }

  return (
    <div className="grid grid-cols-1 max-w-3xl gap-5 rounded-xl border bg-card p-6">
      <Field label="Titre" htmlFor="i-title">
        <Input id="i-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </Field>
      <Field label="Résumé" htmlFor="i-summary">
        <Textarea id="i-summary" rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
      </Field>
      <Field label="Objectifs" hint="Un objectif par ligne." htmlFor="i-obj">
        <Textarea id="i-obj" rows={4} value={form.objectives} onChange={(e) => setForm({ ...form, objectives: e.target.value })} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Field label="Publication" htmlFor="i-status">
          <NativeSelect id="i-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as "draft" | "published" })}>
            <option value="draft">Brouillon</option>
            <option value="published">Publié</option>
          </NativeSelect>
        </Field>
        <Field label="Seuil propre (%)" hint="Vide = seuil global." htmlFor="i-threshold">
          <Input id="i-threshold" type="number" min={0} max={100} value={form.pass_threshold} onChange={(e) => setForm({ ...form, pass_threshold: e.target.value })} />
        </Field>
        <Field label="Durée (min)" htmlFor="i-duration">
          <Input id="i-duration" type="number" min={5} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} />
        </Field>
        <Field label="Position" htmlFor="i-order">
          <Input id="i-order" type="number" min={1} value={form.order} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} />
        </Field>
      </div>
      <div>
        <Button onClick={save} disabled={saving}>
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />} Enregistrer
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------ Leçons */

function LessonsTab({ chapter }: { chapter: AdminChapter }) {
  const refresh = useRefresh(chapter.id);
  const [editing, setEditing] = useState<AdminLesson | "new" | null>(null);
  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing("new")}>
        <Plus /> Ajouter une leçon
      </Button>
      <ol className="divide-y rounded-xl border bg-card">
        {chapter.lessons.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-6 text-sm text-muted-foreground tabular">{l.order}</span>
            <Badge variant="muted">{LESSON_KIND_LABELS[l.kind]}</Badge>
            <span className="min-w-0 flex-1">{l.title}</span>
            {!l.is_required ? <span className="text-xs text-muted-foreground">Facultative</span> : null}
            <Button size="sm" variant="ghost" onClick={() => setEditing(l)}>
              <Pencil /> Modifier
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Supprimer la leçon ${l.title}`}
              onClick={async () => {
                if (window.confirm(`Supprimer la leçon « ${l.title} » ?`) && (await attempt(() => api.del(`/admin/lessons/${l.id}`), "Leçon supprimée"))) refresh();
              }}
            >
              <Trash2 className="text-destructive" />
            </Button>
          </li>
        ))}
        {!chapter.lessons.length ? <li className="p-4 text-sm text-muted-foreground">Aucune leçon pour l'instant.</li> : null}
      </ol>
      {editing ? <LessonDialog chapterId={chapter.id} lesson={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} /> : null}
    </div>
  );
}

function LessonDialog({ chapterId, lesson, onClose, onSaved }: { chapterId: number; lesson: AdminLesson | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    kind: lesson?.kind ?? ("theorie" as LessonKind),
    title: lesson?.title ?? "",
    body_md: lesson?.body_md ?? "",
    duration_minutes: lesson?.duration_minutes ?? 15,
    is_required: lesson?.is_required ?? true,
    order: lesson?.order ?? null,
  });
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const ok = await attempt(
      () => (lesson ? api.put(`/admin/lessons/${lesson.id}`, form) : api.post(`/admin/chapters/${chapterId}/lessons`, form)),
      lesson ? "Leçon enregistrée" : "Leçon ajoutée",
    );
    setSaving(false);
    if (ok) {
      onSaved();
      onClose();
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>{lesson ? "Modifier la leçon" : "Nouvelle leçon"}</DialogTitle>
          <DialogDescription>
            Markdown avec tableaux et formules ; un bloc <code>```python-run</code> devient un éditeur exécutable.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[12rem_minmax(0,1fr)_7rem_6rem]">
          <Field label="Section" htmlFor="l-kind">
            <NativeSelect id="l-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as LessonKind })}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {LESSON_KIND_LABELS[k]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Titre" htmlFor="l-title">
            <Input id="l-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label="Durée (min)" htmlFor="l-duration">
            <Input id="l-duration" type="number" min={1} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} />
          </Field>
          <Field label="Position" htmlFor="l-order">
            <Input id="l-order" type="number" min={1} value={form.order ?? ""} onChange={(e) => setForm({ ...form, order: e.target.value ? Number(e.target.value) : null })} />
          </Field>
        </div>
        <div className="flex items-center gap-3">
          <Switch id="l-required" checked={form.is_required} onCheckedChange={(v) => setForm({ ...form, is_required: v })} />
          <Label htmlFor="l-required">Obligatoire pour accéder à l'évaluation finale</Label>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setPreview(!preview)}>
            <Eye /> {preview ? "Éditer" : "Aperçu"}
          </Button>
        </div>
        {preview ? (
          <div className="max-h-[50vh] overflow-y-auto rounded-lg border p-4">
            <Markdown>{form.body_md || "*Contenu vide*"}</Markdown>
          </div>
        ) : (
          <Textarea className={cn("min-h-[50vh]", mono)} value={form.body_md} onChange={(e) => setForm({ ...form, body_md: e.target.value })} aria-label="Contenu Markdown" />
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={save} disabled={saving || form.title.trim().length < 2}>
            {saving ? <LoaderCircle className="animate-spin" /> : null} Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------------------ Vidéos */

function VideosTab({ chapter }: { chapter: AdminChapter }) {
  const refresh = useRefresh(chapter.id);
  const [editing, setEditing] = useState<Video | "new" | null>(null);
  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing("new")}>
        <Plus /> Ajouter une vidéo
      </Button>
      <ul className="divide-y rounded-xl border bg-card">
        {chapter.videos.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Badge variant={v.source === "placeholder" ? "muted" : "default"}>
              {v.source === "youtube" ? "YouTube" : v.source === "upload" ? "Fichier" : "Emplacement"}
            </Badge>
            <span className="min-w-0 flex-1">
              {v.title}
              <span className="block text-xs text-muted-foreground">
                {v.channel}
                {v.verified_at ? `, vérifiée le ${new Date(v.verified_at).toLocaleDateString("fr-FR")}` : v.source === "youtube" ? ", non vérifiée" : ""}
              </span>
            </span>
            <Button size="sm" variant="ghost" onClick={() => setEditing(v)}>
              <Pencil /> Modifier
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Supprimer la vidéo ${v.title}`}
              onClick={async () => {
                if (window.confirm(`Supprimer la vidéo « ${v.title} » ?`) && (await attempt(() => api.del(`/admin/videos/${v.id}`), "Vidéo supprimée"))) refresh();
              }}
            >
              <Trash2 className="text-destructive" />
            </Button>
          </li>
        ))}
        {!chapter.videos.length ? <li className="p-4 text-sm text-muted-foreground">Aucune vidéo.</li> : null}
      </ul>
      {editing ? <VideoDialog chapterId={chapter.id} video={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} /> : null}
    </div>
  );
}

function VideoDialog({ chapterId, video, onClose, onSaved }: { chapterId: number; video: Video | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    title: video?.title ?? "",
    source: video?.source ?? ("youtube" as Video["source"]),
    url: video?.url ?? "",
    channel: video?.channel ?? "",
    duration_label: video?.duration_label ?? "",
    description: video?.description ?? "",
    verified: Boolean(video?.verified_at),
  });
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    setBusy(true);
    const data = new FormData();
    data.append("file", file);
    try {
      const res = await api.upload<{ url: string }>("/admin/uploads?kind=video", data);
      setForm((f) => ({ ...f, url: res.url, title: f.title || file.name.replace(/\.[^.]+$/, "") }));
      toast.success("Vidéo importée");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Import impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    const payload = { ...form, url: form.url || null, channel: form.channel || null, duration_label: form.duration_label || null };
    const ok = await attempt(
      () => (video ? api.put(`/admin/videos/${video.id}`, payload) : api.post(`/admin/chapters/${chapterId}/videos`, payload)),
      video ? "Vidéo enregistrée" : "Vidéo ajoutée",
    );
    setBusy(false);
    if (ok) {
      onSaved();
      onClose();
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{video ? "Modifier la vidéo" : "Nouvelle vidéo"}</DialogTitle>
          <DialogDescription>N'ajoutez un lien YouTube qu'après avoir vérifié qu'il est public et en français.</DialogDescription>
        </DialogHeader>
        <Field label="Source" htmlFor="v-source">
          <NativeSelect id="v-source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as Video["source"] })}>
            <option value="youtube">Lien YouTube</option>
            <option value="upload">Fichier vidéo original</option>
            <option value="placeholder">Emplacement réservé</option>
          </NativeSelect>
        </Field>
        <Field label="Titre" htmlFor="v-title">
          <Input id="v-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        {form.source === "youtube" ? (
          <Field label="Adresse de la vidéo" htmlFor="v-url">
            <Input id="v-url" placeholder="https://www.youtube.com/watch?v=…" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          </Field>
        ) : null}
        {form.source === "upload" ? (
          <Field label="Fichier (MP4, WebM ou MOV)" htmlFor="v-file" hint={form.url ? `Fichier actuel : ${form.url}` : undefined}>
            <Input id="v-file" type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </Field>
        ) : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Chaîne ou auteur" htmlFor="v-channel">
            <Input id="v-channel" value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} />
          </Field>
          <Field label="Durée" htmlFor="v-duration">
            <Input id="v-duration" placeholder="12 min" value={form.duration_label} onChange={(e) => setForm({ ...form, duration_label: e.target.value })} />
          </Field>
        </div>
        <Field label="Description" htmlFor="v-desc">
          <Textarea id="v-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        {form.source === "youtube" ? (
          <div className="flex items-center gap-3">
            <Switch id="v-verified" checked={form.verified} onCheckedChange={(v) => setForm({ ...form, verified: v })} />
            <Label htmlFor="v-verified">J'ai vérifié que la vidéo est accessible et en français</Label>
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={save} disabled={busy || form.title.trim().length < 2}>
            {busy ? <LoaderCircle className="animate-spin" /> : <Upload />} Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------------------ Exercices */

function ExercisesTab({ chapter }: { chapter: AdminChapter }) {
  const refresh = useRefresh(chapter.id);
  const [editing, setEditing] = useState<AdminExercise | "new" | null>(null);
  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing("new")}>
        <Plus /> Ajouter un exercice
      </Button>
      <ol className="divide-y rounded-xl border bg-card">
        {chapter.exercises.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-6 text-sm text-muted-foreground tabular">{e.order}</span>
            <span className="min-w-0 flex-1">{e.title}</span>
            <Badge variant="muted">{DIFFICULTY_LABELS[e.difficulty]}</Badge>
            {e.check_code ? <Badge variant="success">Tests automatiques</Badge> : null}
            <Button size="sm" variant="ghost" onClick={() => setEditing(e)}>
              <Pencil /> Modifier
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Supprimer l'exercice ${e.title}`}
              onClick={async () => {
                if (window.confirm(`Supprimer l'exercice « ${e.title} » ?`) && (await attempt(() => api.del(`/admin/exercises/${e.id}`), "Exercice supprimé"))) refresh();
              }}
            >
              <Trash2 className="text-destructive" />
            </Button>
          </li>
        ))}
        {!chapter.exercises.length ? <li className="p-4 text-sm text-muted-foreground">Aucun exercice.</li> : null}
      </ol>
      {editing ? <ExerciseDialog chapterId={chapter.id} exercise={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} /> : null}
    </div>
  );
}

function ExerciseDialog({ chapterId, exercise, onClose, onSaved }: { chapterId: number; exercise: AdminExercise | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    title: exercise?.title ?? "",
    difficulty: exercise?.difficulty ?? ("facile" as AdminExercise["difficulty"]),
    objective: exercise?.objective ?? "",
    statement_md: exercise?.statement_md ?? "",
    starter_code: exercise?.starter_code ?? "",
    hints: (exercise?.hints ?? []).join("\n"),
    solution_code: exercise?.solution_code ?? "",
    explanations: Object.entries(exercise?.solution_explanations ?? {})
      .map(([line, text]) => `${line} | ${text}`)
      .join("\n"),
    check_code: exercise?.check_code ?? "",
    dataset_url: exercise?.dataset_url ?? "",
    dataset_name: exercise?.dataset_name ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [key]: e.target.value });

  async function runTest() {
    setTest("Exécution de la solution et des tests…");
    const result = await getRunner().run(form.solution_code, { check: form.check_code || null });
    setTest(
      result.error ? `La solution échoue : ${result.error.split("\n").pop()}` : result.checkPassed === false ? `Les tests échouent : ${result.checkMessage}` : "La solution passe tous les tests.",
    );
  }

  async function uploadDataset(file: File) {
    const data = new FormData();
    data.append("file", file);
    try {
      const res = await api.upload<{ url: string; name: string }>("/admin/uploads?kind=dataset", data);
      setForm((f) => ({ ...f, dataset_url: res.url, dataset_name: res.name }));
      toast.success("Jeu de données importé");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Import impossible.");
    }
  }

  async function save() {
    setBusy(true);
    const explanations: Record<string, string> = {};
    form.explanations.split("\n").forEach((line) => {
      const match = /^\s*(\d+)\s*\|\s*(.+)$/.exec(line);
      if (match) explanations[match[1]] = match[2].trim();
    });
    const payload = {
      ...form,
      hints: linesToList(form.hints),
      solution_explanations: explanations,
      check_code: form.check_code.trim() || null,
      dataset_url: form.dataset_url || null,
      dataset_name: form.dataset_name || null,
    };
    const ok = await attempt(
      () => (exercise ? api.put(`/admin/exercises/${exercise.id}`, payload) : api.post(`/admin/chapters/${chapterId}/exercises`, payload)),
      exercise ? "Exercice enregistré" : "Exercice ajouté",
    );
    setBusy(false);
    if (ok) {
      onSaved();
      onClose();
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>{exercise ? "Modifier l'exercice" : "Nouvel exercice"}</DialogTitle>
          <DialogDescription>
            Les tests s'exécutent après le code de l'apprenant : <code>_sortie_</code> contient l'affichage, <code>_code_</code> le code soumis.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <Field label="Titre" htmlFor="e-title">
            <Input id="e-title" value={form.title} onChange={set("title")} />
          </Field>
          <Field label="Difficulté" htmlFor="e-difficulty">
            <NativeSelect id="e-difficulty" value={form.difficulty} onChange={set("difficulty")}>
              <option value="facile">Facile</option>
              <option value="intermediaire">Intermédiaire</option>
              <option value="avance">Avancé</option>
            </NativeSelect>
          </Field>
        </div>
        <Field label="Objectif" htmlFor="e-objective">
          <Input id="e-objective" value={form.objective} onChange={set("objective")} />
        </Field>
        <Field label="Énoncé (Markdown)" htmlFor="e-statement">
          <Textarea id="e-statement" rows={5} value={form.statement_md} onChange={set("statement_md")} />
        </Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Code de départ" htmlFor="e-starter">
            <Textarea id="e-starter" rows={8} className={mono} value={form.starter_code} onChange={set("starter_code")} />
          </Field>
          <Field label="Solution de référence" htmlFor="e-solution">
            <Textarea id="e-solution" rows={8} className={mono} value={form.solution_code} onChange={set("solution_code")} />
          </Field>
          <Field label="Explications ligne par ligne" hint="Une ligne par explication : numéro | texte" htmlFor="e-expl">
            <Textarea id="e-expl" rows={6} className={mono} value={form.explanations} onChange={set("explanations")} />
          </Field>
          <Field label="Tests automatiques (assert)" htmlFor="e-check">
            <Textarea id="e-check" rows={6} className={mono} value={form.check_code} onChange={set("check_code")} />
          </Field>
        </div>
        <Field label="Indices progressifs" hint="Un indice par ligne, du plus général au plus précis." htmlFor="e-hints">
          <Textarea id="e-hints" rows={3} value={form.hints} onChange={set("hints")} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Jeu de données" htmlFor="e-dataset" hint={form.dataset_url || "Aucun"}>
            <Input id="e-dataset" type="file" accept=".csv,.xlsx,.json,.parquet,.txt,.zip" onChange={(e) => e.target.files?.[0] && uploadDataset(e.target.files[0])} />
          </Field>
          <Field label="Nom affiché du fichier" htmlFor="e-dataset-name">
            <Input id="e-dataset-name" value={form.dataset_name} onChange={set("dataset_name")} />
          </Field>
        </div>
        {test ? <p className="rounded-md bg-muted px-3 py-2 text-sm">{test}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={runTest} disabled={!form.solution_code.trim()}>
            <FlaskConical /> Tester la solution
          </Button>
          <Button onClick={save} disabled={busy || form.title.trim().length < 2}>
            {busy ? <LoaderCircle className="animate-spin" /> : null} Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------------------ Quiz */

function QuizzesTab({ chapter }: { chapter: AdminChapter }) {
  const refresh = useRefresh(chapter.id);
  return (
    <div className="space-y-8">
      {(["validation", "final"] as const).map((kind) => {
        const quiz = chapter.quizzes.find((q) => q.kind === kind);
        return (
          <section key={kind}>
            <h2 className="mb-1 text-h4 font-semibold">{kind === "final" ? "Évaluation finale (bloquante)" : "Quiz de validation (formatif)"}</h2>
            <p className="mb-3 text-sm text-muted-foreground">
              {kind === "final"
                ? "Sa réussite au-dessus du seuil valide le chapitre et débloque le suivant."
                : "Corrigé immédiatement, il ne compte pas pour la validation."}
            </p>
            {quiz ? (
              <QuizEditor chapterId={chapter.id} quiz={quiz} onSaved={refresh} />
            ) : (
              <EmptyState title="Aucun quiz de ce type">
                <Button
                  className="mt-2"
                  onClick={async () => {
                    const ok = await attempt(
                      () =>
                        api.post(`/admin/chapters/${chapter.id}/quizzes`, {
                          kind,
                          title: kind === "final" ? "Évaluation finale du chapitre" : "Quiz de validation",
                          questions: [],
                        }),
                      "Quiz créé",
                    );
                    if (ok) refresh();
                  }}
                >
                  <Plus /> Créer le quiz
                </Button>
              </EmptyState>
            )}
          </section>
        );
      })}
    </div>
  );
}

const emptyQuestion = (): AdminQuestion => ({
  type: "single",
  prompt_md: "",
  code: null,
  explanation_md: "",
  review_kind: null,
  points: 1,
  choices: [
    { text: "", is_correct: true },
    { text: "", is_correct: false },
  ],
});

function QuizEditor({ chapterId, quiz, onSaved }: { chapterId: number; quiz: AdminQuiz; onSaved: () => void }) {
  const [title, setTitle] = useState(quiz.title);
  const [description, setDescription] = useState(quiz.description);
  const [questions, setQuestions] = useState<AdminQuestion[]>(quiz.questions);
  const [saving, setSaving] = useState(false);

  const update = (index: number, patch: Partial<AdminQuestion>) => setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, ...patch } : q)));

  function setCorrect(qi: number, ci: number) {
    const q = questions[qi];
    const choices = q.choices.map((c, i) =>
      q.type === "multiple" ? (i === ci ? { ...c, is_correct: !c.is_correct } : c) : { ...c, is_correct: i === ci },
    );
    update(qi, { choices });
  }

  async function save() {
    setSaving(true);
    const ok = await attempt(
      () =>
        api.put(`/admin/quizzes/${quiz.id}`, {
          kind: quiz.kind,
          title,
          description,
          questions: questions.map((q) => ({ ...q, code: q.code?.trim() ? q.code : null, choices: q.choices.map(({ text, is_correct }) => ({ text, is_correct })) })),
        }),
      "Quiz enregistré",
    );
    setSaving(false);
    if (ok) onSaved();
  }

  return (
    <div className="space-y-4 rounded-xl border bg-card p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Titre" htmlFor={`qt-${quiz.id}`}>
          <Input id={`qt-${quiz.id}`} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Description" htmlFor={`qd-${quiz.id}`}>
          <Input id={`qd-${quiz.id}`} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </div>
      <ol className="space-y-4">
        {questions.map((q, qi) => (
          <li key={qi} className="rounded-lg border p-4">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold">Question {qi + 1}</span>
              <NativeSelect
                className="h-8 w-48"
                value={q.type}
                onChange={(e) => {
                  const type = e.target.value as AdminQuestion["type"];
                  const choices = type === "truefalse" ? [{ text: "Vrai", is_correct: true }, { text: "Faux", is_correct: false }] : q.choices;
                  update(qi, { type, choices });
                }}
                aria-label="Type de question"
              >
                <option value="single">Réponse unique</option>
                <option value="multiple">Choix multiples</option>
                <option value="truefalse">Vrai ou faux</option>
              </NativeSelect>
              <NativeSelect
                className="h-8 w-56"
                value={q.review_kind ?? ""}
                onChange={(e) => update(qi, { review_kind: (e.target.value || null) as LessonKind | null })}
                aria-label="Section à revoir en cas d'erreur"
              >
                <option value="">Section à revoir : aucune</option>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    À revoir : {LESSON_KIND_LABELS[k]}
                  </option>
                ))}
              </NativeSelect>
              <Button size="sm" variant="ghost" className="ml-auto text-destructive" onClick={() => setQuestions(questions.filter((_, i) => i !== qi))}>
                <Trash2 /> Retirer
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Textarea rows={2} placeholder="Énoncé (Markdown)" value={q.prompt_md} onChange={(e) => update(qi, { prompt_md: e.target.value })} aria-label="Énoncé" />
              <Textarea rows={2} className={mono} placeholder="Code affiché (facultatif)" value={q.code ?? ""} onChange={(e) => update(qi, { code: e.target.value })} aria-label="Code affiché" />
            </div>
            <ul className="mt-3 space-y-2">
              {q.choices.map((c, ci) => (
                <li key={ci} className="flex items-center gap-2">
                  <input
                    type={q.type === "multiple" ? "checkbox" : "radio"}
                    name={`correct-${quiz.id}-${qi}`}
                    checked={c.is_correct}
                    onChange={() => setCorrect(qi, ci)}
                    className="size-4 accent-[var(--success)]"
                    aria-label={`Réponse ${ci + 1} correcte`}
                  />
                  <Input
                    className="h-9"
                    value={c.text}
                    onChange={(e) => update(qi, { choices: q.choices.map((x, i) => (i === ci ? { ...x, text: e.target.value } : x)) })}
                    placeholder={`Réponse ${ci + 1}`}
                    disabled={q.type === "truefalse"}
                  />
                  {q.type !== "truefalse" && q.choices.length > 2 ? (
                    <Button size="icon" variant="ghost" onClick={() => update(qi, { choices: q.choices.filter((_, i) => i !== ci) })} aria-label="Retirer la réponse">
                      <Trash2 />
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            {q.type !== "truefalse" ? (
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => update(qi, { choices: [...q.choices, { text: "", is_correct: false }] })}>
                <Plus /> Réponse
              </Button>
            ) : null}
            <Textarea
              rows={2}
              className="mt-3"
              placeholder="Explication affichée dans la correction"
              value={q.explanation_md}
              onChange={(e) => update(qi, { explanation_md: e.target.value })}
              aria-label="Explication"
            />
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setQuestions([...questions, emptyQuestion()])}>
          <Plus /> Ajouter une question
        </Button>
        <Button onClick={save} disabled={saving}>
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />} Enregistrer le quiz ({questions.length} questions)
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Chapitre {chapterId} : les tentatives déjà passées conservent leur score.</p>
    </div>
  );
}

/* ------------------------------------------------------------------------------------ TP et projets */

function AssignmentsTab({ chapter }: { chapter: AdminChapter }) {
  const refresh = useRefresh(chapter.id);
  const [editing, setEditing] = useState<AdminAssignment | "new" | null>(null);
  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing("new")}>
        <Plus /> Ajouter un TP ou un projet
      </Button>
      <ul className="divide-y rounded-xl border bg-card">
        {chapter.assignments.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Badge variant="muted">{a.kind === "tp" ? "TP" : "Projet"}</Badge>
            <span className="min-w-0 flex-1">{a.title}</span>
            <Button size="sm" variant="ghost" onClick={() => setEditing(a)}>
              <Pencil /> Modifier
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Supprimer ${a.title}`}
              onClick={async () => {
                if (window.confirm(`Supprimer « ${a.title} » et ses rendus ?`) && (await attempt(() => api.del(`/admin/assignments/${a.id}`), "Supprimé"))) refresh();
              }}
            >
              <Trash2 className="text-destructive" />
            </Button>
          </li>
        ))}
        {!chapter.assignments.length ? <li className="p-4 text-sm text-muted-foreground">Aucun TP ni projet.</li> : null}
      </ul>
      {editing ? (
        <AssignmentDialog chapterId={chapter.id} assignment={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />
      ) : null}
    </div>
  );
}

function AssignmentDialog({ chapterId, assignment, onClose, onSaved }: { chapterId: number; assignment: AdminAssignment | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    kind: (assignment?.kind === "projet_module" ? "projet" : assignment?.kind) ?? "tp",
    title: assignment?.title ?? "",
    context_md: assignment?.context_md ?? "",
    objectives: (assignment?.objectives ?? []).join("\n"),
    steps: (assignment?.steps ?? []).map((s) => `${s.title} | ${s.instructions.replace(/\n/g, " ")}`).join("\n"),
    deliverables: (assignment?.deliverables ?? []).join("\n"),
    criteria: (assignment?.criteria ?? []).map((c) => `${c.label} | ${c.points}`).join("\n"),
    dataset_url: assignment?.dataset_url ?? "",
    dataset_name: assignment?.dataset_name ?? "",
    solution_md: assignment?.solution_md ?? "",
    estimated_hours: assignment?.estimated_hours ?? 2,
  });
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [key]: e.target.value });

  async function save() {
    setBusy(true);
    const payload = {
      ...form,
      objectives: linesToList(form.objectives),
      deliverables: linesToList(form.deliverables),
      steps: linesToList(form.steps).map((line) => {
        const [title, ...rest] = line.split("|");
        return { title: title.trim(), instructions: rest.join("|").trim() };
      }),
      criteria: linesToList(form.criteria).map((line) => {
        const [label, points] = line.split("|");
        return { label: label.trim(), points: Number(points) || 0 };
      }),
      dataset_url: form.dataset_url || null,
      dataset_name: form.dataset_name || null,
      estimated_hours: Number(form.estimated_hours) || 1,
    };
    const ok = await attempt(
      () => (assignment ? api.put(`/admin/assignments/${assignment.id}`, payload) : api.post(`/admin/chapters/${chapterId}/assignments`, payload)),
      assignment ? "Enregistré" : "Ajouté",
    );
    setBusy(false);
    if (ok) {
      onSaved();
      onClose();
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>{assignment ? "Modifier" : "Nouveau TP ou projet"}</DialogTitle>
          <DialogDescription>Les listes se saisissent une entrée par ligne ; étapes et critères avec un séparateur « | ».</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[10rem_minmax(0,1fr)_8rem]">
          <Field label="Type" htmlFor="a-kind">
            <NativeSelect id="a-kind" value={form.kind} onChange={set("kind")}>
              <option value="tp">TP</option>
              <option value="projet">Projet</option>
            </NativeSelect>
          </Field>
          <Field label="Titre" htmlFor="a-title">
            <Input id="a-title" value={form.title} onChange={set("title")} />
          </Field>
          <Field label="Durée (h)" htmlFor="a-hours">
            <Input id="a-hours" type="number" min={1} value={form.estimated_hours} onChange={set("estimated_hours")} />
          </Field>
        </div>
        <Field label="Contexte et consignes (Markdown)" htmlFor="a-context">
          <Textarea id="a-context" rows={6} value={form.context_md} onChange={set("context_md")} />
        </Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Objectifs" htmlFor="a-obj">
            <Textarea id="a-obj" rows={3} value={form.objectives} onChange={set("objectives")} />
          </Field>
          <Field label="Livrables" htmlFor="a-deliv">
            <Textarea id="a-deliv" rows={3} value={form.deliverables} onChange={set("deliverables")} />
          </Field>
          <Field label="Étapes" hint="Titre | consignes" htmlFor="a-steps">
            <Textarea id="a-steps" rows={4} value={form.steps} onChange={set("steps")} />
          </Field>
          <Field label="Grille d'évaluation" hint="Critère | points" htmlFor="a-criteria">
            <Textarea id="a-criteria" rows={4} value={form.criteria} onChange={set("criteria")} />
          </Field>
        </div>
        <Field label="Corrigé (Markdown)" htmlFor="a-solution">
          <Textarea id="a-solution" rows={6} className={mono} value={form.solution_md} onChange={set("solution_md")} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={save} disabled={busy || form.title.trim().length < 2}>
            {busy ? <LoaderCircle className="animate-spin" /> : null} Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
