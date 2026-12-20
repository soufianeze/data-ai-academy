"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Check, CircleCheck, CircleX, History, LoaderCircle, Lock, RotateCcw, Trophy } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { CodeBlock } from "@/components/learning/code-block";
import { Markdown } from "@/components/learning/markdown";
import { announceBadges, InlineMarkdown } from "@/components/learning/sections";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/misc";
import { api, ApiError } from "@/lib/api";
import { keys, useQuiz } from "@/lib/queries";
import type { AttemptResult, Correction, QuizPlay } from "@/lib/types";
import { cn, formatDate, formatScore } from "@/lib/utils";

export function QuizPanel({ quizId, onReview }: { quizId: number; onReview?: (lessonId: number) => void }) {
  const quiz = useQuiz(quizId);
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showUnanswered, setShowUnanswered] = useState(false);
  const startedAt = useRef<number>(Date.now());
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result) rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [result]);

  if (quiz.isLoading) return <Skeleton className="h-96 w-full" />;
  if (quiz.error || !quiz.data) return <ErrorState message={(quiz.error as Error)?.message ?? "Quiz introuvable."} onRetry={() => quiz.refetch()} />;
  const data = quiz.data;
  const final = data.kind === "final";

  function choose(questionId: number, choiceId: number, multiple: boolean) {
    setAnswers((prev) => {
      const current = prev[questionId] ?? [];
      const next = multiple
        ? current.includes(choiceId)
          ? current.filter((id) => id !== choiceId)
          : [...current, choiceId]
        : [choiceId];
      return { ...prev, [questionId]: next };
    });
  }

  const answered = data.questions.filter((q) => (answers[q.id] ?? []).length > 0).length;

  async function submit() {
    if (answered < data.questions.length && !showUnanswered) {
      setShowUnanswered(true);
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post<AttemptResult>(`/quizzes/${quizId}/attempts`, {
        answers,
        duration_seconds: Math.round((Date.now() - startedAt.current) / 1000),
      });
      setResult(res);
      announceBadges(res.new_badges);
      if (res.chapter_validated) toast.success("Chapitre validé", { description: res.next_chapter ? `« ${res.next_chapter.title} » est débloqué.` : undefined });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.quiz(quizId) }),
        queryClient.invalidateQueries({ queryKey: keys.chapter(data.chapter_id) }),
        queryClient.invalidateQueries({ queryKey: keys.modules }),
        queryClient.invalidateQueries({ queryKey: keys.dashboard }),
      ]);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Envoi impossible.");
    } finally {
      setSubmitting(false);
    }
  }

  function retry() {
    setResult(null);
    setAnswers({});
    setShowUnanswered(false);
    startedAt.current = Date.now();
    quiz.refetch();
  }

  if (result) {
    return (
      <div ref={rootRef} className="scroll-mt-20">
        <QuizResult result={result} quiz={data} onRetry={retry} onReview={onReview} />
      </div>
    );
  }

  return (
    <div ref={rootRef} className="scroll-mt-20 space-y-6">
      <QuizIntro quiz={data} />
      {!data.can_attempt ? (
        <div className="flex items-start gap-3 rounded-lg border border-dashed p-5">
          <Lock className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <div>
            <p className="font-medium">Évaluation pas encore accessible</p>
            <p className="text-sm text-muted-foreground">{data.reason}</p>
          </div>
        </div>
      ) : (
        <>
          <ol className="space-y-5">
            {data.questions.map((question, index) => {
              const multiple = question.type === "multiple";
              const selected = answers[question.id] ?? [];
              const missing = showUnanswered && selected.length === 0;
              return (
                <li key={question.id} className={cn("rounded-lg border bg-card p-5", missing && "border-signal")}>
                  <fieldset className="min-w-0">
                    <legend className="mb-3 w-full">
                      <span className="mb-1 block text-xs font-medium text-muted-foreground">
                        Question {index + 1} sur {data.questions.length}
                        {multiple ? " : plusieurs réponses possibles" : ""}
                      </span>
                      <span className="block text-[1.02rem] font-medium leading-snug">
                        <InlineMarkdown>{question.prompt_md}</InlineMarkdown>
                      </span>
                    </legend>
                    {question.code ? <CodeBlock code={question.code} className="mb-4" /> : null}
                    <div className="grid grid-cols-1 gap-2">
                      {question.choices.map((choice) => {
                        const checked = selected.includes(choice.id);
                        return (
                          <label
                            key={choice.id}
                            className={cn(
                              "flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 text-[0.95rem] transition-colors",
                              checked ? "border-primary bg-secondary/70" : "hover:bg-muted",
                            )}
                          >
                            <input
                              type={multiple ? "checkbox" : "radio"}
                              name={`q-${question.id}`}
                              value={choice.id}
                              checked={checked}
                              onChange={() => choose(question.id, choice.id, multiple)}
                              className="mt-1 size-4 accent-[var(--primary)]"
                            />
                            <span>
                              <InlineMarkdown>{choice.text}</InlineMarkdown>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    {missing ? <p className="mt-2 text-sm text-signal">Question sans réponse.</p> : null}
                  </fieldset>
                </li>
              );
            })}
          </ol>
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
            <span className="text-sm">
              <span className="font-semibold tabular">{answered}</span> réponse{answered > 1 ? "s" : ""} sur {data.questions.length}
              {showUnanswered && answered < data.questions.length ? (
                <span className="ml-2 text-signal">Des questions restent sans réponse : envoyez à nouveau pour confirmer.</span>
              ) : null}
            </span>
            <Button onClick={submit} disabled={submitting || answered === 0}>
              {submitting ? <LoaderCircle className="animate-spin" /> : <Check />}
              {final ? "Valider mes réponses" : "Corriger le quiz"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function QuizIntro({ quiz }: { quiz: QuizPlay }) {
  const final = quiz.kind === "final";
  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-h4 font-semibold">{quiz.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{quiz.description}</p>
        </div>
        {final ? (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Score minimum</p>
            <p className="font-wide text-h3 font-bold tabular">{quiz.threshold} %</p>
          </div>
        ) : null}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Questions</dt>
          <dd className="font-medium">{quiz.questions.length}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Tentatives</dt>
          <dd className="font-medium">
            {quiz.attempts_used}
            {quiz.rules.max_attempts && final ? ` sur ${quiz.rules.max_attempts}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Meilleur score</dt>
          <dd className="font-medium">{quiz.best_score !== null ? formatScore(quiz.best_score) : "Aucun"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Statut</dt>
          <dd className={cn("font-medium", quiz.chapter_validated && "text-success")}>
            {final ? (quiz.chapter_validated ? "Chapitre validé" : "À valider") : "Formatif"}
          </dd>
        </div>
      </dl>
      {quiz.attempts.length ? (
        <details className="mt-4 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-medium text-muted-foreground">
            <History className="size-4" /> Historique des tentatives
          </summary>
          <ul className="mt-2 divide-y">
            {quiz.attempts.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2">
                <span>{formatDate(a.submitted_at, true)}</span>
                <span className={cn("font-medium tabular", a.passed ? "text-success" : "text-muted-foreground")}>
                  {formatScore(a.score)} ({a.correct_count}/{a.total_count})
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function QuizResult({
  result,
  quiz,
  onRetry,
  onReview,
}: {
  result: AttemptResult;
  quiz: QuizPlay;
  onRetry: () => void;
  onReview?: (lessonId: number) => void;
}) {
  const final = result.quiz_kind === "final";
  const toReview = new Map<number, string>();
  result.corrections.filter((c) => !c.is_correct && c.review_lesson).forEach((c) => toReview.set(c.review_lesson!.id, c.review_lesson!.title));
  return (
    <div className="space-y-6">
      <section
        className={cn(
          "rounded-xl border p-6",
          !final ? "bg-card" : result.passed ? "border-success/40 bg-success-soft/60" : "border-signal/40 bg-signal-soft/60",
        )}
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-sm text-muted-foreground">Votre score</p>
            <p className="font-wide text-display font-bold">{formatScore(result.score)}</p>
            <p className="text-sm text-muted-foreground">
              {result.correct_count} bonne{result.correct_count > 1 ? "s" : ""} réponse{result.correct_count > 1 ? "s" : ""} sur {result.total_count}
              {final ? `, seuil de ${result.threshold} %` : ""}
            </p>
          </div>
          <div className="min-w-[16rem] flex-1">
            {final ? (
              <p className="flex items-center gap-2 text-h4 font-semibold">
                {result.passed ? <Trophy className="size-5 text-success" /> : <RotateCcw className="size-5 text-signal" />}
                {result.passed ? "Évaluation réussie" : "Pas encore : vous pouvez retenter"}
              </p>
            ) : null}
            <p className="mt-1 text-[0.97rem]">{result.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {result.next_chapter ? (
                <Button asChild variant="success">
                  <Link href={`/chapitres/${result.next_chapter.id}`}>Ouvrir le chapitre suivant</Link>
                </Button>
              ) : null}
              {!result.passed || !final ? (
                <Button variant={final ? "default" : "outline"} onClick={onRetry}>
                  <RotateCcw /> {final ? "Nouvelle tentative" : "Refaire le quiz"}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
        {final && !result.passed && toReview.size ? (
          <div className="mt-5 border-t border-signal/30 pt-4">
            <p className="text-sm font-medium">Sections à revoir avant de retenter</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[...toReview].map(([id, title]) => (
                <Button key={id} size="sm" variant="outline" onClick={() => onReview?.(id)}>
                  {title}
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section aria-label="Correction détaillée">
        <h3 className="mb-1 text-h4 font-semibold">Correction</h3>
        {!result.revealed ? (
          <p className="mb-4 text-sm text-muted-foreground">
            Les bonnes réponses et leurs explications s'affichent une fois l'évaluation réussie. Les questions manquées sont signalées ci-dessous.
          </p>
        ) : null}
        <ol className="space-y-4">
          {result.corrections.map((c, i) => (
            <CorrectionItem key={c.question_id} correction={c} index={i} total={quiz.questions.length} />
          ))}
        </ol>
      </section>
    </div>
  );
}

function CorrectionItem({ correction: c, index, total }: { correction: Correction; index: number; total: number }) {
  return (
    <li className={cn("rounded-lg border bg-card p-5", c.is_correct ? "border-success/40" : "border-destructive/40")}>
      <p className="mb-1 flex items-center gap-2 text-xs font-medium">
        {c.is_correct ? <CircleCheck className="size-4 text-success" /> : <CircleX className="size-4 text-destructive" />}
        <span className={c.is_correct ? "text-success" : "text-destructive"}>{c.is_correct ? "Bonne réponse" : "Réponse incorrecte"}</span>
        <span className="text-muted-foreground">
          Question {index + 1} sur {total}
        </span>
      </p>
      <p className="mb-3 font-medium leading-snug">
        <InlineMarkdown>{c.prompt_md}</InlineMarkdown>
      </p>
      {c.code ? <CodeBlock code={c.code} className="mb-3" /> : null}
      <ul className="grid grid-cols-1 gap-1.5">
        {c.choices.map((choice) => {
          const selected = c.selected.includes(choice.id);
          const correct = c.correct_choice_ids?.includes(choice.id);
          return (
            <li
              key={choice.id}
              className={cn(
                "flex items-start gap-2 rounded-md border px-3 py-2 text-sm",
                correct && "border-success/50 bg-success-soft/60",
                selected && !correct && c.correct_choice_ids && "border-destructive/50 bg-destructive-soft/60",
                selected && !c.correct_choice_ids && "border-primary/50 bg-secondary/60",
              )}
            >
              <span className="w-24 shrink-0 text-xs font-medium text-muted-foreground">
                {selected ? "Votre réponse" : correct ? "Bonne réponse" : ""}
              </span>
              <span>
                <InlineMarkdown>{choice.text}</InlineMarkdown>
              </span>
            </li>
          );
        })}
      </ul>
      {c.explanation_md ? (
        <div className="mt-3 rounded-md bg-muted/70 px-4 py-3 text-sm">
          <Markdown className="text-[0.95rem]">{c.explanation_md}</Markdown>
        </div>
      ) : c.review_lesson && !c.is_correct ? (
        <p className="mt-3 text-sm text-muted-foreground">Section à revoir : {c.review_lesson.title}</p>
      ) : null}
    </li>
  );
}
