import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

import type { APIRequestContext, Page } from "@playwright/test";

export const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? "admin@academy.example",
  password: process.env.E2E_ADMIN_PASSWORD ?? "Admin123!",
};

/** Appel d'API depuis la page : le navigateur applique ses propres règles de cookie (Secure, SameSite). */
export async function apiGet<T = any>(page: Page, path: string): Promise<T> {
  return page.evaluate(async (url) => (await fetch(url, { credentials: "include" })).json(), `/api${path}`);
}

/** Sert Pyodide depuis un dossier local si PYODIDE_LOCAL_DIR est défini (environnement sans accès au CDN). */
export async function servePyodideLocally(page: Page) {
  const dir = process.env.PYODIDE_LOCAL_DIR;
  if (!dir) return;
  await page.context().route("https://cdn.jsdelivr.net/pyodide/**", async (route) => {
    const name = route.request().url().split("/full/")[1]?.split("?")[0] ?? "";
    const file = path.join(dir, name);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "" });
    const type = name.endsWith(".wasm") ? "application/wasm" : /\.m?js$/.test(name) ? "text/javascript" : "application/octet-stream";
    return route.fulfill({ status: 200, body: readFileSync(file), headers: { "Content-Type": type, "Access-Control-Allow-Origin": "*" } });
  });
}

export async function login(page: Page, email: string, password: string) {
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
}

interface AdminChoice {
  id: number;
  is_correct: boolean;
}
interface AdminQuestion {
  id: number;
  choices: AdminChoice[];
}

/** Clé de correction de l'évaluation finale, lue avec un compte administrateur. */
export async function finalQuizKey(request: APIRequestContext, chapterId: number) {
  const { access_token } = await (await request.post("/api/auth/login", { data: ADMIN })).json();
  const headers = { Authorization: `Bearer ${access_token}` };
  const chapter = await (await request.get(`/api/admin/chapters/${chapterId}`, { headers })).json();
  const quiz = chapter.quizzes.find((q: { kind: string }) => q.kind === "final");
  return quiz.questions.map((q: AdminQuestion) => ({
    correct: q.choices.filter((c) => c.is_correct).map((c) => c.id),
    wrong: q.choices.find((c) => !c.is_correct)?.id as number,
  }));
}
