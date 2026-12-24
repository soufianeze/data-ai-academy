---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un client de LLM résilient : reprises des seules erreurs transitoires avec attente exponentielle et aléa, respect de `Retry-After`, délai d'expiration de chaque appel, échéance globale de la requête, disjoncteur et repli. Un fournisseur simulé, avec une horloge simulée, produit des quotas dépassés, des surcharges, des latences extrêmes et une panne de trois minutes, pour comparer trois configurations sur 2 000 requêtes.

```python-run
from collections import Counter, deque
import numpy as np


class Horloge:                                                              # 1. le temps simulé
    def __init__(self):
        self.t = 0.0

    def attendre(self, secondes):
        self.t += secondes


class ErreurAPI(Exception):
    def __init__(self, statut, retry_after=None):
        super().__init__(f"HTTP {statut}")
        self.statut, self.retry_after = statut, retry_after


class FournisseurSimule:                                                    # 2. un fournisseur capricieux
    def __init__(self, horloge, graine=0, p_erreur=0.04, p_quota=0.03, panne=(600, 780), mediane=1.2):
        self.h, self.rng, self.appels = horloge, np.random.default_rng(graine), 0
        self.p_erreur, self.p_quota, self.panne, self.mediane = p_erreur, p_quota, panne, mediane

    def generer(self, prompt, delai):
        self.appels += 1
        if len(prompt) > 5000:
            raise ErreurAPI(400)                                            # erreur de notre côté : inutile de réessayer
        latence = self.mediane * np.exp(self.rng.normal(0, 0.5))
        if self.panne[0] <= self.h.t < self.panne[1]:
            self.h.attendre(0.2)
            raise ErreurAPI(503)
        tirage = self.rng.random()
        if tirage < self.p_quota:
            self.h.attendre(0.05)
            raise ErreurAPI(429, retry_after=2.0)
        if tirage < self.p_quota + self.p_erreur:
            self.h.attendre(0.3)
            raise ErreurAPI(529)
        if latence > delai:                                                 # 3. le délai d'expiration coupe l'attente
            self.h.attendre(delai)
            raise TimeoutError
        self.h.attendre(latence)
        return f"réponse à « {prompt[:30]} »"


class Disjoncteur:                                                          # 4. ouvert après trop d'échecs récents
    def __init__(self, horloge, fenetre=20, seuil=0.5, pause=30.0):
        self.h, self.resultats, self.seuil, self.pause, self.ouvert_jusqua = horloge, deque(maxlen=fenetre), seuil, pause, None
        self.ouvertures = 0

    def autorise(self):
        if self.ouvert_jusqua is None:
            return True
        if self.h.t >= self.ouvert_jusqua:                                  # semi-ouvert : on laisse passer un essai
            return True
        return False

    def noter(self, succes):
        self.resultats.append(succes)
        if self.ouvert_jusqua is not None and self.h.t >= self.ouvert_jusqua:
            self.ouvert_jusqua = None if succes else self.h.t + self.pause
            if succes:
                self.resultats.clear()
            return
        if len(self.resultats) == self.resultats.maxlen and self.resultats.count(False) / len(self.resultats) >= self.seuil:
            self.ouvert_jusqua, self.ouvertures = self.h.t + self.pause, self.ouvertures + 1
            self.resultats.clear()


class ClientResilient:                                                      # 5. reprises, échéance, disjoncteur, repli
    REESSAYABLES = {429, 500, 502, 503, 529}

    def __init__(self, fournisseur, horloge, essais_max=3, base=0.5, plafond=8.0, delai=6.0, echeance=15.0,
                 disjoncteur=None, repli=None, graine=1):
        self.f, self.h = fournisseur, horloge
        self.essais_max, self.base, self.plafond, self.delai, self.echeance = essais_max, base, plafond, delai, echeance
        self.disjoncteur, self.repli, self.rng = disjoncteur, repli, np.random.default_rng(graine)
        self.mesures, self.latences = Counter(), []

    def appeler(self, prompt):
        debut = self.h.t
        try:
            resultat, statut = self._essayer(prompt, debut), "succes"
        except Exception as e:
            if self.repli is None:
                resultat, statut = None, f"echec_{getattr(e, 'statut', type(e).__name__)}"
            else:
                resultat, statut = self.repli(prompt), "repli"
        self.mesures[statut] += 1
        self.latences.append(self.h.t - debut)
        return resultat, statut

    def _essayer(self, prompt, debut):
        for essai in range(self.essais_max):
            if self.disjoncteur and not self.disjoncteur.autorise():
                raise ErreurAPI(503)                                        # disjoncteur ouvert : on n'appelle pas
            reste = self.echeance - (self.h.t - debut)
            if reste <= 0.5:
                raise TimeoutError                                          # plus le temps d'un essai utile
            try:
                resultat = self.f.generer(prompt, min(self.delai, reste))
                if self.disjoncteur:
                    self.disjoncteur.noter(True)
                return resultat
            except (ErreurAPI, TimeoutError) as e:
                if self.disjoncteur:
                    self.disjoncteur.noter(False)
                statut = getattr(e, "statut", "timeout")
                if statut != "timeout" and statut not in self.REESSAYABLES or essai == self.essais_max - 1:
                    raise
                attente = getattr(e, "retry_after", None) or self.rng.uniform(0, min(self.plafond, self.base * 2 ** essai))
                self.mesures["reprises"] += 1
                self.h.attendre(attente)


# ---------------------------------------------------------------------------- 6. 2 000 requêtes, dont une panne de 3 minutes
def simuler(**options):
    h = Horloge()
    f = FournisseurSimule(h)
    disj = Disjoncteur(h) if options.pop("disjoncteur", False) else None
    client = ClientResilient(f, h, disjoncteur=disj, **options)
    for i in range(2000):
        h.t = i * 0.5                                                       # une requête toutes les 0,5 s, traitées en parallèle
        client.appeler(f"question {i}")
    lat = np.array(client.latences)
    return client.mesures, f.appels, np.percentile(lat, 50), np.percentile(lat, 95), disj.ouvertures if disj else 0


repli = lambda prompt: "Le service de rédaction est indisponible ; voici les documents trouvés."
configurations = {
    "sans reprise": {"essais_max": 1},
    "3 essais, attente exp. + aléa": {"essais_max": 3},
    "+ disjoncteur + repli": {"essais_max": 3, "disjoncteur": True, "repli": repli},
}
for nom, options in configurations.items():
    mesures, appels, p50, p95, ouvertures = simuler(**options)
    echecs = sum(v for k, v in mesures.items() if k.startswith("echec"))
    print(f"{nom:<31} succès {mesures['succes']:>4}  replis {mesures['repli']:>3}  échecs {echecs:>3}  "
          f"appels {appels:>4}  p50 {p50:4.1f} s  p95 {p95:4.1f} s  ouvertures {ouvertures}")
```

**Ce qu'il faut remarquer**

- Les reprises sont réservées aux erreurs **transitoires** (`REESSAYABLES` et délais dépassés) : une erreur 400 est relevée immédiatement.
- L'attente suit `Retry-After` quand le serveur le fournit, sinon une attente exponentielle **tirée au hasard** jusqu'au plafond.
- Chaque appel reçoit le plus petit des deux délais : son délai propre et le **temps restant** avant l'échéance globale ; on n'entame pas un essai qui ne pourrait pas aboutir à temps.
- Sans reprise, 487 requêtes échouent : 127 erreurs ponctuelles et les 360 requêtes arrivées pendant la panne. Les reprises récupèrent **toutes** les erreurs ponctuelles (il reste exactement les 360 de la panne), au prix de 860 appels supplémentaires.
- Pendant la panne, les reprises seules multiplient les appels inutiles vers un service à terre. Le **disjoncteur** s'ouvre, les requêtes passent directement au **repli** (une réponse dégradée mais utile), et des essais périodiques détectent le retour du service : aucun échec, 370 replis, et 1 779 appels au lieu de 2 860.
- Le client compte tout (succès, replis, échecs par cause, reprises, latences) : ce sont les métriques que le monitoring exploite.
