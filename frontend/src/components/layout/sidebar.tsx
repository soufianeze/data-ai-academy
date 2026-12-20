"use client";

import {
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  FolderKanban,
  Gauge,
  LayoutDashboard,
  Settings2,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useMemo, useState } from "react";

import { Brand } from "@/components/brand";
import { StatusNode } from "@/components/learning/status";
import type { ChapterStatus, ModuleSummary, User } from "@/lib/types";
import { cn } from "@/lib/utils";

const LEARNER_NAV = [
  { href: "/tableau-de-bord", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/programme", label: "Programme", icon: BookOpen },
  { href: "/projets", label: "Projets", icon: FolderKanban },
  { href: "/profil", label: "Profil et certificat", icon: UserRound },
];

const ADMIN_NAV = [
  { href: "/admin", label: "Vue d'ensemble", icon: Gauge },
  { href: "/admin/apprenants", label: "Apprenants", icon: Users },
  { href: "/admin/contenus", label: "Contenus", icon: BookOpen },
  { href: "/admin/regles", label: "Règles de validation", icon: Settings2 },
  { href: "/admin/projets", label: "Projets à corriger", icon: ClipboardCheck },
];

function moduleNodeStatus(module: ModuleSummary): ChapterStatus {
  if (module.status === "completed") return "validated";
  if (module.status === "in_progress") return "in_progress";
  if (module.status === "available") return "available";
  return "locked";
}

export function Sidebar({ user, modules }: { user: User; modules: ModuleSummary[] }) {
  const pathname = usePathname();
  const params = useParams<{ id?: string }>();
  const routeId = Number(params?.id);

  const activeModuleId = useMemo(() => {
    if (pathname.startsWith("/modules/") && routeId) return routeId;
    if (pathname.startsWith("/chapitres/") && routeId) {
      return modules.find((m) => m.chapters.some((c) => c.id === routeId))?.id;
    }
    return modules.find((m) => m.status === "in_progress" || m.status === "available")?.id ?? modules[0]?.id;
  }, [pathname, routeId, modules]);

  const [openId, setOpenId] = useState<number | null | undefined>(undefined);
  const expanded = openId === undefined ? activeModuleId : openId;

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="px-5 pb-4 pt-5">
        <Brand href="/tableau-de-bord" inverted />
      </div>

      <nav className="space-y-0.5 px-3" aria-label="Navigation principale">
        {LEARNER_NAV.map((item) => (
          <NavLink key={item.href} {...item} active={isActive(item.href)} />
        ))}
      </nav>

      {user.role === "admin" ? (
        <nav className="mt-4 space-y-0.5 border-t border-sidebar-border px-3 pt-4" aria-label="Administration">
          <p className="flex items-center gap-2 px-3 pb-1 text-xs font-medium text-sidebar-muted">
            <ShieldCheck className="size-3.5" /> Administration
          </p>
          {ADMIN_NAV.map((item) => (
            <NavLink key={item.href} {...item} active={isActive(item.href)} />
          ))}
        </nav>
      ) : null}

      <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-sidebar-border pt-4">
        <p className="px-6 pb-2 text-xs font-medium text-sidebar-muted">Parcours en 12 semaines</p>
        <ol className="relative min-h-0 flex-1 overflow-y-auto px-3 pb-6" aria-label="Modules du parcours">
          {modules.map((module, index) => {
            const open = expanded === module.id;
            const last = index === modules.length - 1;
            return (
              <li key={module.id} className="relative">
                {!last ? (
                  <span aria-hidden className="absolute left-[23px] top-8 h-[calc(100%-12px)] w-px bg-sidebar-rail" />
                ) : null}
                <div
                  className={cn(
                    "group relative flex items-center gap-3 rounded-md px-3 py-1.5",
                    pathname === `/modules/${module.id}` ? "bg-sidebar-accent" : "hover:bg-sidebar-accent/60",
                  )}
                >
                  <StatusNode
                    status={moduleNodeStatus(module)}
                    label={module.status === "completed" ? undefined : module.order}
                    progress={module.progress_pct}
                    size={22}
                    tone="dark"
                    className="bg-sidebar"
                  />
                  <Link href={`/modules/${module.id}`} className="min-w-0 flex-1 truncate text-[0.84rem] leading-6 text-sidebar-foreground hover:text-white">
                    {module.title}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : module.id)}
                    className="rounded p-0.5 text-sidebar-muted hover:text-white"
                    aria-expanded={open}
                    aria-label={open ? `Replier le module ${module.order}` : `Déplier le module ${module.order}`}
                  >
                    <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
                  </button>
                </div>
                {open ? (
                  <ul className="mb-2 ml-[34px] mt-0.5 space-y-0.5 border-l border-sidebar-rail/0 pl-1">
                    {module.chapters.map((chapter) => {
                      const current = pathname === `/chapitres/${chapter.id}`;
                      return (
                        <li key={chapter.id}>
                          <Link
                            href={`/chapitres/${chapter.id}`}
                            className={cn(
                              "flex items-start gap-2 rounded-md px-2 py-1.5 text-[0.8rem] leading-snug",
                              current ? "bg-sidebar-accent text-white" : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60",
                              chapter.status === "locked" && "text-sidebar-muted",
                            )}
                            aria-current={current ? "page" : undefined}
                          >
                            <StatusNode status={chapter.status} progress={chapter.progress_pct} size={16} tone="dark" className="mt-px" />
                            <span className="line-clamp-2">{chapter.title}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function NavLink({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof BookOpen; active: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm",
        active ? "bg-sidebar-accent font-medium text-white" : "text-sidebar-foreground/90 hover:bg-sidebar-accent/60",
      )}
      aria-current={active ? "page" : undefined}
    >
      <Icon className={cn("size-4", active ? "text-[#ff8a3d]" : "text-sidebar-muted")} />
      {label}
    </Link>
  );
}
