import { Brand } from "@/components/brand";

const STAGES = [
  { label: "Données", detail: "Python, SQL, statistiques, analyse" },
  { label: "Modèles", detail: "Machine Learning et Deep Learning" },
  { label: "IA générative et agents", detail: "LLM, RAG, AI Engineering, MCP" },
  { label: "Production", detail: "MLOps, déploiement, projet final" },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-white lg:flex lg:flex-col">
        <div className="blueprint absolute inset-0 opacity-70" aria-hidden />
        <div className="relative flex h-full flex-col">
          <Brand inverted />
          <div className="mt-auto max-w-md">
            <p className="font-wide text-h2 font-bold leading-tight">Un chapitre maîtrisé ouvre le suivant.</p>
            <ol className="relative mt-8 space-y-5 border-l-2 border-sidebar-rail pl-6">
              {STAGES.map((stage, i) => (
                <li key={stage.label} className="relative">
                  <span
                    className={`absolute -left-[33px] top-0.5 size-4 rounded-full border-2 ${i === 0 ? "border-[#ff8a3d] bg-[#ff8a3d]" : "border-sidebar-rail bg-sidebar"}`}
                    aria-hidden
                  />
                  <p className="font-semibold">{stage.label}</p>
                  <p className="text-sm text-sidebar-muted">{stage.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </aside>
      <main className="flex flex-col px-6 py-8 sm:px-10">
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
