"use client";

import { python } from "@codemirror/lang-python";
import { EditorView } from "@codemirror/view";
import CodeMirror from "@uiw/react-codemirror";
import { CircleCheck, CircleX, FlaskConical, LoaderCircle, Play, RotateCcw } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState, useSyncExternalStore } from "react";

import { CopyButton } from "@/components/learning/code-block";
import { Button } from "@/components/ui/button";
import { getRunner, type RunResult } from "@/lib/python";
import { cn } from "@/lib/utils";

const editorTheme = EditorView.theme({
  "&": { fontSize: "13.5px", backgroundColor: "transparent" },
  ".cm-content": { fontFamily: "var(--font-mono)", padding: "12px 0" },
  ".cm-gutters": { backgroundColor: "transparent", borderRight: "1px solid var(--border)", color: "var(--muted-foreground)" },
  "&.cm-focused": { outline: "none" },
});

const HEAVY_IMPORTS = /\b(import|from)\s+(numpy|pandas|matplotlib|seaborn|sklearn|scipy)\b/;

export interface CodeRunnerProps {
  initialCode: string;
  check?: string | null;
  files?: { name: string; url: string }[];
  onResult?: (result: RunResult, code: string, checked: boolean) => void;
  storageKey?: string;
  minHeight?: string;
}

function useRunnerState() {
  const runner = getRunner();
  return useSyncExternalStore(
    (listener) => runner.subscribe(listener),
    () => runner.state,
    () => "idle" as const,
  );
}

/** Éditeur Python exécuté dans le navigateur. Le code modifié est conservé localement. */
export function CodeRunner({ initialCode, check, files, onResult, storageKey, minHeight = "120px" }: CodeRunnerProps) {
  const { resolvedTheme } = useTheme();
  const runnerState = useRunnerState();
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<RunResult | null>(null);
  const [busy, setBusy] = useState<"run" | "check" | null>(null);

  useEffect(() => {
    if (!storageKey) return;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setCode(saved);
    } catch {
      /* stockage indisponible : on garde le code initial */
    }
  }, [storageKey]);

  function update(value: string) {
    setCode(value);
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, value);
    } catch {
      /* ignoré */
    }
  }

  async function execute(withCheck: boolean) {
    setBusy(withCheck ? "check" : "run");
    const res = await getRunner().run(code, {
      check: withCheck ? check : null,
      files,
      timeoutMs: HEAVY_IMPORTS.test(code) ? 90_000 : 15_000,
    });
    setResult(res);
    setBusy(null);
    onResult?.(res, code, withCheck);
  }

  function reset() {
    update(initialCode);
    setResult(null);
    if (storageKey) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        /* ignoré */
      }
    }
  }

  const loadingPython = busy !== null && runnerState === "loading";

  return (
    <div className="not-prose overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b bg-muted/60 px-2 py-1.5">
        <Button size="sm" onClick={() => execute(false)} disabled={busy !== null}>
          {busy === "run" ? <LoaderCircle className="animate-spin" /> : <Play />}
          Exécuter
        </Button>
        {check ? (
          <Button size="sm" variant="secondary" onClick={() => execute(true)} disabled={busy !== null}>
            {busy === "check" ? <LoaderCircle className="animate-spin" /> : <FlaskConical />}
            Vérifier
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={reset} disabled={busy !== null} title="Revenir au code de départ">
          <RotateCcw /> Réinitialiser
        </Button>
        <span className="ml-auto flex items-center gap-2">
          {loadingPython ? <span className="text-xs text-muted-foreground">Chargement de Python…</span> : null}
          <CopyButton text={code} />
        </span>
      </div>
      <CodeMirror
        value={code}
        onChange={update}
        extensions={[python(), editorTheme, EditorView.lineWrapping]}
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        minHeight={minHeight}
        basicSetup={{ foldGutter: false, highlightActiveLineGutter: false, autocompletion: true }}
        aria-label="Éditeur de code Python"
      />
      {result ? <RunOutput result={result} /> : null}
    </div>
  );
}

export function RunOutput({ result }: { result: RunResult }) {
  const empty = !result.stdout && !result.error && !result.stderr && !result.figures.length;
  return (
    <div className="border-t bg-[#0b1530] px-4 py-3 font-mono text-[0.8rem] leading-relaxed text-[#dbe4fb]" aria-live="polite">
      {result.checkPassed === true ? (
        <p className="mb-2 flex items-center gap-2 font-sans text-sm font-medium text-[#5fd8a8]">
          <CircleCheck className="size-4" /> Tous les tests sont réussis.
        </p>
      ) : null}
      {result.checkPassed === false ? (
        <p className="mb-2 flex items-start gap-2 font-sans text-sm font-medium text-[#ffb08a]">
          <CircleX className="mt-0.5 size-4 shrink-0" /> {result.checkMessage}
        </p>
      ) : null}
      {result.stdout ? <pre className="whitespace-pre-wrap">{result.stdout.trimEnd()}</pre> : null}
      {result.stderr ? <pre className="whitespace-pre-wrap text-[#ffcf8a]">{result.stderr.trimEnd()}</pre> : null}
      {result.error ? <pre className={cn("whitespace-pre-wrap text-[#ff9aa8]", result.stdout && "mt-2")}>{result.error}</pre> : null}
      {result.figures.map((figure, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={`data:image/png;base64,${figure}`} alt={`Graphique ${i + 1} produit par le code`} className="mt-2 max-w-full rounded bg-white" />
      ))}
      {empty ? <p className="text-[#8fa0c8]">Exécution terminée, sans affichage. Utilisez print() pour afficher un résultat.</p> : null}
      <p className="mt-2 text-[0.7rem] text-[#7384ad]">{result.durationMs} ms</p>
    </div>
  );
}
