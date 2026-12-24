---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Qu'est-ce qu'un entrepôt de données ?

Selon la définition classique de Bill Inmon, un entrepôt de données (*data warehouse*) est une collection de données :

- **orientée sujets** : organisée par thème métier (ventes, clients, stocks) et non par application ;
- **intégrée** : les codes, formats et unités des différentes sources sont harmonisés ;
- **historisée** : on conserve l'évolution dans le temps au lieu d'écraser ;
- **non volatile** : on ajoute, on ne modifie pas le passé (sauf corrections).

Architecture typique :

```
Sources (ERP, CRM, fichiers, API)
        │  extraction
        ▼
Zone de préparation (raw / staging)
        │  transformation, historisation
        ▼
Entrepôt (faits et dimensions conformes)
        │
        ▼
Magasins de données (marts) par domaine ──► tableaux de bord, ML, analyses
```

Une dimension est dite **conforme** quand elle est partagée par plusieurs tables de faits (la même `dim_date` et la même `dim_produit` pour les ventes et les stocks) : c'est ce qui permet de croiser les domaines.

## 2. Trois familles de tables de faits

| Type | Une ligne = | Exemple | Mesures |
|---|---|---|---|
| **Transaction** | un événement | une ligne de ticket de caisse | quantité, montant |
| **Instantané périodique** | l'état à intervalle régulier | le stock de chaque produit chaque soir | quantité en stock, valeur |
| **Instantané cumulatif** | un processus suivi de bout en bout, mis à jour à chaque étape | une commande : date de commande, d'expédition, de livraison | délais entre étapes |

## 3. Additives, semi-additives, non additives

| Mesure | On peut l'additionner… | Exemple |
|---|---|---|
| **Additive** | selon toutes les dimensions | montant des ventes |
| **Semi-additive** | selon certaines dimensions, **pas dans le temps** | stock, solde de compte : le stock du mois n'est pas la somme des stocks quotidiens |
| **Non additive** | jamais | prix unitaire, taux de marge, pourcentage |

Une mesure non additive se recalcule à partir de ses composantes additives : la marge d'un rayon est `SUM(marge) / SUM(ca)`, et non la moyenne des taux de marge.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE fait_stock (jour TEXT, produit TEXT, quantite INTEGER);
INSERT INTO fait_stock VALUES ('2026-06-28','thé',40), ('2026-06-29','thé',35), ('2026-06-30','thé',30),
                              ('2026-06-28','dattes',12), ('2026-06-29','dattes',20), ('2026-06-30','dattes',18);
""")
print(pd.read_sql("SELECT SUM(quantite) AS faux_stock_fin_juin FROM fait_stock", con))
print(pd.read_sql("""
SELECT SUM(quantite) AS stock_fin_juin
FROM fait_stock WHERE jour = (SELECT MAX(jour) FROM fait_stock)
""", con))
print(pd.read_sql("SELECT produit, AVG(quantite) AS stock_moyen FROM fait_stock GROUP BY produit", con))
```

Le stock de fin de période est la **dernière** valeur ; le stock moyen est une moyenne. Additionner des stocks dans le temps n'a pas de sens.

## 4. Les dimensions à évolution lente (SCD)

Un client déménage de Rabat à Casablanca. Ses achats passés doivent-ils être rattachés à Rabat ou à Casablanca ? Ralph Kimball a formalisé plusieurs stratégies :

| Type | Stratégie | Conséquence |
|---|---|---|
| **SCD 0** | on ne modifie jamais l'attribut | la valeur d'origine reste (date de naissance) |
| **SCD 1** | on **écrase** l'ancienne valeur | pas d'historique : tout le passé est réattribué à Casablanca |
| **SCD 2** | on **ajoute une nouvelle ligne** (nouvelle clé de substitution) et on ferme l'ancienne | l'historique est complet : les ventes passées restent à Rabat |
| **SCD 3** | on ajoute une colonne « valeur précédente » | une seule évolution mémorisée |

Une dimension SCD 2 porte des colonnes techniques : `date_debut`, `date_fin` (souvent `9999-12-31` pour la version courante) et un indicateur `actuel`.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE dim_client (
    client_sk INTEGER PRIMARY KEY,        -- clé de substitution : une par version
    client_id TEXT NOT NULL,              -- clé naturelle : la même pour toutes les versions
    ville TEXT NOT NULL,
    date_debut TEXT NOT NULL,
    date_fin TEXT NOT NULL,
    actuel INTEGER NOT NULL
);
INSERT INTO dim_client VALUES
  (1, 'C42', 'Rabat',      '2024-01-01', '2026-03-31', 0),
  (2, 'C42', 'Casablanca', '2026-04-01', '9999-12-31', 1),
  (3, 'C77', 'Fès',        '2025-06-01', '9999-12-31', 1);
CREATE TABLE fait_ventes (date TEXT, client_sk INTEGER, montant REAL);
INSERT INTO fait_ventes VALUES ('2026-02-10', 1, 300), ('2026-05-05', 2, 500), ('2026-05-06', 3, 120);
""")
print(pd.read_sql("""
SELECT d.ville, SUM(f.montant) AS ca
FROM fait_ventes f JOIN dim_client d ON d.client_sk = f.client_sk
GROUP BY d.ville
""", con))
```

Chaque vente pointe vers la **version** du client valable au moment de la vente : la vente de février reste à Rabat. Pour connaître la situation **actuelle**, on filtre `actuel = 1`.

## 5. La performance d'un entrepôt

- **Index** : une structure qui permet de retrouver des lignes sans lire toute la table. Utile sur les clés de jointure et les colonnes de filtre fréquentes ; chaque index ralentit les écritures.
- **Partitionnement** : découper une grande table de faits par date (une partition par jour ou par mois). Une requête sur juin ne lit que la partition de juin (*partition pruning*). Syntaxe propre à chaque SGBD : `PARTITION BY RANGE` (PostgreSQL), `PARTITION BY DATE(...)` (BigQuery).
- **Tables d'agrégats** : des faits pré-agrégés (CA par mois et par magasin) pour les tableaux de bord les plus consultés ; à recalculer à chaque chargement.
- **Stockage en colonnes** : les entrepôts cloud stockent chaque colonne séparément et compressée ; une requête qui lit 3 colonnes sur 50 ne lit que ces 3 colonnes. C'est pourquoi `SELECT *` est à proscrire sur un entrepôt.

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE fait_ventes (date TEXT, magasin INTEGER, montant REAL)")
requete = "SELECT SUM(montant) FROM fait_ventes WHERE date = '2026-06-01'"
print("Sans index :", con.execute("EXPLAIN QUERY PLAN " + requete).fetchall())
con.execute("CREATE INDEX idx_ventes_date ON fait_ventes(date)")
print("Avec index :", con.execute("EXPLAIN QUERY PLAN " + requete).fetchall())
```

`EXPLAIN QUERY PLAN` (SQLite) ou `EXPLAIN` (PostgreSQL, BigQuery) montre comment le moteur exécutera la requête : `SCAN` (lecture complète) ou `SEARCH ... USING INDEX` (accès ciblé).

## À retenir

- Un entrepôt est orienté sujets, intégré, historisé et non volatile.
- Faits de transaction, instantanés périodiques, instantanés cumulatifs : le grain dicte le type.
- Les mesures semi-additives (stocks, soldes) ne s'additionnent pas dans le temps.
- SCD 1 écrase, SCD 2 historise avec une nouvelle clé de substitution et des dates de validité.
- Index, partitionnement, agrégats et stockage en colonnes rendent l'entrepôt rapide.
