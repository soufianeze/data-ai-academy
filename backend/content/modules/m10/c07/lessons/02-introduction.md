---
title: Introduction théorique
kind: theorie
duration: 35
---

## 1. Pourquoi un agent SQL

Les équipes métier posent sans cesse des questions chiffrées (« chiffre d'affaires livré par ville ce trimestre ? ») auxquelles les données répondent, mais qui demandent d'écrire du SQL. Un agent peut traduire la question en requête (*text-to-SQL*), l'exécuter et formuler la réponse. Le risque est à la mesure du bénéfice : une requête générée peut **modifier** ou **détruire** des données, **divulguer** des colonnes sensibles, ou **saturer** le serveur.

## 2. L'architecture

```
question ──► agent (modèle) ──► client MCP ──► serveur MCP « ventes-sql » ──► SQL Server
                 ▲                                │  decrire_schema                (compte en lecture seule,
                 │                                │  executer_requete              vues dédiées)
                 └──── résultat + requête ◄───────┘  + outils externes (taux de change…)
```

Le serveur MCP expose **peu d'outils** : décrire le schéma consultable et exécuter une requête de lecture. Il ne fait jamais confiance au SQL reçu.

## 3. Deux barrières indépendantes

**Barrière 1 : la base elle-même** (la plus importante, car elle ne dépend pas de l'analyse du texte) :

```sql
-- Un utilisateur dédié, sans droit d'écriture, limité à un schéma de vues
CREATE LOGIN agent_ventes WITH PASSWORD = '…';
CREATE USER agent_ventes FOR LOGIN agent_ventes;
CREATE SCHEMA agent AUTHORIZATION dbo;
CREATE VIEW agent.clients AS SELECT id, nom, ville, segment FROM dbo.clients;   -- sans email ni IBAN
GRANT SELECT ON SCHEMA::agent TO agent_ventes;
DENY SELECT ON SCHEMA::dbo TO agent_ventes;
```

On peut aussi se connecter à un **réplica en lecture** (`ApplicationIntent=ReadOnly`) pour ne pas charger la base de production, et fixer un délai d'expiration des requêtes.

**Barrière 2 : le contrôle de la requête** dans le serveur MCP : une seule instruction, qui commence par `SELECT` ou `WITH` ; aucun mot-clé d'écriture (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `EXEC`, `MERGE`…) ; pas de commentaires ; tables et colonnes autorisées ; `SELECT *` refusé ; limite de lignes ajoutée (`TOP (200)`). Cette barrière produit des **messages clairs** pour le modèle et attrape les erreurs tôt, mais une analyse par expressions régulières est **contournable** (noms entre crochets ou guillemets, fonctions inattendues) : elle ne remplace pas la première. Un vrai analyseur SQL (par exemple `sqlglot`) est plus robuste qu'une expression régulière.

## 4. Le serveur MCP pour SQL Server

```python
import pyodbc
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("ventes-sql")
CHAINE = ("Driver={ODBC Driver 18 for SQL Server};Server=sql.interne;Database=Ventes;"
          "UID=agent_ventes;PWD=…;Encrypt=yes;ApplicationIntent=ReadOnly")


@mcp.tool()
def executer_requete(sql: str) -> dict:
    """Exécute une requête SELECT en lecture seule sur la base des ventes et renvoie au plus 200 lignes."""
    requete = controler(sql)                       # barrière 2 : SELECT seul, tables et colonnes autorisées, TOP (200)
    with pyodbc.connect(CHAINE, timeout=5) as con:
        con.timeout = 10                           # délai d'expiration de la requête, en secondes
        curseur = con.cursor().execute(requete)
        colonnes = [c[0] for c in curseur.description]
        return {"colonnes": colonnes, "lignes": [list(l) for l in curseur.fetchall()]}
```

Le mot de passe vient d'un coffre de secrets ou d'une variable d'environnement, jamais du code. Les valeurs fournies par l'utilisateur (une ville, une date) dans des requêtes **écrites par vous** passent par des **paramètres** (`?`), jamais par concaténation.

## 5. Aider le modèle à écrire de bonnes requêtes

- **Le schéma dans le contexte**, avec des noms explicites et une courte description des colonnes ambiguës (« statut : livrée, en cours, annulée » ; « le chiffre d'affaires ne compte que les commandes livrées »).
- **Quelques exemples** question → requête validée (*few-shot*).
- **Une boucle de correction** : une erreur d'exécution (« colonne inconnue ») est renvoyée au modèle, qui corrige une fois ou deux. Un **refus de sécurité**, en revanche, ne se « corrige » pas : l'agent l'explique à l'utilisateur.
- **Des vues métier** qui précalculent les jointures complexes : moins d'erreurs et des requêtes plus courtes.

## 6. Des réponses honnêtes et des outils externes

La réponse cite la requête exécutée (pour qu'un analyste puisse la vérifier), signale un résultat **vide** ou **tronqué** par la limite, et ne prétend pas à plus de précision que les données. Les outils externes (taux de change, calendrier, API du CRM) s'ajoutent au même agent : la base fournit les montants en euros, l'API le taux du jour, et le modèle combine les deux, en citant la source et la date du taux.

## 7. Évaluer

On compare le **résultat** de la requête générée à celui d'une **requête de référence** sur un jeu de questions (l'égalité des textes SQL ne veut rien dire), on rejoue une **batterie d'attaques** (écriture, colonnes sensibles, injection dans la question, requêtes coûteuses), et l'on mesure le **coût** (appels au modèle, requêtes exécutées).

## À retenir

- Un agent SQL utile est un agent SQL **en lecture seule**, avec un compte dédié et des vues sans colonnes sensibles.
- Deux barrières : les droits de la base (indépendants du texte) et le contrôle de la requête (messages clairs, limite de lignes, mais contournable).
- Schéma décrit, exemples, vues métier et boucle de correction améliorent les requêtes ; un refus de sécurité ne se contourne pas.
- Réponses honnêtes : requête citée, résultat vide ou tronqué signalé, outils externes cités.
- Évaluation par comparaison des résultats, batterie d'attaques et coût.
