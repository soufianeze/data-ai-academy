"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  ChevronDown,
  CircleCheck,
  Download,
  ExternalLink,
  Eye,
  Film,
  Lightbulb,
  Lock,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";

import { highlight } from "@/components/learning/code-block";
import { isLongCode, Markdown } from "@/components/learning/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/misc";
import { api, apiUrl } from "@/lib/api";
import type { RunResult } from "@/lib/python";
import { keys, useCorrections } from "@/lib/queries";
import type { Badge as BadgeT, ChapterDetail, Corrections, Exercise, Video } from "@/lib/types";
import { cn, DIFFICULTY_LABELS, formatDate } from "@/lib/utils";

const CodeRunner = dynamic(() => import("@/components/learning/code-runner").then((m) => m.CodeRunner), {
  ssr: false,
  loading: () => <Skeleton className="h-48 w-full" />,
});

export function announceBadges(badges?: BadgeT[]) {
  badges?.forEach((b) => toast.success(`Badge obtenu : ${b.title}`, { description: b.description }));
}

export function InlineMarkdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      components={{
        p: ({ children: c }) => <>{c}</>,
        code: ({ children: c }) => (
          <code className={cn("rounded bg-muted px-1 py-0.5 font-mono text-[0.86em]", isLongCode(c) && "code-long")}>{c}</code>
        ),
      }}
    >
      {children}
    </ReactMarkdown>
  );
}

/* ----------------------------------------------------------------------------------- Vidéos */

export function VideosSection({ videos }: { videos: Video[] }) {
  if (!videos.length) {
    return <p className="text-sm text-muted-foreground">Aucune vidéo n'est encore associée à ce chapitre.</p>;
  }
  return (
    <div className="grid grid-cols-1 gap-6">
      {videos.map((video, index) => (
        <article key={video.id} className="overflow-hidden rounded-lg border bg-card">
          {video.source === "youtube" && video.youtube_id ? (
            <div className="relative aspect-video bg-[#050b1c]">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${video.youtube_id}?rel=0`}
                title={video.title}
                loading="lazy"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 size-full"
              />
            </div>
          ) : video.source === "upload" && video.url ? (
            <video controls preload="metadata" className="aspect-video w-full bg-black" src={apiUrl(video.url)}>
              <track kind="captions" />
            </video>
          ) : (
            <div className="blueprint flex aspect-video flex-col items-center justify-center gap-2 border-b border-dashed px-6 text-center">
              <Film className="size-7 text-muted-foreground" />
              <p className="font-medium">Emplacement réservé à une vidéo originale</p>
              <p className="max-w-md text-sm text-muted-foreground">{video.description}</p>
            </div>
          )}
          {video.source !== "placeholder" ? (
            <div className="flex flex-wrap items-start gap-x-6 gap-y-2 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">Vidéo {index + 1}</p>
                <h3 className="font-semibold leading-snug">{video.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{video.description}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {video.channel ? <Badge variant="muted">{video.channel}</Badge> : null}
                  {video.duration_label ? <Badge variant="muted">{video.duration_label}</Badge> : null}
                  <Badge variant="muted">Français</Badge>
                  {video.verified_at ? (
                    <Badge variant="success">
                      <BadgeCheck /> Lien vérifié le {formatDate(video.verified_at)}
                    </Badge>
                  ) : null}
                </div>
              </div>
              {video.url ? (
                <Button asChild variant="outline" size="sm">
                  <a href={video.source === "upload" ? apiUrl(video.url) : video.url} target="_blank" rel="noreferrer">
                    <ExternalLink /> {video.source === "youtube" ? "Ouvrir sur YouTube" : "Ouvrir la vidéo"}
                  </a>
                </Button>
              ) : null}
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------------------------- Corrections */

export function SolutionWalkthrough({ code, explanations }: { code: string; explanations: Record<string, string> }) {
  const lines = code.replace(/\n$/, "").split("\n");
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <ol className="divide-y">
        {lines.map((line, i) => {
          const n = i + 1;
          const explanation = explanations[String(n)];
          if (!line.trim()) return <li key={n} className="h-2" aria-hidden />;
          return (
            <li key={n} className="grid grid-cols-1 gap-1 px-3 py-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-4">
              <div className="flex min-w-0 gap-3">
                <span className="w-5 shrink-0 select-none pt-0.5 text-right font-mono text-[0.7rem] text-muted-foreground">{n}</span>
                <pre className="min-w-0 overflow-x-auto font-mono text-[0.8rem] leading-relaxed">
                  <code dangerouslySetInnerHTML={{ __html: highlight(line, "python") }} />
                </pre>
              </div>
              {explanation ? (
                <p className="pl-8 text-sm leading-relaxed text-muted-foreground md:pl-0">{explanation}</p>
              ) : (
                <span />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function CorrectionsSection({ chapter }: { chapter: ChapterDetail }) {
  const exercisesDone =
    chapter.lessons?.find((l) => l.kind === "exercices")?.completed || chapter.state.status === "validated";
  const [unlocked, setUnlocked] = useState(false);
  const enabled = Boolean(exercisesDone || unlocked);
  const corrections = useCorrections(chapter.id, enabled);

  if (!enabled) {
    return (
      <div className="rounded-lg border border-dashed p-6">
        <p className="flex items-center gap-2 font-medium">
          <Lock className="size-4" /> La correction s'affiche une fois la section « Exercices progressifs » terminée.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Chercher par soi-même, même sans aboutir, rend la correction beaucoup plus utile.
        </p>
        <Button variant="link" className="mt-2 h-auto px-0" onClick={() => setUnlocked(true)}>
          Afficher quand même la correction
        </Button>
      </div>
    );
  }
  if (!corrections.data) return <Skeleton className="h-64 w-full" />;
  return <CorrectionsList data={corrections.data} />;
}

function CorrectionsList({ data }: { data: Corrections }) {
  return (
    <div className="space-y-10">
      {data.exercises.map((exercise, i) => (
        <section key={exercise.id} aria-labelledby={`correction-${exercise.id}`}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h3 id={`correction-${exercise.id}`} className="text-h4 font-semibold">
              Exercice {i + 1} : {exercise.title}
            </h3>
            <Badge variant="muted">{DIFFICULTY_LABELS[exercise.difficulty]}</Badge>
          </div>
          <SolutionWalkthrough code={exercise.solution_code} explanations={exercise.explanations} />
        </section>
      ))}
      {data.assignments.map((assignment) => (
        <section key={assignment.id}>
          <h3 className="mb-3 text-h4 font-semibold">
            Corrigé {assignment.kind === "tp" ? "du TP" : "du projet"} : {assignment.title}
          </h3>
          <Markdown>{assignment.solution_md}</Markdown>
        </section>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------------------------- Exercices */

export function ExercisesSection({ chapter }: { chapter: ChapterDetail }) {
  const exercises = chapter.exercises ?? [];
  const passed = exercises.filter((e) => e.passed).length;
  return (
    <div className="space-y-8">
      <p className="text-sm text-muted-foreground">
        {passed} exercice{passed > 1 ? "s" : ""} réussi{passed > 1 ? "s" : ""} sur {exercises.length}.
      </p>
      {exercises.map((exercise, index) => (
        <ExerciseCard key={exercise.id} chapterId={chapter.id} exercise={exercise} index={index} />
      ))}
    </div>
  );
}

function ExerciseCard({ chapterId, exercise, index }: { chapterId: number; exercise: Exercise; index: number }) {
  const queryClient = useQueryClient();
  const [hintsShown, setHintsShown] = useState(0);
  const [solutionOpen, setSolutionOpen] = useState(false);
  const [passed, setPassed] = useState(exercise.passed);
  const corrections = useCorrections(chapterId, solutionOpen);
  const solution = corrections.data?.exercises.find((e) => e.id === exercise.id);

  async function onResult(result: RunResult, code: string, checked: boolean) {
    if (!checked || result.loadError || result.timedOut) return;
    const ok = result.checkPassed === true;
    const response = await api
      .post<{ passed: boolean; new_badges: BadgeT[] }>(`/exercises/${exercise.id}/attempts`, { code, passed: ok })
      .catch(() => null);
    if (ok && !passed) {
      setPassed(true);
      toast.success(`Exercice ${index + 1} réussi`);
    }
    announceBadges(response?.new_badges);
    queryClient.invalidateQueries({ queryKey: keys.dashboard });
  }

  return (
    <article className="rounded-lg border bg-card" aria-labelledby={`exercise-${exercise.id}`}>
      <header className="flex flex-wrap items-start gap-3 border-b p-4">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
            passed ? "bg-success text-white dark:text-[#06210f]" : "bg-secondary text-secondary-foreground",
          )}
        >
          {passed ? <CircleCheck className="size-4" /> : index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`exercise-${exercise.id}`} className="font-semibold leading-snug">
            {exercise.title}
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{exercise.objective}</p>
        </div>
        <Badge variant={exercise.difficulty === "avance" ? "signal" : exercise.difficulty === "intermediaire" ? "default" : "muted"}>
          {DIFFICULTY_LABELS[exercise.difficulty]}
        </Badge>
      </header>
      <div className="space-y-4 p-4">
        <Markdown className="text-[0.98rem]">{exercise.statement_md}</Markdown>
        {exercise.dataset_url ? (
          <a
            href={apiUrl(exercise.dataset_url)}
            download
            className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            <Download className="size-4" /> Télécharger le jeu de données ({exercise.dataset_name})
          </a>
        ) : null}
        <CodeRunner
          initialCode={exercise.starter_code.replace(/\n$/, "")}
          check={exercise.check_code}
          storageKey={`academy:exercise:${exercise.id}`}
          onResult={onResult}
          minHeight="180px"
        />
        <div className="space-y-2">
          {exercise.hints.slice(0, hintsShown).map((hint, i) => (
            <p key={i} className="flex gap-2 rounded-md bg-secondary/60 px-3 py-2 text-sm">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                <span className="font-medium">Indice {i + 1}. </span>
                <InlineMarkdown>{hint}</InlineMarkdown>
              </span>
            </p>
          ))}
          <div className="flex flex-wrap gap-2">
            {hintsShown < exercise.hints.length ? (
              <Button variant="outline" size="sm" onClick={() => setHintsShown((n) => n + 1)}>
                <Lightbulb /> {hintsShown ? "Indice suivant" : "Afficher un indice"} ({hintsShown}/{exercise.hints.length})
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={() => setSolutionOpen(true)}>
              <Eye /> Voir la correction
            </Button>
          </div>
        </div>
      </div>
      <Dialog open={solutionOpen} onOpenChange={setSolutionOpen}>
        <DialogContent wide>
          <DialogHeader>
            <DialogTitle>Correction : {exercise.title}</DialogTitle>
            <DialogDescription>Chaque ligne de la solution de référence est expliquée.</DialogDescription>
          </DialogHeader>
          {solution ? <SolutionWalkthrough code={solution.solution_code} explanations={solution.explanations} /> : <Skeleton className="h-64" />}
        </DialogContent>
      </Dialog>
    </article>
  );
}

/* ----------------------------------------------------------------------------------- Divers */

export function Collapsible({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-lg border bg-card">
      <button className="flex w-full items-center justify-between px-4 py-3 text-left font-medium" onClick={() => setOpen(!open)} aria-expanded={open}>
        {title}
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open ? <div className="border-t p-4">{children}</div> : null}
    </div>
  );
}

export function useAssignmentSolution(id: number, enabled: boolean) {
  return useQuery({
    queryKey: ["assignment-solution", id],
    queryFn: () => api.get<{ solution_md: string }>(`/assignments/${id}/solution`),
    enabled,
  });
}
