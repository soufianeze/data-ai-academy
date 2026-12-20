"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Menu, Moon, Sun, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { Sidebar } from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/misc";
import { api, ApiError } from "@/lib/api";
import { useMe, useModules } from "@/lib/queries";
import { cn, initials } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const modules = useModules();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) {
      api.post("/auth/logout").finally(() => router.replace(`/connexion?suivant=${encodeURIComponent(pathname)}`));
    }
  }, [me.error, pathname, router]);

  useEffect(() => setMobileOpen(false), [pathname]);

  if (!me.data) {
    return (
      <div className="flex min-h-dvh">
        <div className="hidden w-72 bg-sidebar lg:block" />
        <div className="flex-1 space-y-4 p-8">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  const all = modules.data ?? [];
  const total = all.reduce((sum, m) => sum + m.chapters_total, 0);
  const validated = all.reduce((sum, m) => sum + m.chapters_validated, 0);
  const pct = total ? (100 * validated) / total : 0;

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 lg:block">
        <Sidebar user={me.data} modules={all} />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen} title="Navigation">
        <Sidebar user={me.data} modules={all} />
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Ouvrir la navigation">
              <Menu />
            </Button>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="hidden text-sm text-muted-foreground sm:inline">Progression globale</span>
              <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progression globale">
                <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${Math.max(pct, validated ? 2 : 0)}%` }} />
              </div>
              <span className="shrink-0 text-sm font-medium tabular">
                {validated}/{total || "…"} <span className="font-normal text-muted-foreground">chapitres</span>
              </span>
            </div>
            <ThemeToggle />
            <UserMenu name={me.data.full_name} email={me.data.email} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"}
      title={dark ? "Mode clair" : "Mode sombre"}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

function UserMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  async function logout() {
    await api.post("/auth/logout").catch(() => undefined);
    queryClient.clear();
    router.replace("/connexion");
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex size-9 items-center justify-center rounded-full bg-sidebar text-xs font-semibold text-white"
          aria-label="Menu du compte"
        >
          {initials(name)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <span className="block font-medium">{name}</span>
          <span className="block text-xs text-muted-foreground">{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profil">
            <UserRound /> Mon profil
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={logout} className={cn("text-destructive")}>
          <LogOut /> Se déconnecter
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
