---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Deux briques, une même discipline

| | Modèle de demande | Assistant documentaire |
|---|---|---|
| Question | Combien de vélos samedi à la Plage ? | Combien coûte un retour en retard ? |
| Référence à battre | Même jour, semaine passée | Recherche manuelle dans le classeur |
| Jeu de test | Les quatre dernières semaines | Des questions réelles avec leur source |
| Mesure | Erreur moyenne, coût métier | Bonne source trouvée, réponse exacte, refus corrects |
| Repli | Moyenne des sept derniers jours | Citation exacte de la procédure |

Écrivez les jeux de test **avant** de développer. Sinon, on finit par choisir les exemples qui marchent.

## 2. Le modèle de demande

**Découper dans le temps.** Un tirage au hasard mettrait le mardi dans l'entraînement et le lundi dans le test : le modèle connaîtrait l'avenir. On utilise trois périodes : apprendre, **régler** (choix du modèle et des paramètres), **juger** (une seule fois).

**Commencer simple.** Un modèle linéaire de Poisson convient bien aux comptages. S'il fait aussi bien que des arbres, gardez-le : il s'explique en une phrase et se réentraîne en une seconde.

**Traduire l'erreur en décision.** « 2,2 vélos d'erreur moyenne » ne dit pas combien en préparer. Refuser une location coûte 18 €, immobiliser un vélo 3 € : il faut donc viser un peu **au-dessus** de la prévision. La marge se règle sur la période de validation avec ce coût.

## 3. L'assistant documentaire

```text
question → recherche des passages → assez proches ? ── non → « je ne trouve pas »
                                          │ oui
                                   rédaction citée → vérification → réponse + source
```

Avec un vrai modèle de langage, seule la rédaction change :

```python
import anthropic

client = anthropic.Anthropic()          # la clé vient de la variable d'environnement ANTHROPIC_API_KEY

def rediger(question, passages):
    extraits = "\n".join(f"[{i}] {p}" for i, p in enumerate(passages, 1))
    message = client.messages.create(
        model="claude-sonnet-5-5",
        max_tokens=300,
        system="Réponds uniquement avec les extraits, en citant leur numéro. Sinon, dis que tu ne sais pas.",
        messages=[{"role": "user", "content": f"<extraits>\n{extraits}\n</extraits>\n\nQuestion : {question}"}],
    )
    return message.content[0].text
```

Trois points font la qualité, avant le choix du modèle :

- **La recherche d'abord.** Si la bonne phrase n'est pas dans les passages transmis, aucune rédaction ne la fera apparaître. Mesurez la recherche **séparément**.
- **Le refus.** Une question hors sujet doit recevoir « je ne trouve pas », sans même appeler le modèle : c'est plus sûr et gratuit.
- **La vérification.** Un nombre présent dans la réponse mais absent des extraits est probablement inventé. Dans ce cas, on affiche la citation exacte.

**Les droits s'appliquent à la recherche.** Un document réservé à la direction doit être écarté avant le classement, pas « caché » par une consigne au modèle.

## 4. La porte de qualité

Avant chaque mise en service, un programme répond à une seule question : **publiable ou non, et pourquoi ?**

- prévision : au moins 20 % de mieux que la référence ;
- assistant : au moins 85 % de bonnes sources et de bons refus ;
- aucun segment (agence, week-end) nettement dégradé.

Fixez les seuils **avant** de voir les résultats, et conservez les mesures de chaque version : elles alimentent le tableau que vous montrerez en soutenance.

## 5. Ce qu'il faut savoir dire

- « Mon modèle divise l'erreur par deux par rapport à la semaine passée » vaut mieux que « mon score est de 0,91 ».
- « Il se trompe davantage le week-end à la Plage » montre que vous connaissez votre modèle.
- « Sur douze questions, une réponse est mauvaise, voici laquelle » inspire plus confiance que « 100 % ».
- Un petit jeu de test donne une mesure **grossière** : sur douze questions, une seule erreur pèse huit points.

## À retenir

- Des jeux de test écrits avant le code, une référence simple pour chaque brique.
- Trois périodes : apprendre, régler, juger une seule fois.
- L'erreur se traduit en coût, et le coût en marge.
- La recherche se mesure à part ; le refus et la vérification sont des fonctionnalités.
- Chaque brique a un repli, et une porte décide de la publication.
