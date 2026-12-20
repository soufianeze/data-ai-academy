"use client";

import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import python from "highlight.js/lib/languages/python";
import sql from "highlight.js/lib/languages/sql";
import yaml from "highlight.js/lib/languages/yaml";
import { Check, Copy } from "lucide-react";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";

hljs.registerLanguage("python", python);
hljs.registerLanguage("bash", bash);
hljs.registerLanguage("sql", sql);
hljs.registerLanguage("json", json);
hljs.registerLanguage("yaml", yaml);

const LABELS: Record<string, string> = { python: "Python", bash: "Terminal", sql: "SQL", json: "JSON", yaml: "YAML" };

export function highlight(code: string, language = "python"): string {
  try {
    if (language && hljs.getLanguage(language)) return hljs.highlight(code, { language }).value;
  } catch {
    /* rendu brut ci-dessous */
  }
  return code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function CopyButton({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => undefined);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className={cn("inline-flex items-center gap-1.5 rounded px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground", className)}
      aria-label="Copier le code"
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Copié" : "Copier"}
    </button>
  );
}

export function CodeBlock({ code, language = "python", className }: { code: string; language?: string; className?: string }) {
  const html = useMemo(() => highlight(code, language), [code, language]);
  return (
    <figure className={cn("not-prose overflow-hidden rounded-lg border bg-card", className)}>
      <figcaption className="flex items-center justify-between border-b bg-muted/60 px-3 py-1">
        <span className="text-xs font-medium text-muted-foreground">{LABELS[language] ?? (language || "Code")}</span>
        <CopyButton text={code} />
      </figcaption>
      <pre className="overflow-x-auto p-4 font-mono text-[0.84rem] leading-relaxed">
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </figure>
  );
}
