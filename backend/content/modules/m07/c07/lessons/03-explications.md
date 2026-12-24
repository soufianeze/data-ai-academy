---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Une grille de décision

```python-run
def recommander(besoin):
    if besoin["connaissances_privees_ou_recentes"]:
        return "RAG (module 8), éventuellement avec un bon prompt"
    if not besoin["essai_prompting_fait"]:
        return "Prompting d'abord : consigne claire, exemples, format imposé"
    if besoin["exemples_de_qualite"] < 200:
        return "Prompting amélioré, et constitution d'un jeu de données"
    if besoin["comportement_a_changer"] or besoin["volume_mensuel"] > 1_000_000:
        return "Fine-tuning léger (LoRA), comparé au prompting sur un jeu de test"
    return "Prompting : le gain d'un ajustement ne justifie pas son coût"


cas = {
    "Répondre sur les conditions générales 2026": {"connaissances_privees_ou_recentes": True, "essai_prompting_fait": True,
                                                    "exemples_de_qualite": 0, "comportement_a_changer": False, "volume_mensuel": 10_000},
    "Classer 3 millions de tickets par mois": {"connaissances_privees_ou_recentes": False, "essai_prompting_fait": True,
                                               "exemples_de_qualite": 5_000, "comportement_a_changer": False, "volume_mensuel": 3_000_000},
    "Rédiger dans le style maison": {"connaissances_privees_ou_recentes": False, "essai_prompting_fait": True,
                                     "exemples_de_qualite": 800, "comportement_a_changer": True, "volume_mensuel": 20_000},
    "Résumer des réunions (nouveau projet)": {"connaissances_privees_ou_recentes": False, "essai_prompting_fait": False,
                                              "exemples_de_qualite": 0, "comportement_a_changer": False, "volume_mensuel": 5_000},
}
for nom, besoin in cas.items():
    print(f"{nom:<44} → {recommander(besoin)}")
```

Cette grille simplifie, mais elle reflète l'ordre des décisions : les **connaissances** relèvent du RAG, et le fine-tuning n'arrive qu'après un vrai essai de prompting et avec des données de qualité. Le volume compte : à 3 millions de requêtes par mois, un petit modèle ajusté coûte bien moins cher qu'un grand modèle avec une longue consigne.

## Préparer et valider un fichier JSONL

```python-run
import json

paires = [
    ("Comment ajouter mon conjoint ?", "Depuis votre espace adhérent, rubrique Bénéficiaires, puis Ajouter."),
    ("Comment ajouter mon conjoint ?", "Depuis votre espace adhérent, rubrique Bénéficiaires, puis Ajouter."),
    ("Délai de remboursement ?", "Les remboursements sont versés sous 5 jours ouvrés."),
    ("Puis-je résilier à tout moment ?", ""),
    ("Mon numéro est le 06 12 34 56 78, rappelez-moi", "Nous vous rappelons sous 24 heures."),
]
systeme = "Tu rédiges les réponses du service client de la mutuelle, en français, de façon concise."

lignes, rejets, vus = [], [], set()
for question, reponse in paires:
    if not reponse.strip():
        rejets.append((question, "réponse vide"))
        continue
    if (question, reponse) in vus:
        rejets.append((question, "doublon"))
        continue
    if any(ch.isdigit() for ch in question) and "06" in question:
        rejets.append((question, "donnée personnelle"))
        continue
    vus.add((question, reponse))
    lignes.append(json.dumps({"messages": [{"role": "system", "content": systeme},
                                           {"role": "user", "content": question},
                                           {"role": "assistant", "content": reponse}]}, ensure_ascii=False))
print(f"{len(lignes)} exemples gardés, {len(rejets)} rejetés : {rejets}")
print(lignes[0])
```

Chaque ligne est un objet JSON autonome : c'est le format attendu par les outils d'ajustement. Le nettoyage rejette les réponses vides, les doublons et les données personnelles (ici détectées très grossièrement : en pratique, on utilise des détecteurs dédiés et une relecture).

## Combien de paramètres entraîne LoRA ?

```python-run
def parametres_lora(d, k, r):
    return r * (d + k)


d_modele, blocs = 4096, 32
complet = 7_000_000_000
for r in [4, 8, 16, 64]:
    par_matrice = parametres_lora(d_modele, d_modele, r)
    total = par_matrice * 2 * blocs                       # W_q et W_v dans chaque bloc
    print(f"r = {r:>2} : {total:>11,} paramètres entraînés ({total / complet:.3%} du modèle), adaptateur de {total * 2 / 1e6:.0f} Mo en 16 bits")
```

Même avec un rang de 64, LoRA entraîne moins de 1 % des paramètres d'un modèle de 7 milliards, et l'adaptateur pèse quelques dizaines de mégaoctets : on peut en stocker un par client ou par tâche et les charger à la demande sur un même modèle de base.

## Le code réel

```python
from datasets import load_dataset
from peft import LoraConfig
from trl import SFTConfig, SFTTrainer

donnees = load_dataset("json", data_files={"train": "train.jsonl", "validation": "valid.jsonl"})
config_lora = LoraConfig(r=8, lora_alpha=16, lora_dropout=0.05, target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
entraineur = SFTTrainer(
    model="mistralai/Mistral-7B-Instruct-v0.3",
    train_dataset=donnees["train"],
    eval_dataset=donnees["validation"],
    peft_config=config_lora,
    args=SFTConfig(output_dir="adaptateur-mutuelle", num_train_epochs=2, learning_rate=2e-4,
                   per_device_train_batch_size=4, eval_strategy="epoch"),
)
entraineur.train()
entraineur.save_model()                                   # n'enregistre que l'adaptateur, quelques Mo
```
