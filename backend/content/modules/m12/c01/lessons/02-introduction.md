---
title: Introduction théorique
kind: theorie
duration: 35
---

## 1. Le projet final en une semaine

Le projet réunit tout le parcours : pipeline, modèle, assistant documentaire, agent, API, interface, déploiement et soutenance. En quarante heures, le risque n'est pas de manquer d'idées : c'est de commencer six choses et de n'en montrer aucune. Le cadrage sert à **choisir**.

**Le fil rouge.** Pédalia loue des vélos dans douze agences. Certaines manquent de vélos le samedi pendant que d'autres en ont trop. Les équipes cherchent aussi longtemps les procédures (retour en retard, vélo endommagé). Une solution d'IA peut prévoir la demande, répondre aux questions et proposer des transferts entre agences.

## 2. Formuler le besoin

Une bonne formulation se vérifie :

| Vague | Vérifiable |
|---|---|
| « Améliorer la gestion des vélos grâce à l'IA » | « Réduire de 20 % à 10 % la part des jours de rupture le week-end, dans les douze agences » |

Posez cinq questions, dans cet ordre :

1. **Qui** a le problème, et combien de fois par semaine ?
2. **Combien** coûte-t-il aujourd'hui (temps, argent, clients perdus) ?
3. Comment fait-on **sans** la solution ? C'est la référence à battre.
4. À quel **chiffre** saura-t-on que c'est réussi ?
5. Quelle **décision** quelqu'un prendra-t-il différemment ?

Si personne ne décide différemment grâce à la prédiction, le modèle ne sert à rien, même excellent.

## 3. Délimiter le périmètre

- **Le parcours complet avant la perfection** : une version très simple mais branchée de bout en bout dès mardi vaut mieux que cinq briques brillantes non reliées.
- **Écrire ce qui est exclu** : « pas d'application mobile, pas de tarification ». Une liste d'exclusions évite les malentendus et se défend très bien à l'oral.
- **Garder 10 à 15 % de marge**. Une estimation est presque toujours optimiste.

## 4. L'architecture cible

```text
Équipes d'agence → Interface → API FastAPI ─┬→ Modèle de demande
                                            ├→ Assistant RAG → Index des procédures
                                            └→ Agent → Serveur MCP ─┬→ Modèle de demande
                                                                    └→ Entrepôt
Sources → Pipeline ─┬→ Entrepôt
                    └→ Entraînement du modèle
```

Quelques règles qui évitent la plupart des ennuis :

- **L'interface ne parle qu'à l'API**. Jamais à la base, jamais au fournisseur du modèle de langage : la clé serait visible dans le navigateur.
- **Chaque brique a une version de repli** : sans modèle de langage, l'assistant renvoie les passages trouvés ; sans modèle prédictif, on affiche la moyenne des quatre dernières semaines.
- **Un budget de latence** se répartit avant de coder : si la réponse doit tenir en deux secondes, combien pour la recherche, combien pour la génération ?
- **Les données personnelles** restent dans l'entrepôt ; le modèle n'en a pas besoin pour compter des locations.

Notez chaque choix important dans une **fiche de décision** de dix lignes : contexte, options, choix, conséquences. Le jury demandera « pourquoi ? ».

## 5. Le planning de la semaine

| Jour | Objectif | Preuve en fin de journée |
|---|---|---|
| Lundi | Cadrage, pipeline | La table d'analyse est remplie et contrôlée |
| Mardi | Modèle simple, API minimale | Un appel d'API renvoie une prévision |
| Mercredi | Assistant documentaire, agent | Dix questions de test ont une réponse sourcée |
| Jeudi | Interface, déploiement | Une adresse ouvrable par quelqu'un d'autre |
| Vendredi | Documentation, répétition, soutenance | Une démonstration chronométrée |

Le **chemin critique** est la chaîne de tâches sans marge : un retard sur l'une retarde tout. C'est là qu'on met son énergie en début de semaine. Chaque soir, faites le point : retard, travail restant, temps disponible. Si cela ne tient plus, on **coupe** du périmètre ; on ne rogne pas sur les tests ni sur la répétition.

## À retenir

- Un besoin contient un chiffre, un utilisateur et une décision.
- Le périmètre se définit aussi par ce qu'on exclut.
- L'interface ne parle qu'à l'API ; chaque brique a un repli.
- Un parcours complet et simple dès mardi, puis des améliorations.
- Le chemin critique d'abord, un point chaque soir, des coupes assumées.
