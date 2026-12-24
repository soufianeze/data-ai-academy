---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Qu'est-ce que Power BI ?

Power BI est l'outil de **Business Intelligence** de Microsoft. Il permet à des analystes de construire des tableaux de bord interactifs, actualisés automatiquement, et de les partager dans l'entreprise. Il se compose de :

| Composant | Rôle |
|---|---|
| **Power BI Desktop** (gratuit, Windows) | Préparer les données, modéliser, créer les rapports |
| **Service Power BI** (en ligne) | Publier, partager, actualiser, créer des tableaux de bord |
| **Power BI Mobile** | Consulter les rapports sur téléphone |

Dans Desktop, le travail suit toujours la même chaîne :

```
Sources (Excel, CSV, SQL, API…)
   → Power Query : nettoyer et transformer (langage M)
   → Modèle : tables, relations, table de dates
   → DAX : mesures et colonnes calculées
   → Rapport : visuels, segments, pages
   → Publication et actualisation planifiée
```

## 2. Power Query

Power Query est l'outil de **préparation** des données. Chaque clic (changer un type, supprimer une colonne, filtrer, fusionner) ajoute une **étape** enregistrée dans le langage **M**. À chaque actualisation, toutes les étapes sont rejouées sur les nouvelles données : la préparation est reproductible, comme un script pandas.

| Opération Power Query | Équivalent pandas |
|---|---|
| Modifier le type | `astype`, `pd.to_datetime` |
| Supprimer les doublons | `drop_duplicates` |
| Dépivoter les colonnes | `melt` |
| Fusionner des requêtes | `merge` |
| Ajouter des requêtes | `pd.concat` |
| Regrouper par | `groupby().agg()` |
| Colonne conditionnelle | `np.where` |

Un extrait de code M :

```text
let
    Source = Csv.Document(File.Contents("ventes.csv"), [Delimiter=";", Encoding=65001]),
    Entetes = Table.PromoteHeaders(Source),
    Types = Table.TransformColumnTypes(Entetes, {{"date", type date}, {"montant", type number}}),
    Filtre = Table.SelectRows(Types, each [montant] > 0)
in
    Filtre
```

## 3. Le modèle en étoile

Power BI fonctionne le mieux avec un **schéma en étoile** :

- une **table de faits** au centre : une ligne par événement (une vente, une consultation), avec des **mesures numériques** (montant, quantité) et des **clés** ;
- des **tables de dimensions** autour : une ligne par entité (produit, magasin, client, date), avec des **attributs descriptifs** (catégorie, ville, segment).

```
          Dim Produit
               │ 1
               │
Dim Date ──1──*  Faits Ventes  *──1── Dim Magasin
               │
               │ 1
          Dim Client
```

Les **relations** sont de type **un-à-plusieurs** : une ligne de dimension correspond à plusieurs lignes de faits. Le **filtre se propage** de la dimension vers les faits : sélectionner la catégorie « Cosmétiques » filtre toutes les ventes de produits de cette catégorie.

Une **table de dates** dédiée (une ligne par jour, sans trou, marquée comme table de dates) est indispensable pour les calculs de temps.

## 4. DAX : mesures et colonnes calculées

**DAX** (Data Analysis Expressions) est le langage de calcul de Power BI.

| | Colonne calculée | Mesure |
|---|---|---|
| Calculée | Au chargement, ligne par ligne | À l'affichage, selon les filtres |
| Stockée | Oui (prend de la mémoire) | Non |
| Usage | Attribut pour filtrer ou regrouper (tranche d'âge) | Agrégat affiché (CA, marge, taux) |

```text
CA = SUM(Ventes[montant])
Marge % = DIVIDE([Marge], [CA])
CA Cosmétiques = CALCULATE([CA], Produits[categorie] = "Cosmétiques")
Part du CA = DIVIDE([CA], CALCULATE([CA], ALL(Produits)))
CA cumul annuel = TOTALYTD([CA], Dates[Date])
CA N-1 = CALCULATE([CA], SAMEPERIODLASTYEAR(Dates[Date]))
Évolution % = DIVIDE([CA] - [CA N-1], [CA N-1])
```

## 5. Le contexte de filtre

Une mesure n'a pas une valeur unique : elle est **recalculée** pour chaque cellule d'un visuel, avec les filtres de cette cellule (ligne du tableau, segment sélectionné, filtre de page). C'est le **contexte de filtre**.

- `CALCULATE` **modifie** le contexte de filtre : il ajoute, remplace ou supprime des filtres.
- `ALL(table)` **retire** les filtres d'une table : utile pour calculer une part du total.
- `DIVIDE(a, b)` divise en gérant la division par zéro (renvoie vide au lieu d'une erreur).

## 6. Le rapport

- **Visuels** : cartes (KPI), graphiques, tableaux, matrices, cartes géographiques.
- **Segments** : filtres visibles que l'utilisateur manipule.
- **Interactions** : cliquer sur une barre filtre les autres visuels de la page.
- **Exploration** (drill-down) : passer de l'année au mois, de la région à la ville.
- **Info-bulles** : un détail au survol.

Les principes des chapitres 5 et 6 s'appliquent : une question par page, des KPI en haut, les détails en bas, des titres-messages, peu de couleurs.

## 7. Publier et actualiser

Le rapport est **publié** dans un espace de travail du service Power BI. On y configure l'**actualisation planifiée** (avec une passerelle pour les sources internes) et la **sécurité au niveau des lignes** (RLS : chaque directeur régional ne voit que sa région). Le partage avec des collègues nécessite une licence Pro (ou une capacité Premium/Fabric) ; Power BI Desktop reste gratuit pour apprendre.

## À retenir

- Power Query (M) prépare, le modèle relie, DAX calcule, le rapport montre, le service partage.
- Schéma en étoile : une table de faits, des dimensions, des relations un-à-plusieurs, une table de dates.
- Mesures plutôt que colonnes calculées pour les agrégats ; une mesure dépend du contexte de filtre.
- `CALCULATE` modifie les filtres, `ALL` les retire, `DIVIDE` sécurise les divisions.
