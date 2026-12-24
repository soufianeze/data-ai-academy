---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Une question, un écran

L'interface de Pédalia répond à une seule question : **que faire avant samedi ?** Tout découle de là :

- l'agence en rupture est **en haut**, pas en ordre alphabétique ;
- « Manque 15 » remplace un solde de −15 que chacun devrait interpréter ;
- la réponse de l'assistant montre sa **source** ;
- les réglages et les graphiques décoratifs disparaissent.

Dessinez l'écran sur papier avant de coder. Montrez-le à quelqu'un et demandez : « que feriez-vous maintenant ? »

## 2. Quel outil ?

| Outil | Pour | Limite |
|---|---|---|
| Streamlit | Un prototype en deux heures, tout en Python | Peu de contrôle sur l'écran, recharge à chaque action |
| HTML généré par FastAPI | Un outil interne simple et rapide | Peu d'interactions |
| React ou Next.js | Un produit que l'on fera évoluer | Une seconde compétence, plus de temps |

En une semaine, choisissez ce que vous **maîtrisez déjà**. Un exemple avec Streamlit :

```python
import os
import requests
import streamlit as st

st.title("Préparer samedi")
r = requests.get(f"{os.environ['API_URL']}/previsions", headers={"Authorization": f"Bearer {os.environ['API_CLE']}"}, timeout=5)
if r.ok:
    st.dataframe([{"agence": a, **v} for a, v in r.json().items()])
else:
    st.error("Les prévisions sont indisponibles. Réessayez dans quelques minutes.")
```

Ici, la clé reste sur le serveur. Dans une application React, ce serait l'inverse : tout ce qui est dans le navigateur est public.

## 3. Quatre états, pas un

Une interface se conçoit pour quatre situations : **prêt, chargement, vide, erreur**. La plupart des démonstrations ratées montrent un cinquième état : l'écran blanc. Un bon message d'erreur dit ce qui se passe et ce que l'on peut faire, jamais un code technique.

**Accessibilité, le minimum** : une étiquette par champ, un texte pour chaque graphique, un contraste d'au moins 4,5, une utilisation complète au clavier, et jamais d'information portée par la seule couleur.

**Sécurité** : tout texte venu d'un utilisateur, d'un document ou d'un modèle de langage est **échappé** avant d'être affiché.

## 4. Assembler et mettre en ligne

```yaml
services:
  base:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: ${BASE_MOT_DE_PASSE}
    volumes: ["donnees:/var/lib/postgresql/data"]
    healthcheck: {test: ["CMD-SHELL", "pg_isready -U postgres"], interval: 5s, retries: 10}
  api:
    build: .
    env_file: .env
    depends_on:
      base: {condition: service_healthy}
    ports: ["8000:8000"]
volumes:
  donnees:
```

Un déploiement fiable suit toujours le même ordre :

1. **vérifier** la configuration, avant de démarrer ;
2. **démarrer** la nouvelle version à côté de l'ancienne ;
3. **contrôler** comme un utilisateur : bonne version, données affichées, API protégée ;
4. **basculer** les visiteurs ;
5. savoir **revenir en arrière** en une commande, et l'avoir essayé.

**Les migrations de base** sont le point délicat. Pendant quelques minutes, l'ancienne version lit le nouveau schéma : on ajoute donc d'abord des colonnes, et l'on ne supprime que dans une livraison ultérieure.

## 5. La documentation

| Document | Lecteur | Contenu |
|---|---|---|
| README | Quelqu'un qui découvre le dépôt | But, démarrage en trois commandes, variables, routes, résultats, limites |
| Décisions | Le jury, votre successeur | Contexte, options, choix, conséquences |
| Fiche du modèle | Le métier | Données, mesures, cas où il se trompe |
| Procédure d'incident | La personne réveillée la nuit | Symptôme, vérification, action |

Une documentation fausse fait perdre plus de temps qu'une documentation absente. Générez depuis le code ce qui peut l'être et vérifiez le reste automatiquement.

**Le test décisif** : donnez le dépôt à un collègue, sans explication. S'il ne démarre pas le projet en quinze minutes, le README est à revoir.

## À retenir

- Un écran répond à une question, le plus urgent en haut.
- Prêt, chargement, vide, erreur : quatre états à concevoir.
- Tout texte externe est échappé ; aucune clé dans le navigateur.
- Vérifier, démarrer à côté, contrôler, basculer, savoir revenir.
- Un README exact, testé par quelqu'un d'autre.
