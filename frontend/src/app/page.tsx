"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Code2, FileCheck2, Lock, Play } from "lucide-react";
import Link from "next/link";

import { Brand } from "@/components/brand";
import { CodeBlock } from "@/components/learning/code-block";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { moduleIcon, PHASES } from "@/lib/icons";
import { LESSON_KIND_LABELS } from "@/lib/utils";

interface PublicModule {
  order: number;
  week: number;
  title: string;
  icon: string;
  color: string;
  description_md: string;
  duration_hours: number;
  skills: string[];
  chapters_count: number;
  project: string | null;
}

const SECTIONS = Object.values(LESSON_KIND_LABELS);

const SAMPLE = `ventes = [1250.0, 980.5, 1430.0, 760.0, 2110.0]
total = 0
for montant in ventes:
    total += montant
print(f"Chiffre d'affaires : {total:.2f} MAD")`;

export default function HomePage() {
  const programme = useQuery({ queryKey: ["public-programme"], queryFn: () => api.get<PublicModule[]>("/public/programme") });
  const modules = programme.data ?? [];
  const chapters = modules.reduce((sum, m) => sum + m.chapters_count, 0);

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-[1240px] items-center justify-between px-6 py-5">
        <Brand />
        <nav className="flex items-center gap-1 sm:gap-2">
          <Button asChild variant="ghost" className="px-3 sm:px-4">
            <Link href="/connexion">Se connecter</Link>
          </Button>
          {/* Sur les plus petits écrans, l'appel « Commencer le premier chapitre » du bandeau suffit. */}
          <Button asChild className="hidden min-[400px]:inline-flex">
            <Link href="/inscription">Créer un compte</Link>
          </Button>
        </nav>
      </header>

      <main>
        {/* Le parcours lui-même est l'image d'ouverture : 12 étapes sur papier millimétré. */}
        <section className="blueprint border-y">
          <div className="mx-auto max-w-[1240px] px-6 pb-16 pt-14 lg:pt-20">
            <h1 className="max-w-4xl font-wide text-[2.6rem] font-bold leading-[1.04] sm:text-display lg:text-[3.8rem]">
              Douze semaines pour passer d'un premier script Python à des agents IA en production.
            </h1>
            <p className="mt-6 max-w-2xl text-[1.12rem] leading-relaxed text-muted-foreground">
              Un bootcamp intensif en Data Science, Machine Learning et AI Engineering, entièrement en français. Chaque chapitre se débloque quand le
              précédent est réellement maîtrisé.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/inscription">Commencer le premier chapitre</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/connexion">J'ai déjà un compte</Link>
              </Button>
            </div>

            <ol className="mt-16 grid grid-cols-1 gap-x-3 gap-y-8 sm:grid-cols-2 lg:grid-cols-4" aria-label="Les quatre étapes du parcours">
              {PHASES.map((phase, p) => (
                <li key={phase.label}>
                  <p className="mb-3 text-sm font-semibold">
                    {phase.label}
                    <span className="ml-2 font-normal text-muted-foreground">
                      semaines {phase.modules[0]} à {phase.modules[phase.modules.length - 1]}
                    </span>
                  </p>
                  <ol className="relative space-y-2 border-l-2 border-primary/30 pl-5">
                    {phase.modules.map((order) => {
                      const m = modules.find((x) => x.order === order);
                      const first = p === 0 && order === 1;
                      return (
                        <li key={order} className="relative">
                          <span
                            className={`absolute -left-[27px] top-1.5 size-3 rounded-full border-2 ${first ? "border-signal bg-signal" : "border-primary bg-background"}`}
                            aria-hidden
                          />
                          <p className="text-[0.95rem] leading-snug">
                            <span className="mr-1.5 text-muted-foreground tabular">{String(order).padStart(2, "0")}</span>
                            {m?.title ?? "…"}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid grid-cols-1 max-w-[1240px] gap-12 px-6 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <h2 className="font-wide text-h2 font-bold">Une progression que l'on ne peut pas sauter</h2>
            <p className="mt-4 max-w-xl text-muted-foreground">
              Le premier chapitre est ouvert dès l'inscription. Les suivants restent verrouillés jusqu'à ce que vous ayez terminé les sections du
              chapitre en cours et réussi son évaluation finale.
            </p>
            <ol className="mt-8 space-y-6">
              {[
                { icon: Play, title: "Suivez les 12 sections du chapitre", text: "Théorie, vidéos, code commenté, démonstrations, exercices, TP et projet." },
                { icon: FileCheck2, title: "Réussissez l'évaluation finale", text: "Score minimum de 80 % par défaut. En cas d'échec, revoyez les sections indiquées et retentez." },
                { icon: Check, title: "Le chapitre suivant se débloque", text: "Votre score, la date de validation et l'historique des tentatives sont conservés." },
              ].map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-primary font-semibold text-primary tabular">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-semibold">{step.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-xl border bg-card p-6">
            <p className="text-sm font-semibold">Les sections de chaque chapitre</p>
            <ol className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {SECTIONS.map((label, i) => (
                <li key={label} className="flex items-center gap-3 text-[0.95rem]">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border text-[0.7rem] font-semibold text-muted-foreground tabular">
                    {i + 1}
                  </span>
                  {label}
                  {i === SECTIONS.length - 1 ? <Lock className="size-3.5 text-muted-foreground" /> : null}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-y bg-card">
          <div className="mx-auto grid grid-cols-1 max-w-[1240px] items-center gap-12 px-6 py-20 lg:grid-cols-2">
            <div>
              <Code2 className="size-7 text-primary" />
              <h2 className="mt-4 font-wide text-h2 font-bold">Pratiquer sans rien installer</h2>
              <p className="mt-4 max-w-xl text-muted-foreground">
                Chaque exercice s'exécute dans un éditeur Python intégré au navigateur, avec des tests automatiques, des indices progressifs, un jeu
                de données téléchargeable et une correction expliquée ligne par ligne.
              </p>
            </div>
            <CodeBlock code={SAMPLE} />
          </div>
        </section>

        <section className="mx-auto max-w-[1240px] px-6 py-20">
          <h2 className="font-wide text-h2 font-bold">Le programme</h2>
          <p className="mt-2 text-muted-foreground">
            {modules.length || 12} modules, {chapters || "81"} chapitres, un projet majeur par module.
          </p>
          <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((m) => {
              const Icon = moduleIcon(m.icon);
              return (
                <li key={m.order} className="flex flex-col rounded-xl border bg-card p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg text-white" style={{ backgroundColor: m.color }}>
                      <Icon className="size-4" />
                    </span>
                    <span className="text-sm text-muted-foreground">Semaine {m.week}</span>
                  </div>
                  <h3 className="mt-3 font-semibold leading-snug">{m.title}</h3>
                  <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{m.description_md}</p>
                  {m.project ? <p className="mt-auto pt-4 text-sm">Projet : {m.project}</p> : null}
                </li>
              );
            })}
          </ul>
          <div className="mt-12">
            <Button asChild size="lg">
              <Link href="/inscription">Créer mon compte</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground">
          <Brand />
          <p>Bootcamp Data Science et AI Engineering, 12 semaines, entièrement en français.</p>
        </div>
      </footer>
    </div>
  );
}
