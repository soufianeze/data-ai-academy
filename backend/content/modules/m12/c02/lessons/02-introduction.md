---
title: Introduction théorique
kind: theorie
duration: 35
---

## 1. Du fichier brut à la table utile

| Couche | Contenu chez Pédalia | Règle |
|---|---|---|
| Brute | Les lignes de caisse telles que reçues, adresse remplacée | On ne corrige rien ici : c'est la preuve |
| Nettoyée | `fait_location`, `dim_agence`, `dim_jour` | Types corrects, doublons retirés, rejets conservés à part |
| Utile | `demande` : une ligne par agence et par jour | Prête pour le modèle et le tableau de bord |

Garder le brut permet de **rejouer** : quand une règle de nettoyage change, on recalcule tout sans redemander les fichiers.

## 2. Idempotence : pouvoir relancer sans crainte

Un traitement est **idempotent** si l'exécuter deux fois donne le même résultat qu'une fois. La recette la plus simple : traiter une **partition** (ici, une journée), la supprimer puis l'insérer, dans **une seule transaction**.

```sql
BEGIN;
DELETE FROM fait_location WHERE jour = '2026-03-02';
INSERT INTO fait_location SELECT ... ;
COMMIT;      -- si une étape échoue, ROLLBACK : l'ancienne journée est intacte
```

Sans cela, une relance un vendredi soir double les chiffres, et personne ne s'en aperçoit avant lundi.

## 3. Le schéma en étoile

```text
          dim_agence (nom, zone)
                 │
dim_jour ── fait_location (durée, client anonymisé)
(week-end, météo)
```

- La **table de faits** contient des événements ; son **grain** se dit en une phrase : « une ligne = une location ».
- Les **dimensions** décrivent : où, quand, dans quelles conditions.
- Mettre la météo dans `dim_jour` suppose un temps identique partout. Avec des agences éloignées, il faudrait une table `(jour, zone)` : un choix de modélisation à noter dans vos décisions.

## 4. La table d'entraînement

Trois pièges classiques :

1. **Le zéro et l'absence.** Un `GROUP BY` ne crée pas de ligne pour une agence sans location. On part d'une **grille** complète (toutes les agences × tous les jours) et on y rattache les ventes. Mais un zéro réel n'est pas une caisse en panne : distinguez les deux.
2. **La fuite du futur.** Une moyenne glissante qui inclut le jour à prévoir donne un score magnifique et un modèle inutile. Le cadre SQL s'arrête à la veille : `ROWS BETWEEN 7 PRECEDING AND 1 PRECEDING`.
3. **Ce qu'on sait au moment de décider.** La température du jour vient d'une **prévision** météo : en production, on utilisera la prévision de la veille, moins précise que la mesure. Entraînez si possible avec les mêmes données.

## 5. La qualité, avant la publication

| Famille | Question | Exemple |
|---|---|---|
| Complétude | Tout est-il là ? | Aucune agence muette, aucun jour manquant |
| Validité | Les valeurs sont-elles possibles ? | Durée entre 1 et 1 440 minutes |
| Unicité | Pas de doublon ? | Clé primaire sur la location |
| Cohérence | Les liens existent-ils ? | Chaque agence est dans la dimension |
| Conservation | Rien ne s'est perdu ? | Lues = chargées + doublons + rejets |
| Volume | Est-ce habituel ? | Au moins la moitié du volume moyen |

Un contrôle utile a une **conséquence** : la journée douteuse part en quarantaine et n'alimente ni le modèle ni les écrans, jusqu'à correction.

## 6. Les données personnelles

Pédalia n'a pas besoin de l'adresse des clients pour compter des vélos. Le pipeline la remplace dès l'entrée par un identifiant issu d'un hachage avec un **sel secret**. Il s'agit de **pseudonymisation** : la donnée reste personnelle au sens du RGPD, car une personne peut encore être suivie ou retrouvée avec le sel. Limitez donc aussi la durée de conservation et les accès.

## À retenir

- Garder le brut, nettoyer à part, publier une table utile.
- Supprimer puis insérer une partition dans une transaction : relancer ne coûte rien.
- Énoncer le grain de chaque table en une phrase.
- Une grille complète, des zéros vrais, aucune fuite du futur.
- Un contrôle qui échoue bloque la publication.
