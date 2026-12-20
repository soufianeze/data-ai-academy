"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import type { User } from "@/lib/types";

// Comptes d'apprenants fictifs créés par les données de démonstration.
// Le compte administrateur n'apparaît qu'en développement : en ligne, son mot de passe est personnel.
const DEMO_ACCOUNTS = [
  { label: "Nouvel apprenant", email: "apprenant@academy.example", password: "Demo123!" },
  { label: "Apprenante avancée", email: "yasmine@academy.example", password: "Demo123!" },
  ...(process.env.NODE_ENV === "development"
    ? [{ label: "Administrateur", email: "admin@academy.example", password: "Admin123!" }]
    : []),
];

function safeNext(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { user } = await api.post<{ user: User }>("/auth/login", { email, password });
      router.replace(safeNext(search.get("suivant")) ?? (user.role === "admin" ? "/admin" : "/tableau-de-bord"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Connexion impossible.");
      setLoading(false);
    }
  }

  return (
    <>
      <h1 className="font-wide text-h2 font-bold">Se connecter</h1>
      <p className="mt-2 text-muted-foreground">Reprenez votre parcours là où vous l'avez laissé.</p>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <Field label="Adresse e-mail" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required aria-invalid={Boolean(error)} />
        </Field>
        <Field label="Mot de passe" htmlFor="password">
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            aria-invalid={Boolean(error)}
          />
        </Field>
        {error ? (
          <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={loading || !email || !password}>
          {loading ? <LoaderCircle className="animate-spin" /> : null} Se connecter
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="font-medium text-primary hover:underline">
          Créer un compte
        </Link>
      </p>

      {process.env.NEXT_PUBLIC_DEMO_MODE !== "false" ? (
        <section className="mt-10 rounded-lg border border-dashed p-4" aria-label="Comptes de démonstration">
          <p className="text-sm font-medium">Comptes de démonstration</p>
          <ul className="mt-2 divide-y text-sm">
            {DEMO_ACCOUNTS.map((account) => (
              <li key={account.email} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block font-medium">{account.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{account.email}</span>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                  }}
                >
                  Utiliser
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
