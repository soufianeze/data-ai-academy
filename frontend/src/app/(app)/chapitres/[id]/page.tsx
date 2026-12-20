"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";

import { ChapterPlayer, LockedChapter } from "@/components/learning/chapter-player";
import { ErrorState, Skeleton } from "@/components/ui/misc";
import { useChapter } from "@/lib/queries";

export default function ChapterPage() {
  const { id } = useParams<{ id: string }>();
  const chapter = useChapter(Number(id));

  if (chapter.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-80" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  if (chapter.error || !chapter.data) {
    return <ErrorState message={(chapter.error as Error)?.message ?? "Chapitre introuvable."} onRetry={() => chapter.refetch()} />;
  }
  if (chapter.data.access !== "full") return <LockedChapter chapter={chapter.data} />;
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ChapterPlayer chapter={chapter.data} />
    </Suspense>
  );
}
