---
title: Démonstrations pratiques
kind: demo
duration: 25
---

## Démonstration 1 : comparer deux versions d'un prompt avant de déployer

```python-run
import re
import numpy as np

rng = np.random.default_rng(5)


def modele_simule(systeme, message):
    etiquettes = [e.strip() for e in re.search(r"parmi : ([\w, ]+)", systeme).group(1).split(",")]
    exemples = re.findall(r"« (.+?) » → (\w+)", systeme)
    mots = {m[:5] for m in re.findall(r"\w{4,}", message.lower())}
    score = lambda e: len(mots & {e[:5]}) + sum(len(mots & {m[:5] for m in re.findall(r"\w{4,}", x.lower())}) for x, et in exemples if et == e)
    return max(etiquettes, key=score)


VOCABULAIRE = {"materiel": ["écran", "clavier", "souris", "imprimante", "batterie"], "logiciel": ["excel", "outlook", "teams", "mise à jour", "plante"],
               "acces": ["mot de passe", "compte", "droits", "badge", "bloqué"], "reseau": ["vpn", "wifi", "connexion", "internet", "lent"]}
jeu = []
for etiquette, mots in VOCABULAIRE.items():
    for _ in range(25):
        a, b = rng.choice(mots, 2, replace=False)
        jeu.append((f"Problème : {a} et aussi {b} depuis ce matin", etiquette))

BASE = "Classe ce ticket parmi : materiel, logiciel, acces, reseau. Réponds uniquement par l'étiquette.\nExemples :\n"
V2 = BASE + "- « écran noir » → materiel\n- « Excel plante » → logiciel\n- « mot de passe oublié » → acces\n- « VPN coupé » → reseau"
V3 = V2 + ("\n- « imprimante bloquée » → materiel\n- « Teams ne démarre pas » → logiciel\n- « droits insuffisants sur le compte » → acces"
           "\n- « wifi lent » → reseau\n- « batterie et clavier » → materiel")
for nom, systeme in [("v2", V2), ("v3", V3)]:
    resultats = {}
    for texte, attendu in jeu:
        resultats.setdefault(attendu, []).append(modele_simule(systeme, texte) == attendu)
    globale = np.mean([r for liste in resultats.values() for r in liste])
    print(f"{nom} : exactitude {globale:.0%} | " + " ".join(f"{e} {np.mean(r):.0%}" for e, r in resultats.items()))

regressions = [t for t, a in jeu if modele_simule(V2, t) == a and modele_simule(V3, t) != a]
gains = [t for t, a in jeu if modele_simule(V2, t) != a and modele_simule(V3, t) == a]
print(f"v2 → v3 : {len(gains)} tickets gagnés, {len(regressions)} perdus ; exemple perdu : {regressions[0] if regressions else '-'}")
```

La v3 ajoute des exemples : l'exactitude globale passe de 50 % à 75 %, et la catégorie réseau, ignorée par la v2, atteint 68 %. Mais il faut aussi regarder les **régressions**, les tickets que la v2 réussissait et que la v3 manque : 26 tickets gagnés, 1 perdu. Ici, un exemple ajouté (« imprimante bloquée » → materiel) attire vers le matériel des tickets d'accès qui contiennent « bloqué ». C'est le genre d'effet de bord qu'un test de non-régression révèle avant le déploiement : on corrige l'exemple, ou on accepte la régression en connaissance de cause.

## Démonstration 2 : le coût d'un historique de conversation

À chaque tour d'une conversation, tout l'historique est renvoyé au modèle.

```python-run
jetons_systeme, jetons_par_tour_utilisateur, jetons_par_reponse = 800, 60, 250
prix_entree, prix_sortie = 3.0, 15.0


def cout_conversation(tours, fenetre=None):
    total, historique = 0.0, []
    for _ in range(tours):
        historique.append(jetons_par_tour_utilisateur)
        conserve = historique if fenetre is None else historique[-(2 * fenetre - 1):]     # les derniers échanges seulement
        entree = jetons_systeme + sum(conserve)
        total += (entree * prix_entree + jetons_par_reponse * prix_sortie) / 1e6
        historique.append(jetons_par_reponse)
    return total


for tours in [5, 20, 50]:
    print(f"{tours:>2} tours : historique complet {cout_conversation(tours) * 100:5.2f} c, "
          f"fenêtre de 4 échanges {cout_conversation(tours, 4) * 100:5.2f} c")
```

Avec l'historique complet, le coût d'entrée croît avec le **carré** du nombre de tours : 50 tours coûtent 1,46 € contre 0,45 € avec une fenêtre de 4 échanges. Une fenêtre glissante (les derniers échanges), éventuellement complétée par un résumé des échanges plus anciens, rend le coût linéaire. La mise en cache du préfixe par le fournisseur réduit aussi le prix des parties répétées (prompt système, début de l'historique).

## Démonstration 3 : le temps jusqu'au premier jeton

```python-run
import numpy as np

rng = np.random.default_rng(3)
n = 10_000
premier_jeton = 0.5 * np.exp(rng.normal(0, 0.35, n))                    # secondes
jetons_sortie = rng.integers(80, 500, n)
debit = 50 * np.exp(rng.normal(0, 0.2, n))                             # jetons par seconde
complete = premier_jeton + jetons_sortie / debit
for nom, valeurs in [("premier jeton (streaming)", premier_jeton), ("réponse complète (sans streaming)", complete)]:
    print(f"{nom:<34} médiane {np.median(valeurs):4.1f} s, p95 {np.percentile(valeurs, 95):4.1f} s")
print(f"Réponses dont la version complète dépasse 5 s : {(complete > 5).mean():.0%}")
```

Sans streaming, l'utilisateur attend la réponse entière : 6,1 s en médiane, plus de 5 s dans 64 % des cas. Avec, il voit le début en une demi-seconde en médiane, et en moins d'une seconde dans 95 % des cas. Le streaming ne change pas le coût, mais il change l'expérience et la façon de mesurer : on suit séparément le temps jusqu'au premier jeton et la durée totale.
