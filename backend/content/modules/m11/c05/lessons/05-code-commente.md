---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Une plateforme de conteneurs simulée : un coffre de secrets versionnés, un chargeur de configuration qui valide l'environnement au démarrage, et des révisions qui ne reçoivent du trafic que si leur sonde de disponibilité réussit. On déploie quatre révisions, dont deux mal configurées, puis on fait tourner le mot de passe de la base.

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


# ---------------------------------------------------------------------------- configuration, secrets et révisions
coffre = Coffre()
coffre.ecrire("db-url", "postgresql://api:Xq7-mot-de-passe@db.interne:5432/ventes")

ENV_OK = {"DATABASE_URL": "secretref:db-url", "MODELE_URI": "models:/panier@champion", "LOG_LEVEL": "info", "WORKERS": "4"}
config = charger_config(ENV_OK, coffre)
print("configuration chargée :", masquer_config(config))

for titre, env in [("variable obligatoire oubliée", {k: v for k, v in ENV_OK.items() if k != "MODELE_URI"}),
                   ("mot de passe en clair", dict(ENV_OK, DATABASE_URL="postgresql://api:Xq7@db/ventes")),
                   ("deux fautes de frappe", dict(ENV_OK, WORKERS="quatre", LOG_LEVEL="verbose"))]:
    try:
        charger_config(env, coffre)
    except ErreurConfiguration as e:
        print(f"{titre:<30} → refus de démarrer : {e}")

plateforme = Plateforme(coffre)
plateforme.deployer("ghcr.io/equipe/prevision-api:1.4.2", ENV_OK)
plateforme.deployer("ghcr.io/equipe/prevision-api:1.5.0", {k: v for k, v in ENV_OK.items() if k != "MODELE_URI"})
plateforme.deployer("ghcr.io/equipe/prevision-api:latest", ENV_OK)
plateforme.deployer("ghcr.io/equipe/prevision-api:1.5.0", ENV_OK)
for ligne in plateforme.journal:
    print(" ", ligne)

# rotation du mot de passe : nouvelle version du secret, nouvelle révision, sans toucher à l'image ni au code
coffre.ecrire("db-url", "postgresql://api:Nouveau-9f2@db.interne:5432/ventes")
r = plateforme.deployer("ghcr.io/equipe/prevision-api:1.5.0", ENV_OK)
print("après rotation :", r["nom"], r["etat"], "— le mot de passe a changé :", "Nouveau" in r["config"]["DATABASE_URL"])
```

## Lecture guidée

1. **`SCHEMA`** décrit ce que l'application attend : type, valeur par défaut, valeurs permises, caractère obligatoire ou secret. C'est le rôle de `pydantic-settings` dans une vraie application FastAPI.
2. **`charger_config`** rassemble **toutes** les erreurs avant de refuser de démarrer : on corrige deux fautes de frappe en un seul déploiement, au lieu d'en découvrir une à chaque essai.
3. **Un secret en clair est refusé** : `DATABASE_URL` doit être une référence `secretref:…` vers le coffre. Le mot de passe n'apparaît ni dans la configuration de la plateforme ni dans les journaux (`masquer_config`).
4. **`Plateforme.deployer`** : la révision 2 (variable oubliée) et la révision 3 (image `latest`) échouent à la sonde ; le trafic reste sur la révision 1. Sans cette sonde, une API incapable de charger son modèle aurait reçu 100 % des requêtes.
5. **La rotation** crée une nouvelle version du secret puis une révision : l'image et le code sont les mêmes, seule la configuration résolue change.
