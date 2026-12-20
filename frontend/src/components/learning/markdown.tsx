"use client";

import type React from "react";

import { CircleAlert, Info, Lightbulb, TriangleAlert } from "lucide-react";
import dynamic from "next/dynamic";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { CodeBlock } from "@/components/learning/code-block";
import { Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

const CodeRunner = dynamic(() => import("@/components/learning/code-runner").then((m) => m.CodeRunner), {
  ssr: false,
  loading: () => <Skeleton className="h-40 w-full" />,
});

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

function textOf(node?: HastNode): string {
  if (!node) return "";
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(textOf).join("");
}

/** Transforme « > [!TIP] … » en encadré typé (syntaxe d'alerte GitHub). */
function rehypeCallouts() {
  return (tree: HastNode) => {
    const visit = (node: HastNode) => {
      if (node.type === "element" && node.tagName === "blockquote") {
        const paragraph = node.children?.find((c) => c.type === "element" && c.tagName === "p");
        const first = paragraph?.children?.[0];
        if (first?.type === "text" && first.value) {
          const match = /^\[!(NOTE|TIP|WARNING|IMPORTANT)\]\s*/.exec(first.value);
          if (match) {
            first.value = first.value.slice(match[0].length);
            node.properties = { ...(node.properties ?? {}), dataCallout: match[1].toLowerCase() };
          }
        }
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}

const CALLOUTS = {
  note: { label: "À noter", icon: Info, className: "border-primary/40 bg-secondary/60" },
  tip: { label: "Astuce", icon: Lightbulb, className: "border-success/40 bg-success-soft/60" },
  warning: { label: "Attention", icon: TriangleAlert, className: "border-signal/50 bg-signal-soft/70" },
  important: { label: "À retenir", icon: CircleAlert, className: "border-destructive/40 bg-destructive-soft/60" },
} as const;

/** Au-delà de cette longueur, un extrait de code en ligne risque de dépasser la largeur d'un téléphone. */
export function isLongCode(children: React.ReactNode) {
  return typeof children === "string" && children.length > 36;
}

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("lesson", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeCallouts]}
        components={{
          // Code en ligne uniquement : les blocs passent par « pre » ci-dessous.
          code: ({ children }) => <code className={isLongCode(children) ? "code-long" : undefined}>{children}</code>,
          pre: ({ node }) => {
            const code = (node as HastNode | undefined)?.children?.[0];
            const classes = (code?.properties?.className as string[] | undefined) ?? [];
            const language = classes.find((c) => c.startsWith("language-"))?.replace("language-", "") ?? "";
            const text = textOf(code).replace(/\n$/, "");
            if (language === "python-run") return <CodeRunner initialCode={text} />;
            return <CodeBlock code={text} language={language} />;
          },
          blockquote: ({ children, ...props }) => {
            const type = (props as Record<string, unknown>)["data-callout"] as keyof typeof CALLOUTS | undefined;
            if (!type || !CALLOUTS[type]) {
              return <blockquote className="border-l-2 border-primary pl-4 text-muted-foreground">{children}</blockquote>;
            }
            const { label, icon: Icon, className: tone } = CALLOUTS[type];
            return (
              <aside className={cn("rounded-lg border-l-4 px-4 py-3 text-[0.97rem]", tone)} role="note">
                <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
                  <Icon className="size-4" /> {label}
                </p>
                <div className="[&>p]:mt-1">{children}</div>
              </aside>
            );
          },
          a: ({ href, children }) => (
            <a href={href} target={href?.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
