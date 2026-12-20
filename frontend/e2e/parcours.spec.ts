import { expect, test } from "@playwright/test";

import { apiGet, finalQuizKey, login, servePyodideLocally } from "./helpers";

test("inscription, sections, échec puis réussite de l'évaluation et déblocage du chapitre suivant", async ({ page, request }) => {
  const email = `e2e-${Date.now()}@academy.example`;
  await page.goto("/inscription");
  await page.getByLabel("Nom complet").fill("Testeur Parcours");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill("Python2026");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page).toHaveURL(/tableau-de-bord/);
  await expect(page.getByRole("heading", { name: "Bonjour Testeur" })).toBeVisible();

  const modules = await apiGet(page, "/modules");
  const [first, second] = modules[0].chapters;
  expect(first.status).toBe("available");
  expect(second.status).toBe("locked");

  // Le chapitre 2 est verrouillé tant que le chapitre 1 n'est pas validé
  await page.goto(`/chapitres/${second.id}`);
  await expect(page.getByRole("heading", { name: "Chapitre verrouillé" })).toBeVisible();

  // Les 11 sections obligatoires
  await page.goto(`/chapitres/${first.id}`);
  await expect(page.getByText("Section 1 sur 12")).toBeVisible();
  for (let i = 1; i <= 11; i++) {
    await page.getByRole("button", { name: "Marquer comme terminé" }).click();
    await expect(page.getByText(`Section ${i + 1} sur 12`)).toBeVisible();
  }

  // Évaluation finale : un échec puis une réussite
  const key = await finalQuizKey(request, first.id);
  await expect(page.getByRole("button", { name: "Valider mes réponses" })).toBeVisible();
  for (const q of key) await page.locator(`input[value="${q.wrong}"]`).check();
  await page.getByRole("button", { name: "Valider mes réponses" }).click();
  await expect(page.getByText("Pas encore : vous pouvez retenter")).toBeVisible();
  await expect(page.getByText("Sections à revoir avant de retenter")).toBeVisible();

  await page.getByRole("button", { name: "Nouvelle tentative" }).click();
  for (const q of key) for (const id of q.correct) await page.locator(`input[value="${id}"]`).check();
  await page.getByRole("button", { name: "Valider mes réponses" }).click();
  await expect(page.getByText("Évaluation réussie")).toBeVisible();
  await expect(page.getByText("100 %").first()).toBeVisible();

  await page.getByRole("link", { name: "Ouvrir le chapitre suivant" }).click();
  await expect(page).toHaveURL(new RegExp(`/chapitres/${second.id}`));
  await expect(page.getByRole("heading", { name: "Contenu en cours de publication" })).toBeVisible();

  await page.goto("/tableau-de-bord");
  await expect(page.getByText("1 chapitre validé sur 81")).toBeVisible();
});

test("éditeur Python : exécution et vérification automatique d'un exercice", async ({ page }) => {
  await servePyodideLocally(page);
  await login(page, "karim@academy.example", "Demo123!");
  await expect(page).toHaveURL(/tableau-de-bord/);
  const modules = await apiGet(page, "/modules");
  const chapterId = modules[0].chapters[0].id;
  const chapter = await apiGet(page, `/chapters/${chapterId}`);
  const exercisesLesson = chapter.lessons.find((l: { kind: string }) => l.kind === "exercices");
  await page.goto(`/chapitres/${chapterId}?section=${exercisesLesson.id}`);

  const card = page.getByRole("article", { name: "Fiche produit" });
  await card.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    'nom = "Huile d\'argan 250 ml"\nprix = 95.50\nstock = 36\ndisponible = stock > 0\nvaleur_stock = prix * stock\nprint(f"{nom} : {stock} unités à {prix:.2f} MAD (valeur : {valeur_stock:.2f} MAD)")',
  );
  await card.getByRole("button", { name: "Vérifier" }).click();
  await expect(card.getByText("Tous les tests sont réussis.")).toBeVisible({ timeout: 120_000 });
  await expect(card.locator("pre").filter({ hasText: "(valeur : 3438.00 MAD)" })).toBeVisible();
});
