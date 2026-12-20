import { expect, test } from "@playwright/test";

import { ADMIN, login } from "./helpers";

test("administration : statistiques, règles de validation et déblocage manuel", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.getByRole("heading", { name: "Vue d'ensemble" })).toBeVisible();
  await expect(page.getByText("Réussite par chapitre publié")).toBeVisible();

  await page.goto("/admin/regles");
  const threshold = page.getByLabel("Score minimum (%)");
  await threshold.fill("85");
  await page.getByRole("button", { name: "Enregistrer les règles" }).click();
  await expect(page.getByText("Règles enregistrées")).toBeVisible();
  await threshold.fill("80");
  await page.getByRole("button", { name: "Enregistrer les règles" }).click();
  await expect(page.getByText("Règles de validation modifiées").first()).toBeVisible();

  await page.goto("/admin/apprenants");
  await page.getByRole("link", { name: "Mehdi Alaoui" }).click();
  await expect(page.getByRole("heading", { name: "Mehdi Alaoui" })).toBeVisible();
  await page.getByRole("button", { name: "Débloquer" }).first().click();
  await expect(page.getByText(/débloqué/)).toBeVisible();
  await page.getByRole("button", { name: "Reverrouiller" }).first().click();
  await expect(page.getByText(/reverrouillé/)).toBeVisible();

  // Désactivation d'un compte : la connexion est refusée, puis le compte est réactivé.
  const actif = page.getByRole("switch", { name: "Compte actif" });
  await actif.click();
  await expect(page.getByText("Compte désactivé : la connexion est refusée").first()).toBeVisible();
  const refus = await page.request.post("/api/auth/login", { data: { email: "mehdi@academy.example", password: "Demo123!" } });
  expect(refus.status()).toBe(403);
  await actif.click();
  await expect(page.getByText("Compte réactivé")).toBeVisible();
  await expect(actif).toBeChecked();
});
