"use client";

import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, CircleX } from "lucide-react";
import { useParams } from "next/navigation";

import { Brand } from "@/components/brand";
import { Skeleton } from "@/components/ui/misc";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";

export default function VerifyCertificatePage() {
  const { code } = useParams<{ code: string }>();
  const query = useQuery({
    queryKey: ["verify", code],
    queryFn: () => api.get<{ valid: boolean; full_name?: string; issued_at?: string }>(`/certificates/verify/${encodeURIComponent(code)}`),
  });
  return (
    <div className="blueprint flex min-h-dvh flex-col items-center justify-center gap-8 px-6">
      <Brand />
      <div className="w-full max-w-md rounded-xl border bg-card p-6 text-center">
        {query.isLoading ? (
          <Skeleton className="mx-auto h-20 w-64" />
        ) : query.data?.valid ? (
          <>
            <BadgeCheck className="mx-auto size-10 text-success" />
            <h1 className="mt-3 text-h4 font-semibold">Certificat authentique</h1>
            <p className="mt-2">
              Délivré à <span className="font-semibold">{query.data.full_name}</span> le {formatDate(query.data.issued_at)}.
            </p>
            <p className="mt-1 font-mono text-sm text-muted-foreground">{code}</p>
          </>
        ) : (
          <>
            <CircleX className="mx-auto size-10 text-destructive" />
            <h1 className="mt-3 text-h4 font-semibold">Aucun certificat ne correspond à ce code</h1>
            <p className="mt-2 text-sm text-muted-foreground">Vérifiez le code inscrit en bas du certificat.</p>
          </>
        )}
      </div>
    </div>
  );
}
