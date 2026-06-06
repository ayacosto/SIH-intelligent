import requests
import re
from functools import lru_cache
import os
from dotenv import load_dotenv
from groq import Groq

load_dotenv()

RXNORM_API = "https://rxnav.nlm.nih.gov/REST"

_groq_client = Groq(api_key=os.environ["GROQ_API_KEY"])

# ── DDInter name mapping ─────────────────────────────────────
# DDInter uses chemical names instead of USAN for some drugs
DDINTER_NAMES = {
    "aspirin": "acetylsalicylic acid",
}

def normalize_to_ddinter(ingredient: str) -> str:
    """Map USAN names to DDInter equivalents where they differ."""
    return DDINTER_NAMES.get(ingredient.lower(), ingredient)


@lru_cache(maxsize=10000)
def get_rxcui(drug_str: str) -> str | None:
    """Convert full drug string to RxCUI. Cached."""
    try:
        resp = requests.get(
            f"{RXNORM_API}/rxcui.json",
            params={"name": drug_str, "search": 2},
            timeout=5
        )
        if resp.status_code == 200:
            data = resp.json()
            ids = data.get("idGroup", {}).get("rxnormId", [])
            if ids:
                return ids[0]
    except Exception as e:
        print(f"⚠️ RxNorm API error for '{drug_str}': {e}")
    return None


@lru_cache(maxsize=10000)
def get_ingredient(rxcui: str) -> str | None:
    """Get base ingredient name from RxCUI."""
    try:
        resp = requests.get(
            f"{RXNORM_API}/rxcui/{rxcui}/related.json",
            params={"tty": "IN"},
            timeout=5
        )
        if resp.status_code == 200:
            data = resp.json()
            groups = data.get("relatedGroup", {}).get("conceptGroup", [])
            for group in groups:
                concepts = group.get("conceptProperties", [])
                if concepts:
                    return concepts[0]["name"].lower()
    except Exception as e:
        print(f"⚠️ RxNorm ingredient error for RxCUI '{rxcui}': {e}")
    return None


@lru_cache(maxsize=10000)
def extract_ingredient_groq(drug_str: str) -> str | None:
    """
    Groq/Llama fallback — extracts English INN from any drug string,
    any language, any format (French, Arabic, brand names, combos...).
    Returns lowercase INN or None if extraction fails.
    """
    prompt = (
        "You are a US pharmacy database. "
        "Return the USAN (US drug name) only.\n\n"
        f"Input: {drug_str}\n"
        "USAN:"
    )
    try:
        response = _groq_client.chat.completions.create(
            model="meta-llama/llama-4-scout-17b-16e-instruct",
            messages=[{"role": "user", "content": prompt}]
        )
        result = response.choices[0].message.content.strip().lower()
        result = result.split("\n")[0]
        result = " ".join(result.split()[:3])
        if result and result != "unknown":
            result = re.sub(r"[^a-z\s\-]", "", result).strip()
            return result if result else None
    except Exception as e:
        print(f"⚠️ Groq error for '{drug_str}': {e}")
    return None


def resolve_drug(drug_str: str) -> dict:
    """
    Full resolution pipeline:
    1. Try RxNorm API → RxCUI → ingredient   (US / standard format)
    2. Fallback: Groq/Llama → English INN    (international / any language)
    3. normalize_to_ddinter()                 (map to DDInter naming)
    Returns dict with rxcui, ingredient, source, original
    """
    # ── Step 1: RxNorm ──────────────────────────────────────
    rxcui = get_rxcui(drug_str)
    if rxcui:
        ingredient_api = get_ingredient(rxcui)
        if ingredient_api:
            return {
                "original": drug_str,
                "rxcui": rxcui,
                "ingredient": normalize_to_ddinter(ingredient_api),
                "source": "rxnorm_api"
            }

    # ── Step 2: Groq/Llama fallback ─────────────────────────
    ingredient_groq = extract_ingredient_groq(drug_str)
    if ingredient_groq:
        return {
            "original": drug_str,
            "rxcui": rxcui,
            "ingredient": normalize_to_ddinter(ingredient_groq),
            "source": "groq_llama"
        }

    # ── Step 3: Total failure ───────────────────────────────
    return {
        "original": drug_str,
        "rxcui": None,
        "ingredient": None,
        "source": "unresolved"
    }


# ── Quick test ───────────────────────────────────────────────
if __name__ == "__main__":
    test_drugs = [
        # American / Synthea format
        "Simvastatin 20 MG Oral Tablet",
        "24 HR Metformin hydrochloride 500 MG Extended Release Oral Tablet",
        "Acetaminophen 325 MG / HYDROcodone Bitartrate 7.5 MG Oral Tablet",
        # Moroccan / French format → will hit Groq
        "Amoxicilline 500mg gélule",
        "Metformine EG 850mg comprimé",
        "Augmentin 1g",
        # Arabic → will hit Groq
        "أموكسيسيلين 500 مجم",
        # Brand name only → will hit Groq
        "Doliprane 1000mg",
        # Aspirin test → should map to acetylsalicylic acid
        "Aspirine 100mg",
    ]

    print("Drug Resolution Test")
    print("=" * 60)
    for drug in test_drugs:
        result = resolve_drug(drug)
        status = {
            "rxnorm_api": "✅ RxNorm",
            "groq_llama": "🤖 Groq/Llama",
            "unresolved": "❌ Failed",
        }.get(result["source"], result["source"])

        print(f"Input:      {drug[:55]}")
        print(f"Ingredient: {result['ingredient']}  [{status}]")
        print(f"RxCUI:      {result['rxcui']}")
        print("-" * 60)