---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Les grandes familles de services cloud

| Famille | Vous gérez | Exemples | Pour une API de prédiction |
|---|---|---|---|
| Machines virtuelles (IaaS) | système, mises à jour, mise à l'échelle | EC2, Azure VM, Compute Engine | contrôle total, beaucoup d'exploitation |
| Kubernetes géré | manifestes, nœuds (en partie) | EKS, AKS, GKE | grandes plateformes, équipe dédiée |
| **Conteneurs gérés (serverless)** | l'image et sa configuration | **Cloud Run, Azure Container Apps, App Runner** | **le bon point de départ** |
| Fonctions | du code par événement | Lambda, Azure Functions | petits traitements, temps limité |
| Services ML gérés | le modèle | SageMaker, Azure ML, Vertex AI | GPU, déploiement de modèles en un clic |

Une plateforme de conteneurs gérée prend une image, la démarre derrière une adresse HTTPS, ajoute ou retire des instances selon la charge et facture à l'usage. C'est celle que simule ce chapitre.

## 2. Préparer l'API FastAPI

```python
# app/main.py
from contextlib import asynccontextmanager
from fastapi import FastAPI
from pydantic_settings import BaseSettings, SettingsConfigDict

class Config(BaseSettings):
    model_config = SettingsConfigDict(env_file=None)        # tout vient de l'environnement
    database_url: str                                        # obligatoire : l'application refuse de démarrer sans
    modele_uri: str
    log_level: str = "info"

config = Config()                                            # validée au démarrage
etat = {}

@asynccontextmanager
async def cycle_de_vie(app):
    etat["modele"] = charger_modele(config.modele_uri)       # une seule fois, pas à chaque requête
    yield

app = FastAPI(lifespan=cycle_de_vie)

@app.get("/sante/vivant")                                    # liveness : le processus répond
def vivant():
    return {"ok": True}

@app.get("/sante/pret")                                      # readiness : prêt à recevoir du trafic
def pret():
    return {"ok": "modele" in etat}
```

```dockerfile
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "2"]
```

Points clés : écouter sur `0.0.0.0` et sur le port attendu par la plateforme (souvent la variable `PORT`), charger le modèle au démarrage, exposer deux sondes, journaliser sur la sortie standard, ne rien écrire d'important sur le disque local (il disparaît avec l'instance).

## 3. Déployer

```bash
# Google Cloud Run
gcloud run deploy prevision-api --image europe-docker.pkg.dev/projet/depot/prevision-api:1.5.0 \
  --region europe-west1 --min-instances 1 --max-instances 20 --concurrency 40 \
  --set-env-vars MODELE_URI=models:/panier@champion --set-secrets DATABASE_URL=db-url:latest

# Azure Container Apps
az containerapp update -n prevision-api -g rg-data --image monregistre.azurecr.io/prevision-api:1.5.0 \
  --min-replicas 1 --max-replicas 20 --secrets db-url=keyvaultref:https://coffre.vault.azure.net/secrets/db-url,identityref:system \
  --set-env-vars DATABASE_URL=secretref:db-url MODELE_URI=models:/panier@champion
```

Chaque déploiement crée une **révision** immuable (image + configuration). La plateforme démarre la révision, interroge la sonde de disponibilité, et ne lui envoie du trafic que si elle répond : une révision mal configurée reste sans trafic et l'ancienne continue de servir.

## 4. Configuration et secrets

Les principes « douze facteurs » : la **configuration** (adresses, niveaux de journalisation, URI du modèle) vient de l'**environnement**, jamais du code ni de l'image ; la même image passe de la recette à la production en changeant seulement l'environnement.

Les **secrets** (mots de passe, clés d'API) vont dans un **coffre** (Azure Key Vault, AWS Secrets Manager, Google Secret Manager). La plateforme les injecte par **référence** ; l'application y accède avec une **identité managée** (pas de clé pour lire les clés). Avantages : droits d'accès fins, journal des lectures, **rotation** : on écrit une nouvelle version du secret et on crée une révision, sans reconstruire l'image.

## 5. La mise à l'échelle

- **Verticale** : une instance plus grosse (plus de CPU, de mémoire). Simple, mais limitée et souvent avec interruption.
- **Horizontale** : plus d'instances identiques derrière un répartiteur de charge. Elle suppose une application **sans état** : rien en mémoire locale qui doive survivre d'une requête à l'autre (sessions, fichiers), tout dans une base ou un cache partagé.

Une mise à l'échelle automatique se règle par :

- le **minimum d'instances** : 0 coûte le moins mais impose des **démarrages à froid** (télécharger l'image, charger le modèle : plusieurs secondes) ; 1 ou 2 garantit une réponse rapide ;
- le **maximum** : protège le budget et les ressources en aval (la base de données), mais au-delà les requêtes sont refusées (HTTP 429 ou 503) ;
- la **cible** : requêtes simultanées par instance, ou utilisation CPU (souvent 60 à 70 %), avec une marge pour absorber les pics pendant que de nouvelles instances démarrent.

## 6. Déployer sans interruption

- **Bleu-vert** : la nouvelle révision démarre à côté de l'ancienne ; on bascule tout le trafic d'un coup, et on peut revenir en arrière instantanément.
- **Canari** : 10 %, puis 25 %, 50 %, 100 % du trafic, en surveillant le taux d'erreurs et la latence ; retour arrière automatique si un seuil est franchi.

## À retenir

- Pour une API conteneurisée, commencez par une plateforme de conteneurs gérée.
- Image immuable, sondes de vie et de disponibilité, modèle chargé au démarrage, application sans état.
- Configuration par l'environnement, validée au démarrage ; secrets dans un coffre, par référence, avec rotation.
- Échelle : minimum (démarrages à froid), maximum (refus), cible (marge) ; mesurez le coût et les rejets.
- Déploiement progressif et retour arrière automatique.
