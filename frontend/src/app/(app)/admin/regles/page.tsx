"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AdminGuard, PageHeader } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { api, ApiError } from "@/lib/api";
import { keys, useRules } from "@/lib/queries";
import type { ValidationRules } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const ACTIONS: Record<string, string> = {
  "rules.update": "Règles de validation modifiées",
  "chapter.unlock": "Chapitre débloqué manuellement",
  "chapter.relock": "Déblocage manuel annulé",
  "chapter.threshold": "Seuil d'un chapitre modifié",
  "chapter.update": "Chapitre modifié",
  "chapter.create": "Chapitre créé",
  "chapter.delete": "Chapitre supprimé",
  "module.create": "Module créé",
  "module.update": "Module modifié",
  "module.delete": "Module supprimé",
  "lesson.create": "Leçon ajoutée",
  "lesson.update": "Leçon modifiée",
  "lesson.delete": "Leçon supprimée",
  "video.create": "Vidéo ajoutée",
  "video.update": "Vidéo modifiée",
  "video.delete": "Vidéo supprimée",
  "exercise.create": "Exercice ajouté",
  "exercise.update": "Exercice modifié",
  "exercise.delete": "Exercice supprimé",
  "quiz.create": "Quiz créé",
  "quiz.update": "Quiz modifié",
  "quiz.delete": "Quiz supprimé",
  "assignment.create": "TP ou projet ajouté",
  "assignment.update": "TP ou projet modifié",
  "assignment.delete": "TP ou projet supprimé",
  "submission.review": "Rendu corrigé",
  "user.update": "Compte modifié",
  upload: "Fichier importé",
};

const SWITCHES: { key: keyof ValidationRules; label: string; hint: string }[] = [
  { key: "require_all_lessons", label: "Leçons obligatoires avant l'évaluation", hint: "L'évaluation finale n'est accessible qu'une fois toutes les sections terminées." },
  { key: "sequential_unlock", label: "Déblocage séquentiel", hint: "Désactivé, tous les chapitres publiés deviennent accessibles." },
  { key: "shuffle_questions", label: "Mélanger questions et réponses", hint: "L'ordre change à chaque tentative pour limiter la mémorisation." },
  { key: "reveal_answers_on_fail", label: "Montrer les bonnes réponses en cas d'échec", hint: "Sinon, seules les questions manquées et les sections à revoir sont indiquées." },
];

export default function RulesPage() {
  return (
    <AdminGuard>
      <Rules />
    </AdminGuard>
  );
}

function Rules() {
  const rules = useRules();
  const queryClient = useQueryClient();
  const audit = useQuery({
    queryKey: keys.admin.audit,
    queryFn: () => api.get<{ id: number; action: string; actor: string | null; payload: Record<string, unknown>; created_at: string }[]>("/admin/audit"),
  });
  const [form, setForm] = useState<ValidationRules | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (rules.data) setForm(rules.data);
  }, [rules.data]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      await api.put("/admin/rules", form);
      toast.success("Règles enregistrées", { description: "Elles s'appliquent immédiatement à toutes les prochaines tentatives." });
      queryClient.invalidateQueries({ queryKey: keys.admin.rules });
      queryClient.invalidateQueries({ queryKey: keys.admin.audit });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  if (!form) return <Skeleton className="h-96 w-full" />;
  const set = <K extends keyof ValidationRules>(key: K, value: ValidationRules[K]) => setForm({ ...form, [key]: value });

  return (
    <div>
      <PageHeader
        title="Règles de validation"
        description="Paramètres globaux appliqués à tous les chapitres. Un seuil propre à un chapitre se règle dans l'éditeur de contenus."
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <form onSubmit={save} className="space-y-6 rounded-xl border bg-card p-6">
          {/* Sous-grille : libellés, champs et aides restent alignés même si un libellé passe sur deux lignes. */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 sm:grid-rows-[auto_auto_auto] sm:gap-y-0">
            <div className="grid grid-cols-1 gap-2 sm:row-span-3 sm:grid-rows-subgrid">
              <Label htmlFor="threshold" className="self-end leading-snug">Score minimum (%)</Label>
              <Input id="threshold" type="number" min={0} max={100} value={form.pass_threshold} onChange={(e) => set("pass_threshold", Number(e.target.value))} />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:row-span-3 sm:grid-rows-subgrid">
              <Label htmlFor="max-attempts" className="self-end leading-snug">Tentatives maximum</Label>
              <Input id="max-attempts" type="number" min={0} max={100} value={form.max_attempts} onChange={(e) => set("max_attempts", Number(e.target.value))} />
              <p className="text-xs text-muted-foreground">0 = illimité</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:row-span-3 sm:grid-rows-subgrid">
              <Label htmlFor="cooldown" className="self-end leading-snug">Délai après un échec (min)</Label>
              <Input id="cooldown" type="number" min={0} max={1440} value={form.cooldown_minutes} onChange={(e) => set("cooldown_minutes", Number(e.target.value))} />
              <p className="text-xs text-muted-foreground">0 = aucun délai</p>
            </div>
          </div>
          <div className="divide-y rounded-lg border">
            {SWITCHES.map((s) => (
              <div key={s.key} className="flex items-start justify-between gap-4 p-4">
                <div>
                  <Label htmlFor={s.key}>{s.label}</Label>
                  <p className="mt-1 text-sm text-muted-foreground">{s.hint}</p>
                </div>
                <Switch id={s.key} checked={Boolean(form[s.key])} onCheckedChange={(v) => set(s.key, v as never)} />
              </div>
            ))}
          </div>
          <Button type="submit" disabled={saving}>
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />} Enregistrer les règles
          </Button>
        </form>

        <section className="rounded-xl border bg-card p-6">
          <h2 className="font-semibold">Journal d'administration</h2>
          <p className="mb-4 text-sm text-muted-foreground">Les 100 dernières actions.</p>
          <ul className="max-h-[32rem] divide-y overflow-y-auto">
            {(audit.data ?? []).map((log) => (
              <li key={log.id} className="py-2.5 text-sm">
                <p className="font-medium">{ACTIONS[log.action] ?? log.action}</p>
                <p className="text-xs text-muted-foreground">
                  {log.actor ?? "Système"}, {formatDate(log.created_at, true)}
                  {typeof log.payload?.chapter === "string" ? `, ${log.payload.chapter}` : ""}
                </p>
              </li>
            ))}
            {audit.data && !audit.data.length ? <li className="py-2.5 text-sm text-muted-foreground">Aucune action enregistrée.</li> : null}
          </ul>
        </section>
      </div>
    </div>
  );
}
