---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : quatre réglages de mise à l'échelle

Une journée de trafic simulée minute par minute (12 millions de requêtes, un pic à près de 800 requêtes par seconde le soir, des minutes sans aucune requête la nuit). Chaque instance sert 50 requêtes par seconde ; le régulateur vise 70 % d'utilisation ; une nouvelle instance met une minute à être prête.

```python-run
# Une plateforme de conteneurs miniature, inspirée de Cloud Run, Azure Container Apps ou App Runner :
# configuration par variables d'environnement, coffre de secrets, révisions, sondes de santé,
# répartition du trafic et mise à l'échelle automatique. Tout est simulé en mémoire.
import math
import re
import numpy as np


class ErreurConfiguration(Exception):
    pass


class Coffre:
    """Un coffre de secrets (Key Vault, Secret Manager) : des valeurs versionnées, lues par référence."""

    def __init__(self):
        self.secrets, self.lectures = {}, []

    def ecrire(self, nom, valeur):
        self.secrets.setdefault(nom, []).append(valeur)
        return len(self.secrets[nom])

    def lire(self, nom, version="latest"):
        if nom not in self.secrets:
            raise ErreurConfiguration(f"secret {nom} introuvable")
        self.lectures.append(nom)
        return self.secrets[nom][-1 if version == "latest" else int(version) - 1]


SCHEMA = {                                                                 # ce que l'application attend de son environnement
    "DATABASE_URL": {"type": str, "obligatoire": True, "secret": True},
    "MODELE_URI": {"type": str, "obligatoire": True},
    "LOG_LEVEL": {"type": str, "defaut": "info", "choix": ["debug", "info", "warning", "error"]},
    "WORKERS": {"type": int, "defaut": 2},
    "SEUIL_ALERTE": {"type": float, "defaut": 0.8},
}


def charger_config(env, coffre, schema=SCHEMA):
    """Lit et valide la configuration au démarrage : l'application refuse de démarrer si quelque chose manque."""
    config, erreurs = {}, []
    for cle, regle in schema.items():
        brut = env.get(cle)
        if brut is not None and brut.startswith("secretref:"):            # une référence vers le coffre, pas la valeur
            try:
                brut = coffre.lire(brut.removeprefix("secretref:"))
            except ErreurConfiguration as e:
                erreurs.append(str(e))
                continue
        elif brut is not None and regle.get("secret"):
            erreurs.append(f"{cle} doit être une référence au coffre (secretref:…), pas une valeur en clair")
            continue
        if brut is None:
            if regle.get("obligatoire"):
                erreurs.append(f"{cle} manquant")
                continue
            brut = str(regle["defaut"])
        try:
            valeur = regle["type"](brut)
        except ValueError:
            erreurs.append(f"{cle} : {brut!r} n'est pas un {regle['type'].__name__}")
            continue
        if "choix" in regle and valeur not in regle["choix"]:
            erreurs.append(f"{cle} : {valeur!r} hors de {regle['choix']}")
            continue
        config[cle] = valeur
    if erreurs:
        raise ErreurConfiguration("; ".join(erreurs))
    return config


def masquer_config(config, schema=SCHEMA):
    return {k: ("***" if schema[k].get("secret") else v) for k, v in config.items()}


class Plateforme:
    """Des révisions immuables (image + configuration), une sonde de disponibilité, un trafic réparti entre révisions."""

    def __init__(self, coffre):
        self.coffre, self.revisions, self.trafic, self.journal = coffre, [], {}, []

    def deployer(self, image, env, part=100):
        nom = f"api-{len(self.revisions) + 1:05d}"
        revision = {"nom": nom, "image": image, "env": dict(env), "etat": "en démarrage"}
        self.revisions.append(revision)
        try:
            revision["config"] = charger_config(env, self.coffre)
            if ":latest" in image or ":" not in image:
                raise ErreurConfiguration("image sans étiquette immuable")
            revision["etat"] = "prête"                                      # la sonde /sante/pret répond 200
        except ErreurConfiguration as e:
            revision["etat"] = "en échec"
            self.journal.append(f"{nom} : sonde de disponibilité en échec ({e}) ; trafic inchangé")
            return revision
        if part == 100:
            self.trafic = {nom: 100}
        else:
            self.trafic = {r: round(p * (100 - part) / 100) for r, p in self.trafic.items()}
            self.trafic[nom] = part
        self.journal.append(f"{nom} prête ({image}) ; trafic {self.trafic}")
        return revision

    def basculer(self, repartition):
        self.trafic = dict(repartition)
        self.journal.append(f"trafic {self.trafic}")


def charge_journaliere(graine=115, pic=600):
    """Requêtes par seconde, minute par minute, sur 24 h : nuit calme, pic en fin de matinée et en soirée."""
    rng = np.random.default_rng(graine)
    minutes = np.arange(1440)
    heure = minutes / 60
    profil = 0.03 + 0.55 * np.exp(-((heure - 11) / 2.2) ** 2) + 1.0 * np.exp(-((heure - 20.5) / 1.6) ** 2)
    rps = pic * profil * rng.lognormal(0, 0.15, 1440)
    rps[(heure < 6.5)] *= rng.uniform(0, 1, (heure < 6.5).sum()) < 0.25    # la nuit, des minutes sans aucune requête
    return rps


def simuler_echelle(rps, min_inst, max_inst, capacite=50, cible=0.7, demarrage_min=1, prix_heure=0.06):
    """Chaque minute, le régulateur vise `cible` d'utilisation ; une nouvelle instance met `demarrage_min` minute(s) à être prête."""
    actives, en_route, cout, rejetees, froides, utilisations = min_inst, [], 0.0, 0.0, 0.0, []
    for minute, charge in enumerate(rps):
        actives += sum(1 for m in en_route if m == minute)                 # les instances démarrées sont prêtes
        en_route = [m for m in en_route if m > minute]
        voulues = min(max_inst, max(min_inst, math.ceil(charge / (capacite * cible))))
        if voulues > actives + len(en_route):
            if actives == 0 and charge > 0:                                # démarrage à froid : ces requêtes attendent
                froides += charge * 60
            en_route += [minute + demarrage_min] * (voulues - actives - len(en_route))
        elif voulues < actives:
            actives = voulues                                              # réduction immédiate (simplification)
        servies = min(charge, actives * capacite)
        rejetees += (charge - servies) * 60 if actives > 0 else 0
        if actives:
            utilisations.append(servies / (actives * capacite))
        cout += (actives + len(en_route)) * prix_heure / 60
    total = rps.sum() * 60
    return {"cout_jour": round(cout, 2), "rejet_%": round(float(100 * rejetees / total), 2), "froid_%": round(float(100 * froides / total), 3),
            "utilisation_%": round(100 * float(np.mean(utilisations)), 1)}


# ---------------------------------------------------------------------------- mise à l'échelle automatique : quatre réglages
rps = charge_journaliere()
print(f"charge : {rps.sum() * 60 / 1e6:.1f} M requêtes par jour, pic {rps.max():.0f} req/s, {int((rps == 0).sum())} minutes sans requête")
REGLAGES = [("10 instances fixes", 10, 10), ("auto, min 0, max 20", 0, 20), ("auto, min 1, max 20", 1, 20), ("auto, min 1, max 6", 1, 6)]
print(f"{'réglage':<22}{'coût/jour':>10}{'rejets':>9}{'à froid':>10}{'utilisation':>13}")
for nom, mini, maxi in REGLAGES:
    r = simuler_echelle(rps, mini, maxi)
    print(f"{nom:<22}{r['cout_jour']:>8} €{r['rejet_%']:>8} %{r['froid_%']:>8} %{r['utilisation_%']:>11} %")
```

- **Dix instances fixes** coûtent le plus cher, sont utilisées à 27 % en moyenne… et refusent quand même 4 % des requêtes au pic, car 10 × 50 = 500 requêtes par seconde ne suffisent pas.
- **Minimum 0** est le moins cher des réglages qui tiennent la charge, mais une petite part des requêtes subit un démarrage à froid après les minutes creuses de la nuit.
- **Minimum 1** coûte à peine plus et supprime les démarrages à froid.
- **Maximum 6** est économique mais refuse près d'une requête sur cinq au pic : le maximum doit être dimensionné sur le pic, pas sur la moyenne.
- Les 0,17 % de rejets restants viennent du délai de démarrage des instances pendant les montées rapides : une cible plus basse (plus de marge) ou un minimum plus élevé aux heures de pointe les réduirait.

## Démonstration 2 : le déploiement canari

Trois nouvelles versions, déployées progressivement (10 %, 25 %, 50 %, 100 %) en comparant le taux d'erreurs et la latence (95ᵉ centile) à la révision stable. Retour arrière automatique si les erreurs dépassent la référence d'un point ou si la latence augmente de plus de 20 %.

```python-run
# Une plateforme de conteneurs miniature, inspirée de Cloud Run, Azure Container Apps ou App Runner :
# configuration par variables d'environnement, coffre de secrets, révisions, sondes de santé,
# répartition du trafic et mise à l'échelle automatique. Tout est simulé en mémoire.
import math
import re
import numpy as np


class ErreurConfiguration(Exception):
    pass


class Coffre:
    """Un coffre de secrets (Key Vault, Secret Manager) : des valeurs versionnées, lues par référence."""

    def __init__(self):
        self.secrets, self.lectures = {}, []

    def ecrire(self, nom, valeur):
        self.secrets.setdefault(nom, []).append(valeur)
        return len(self.secrets[nom])

    def lire(self, nom, version="latest"):
        if nom not in self.secrets:
            raise ErreurConfiguration(f"secret {nom} introuvable")
        self.lectures.append(nom)
        return self.secrets[nom][-1 if version == "latest" else int(version) - 1]


SCHEMA = {                                                                 # ce que l'application attend de son environnement
    "DATABASE_URL": {"type": str, "obligatoire": True, "secret": True},
    "MODELE_URI": {"type": str, "obligatoire": True},
    "LOG_LEVEL": {"type": str, "defaut": "info", "choix": ["debug", "info", "warning", "error"]},
    "WORKERS": {"type": int, "defaut": 2},
    "SEUIL_ALERTE": {"type": float, "defaut": 0.8},
}


def charger_config(env, coffre, schema=SCHEMA):
    """Lit et valide la configuration au démarrage : l'application refuse de démarrer si quelque chose manque."""
    config, erreurs = {}, []
    for cle, regle in schema.items():
        brut = env.get(cle)
        if brut is not None and brut.startswith("secretref:"):            # une référence vers le coffre, pas la valeur
            try:
                brut = coffre.lire(brut.removeprefix("secretref:"))
            except ErreurConfiguration as e:
                erreurs.append(str(e))
                continue
        elif brut is not None and regle.get("secret"):
            erreurs.append(f"{cle} doit être une référence au coffre (secretref:…), pas une valeur en clair")
            continue
        if brut is None:
            if regle.get("obligatoire"):
                erreurs.append(f"{cle} manquant")
                continue
            brut = str(regle["defaut"])
        try:
            valeur = regle["type"](brut)
        except ValueError:
            erreurs.append(f"{cle} : {brut!r} n'est pas un {regle['type'].__name__}")
            continue
        if "choix" in regle and valeur not in regle["choix"]:
            erreurs.append(f"{cle} : {valeur!r} hors de {regle['choix']}")
            continue
        config[cle] = valeur
    if erreurs:
        raise ErreurConfiguration("; ".join(erreurs))
    return config


def masquer_config(config, schema=SCHEMA):
    return {k: ("***" if schema[k].get("secret") else v) for k, v in config.items()}


class Plateforme:
    """Des révisions immuables (image + configuration), une sonde de disponibilité, un trafic réparti entre révisions."""

    def __init__(self, coffre):
        self.coffre, self.revisions, self.trafic, self.journal = coffre, [], {}, []

    def deployer(self, image, env, part=100):
        nom = f"api-{len(self.revisions) + 1:05d}"
        revision = {"nom": nom, "image": image, "env": dict(env), "etat": "en démarrage"}
        self.revisions.append(revision)
        try:
            revision["config"] = charger_config(env, self.coffre)
            if ":latest" in image or ":" not in image:
                raise ErreurConfiguration("image sans étiquette immuable")
            revision["etat"] = "prête"                                      # la sonde /sante/pret répond 200
        except ErreurConfiguration as e:
            revision["etat"] = "en échec"
            self.journal.append(f"{nom} : sonde de disponibilité en échec ({e}) ; trafic inchangé")
            return revision
        if part == 100:
            self.trafic = {nom: 100}
        else:
            self.trafic = {r: round(p * (100 - part) / 100) for r, p in self.trafic.items()}
            self.trafic[nom] = part
        self.journal.append(f"{nom} prête ({image}) ; trafic {self.trafic}")
        return revision

    def basculer(self, repartition):
        self.trafic = dict(repartition)
        self.journal.append(f"trafic {self.trafic}")


def charge_journaliere(graine=115, pic=600):
    """Requêtes par seconde, minute par minute, sur 24 h : nuit calme, pic en fin de matinée et en soirée."""
    rng = np.random.default_rng(graine)
    minutes = np.arange(1440)
    heure = minutes / 60
    profil = 0.03 + 0.55 * np.exp(-((heure - 11) / 2.2) ** 2) + 1.0 * np.exp(-((heure - 20.5) / 1.6) ** 2)
    rps = pic * profil * rng.lognormal(0, 0.15, 1440)
    rps[(heure < 6.5)] *= rng.uniform(0, 1, (heure < 6.5).sum()) < 0.25    # la nuit, des minutes sans aucune requête
    return rps


def simuler_echelle(rps, min_inst, max_inst, capacite=50, cible=0.7, demarrage_min=1, prix_heure=0.06):
    """Chaque minute, le régulateur vise `cible` d'utilisation ; une nouvelle instance met `demarrage_min` minute(s) à être prête."""
    actives, en_route, cout, rejetees, froides, utilisations = min_inst, [], 0.0, 0.0, 0.0, []
    for minute, charge in enumerate(rps):
        actives += sum(1 for m in en_route if m == minute)                 # les instances démarrées sont prêtes
        en_route = [m for m in en_route if m > minute]
        voulues = min(max_inst, max(min_inst, math.ceil(charge / (capacite * cible))))
        if voulues > actives + len(en_route):
            if actives == 0 and charge > 0:                                # démarrage à froid : ces requêtes attendent
                froides += charge * 60
            en_route += [minute + demarrage_min] * (voulues - actives - len(en_route))
        elif voulues < actives:
            actives = voulues                                              # réduction immédiate (simplification)
        servies = min(charge, actives * capacite)
        rejetees += (charge - servies) * 60 if actives > 0 else 0
        if actives:
            utilisations.append(servies / (actives * capacite))
        cout += (actives + len(en_route)) * prix_heure / 60
    total = rps.sum() * 60
    return {"cout_jour": round(cout, 2), "rejet_%": round(float(100 * rejetees / total), 2), "froid_%": round(float(100 * froides / total), 3),
            "utilisation_%": round(100 * float(np.mean(utilisations)), 1)}


# ---------------------------------------------------------------------------- déploiement progressif (canari) avec retour arrière automatique
rng = np.random.default_rng(5)
coffre = Coffre()
coffre.ecrire("db-url", "postgresql://api:Xq7-mot-de-passe@db.interne:5432/ventes")
ENV_OK = {"DATABASE_URL": "secretref:db-url", "MODELE_URI": "models:/panier@champion", "LOG_LEVEL": "info", "WORKERS": "4"}

def observer(n, taux_erreur, latence_ms):
    erreurs = rng.uniform(size=n) < taux_erreur
    latences = rng.lognormal(np.log(latence_ms), 0.35, n)
    return erreurs.mean(), float(np.percentile(latences, 95))

def deployer_canari(plateforme, image, env, comportement, etapes=(10, 25, 50, 100), requetes_min=4000):
    stable = max(plateforme.trafic, key=plateforme.trafic.get)
    nouvelle = plateforme.deployer(image, env, part=etapes[0])
    if nouvelle["etat"] != "prête":
        return "abandon : révision en échec"
    err_ref, p95_ref = observer(requetes_min * 3, 0.002, 120)               # la référence : la révision stable
    for part in etapes:
        plateforme.basculer({stable: 100 - part, nouvelle["nom"]: part} if part < 100 else {nouvelle["nom"]: 100})
        err, p95 = observer(int(requetes_min * part / 100) + 200, *comportement)
        verdict = "ok"
        if err > err_ref + 0.01:
            verdict = f"erreurs {err:.1%} contre {err_ref:.1%}"
        elif p95 > 1.2 * p95_ref:
            verdict = f"p95 {p95:.0f} ms contre {p95_ref:.0f} ms"
        print(f"    {part:>3} % du trafic : erreurs {err:.2%}, p95 {p95:.0f} ms → {verdict}")
        if verdict != "ok":
            plateforme.basculer({stable: 100})
            return f"retour arrière automatique vers {stable}"
    return f"{nouvelle['nom']} reçoit 100 % du trafic"

plateforme = Plateforme(coffre)
plateforme.deployer("ghcr.io/equipe/prevision-api:1.5.0", ENV_OK)
for image, comportement in [("ghcr.io/equipe/prevision-api:1.5.1", (0.002, 118)),
                            ("ghcr.io/equipe/prevision-api:1.6.0", (0.035, 125)),
                            ("ghcr.io/equipe/prevision-api:1.6.1", (0.002, 190))]:
    print(f"canari {image.split(':')[1]} :")
    print("   ", deployer_canari(plateforme, image, ENV_OK, comportement))
print("trafic final :", plateforme.trafic)
```

- La version 1.5.1, saine, passe toutes les étapes.
- La 1.6.0, qui échoue sur 3,5 % des requêtes, est arrêtée dès 10 % du trafic : seuls 10 % des utilisateurs ont été exposés, pendant quelques minutes.
- La 1.6.1 ne produit pas d'erreurs mais ralentit nettement : la latence est un critère aussi important que les erreurs.
