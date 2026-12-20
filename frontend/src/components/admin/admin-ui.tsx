"use client";

import { ShieldAlert } from "lucide-react";

import { EmptyState } from "@/components/ui/misc";
import { useMe } from "@/lib/queries";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const me = useMe();
  if (!me.data) return null;
  if (me.data.role !== "admin") {
    return (
      <EmptyState icon={<ShieldAlert />} title="Espace réservé aux administrateurs">
        Votre compte n'a pas les droits nécessaires. Demandez à un administrateur de vous les attribuer.
      </EmptyState>
    );
  }
  return <>{children}</>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        <h1 className="font-wide text-h1 font-bold">{title}</h1>
        {description ? <p className="mt-2 text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

/** Champ « une valeur par ligne » pour les listes (objectifs, livrables, indices…). */
export function linesToList(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}
