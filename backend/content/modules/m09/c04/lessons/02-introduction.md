---
title: Introduction théorique
kind: theorie
duration: 35
---

## 1. Pourquoi des sorties structurées ?

Un texte libre se lit ; un programme, lui, a besoin de **champs**. Classer un ticket, extraire les montants d'une facture, remplir un formulaire à partir d'un courriel, décider quel outil appeler : dans tous ces cas, la sortie du modèle alimente du code, une base de données ou une autre API. Elle doit donc respecter un **contrat** :

```json
{"categorie": "acces", "urgence": 3, "resume": "Compte verrouillé après trois essais", "entites": ["VPN"]}
```

Un LLM produit du texte, et même avec de bonnes consignes il peut entourer le JSON de phrases, oublier un champ, inventer une valeur hors liste, écrire `"trois"` au lieu de `3`. La sortie structurée repose donc toujours sur deux éléments : **obtenir** le bon format le plus souvent possible, et **valider** systématiquement.

## 2. Définir le schéma avec Pydantic

```python
from typing import Literal
from pydantic import BaseModel, Field, field_validator


class Entite(BaseModel):
    type: Literal["logiciel", "materiel", "personne", "lieu"]
    valeur: str = Field(min_length=1, max_length=80)


class AnalyseTicket(BaseModel):
    categorie: Literal["materiel", "logiciel", "acces", "reseau", "autre"]
    urgence: int = Field(ge=1, le=4, description="1 = bloquant, 4 = confort")
    resume: str = Field(max_length=120)
    entites: list[Entite] = []
    client_vip: bool | None = None

    @field_validator("resume")
    @classmethod
    def pas_de_retour_ligne(cls, v: str) -> str:
        if "\n" in v:
            raise ValueError("le résumé tient sur une ligne")
        return v


schema = AnalyseTicket.model_json_schema()                     # le schéma JSON, à donner au modèle
analyse = AnalyseTicket.model_validate_json(texte_du_modele)   # lève ValidationError si la sortie ne respecte pas le contrat
```

Le même modèle sert trois fois : il **décrit** le format attendu (le schéma JSON envoyé au LLM), il **valide** la réponse, et il **documente** l'API (FastAPI l'utilise dans OpenAPI).

## 3. Obtenir une sortie structurée

| Technique | Principe | Fiabilité |
|---|---|---|
| Consignes et exemples dans le prompt | « Réponds uniquement avec un objet JSON conforme à ce schéma », plus un exemple | Bonne, mais pas garantie |
| Préremplissage | Commencer la réponse de l'assistant par `{` | Supprime le texte avant le JSON |
| Appel d'outil forcé | Déclarer un outil dont `input_schema` est le schéma et obliger le modèle à l'appeler | Très bonne : les arguments sont produits en JSON |
| Génération contrainte | Le fournisseur ou le moteur d'inférence restreint les jetons possibles pour respecter le schéma | Format garanti, contenu toujours à vérifier |

L'appel d'outil forcé avec le SDK Anthropic :

```python
import anthropic

client = anthropic.Anthropic()
reponse = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=500,
    tools=[{"name": "enregistrer_analyse", "description": "Enregistre l'analyse du ticket.",
            "input_schema": AnalyseTicket.model_json_schema()}],
    tool_choice={"type": "tool", "name": "enregistrer_analyse"},          # le modèle doit appeler cet outil
    messages=[{"role": "user", "content": f"Analyse ce ticket : {ticket}"}],
)
arguments = next(b.input for b in reponse.content if b.type == "tool_use")
analyse = AnalyseTicket.model_validate(arguments)                         # on valide quand même
```

Quelle que soit la technique, un format respecté ne garantit pas un **contenu** juste : l'urgence peut être un entier entre 1 et 4 et pourtant fausse. La validation de format ne remplace pas l'évaluation (module 8, chapitre 6).

## 4. Valider à plusieurs niveaux

1. **Syntaxe** : le texte contient-il un JSON lisible ?
2. **Schéma** : champs obligatoires présents, types, valeurs autorisées, bornes, longueurs.
3. **Règles métier** : cohérences entre champs (date de fin après la date de début, total égal à la somme des lignes), références existantes (le client cité existe dans la base).

Chaque erreur est décrite avec son **emplacement** (`entites.1.type`) et un message clair : c'est ce qui permettra de la corriger.

## 5. Gérer les réponses invalides

- **Réparer** : renvoyer au modèle sa réponse et la liste des erreurs, en lui demandant de corriger. Un ou deux essais suffisent presque toujours.
- **Borner** : un nombre maximal d'essais, pour maîtriser la latence et le coût.
- **Se replier** : après le dernier essai, ne jamais inventer une valeur. On renvoie une erreur explicite, une valeur « à vérifier » traitée par un humain, ou une réponse partielle clairement marquée.
- **Mesurer** : le taux de sorties valides du premier coup, après réparation, et le taux de replis. Une hausse signale un problème de prompt ou de modèle.
- **Coercition prudente** : convertir `"3"` en `3` est acceptable ; deviner une catégorie à partir d'une valeur inventée ne l'est pas.

## À retenir

- Une sortie destinée à du code doit respecter un contrat, décrit par un schéma.
- Pydantic décrit, valide et documente avec une seule définition.
- Appel d'outil forcé ou génération contrainte pour le format ; validation et évaluation toujours.
- Trois niveaux de validation : syntaxe, schéma, règles métier.
- Réparer avec les erreurs, borner les essais, se replier explicitement, mesurer.
