"use client";

import { Check, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const rules = [
    { ok: password.length >= 8, label: "8 caractères minimum" },
    { ok: /[a-zA-ZÀ-ÿ]/.test(password), label: "au moins une lettre" },
    { ok: /\d/.test(password), label: "au moins un chiffre" },
  ];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.post("/auth/register", { full_name: fullName, email, password });
      router.replace("/tableau-de-bord");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Inscription impossible.");
      setLoading(false);
    }
  }

  return (
    <>
      <h1 className="font-wide text-h2 font-bold">Créer un compte</h1>
      <p className="mt-2 text-muted-foreground">Le premier chapitre est accessible dès votre inscription.</p>
      <form onSubmit={submit} className="mt-8 space-y-5">
        <Field label="Nom complet" htmlFor="full-name" hint="Il figurera sur votre certificat.">
          <Input id="full-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />
        </Field>
        <Field label="Adresse e-mail" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Mot de passe" htmlFor="password">
          <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </Field>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {rules.map((r) => (
            <li key={r.label} className={cn("flex items-center gap-1", r.ok ? "text-success" : "text-muted-foreground")}>
              <Check className={cn("size-3.5", !r.ok && "opacity-30")} /> {r.label}
            </li>
          ))}
        </ul>
        {error ? (
          <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={loading || !rules.every((r) => r.ok) || !fullName || !email}>
          {loading ? <LoaderCircle className="animate-spin" /> : null} Créer mon compte
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="font-medium text-primary hover:underline">
          Se connecter
        </Link>
      </p>
    </>
  );
}
