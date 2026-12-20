"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Clock, Lock, LoaderCircle, Target, Undo2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AssignmentView } from "@/components/learning/assignment";
import { Markdown } from "@/components/learning/markdown";
import { QuizPanel } from "@/components/learning/quiz-panel";
import { announceBadges, CorrectionsSection, ExercisesSection, VideosSection } from "@/components/learning/sections";
import { StatusNode, StatusPill } from "@/components/learning/status";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { api, ApiError } from "@/lib/api";
import { keys } from "@/lib/queries";
import type { Badge, ChapterDetail, ChapterState, Lesson } from "@/lib/types";
import { cn, formatDate, formatMinutes, formatScore, LESSON_KIND_LABELS } from "@/lib/utils";

const HEARTBEAT_SECONDS = 60;

export function ChapterPlayer({ chapter }: { chapter: ChapterDetail }) {
  const lessons = useMemo(() => chapter.lessons ?? [], [chapter.lessons]);
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);

  const requested = Number(search.get("section"));
  const firstPending = lessons.find((l) => l.is_required && !l.completed) ?? lessons[0];
  const current = lessons.find((l) => l.id === requested) ?? firstPending;
  const index = lessons.findIndex((l) => l.id === current?.id);
  const lessonsComplete = chapter.state.lessons_done >= chapter.state.lessons_total;

  // Suivi du temps passé : une pulsation par minute quand l'onglet est visible.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      api
        .post<{ new_badges: Badge[] }>("/progress/heartbeat", { chapter_id: chapter.id, seconds: HEARTBEAT_SECONDS })
        .then((res) => announceBadges(res.new_badges))
        .catch(() => undefined);
    }, HEARTBEAT_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [chapter.id]);

  function goTo(lesson?: Lesson | null) {
    if (!lesson) return;
    router.push(`${pathname}?section=${lesson.id}`, { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleComplete(lesson: Lesson) {
    setSaving(true);
    try {
      let state: ChapterState;
      if (lesson.completed) {
        state = (await api.del<{ state: ChapterState }>(`/lessons/${lesson.id}/complete`)).state;
      } else {
        const res = await api.post<{ state: ChapterState; new_badges: Badge[]; chapter_validated: boolean }>(`/lessons/${lesson.id}/complete`);
        state = res.state;
        announceBadges(res.new_badges);
        if (res.chapter_validated) toast.success("Chapitre validé");
      }
      queryClient.setQueryData<ChapterDetail>(keys.chapter(chapter.id), (old) =>
        old
          ? { ...old, state, lessons: old.lessons?.map((l) => (l.id === lesson.id ? { ...l, completed: !lesson.completed } : l)) }
          : old,
      );
      queryClient.invalidateQueries({ queryKey: keys.modules });
      queryClient.invalidateQueries({ queryKey: keys.dashboard });
      if (!lesson.completed) {
        const next = lessons[index + 1];
        if (next) goTo(next);
      }
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action impossible.");
    } finally {
      setSaving(false);
    }
  }

  if (!current) return null;
  const isEvaluation = current.kind === "evaluation";
  const quizFor = (kind: "validation" | "final") => chapter.quizzes?.find((q) => q.kind === kind);

  return (
    <div className="space-y-8">
      <ChapterHeader chapter={chapter} />

      {/* Colonne bornée sur mobile : la barre de sections défile au lieu d'élargir la page. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Navigation des 12 sections */}
        <nav aria-label="Sections du chapitre" className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <ol className="-mx-1 flex gap-2 overflow-x-auto pb-2 lg:mx-0 lg:block lg:space-y-0.5 lg:overflow-visible lg:pb-0">
            {lessons.map((lesson, i) => {
              const active = lesson.id === current.id;
              const locked = lesson.kind === "evaluation" && !lessonsComplete && chapter.state.status !== "validated";
              const done = lesson.kind === "evaluation" ? chapter.state.status === "validated" : lesson.completed;
              return (
                <li key={lesson.id} className="shrink-0">
                  <button
                    onClick={() => goTo(lesson)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-md border px-2.5 py-1.5 text-left text-sm lg:border-transparent",
                      active ? "border-primary bg-secondary font-medium text-secondary-foreground" : "hover:bg-muted",
                    )}
                    aria-current={active ? "step" : undefined}
                  >
                    {done ? (
                      <StatusNode status="validated" size={18} />
                    ) : locked ? (
                      <StatusNode status="locked" size={18} />
                    ) : (
                      <span
                        className={cn(
                          "flex size-[18px] shrink-0 items-center justify-center rounded-full border text-[0.62rem] font-semibold tabular",
                          active ? "border-signal text-signal" : "border-border text-muted-foreground",
                        )}
                      >
                        {i + 1}
                      </span>
                    )}
                    <span className="whitespace-nowrap lg:whitespace-normal">{LESSON_KIND_LABELS[lesson.kind]}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Contenu de la section */}
        <article className="min-w-0">
          <header className="mb-6 border-b pb-5">
            <p className="text-sm text-muted-foreground">
              Section {index + 1} sur {lessons.length}
              <span className="mx-2 text-border">|</span>
              <Clock className="mb-0.5 inline size-3.5" /> {formatMinutes(current.duration_minutes)}
            </p>
            <h2 className="mt-1 font-wide text-h2 font-bold">{current.title}</h2>
          </header>

          {current.body_md ? <Markdown>{current.body_md}</Markdown> : null}

          <div className={cn(current.body_md && "mt-8")}>
            {current.kind === "videos" ? <VideosSection videos={chapter.videos ?? []} /> : null}
            {current.kind === "exercices" ? <ExercisesSection chapter={chapter} /> : null}
            {current.kind === "correction" ? <CorrectionsSection chapter={chapter} /> : null}
            {current.kind === "quiz" && quizFor("validation") ? (
              <QuizPanel quizId={quizFor("validation")!.id} onReview={(id) => goTo(lessons.find((l) => l.id === id))} />
            ) : null}
            {current.kind === "evaluation" && quizFor("final") ? (
              <QuizPanel quizId={quizFor("final")!.id} onReview={(id) => goTo(lessons.find((l) => l.id === id))} />
            ) : null}
            {current.kind === "tp" || current.kind === "projet"
              ? (chapter.assignments ?? [])
                  .filter((a) => a.kind === current.kind)
                  .map((a) => <AssignmentView key={a.id} assignment={a} chapterId={chapter.id} />)
              : null}
          </div>

          <footer className="mt-12 flex flex-col gap-4 border-t pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            {!isEvaluation ? (
              current.completed ? (
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-success">
                    <Check className="size-4" /> Section terminée
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => toggleComplete(current)} disabled={saving}>
                    <Undo2 /> Annuler
                  </Button>
                </div>
              ) : (
                <Button onClick={() => toggleComplete(current)} disabled={saving} size="lg">
                  {saving ? <LoaderCircle className="animate-spin" /> : <Check />} Marquer comme terminé
                </Button>
              )
            ) : (
              <span className="text-sm text-muted-foreground">
                {chapter.state.status === "validated" ? "Chapitre validé." : "Cette section se valide en réussissant l'évaluation."}
              </span>
            )}
            <div className="flex gap-2 sm:ml-auto">
              <Button variant="outline" onClick={() => goTo(lessons[index - 1])} disabled={index <= 0}>
                <ChevronLeft /> Précédente
              </Button>
              <Button variant="outline" onClick={() => goTo(lessons[index + 1])} disabled={index >= lessons.length - 1}>
                Suivante <ChevronRight />
              </Button>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}

export function ChapterHeader({ chapter }: { chapter: ChapterDetail }) {
  const s = chapter.state;
  const remaining = Math.max(0, s.lessons_total - s.lessons_done);
  return (
    <header className="space-y-4">
      <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground" aria-label="Fil d'Ariane">
        <Link href="/programme" className="hover:text-foreground">
          Programme
        </Link>
        <ChevronRight className="size-3.5" />
        <Link href={`/modules/${chapter.module.id}`} className="hover:text-foreground">
          Module {chapter.module.order} : {chapter.module.title}
        </Link>
        <ChevronRight className="size-3.5" />
        <span className="text-foreground">Chapitre {chapter.order}</span>
      </nav>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="font-wide text-[1.85rem] font-bold leading-tight sm:text-h1">{chapter.title}</h1>
          <p className="mt-2 text-[1.05rem] text-muted-foreground">{chapter.summary}</p>
        </div>
        <StatusPill status={s.status} />
      </div>
      <div className="grid grid-cols-1 gap-4 rounded-lg border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        {chapter.access !== "full" ? (
          <div className="flex flex-col justify-center text-sm">
            <span className="font-medium">{chapter.access === "locked" ? "Chapitre verrouillé" : "Chapitre débloqué"}</span>
            <span className="text-muted-foreground">
              {chapter.access === "locked"
                ? "Il s'ouvre dès que le chapitre précédent est validé."
                : "Ses sections apparaîtront ici dès leur publication."}
            </span>
          </div>
        ) : (
          <div>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">
                {s.status === "validated"
                  ? "Chapitre validé"
                  : `${s.lessons_done} section${s.lessons_done > 1 ? "s" : ""} terminée${s.lessons_done > 1 ? "s" : ""} sur ${s.lessons_total}`}
              </span>
              <span className="text-muted-foreground">
                {s.status === "validated"
                  ? `le ${formatDate(s.validated_at)} avec ${formatScore(s.validation_score)}`
                  : remaining
                    ? `encore ${remaining} avant l'évaluation`
                    : "évaluation finale accessible"}
              </span>
            </div>
            <Progress value={s.progress_pct} indicatorClassName={s.status === "validated" ? "bg-success" : undefined} />
          </div>
        )}
        <dl className="flex gap-6 text-sm sm:border-l sm:pl-6">
          <div>
            <dt className="flex items-center gap-1 text-muted-foreground">
              <Clock className="size-3.5" /> Durée
            </dt>
            <dd className="font-medium">{formatMinutes(chapter.duration_minutes)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-muted-foreground">
              <Target className="size-3.5" /> Seuil
            </dt>
            <dd className="font-medium">{chapter.threshold} %</dd>
          </div>
          {s.best_score !== null && s.best_score !== undefined ? (
            <div>
              <dt className="text-muted-foreground">Meilleur score</dt>
              <dd className="font-medium">{formatScore(s.best_score)}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </header>
  );
}

export function LockedChapter({ chapter }: { chapter: ChapterDetail }) {
  const comingSoon = chapter.access === "coming_soon";
  // Le chapitre précédent peut lui-même être verrouillé : on renvoie vers celui où reprendre le parcours.
  const resume = chapter.resume ?? chapter.prev;
  return (
    <div className="space-y-6">
      <ChapterHeader chapter={chapter} />
      <section className="blueprint rounded-xl border p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full border bg-card">
            {comingSoon ? <Clock className="size-5 text-primary" /> : <Lock className="size-5 text-muted-foreground" />}
          </span>
          <div className="max-w-2xl">
            <h2 className="font-wide text-h3 font-bold">{comingSoon ? "Contenu en cours de publication" : "Chapitre verrouillé"}</h2>
            <p className="mt-2 text-[1.02rem]">{chapter.unlock_hint}</p>
            {!comingSoon && resume ? (
              <Button asChild className="mt-4 h-auto min-h-10 whitespace-normal py-2 text-left">
                <Link href={`/chapitres/${resume.id}`}>Reprendre « {resume.title} »</Link>
              </Button>
            ) : null}
          </div>
        </div>
      </section>
      {chapter.objectives.length ? (
        <section>
          <h2 className="mb-3 text-h4 font-semibold">Ce que vous apprendrez</h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {chapter.objectives.map((o) => (
              <li key={o} className="rounded-lg border bg-card p-4 text-sm">
                {o}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
