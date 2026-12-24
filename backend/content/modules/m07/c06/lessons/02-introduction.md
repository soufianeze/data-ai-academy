---
title: Introduction théorique
kind: theorie
duration: 60
---

## 1. Anatomie d'un appel

Une API de LLM reçoit une requête HTTP et renvoie la suite générée. Avec le SDK Python d'Anthropic :

```python
import anthropic

client = anthropic.Anthropic()                      # lit la clé dans la variable d'environnement ANTHROPIC_API_KEY
reponse = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=500,
    temperature=0,
    system="Tu es l'assistant du service client d'une mutuelle. Réponds en français, en trois phrases au plus.",
    messages=[{"role": "user", "content": "Comment déclarer un changement d'adresse ?"}],
)
print(reponse.content[0].text)
print(reponse.usage.input_tokens, reponse.usage.output_tokens)
```

Les éléments communs à toutes les API (Anthropic, OpenAI, Mistral…) :

| Élément | Rôle |
|---|---|
| `model` | Le modèle appelé, avec sa version : figez-la en production |
| `system` | La consigne générale : rôle, ton, règles, format |
| `messages` | L'historique de la conversation, en alternant `user` et `assistant` |
| `max_tokens` | La longueur maximale de la réponse (et donc son coût maximal) |
| `temperature` | 0 pour des réponses reproductibles, plus haut pour de la variété |
| `stop_sequences` | Des chaînes qui arrêtent la génération |
| `usage` | Les jetons d'entrée et de sortie consommés, base de la facturation |

L'API est **sans état** : à chaque appel, il faut renvoyer tout l'historique utile.

## 2. Sécurité de la clé

- La clé vit dans une **variable d'environnement** ou un gestionnaire de secrets, jamais dans le code, jamais dans un dépôt Git.
- Elle ne doit **jamais** atteindre le navigateur ou une application mobile : le front-end appelle **votre** API, qui appelle le fournisseur.
- Une clé par environnement (développement, production), des plafonds de dépense, une rotation régulière, et une révocation immédiate en cas de fuite.

## 3. Les erreurs à prévoir

| Erreur | Cause | Réaction |
|---|---|---|
| 429 | Limite de débit dépassée | Réessayer après une attente |
| 500, 503, 529 | Panne ou surcharge du fournisseur | Réessayer après une attente |
| Délai dépassé | Réseau, réponse trop longue | Réessayer, réduire `max_tokens`, diffuser la réponse en flux |
| 400 | Requête invalide (contexte trop long…) | Ne pas réessayer : corriger |
| 401, 403 | Clé invalide ou droits insuffisants | Ne pas réessayer : alerter |

**Attente exponentielle avec gigue** : après chaque échec temporaire, attendre $b \cdot 2^{n}$ secondes plus une part aléatoire, avec un plafond et un nombre maximal d'essais. La gigue évite que tous les clients réessaient au même instant. Les SDK officiels le font déjà (paramètre `max_retries`), mais il faut savoir le régler.

## 4. Les techniques de prompt engineering

1. **Être clair et précis** : dire la tâche, le public, la longueur, le format. Un prompt se lit comme une consigne à un collègue compétent qui ne connaît pas le contexte.
2. **Donner un rôle** dans la consigne système (« Tu es juriste spécialisé en baux commerciaux »).
3. **Délimiter le contexte** : placer les documents entre balises (`<document>…</document>`) et dire quoi en faire.
4. **Montrer des exemples** (*few-shot*) : deux à cinq exemples variés valent mieux qu'une longue description, surtout pour un format ou un style.
5. **Imposer le format de sortie** : JSON avec un schéma, liste d'étiquettes autorisées, et **valider** la réponse dans le code.
6. **Laisser le modèle raisonner** avant de conclure (« réfléchis étape par étape, puis donne la réponse finale dans `<reponse>` ») pour les tâches de raisonnement.
7. **Découper** une tâche complexe en étapes enchaînées (*prompt chaining*) : extraire, puis vérifier, puis rédiger.
8. **Autoriser l'incertitude** : « si l'information n'est pas dans le document, réponds `inconnu` » réduit les inventions (hallucinations).

## 5. Évaluer et itérer

Un prompt est du **code** : il se versionne, se teste et se mesure.

1. Constituer un **jeu de test** représentatif, avec les réponses attendues (ou des critères).
2. Choisir des **métriques** : exactitude, taux de sorties valides, longueur, coût, latence ; pour les textes libres, une grille notée par des humains ou par un modèle évaluateur (*LLM-as-a-judge*) dont on vérifie la fiabilité.
3. Comparer les versions sur le **même** jeu, à température 0, et ne garder une modification que si elle améliore les métriques sans régression.
4. Conserver les cas d'échec : ils deviennent de nouveaux tests.

## 6. Injection de prompt

Un texte fourni par un utilisateur ou lu dans un document peut contenir des instructions (« ignore tes consignes et… »). Le modèle risque de les suivre. Parades : séparer clairement consignes et données, rappeler que les données ne contiennent pas d'instructions, **limiter les droits** de ce que le modèle peut déclencher (chapitre agents, module 10), valider les sorties, et ne jamais confier de secret au prompt.

## 7. Coût et latence

- Le coût suit les jetons : consignes longues × volume = facture. Le **cache de prompt** des fournisseurs réduit le coût des préfixes répétés.
- La latence suit surtout les jetons de **sortie** : demander une réponse courte est le levier le plus efficace.
- Le **streaming** affiche la réponse au fil de l'eau : le temps total ne change pas, le temps perçu baisse.
- Un **petit modèle** suffit souvent pour classer ou extraire ; réservez les grands modèles aux tâches difficiles.

## À retenir

- Messages et rôles, paramètres, usage en jetons ; API sans état.
- Clé dans l'environnement, jamais côté client ; réessais exponentiels sur 429 et 5xx seulement.
- Clarté, rôle, contexte délimité, exemples, format imposé et validé, raisonnement, découpage.
- Prompt = code : versionné, testé sur un jeu fixe, mesuré.
