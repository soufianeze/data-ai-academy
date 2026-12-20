import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import type { ChapterStatus, LessonKind, ModuleStatus } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

export function formatMinutes(minutes: number): string {
  return formatDuration(minutes * 60);
}

export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return "";
  const date = new Date(value);
  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function formatShortDate(value: string): string {
  return new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export function formatScore(score: number | null | undefined): string {
  if (score === null || score === undefined) return "";
  return `${Number.isInteger(score) ? score : score.toFixed(1).replace(".", ",")} %`;
}

export const STATUS_LABELS: Record<ChapterStatus, string> = {
  locked: "Verrouillé",
  coming_soon: "Débloqué, contenu en préparation",
  available: "Disponible",
  in_progress: "En cours",
  validated: "Validé",
};

export const MODULE_STATUS_LABELS: Record<ModuleStatus, string> = {
  locked: "Verrouillé",
  available: "Disponible",
  in_progress: "En cours",
  completed: "Terminé",
};

export const LESSON_KIND_LABELS: Record<LessonKind, string> = {
  objectifs: "Objectifs pédagogiques",
  theorie: "Introduction théorique",
  explications: "Explications et exemples",
  videos: "Vidéos explicatives",
  code: "Code commenté",
  demo: "Démonstrations",
  exercices: "Exercices progressifs",
  quiz: "Quiz de validation",
  tp: "TP pratique",
  correction: "Correction détaillée",
  projet: "Projet pratique",
  evaluation: "Évaluation finale",
};

export const DIFFICULTY_LABELS = { facile: "Facile", intermediaire: "Intermédiaire", avance: "Avancé" } as const;

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function firstName(name: string): string {
  return name.split(/\s+/)[0] ?? name;
}
