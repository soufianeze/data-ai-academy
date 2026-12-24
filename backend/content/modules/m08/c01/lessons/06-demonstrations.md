---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations chiffrées : régler un seuil d'abstention contre les hallucinations, l'amplification d'un biais par le décodage glouton, et le coût d'un modèle par API face à un modèle hébergé.

## Démonstration 1 : répondre ou s'abstenir

Un assistant répond à 1 000 questions et attache à chaque réponse un score de confiance (par exemple la probabilité moyenne de ses jetons, ou un score demandé au modèle). On simule des réponses dont la justesse est liée à la confiance, mais imparfaitement.

```python-run
import numpy as np

rng = np.random.default_rng(21)
confiance = rng.beta(4, 2, size=1000)
juste = rng.random(1000) < np.clip(confiance * 1.1 - 0.05, 0, 1)

print("seuil | réponses données | justes parmi elles | hallucinations / 1 000")
for seuil in [0.0, 0.5, 0.6, 0.7, 0.8, 0.9]:
    repond = confiance >= seuil
    print(f" {seuil:.1f}  |      {repond.mean():5.0%}      |       {juste[repond].mean():5.0%}        |     {(repond & ~juste).sum():4d}")
```

Sans seuil, l'assistant répond à tout et se trompe souvent. En s'abstenant (« je ne sais pas, je transmets à un conseiller ») sous un seuil de confiance, il répond moins souvent mais **beaucoup plus juste** : les hallucinations diminuent bien plus vite que la couverture. Le bon seuil dépend du coût d'une erreur, comparé au coût d'une abstention : c'est l'objet du projet.

**Défi** : avec un gain de 1 pour une réponse juste, 0 pour une abstention et −3 pour une hallucination, quel seuil maximise le gain total ?

## Démonstration 2 : le décodage glouton amplifie les biais

Un corpus associe un métier à un genre dans 70 % des phrases. Que produit un modèle qui a fidèlement appris ces fréquences ?

```python-run
import numpy as np

rng = np.random.default_rng(4)
metiers = ["infirmier", "ingénieur", "comptable", "pilote"]
part_feminin = {"infirmier": 0.70, "ingénieur": 0.30, "comptable": 0.55, "pilote": 0.20}   # dans le corpus d'entraînement


def generer(metier, temperature):
    p = np.array([part_feminin[metier], 1 - part_feminin[metier]])
    if temperature == 0:
        return "elle" if p[0] > p[1] else "il"                       # glouton : toujours le plus probable
    logits = np.log(p) / temperature
    q = np.exp(logits - logits.max())
    return "elle" if rng.random() < q[0] / q.sum() else "il"


for T in [0, 0.5, 1.0]:
    ligne = []
    for m in metiers:
        part = np.mean([generer(m, T) == "elle" for _ in range(2000)])
        ligne.append(f"{m} {part:.0%}")
    print(f"T = {T:<3} : part de « elle » → " + ", ".join(ligne))
print("Corpus      : " + ", ".join(f"{m} {p:.0%}" for m, p in part_feminin.items()))
```

À température 1, le modèle reproduit les proportions du corpus. À température basse, il les **amplifie** : le 70/30 d'« infirmier » devient 84/16 à T = 0,5, puis 100/0 en décodage glouton ; même le léger 55/45 de « comptable » devient 100/0. Les réglages qui rendent un modèle « fiable » (température 0) rendent aussi ses stéréotypes systématiques. Mesurer les biais demande donc de tester le système **avec ses réglages de production**.

**Défi** : pour « comptable », la part de « elle » passe de 55 % à 61 % à T = 0,5, quand « infirmier » passe de 70 % à 84 %. Pourquoi l'amplification est-elle plus faible pour un déséquilibre léger ?

## Démonstration 3 : API ou modèle hébergé ?

```python-run
jetons_par_requete = 1_500                                   # entrée et sortie, moyenne
prix_api = 2.0                                               # euros par million de jetons (moyenne entrée/sortie, fictif)
cout_gpu_mois = 2_500                                        # un serveur GPU loué, en euros par mois (fictif)
capacite_serveur = 4_000_000                                 # requêtes par mois qu'il peut traiter
exploitation = 1_500                                         # supervision, mises à jour, astreinte : euros par mois

print("requêtes / mois | API (€) | hébergé (€)")
for volume in [100_000, 1_000_000, 3_000_000, 10_000_000, 30_000_000]:
    api = volume * jetons_par_requete * prix_api / 1e6
    serveurs = -(-volume // capacite_serveur)                # arrondi supérieur
    heberge = serveurs * cout_gpu_mois + exploitation
    print(f"{volume:>15,} | {api:>7,.0f} | {heberge:>11,.0f}")
```

À faible volume, l'API est bien moins chère : on ne paie que ce qu'on consomme, sans équipe d'exploitation. Au-delà de quelques millions de requêtes par mois, un modèle ouvert hébergé devient rentable, **à qualité suffisante**. Le choix ne se réduit pas au coût : la confidentialité peut imposer l'hébergement interne, et la qualité peut imposer un grand modèle par API.

**Défi** : si le modèle hébergé ne traite correctement que 90 % des cas et qu'un cas mal traité coûte 0,05 € en reprise manuelle, à partir de quel volume reste-t-il rentable ?
