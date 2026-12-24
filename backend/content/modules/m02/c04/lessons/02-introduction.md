---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Trois niveaux de modélisation

| Niveau | Question | Livrable |
|---|---|---|
| **Conceptuel** | Quelles informations le métier manipule-t-il ? | Entités, attributs, associations, cardinalités (schéma entité-association) |
| **Logique** | Comment les ranger en tables ? | Tables, colonnes, clés primaires et étrangères |
| **Physique** | Comment les stocker dans *ce* SGBD ? | Script `CREATE TABLE`, types, contraintes, index |

On commence toujours par écouter le métier : « un patient peut avoir plusieurs rendez-vous ; un rendez-vous concerne un seul médecin ; un médecin a une ou plusieurs spécialités… ». Chaque phrase de ce type donne une entité, une association ou une **cardinalité**.

## 2. Cardinalités et traduction en tables

| Association | Exemple | Traduction logique |
|---|---|---|
| **1-n** | un client → plusieurs commandes | clé étrangère `client_id` dans la table du côté « n » (commandes) |
| **n-n** | des étudiants ↔ des cours | **table d'association** `inscriptions(etudiant_id, cours_id, ...)` avec une clé primaire composée |
| **1-1** | un salarié → un badge | clé étrangère unique, ou fusion des deux tables |

Une association n-n peut porter ses propres attributs : la date d'inscription, la note obtenue appartiennent à l'inscription, ni à l'étudiant ni au cours.

## 3. Clés

- **Clé candidate** : un ensemble minimal de colonnes qui identifie chaque ligne (unique et non nul).
- **Clé primaire** : la clé candidate choisie. Une **clé naturelle** vient du métier (numéro de sécurité sociale, code ISBN) ; une **clé de substitution** (*surrogate key*) est un entier sans signification attribué par la base. On préfère souvent la seconde : stable, courte, jamais modifiée.
- **Clé étrangère** : une colonne qui référence la clé primaire d'une autre table ; la contrainte `FOREIGN KEY` garantit qu'elle pointe vers une ligne existante (**intégrité référentielle**).

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("PRAGMA foreign_keys = ON")                 # SQLite : contrôle des clés étrangères à activer
con.executescript("""
CREATE TABLE clients (
    id    INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    nom   TEXT NOT NULL
);
CREATE TABLE commandes (
    id        INTEGER PRIMARY KEY,
    client_id INTEGER NOT NULL REFERENCES clients(id),
    date      TEXT NOT NULL,
    montant   REAL NOT NULL CHECK (montant >= 0)
);
INSERT INTO clients (email, nom) VALUES ('sara@mail.ma', 'Sara');
INSERT INTO commandes (client_id, date, montant) VALUES (1, '2026-05-02', 320);
""")
for sql in ["INSERT INTO commandes (client_id, date, montant) VALUES (99, '2026-05-03', 50)",
            "INSERT INTO clients (email, nom) VALUES ('sara@mail.ma', 'Doublon')",
            "INSERT INTO commandes (client_id, date, montant) VALUES (1, '2026-05-03', -10)"]:
    try:
        con.execute(sql)
    except sqlite3.IntegrityError as erreur:
        print("Refusé :", erreur)
```

## 4. Les formes normales

La **normalisation** élimine les redondances qui causent des **anomalies** : de mise à jour (modifier une information à plusieurs endroits), d'insertion (impossible d'enregistrer un produit sans commande), de suppression (supprimer la dernière commande efface le produit).

| Forme | Règle | Violation typique |
|---|---|---|
| **1FN** | chaque cellule contient une seule valeur, pas de groupes répétés | `telephones = "0612, 0699"`, colonnes `produit1`, `produit2`, `produit3` |
| **2FN** | 1FN, et chaque colonne non clé dépend de **toute** la clé (clé composée) | dans `lignes(commande_id, produit_id, quantite, prix_catalogue)`, le prix ne dépend que du produit |
| **3FN** | 2FN, et aucune colonne non clé ne dépend d'une autre colonne non clé | dans `commandes(id, client_id, ville_client)`, la ville dépend du client |

Résumé célèbre : chaque attribut doit dépendre « de la clé, de toute la clé, et de rien d'autre que la clé ».

```python-run
import pandas as pd

plat = pd.DataFrame({
    "commande": [1, 1, 2, 3],
    "client": ["Sara", "Sara", "Mehdi", "Sara"],
    "ville_client": ["Rabat", "Rabat", "Fès", "Rabat"],
    "produit": ["Thé", "Dattes", "Thé", "Savon"],
    "prix": [45, 95, 45, 25],
    "quantite": [2, 1, 3, 4],
})
print(plat)
clients = plat[["client", "ville_client"]].drop_duplicates().reset_index(drop=True)
produits = plat[["produit", "prix"]].drop_duplicates().reset_index(drop=True)
commandes = plat[["commande", "client"]].drop_duplicates().reset_index(drop=True)
lignes = plat[["commande", "produit", "quantite"]]
for nom, t in {"clients": clients, "produits": produits, "commandes": commandes, "lignes": lignes}.items():
    print(f"\n{nom}\n{t.to_string(index=False)}")
```

Après décomposition, la ville de Sara et le prix du thé n'apparaissent qu'une fois.

## 5. OLTP et OLAP : deux besoins, deux modèles

| | **OLTP** (transactionnel) | **OLAP** (analytique) |
|---|---|---|
| Usage | enregistrer des ventes, des réservations | analyser des tendances, produire des tableaux de bord |
| Requêtes | nombreuses, courtes, sur quelques lignes | peu nombreuses, longues, sur des millions de lignes |
| Modèle | normalisé (3FN) : écritures sûres | **dénormalisé** (étoile) : lectures simples et rapides |
| Exemples | PostgreSQL, MySQL d'une application | entrepôt de données : BigQuery, Snowflake, Redshift |

## 6. Le schéma en étoile

Un schéma en étoile (modèle **dimensionnel**, popularisé par Ralph Kimball) comporte :

- une **table de faits** au centre : une ligne par événement mesuré (une ligne de vente), avec des **mesures** numériques (quantité, montant) et des clés vers les dimensions ;
- des **tables de dimensions** autour : le contexte des faits (produit, magasin, date, client), avec des attributs descriptifs souvent dénormalisés (catégorie et sous-catégorie dans la même table produit).

```
             dim_date
                 │
dim_produit ── fait_ventes ── dim_magasin
                 │
             dim_client
```

La première décision est le **grain** : que représente une ligne de faits ? (« une ligne de ticket de caisse », « un total par produit et par jour »). Un grain fin permet toutes les analyses ; un grain agrégé est plus léger mais limite les questions possibles.

Dans un **schéma en flocon**, les dimensions sont elles-mêmes normalisées (`dim_produit → dim_categorie`) : moins de redondance, mais plus de jointures. En analytique, l'étoile est généralement préférée.

## À retenir

- Conceptuel (métier), logique (tables et clés), physique (SQL) : trois niveaux, dans cet ordre.
- 1-n : clé étrangère côté « n » ; n-n : table d'association.
- Les contraintes (`PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `NOT NULL`, `CHECK`) protègent les données à la source.
- La normalisation (3FN) supprime les redondances d'une base transactionnelle.
- Une base analytique utilise un schéma en étoile : faits au centre, dimensions autour, grain clairement défini.
