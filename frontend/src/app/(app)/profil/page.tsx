"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, LoaderCircle, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { api, ApiError } from "@/lib/api";
import { keys, useMe } from "@/lib/queries";
import { formatDate } from "@/lib/utils";

export default function ProfilePage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const certificate = useQuery({
    queryKey: keys.certificate,
    queryFn: () =>
      api.get<{ eligible: boolean; progress_pct: number; remaining_chapters: number; certificate: { code: string; issued_at: string } | null }>(
        "/certificates/me",
      ),
  });
  const [name, setName] = useState<string | null>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState<"name" | "password" | null>(null);
  if (!me.data) return null;

  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    setBusy("name");
    try {
      await api.patch("/auth/me", { full_name: name ?? me.data!.full_name });
      await queryClient.invalidateQueries({ queryKey: keys.me });
      toast.success("Nom mis à jour");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Enregistrement impossible.");
    } finally {
      setBusy(null);
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setBusy("password");
    try {
      await api.post("/auth/me/password", { current_password: current, new_password: next });
      setCurrent("");
      setNext("");
      toast.success("Mot de passe modifié");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Modification impossible.");
    } finally {
      setBusy(null);
    }
  }

  const cert = certificate.data;
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-wide text-h1 font-bold">Profil et certificat</h1>
        <p className="mt-1 text-muted-foreground">
          {me.data.email}, inscrit le {formatDate(me.data.created_at)}
        </p>
      </header>

      <section className="rounded-xl border bg-card p-6">
        <h2 className="text-h4 font-semibold">Certificat de fin de formation</h2>
        {cert?.eligible ? (
          <div className="mt-3 space-y-3">
            <p>Vous avez validé l'intégralité du bootcamp. Votre certificat est prêt.</p>
            {cert.certificate ? (
              <p className="text-sm text-muted-foreground">
                Code de vérification : <span className="font-mono">{cert.certificate.code}</span>
              </p>
            ) : null}
            <Button asChild>
              <a href="/api/certificates/me/pdf">
                <Download /> Télécharger le certificat (PDF)
              </a>
            </Button>
          </div>
        ) : (
          <div className="mt-3 max-w-xl space-y-3">
            <p className="flex items-center gap-2 text-muted-foreground">
              <Lock className="size-4" /> Le certificat se débloque une fois tous les chapitres validés.
            </p>
            <Progress value={cert?.progress_pct ?? 0} />
            <p className="text-sm text-muted-foreground">
              {cert ? `${cert.progress_pct.toLocaleString("fr-FR")} % du parcours validé, ${cert.remaining_chapters} chapitres restants.` : ""}
            </p>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={saveName} className="space-y-4 rounded-xl border bg-card p-6">
          <h2 className="text-h4 font-semibold">Informations</h2>
          <Field label="Nom complet" htmlFor="full-name" hint="Il figure sur votre certificat.">
            <Input id="full-name" value={name ?? me.data.full_name} onChange={(e) => setName(e.target.value)} minLength={2} required />
          </Field>
          <Button type="submit" disabled={busy !== null}>
            {busy === "name" ? <LoaderCircle className="animate-spin" /> : null} Enregistrer
          </Button>
        </form>

        <form onSubmit={changePassword} className="space-y-4 rounded-xl border bg-card p-6">
          <h2 className="text-h4 font-semibold">Mot de passe</h2>
          <Field label="Mot de passe actuel" htmlFor="current-password">
            <Input id="current-password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </Field>
          <Field label="Nouveau mot de passe" htmlFor="new-password" hint="8 caractères minimum, avec au moins une lettre et un chiffre.">
            <Input id="new-password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} minLength={8} required />
          </Field>
          <Button type="submit" disabled={busy !== null}>
            {busy === "password" ? <LoaderCircle className="animate-spin" /> : null} Modifier le mot de passe
          </Button>
        </form>
      </div>
    </div>
  );
}
