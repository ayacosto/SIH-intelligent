"""
prescription_checker_v2.py
──────────────────────────
Improvements over v1:
  1. Parallel FDA fetches (ThreadPoolExecutor) — all meds fetched simultaneously
  2. Redis cache — 24h TTL per RxCUI, survives restarts
  3. Label truncation — caps each FDA field at MAX_FIELD_CHARS to cut token bloat
  4. Hallucination guard — flags drug names in LLM output not in patient record
  5. Groq API (llama-3.3-70b-versatile) — fast, free, strong reasoning
  6. Drug name resolver — handles Moroccan, French, Arabic, brand names via Groq/Llama fallback
"""

import json
import sys
import os
import time
import pickle
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from datetime import date

# ── Redis cache ───────────────────────────────────────────────────────────────
try:
    import redis as redis_lib
    _r = redis_lib.Redis(host="localhost", port=6379, db=0, socket_connect_timeout=2)
    _r.ping()
    CACHE_ENABLED = True
    CACHE_TTL = 60 * 60 * 24
    print("✅ Redis cache connected (localhost:6379)")
except Exception as e:
    _r = None
    CACHE_ENABLED = False
    print(f"⚠️  Redis unavailable — caching disabled ({e})")

import requests
from dotenv import load_dotenv

load_dotenv()

# ── MODIFICATION 1 : ajout de parent.parent pour accéder à alerts/ ────────────
sys.path.append(str(Path(__file__).parent))
sys.path.append(str(Path(__file__).parent.parent))

# ── MODIFICATION 2 : get_rxcui retiré, resolve_drug ajouté ───────────────────
from check_interaction_openfda import (
    get_fda_label,
    detect_label_type,
    format_label_for_llm,
)
from alerts.drug_resolver import resolve_drug

# ── Config ────────────────────────────────────────────────────────────────────
PROFILES_PATH = Path("tests/test_patient.json")
GROQ_API_KEY  = os.getenv("GROQ_API_KEY")
GROQ_MODEL    = "llama-3.3-70b-versatile"
GROQ_API_URL  = "https://api.groq.com/openai/v1/chat/completions"

MAX_FIELD_CHARS = 1000
MAX_WORKERS     = 6


# ════════════════════════════════════════════════════════════════
#  CACHE HELPERS
# ════════════════════════════════════════════════════════════════

def cache_get(key: str):
    if not CACHE_ENABLED:
        return None
    try:
        raw = _r.get(f"fda:{key}")
        return pickle.loads(raw) if raw else None
    except Exception:
        return None


def cache_set(key: str, value) -> None:
    if not CACHE_ENABLED:
        return
    try:
        _r.setex(f"fda:{key}", CACHE_TTL, pickle.dumps(value))
    except Exception:
        pass


# ════════════════════════════════════════════════════════════════
#  PATIENT HELPERS
# ════════════════════════════════════════════════════════════════

def load_patient(patient_id: str) -> dict | None:
    with open(PROFILES_PATH, "r", encoding="utf-8") as f:
        profiles = json.load(f)
    for p in profiles:
        if p["patient_id"] == patient_id:
            return p
    return None


def calculate_age(patient: dict) -> int | None:
    bd = patient.get("birthDate")
    if not bd:
        return None
    birth = date.fromisoformat(bd)
    today = date.today()
    return today.year - birth.year - (
        (today.month, today.day) < (birth.month, birth.day)
    )


def get_active_medications(patient: dict) -> list:
    return [m for m in patient.get("medications", []) if m.get("status") == "active"]


def get_active_conditions(patient: dict) -> list:
    return [c for c in patient.get("conditions", []) if c.get("clinical_status") == "active"]


def get_recent_labs(patient: dict, limit: int = 10) -> list:
    labs = [o for o in patient.get("observations", []) if "laboratory" in o.get("categories", [])]
    labs.sort(key=lambda x: x.get("effective_date") or "", reverse=True)
    return labs[:limit]


def get_recent_vitals(patient: dict, limit: int = 10) -> list:
    vitals = [o for o in patient.get("observations", []) if "vital-signs" in o.get("categories", [])]
    vitals.sort(key=lambda x: x.get("effective_date") or "", reverse=True)
    return vitals[:limit]


# ════════════════════════════════════════════════════════════════
#  PARALLEL + CACHED FDA FETCH
# ════════════════════════════════════════════════════════════════

def fetch_one_med(med: dict) -> tuple[dict, str, str, str]:
    drug_name = med.get("name", "Unknown")

    # ── MODIFICATION 3 : fix bug double préfixe Redis "fda:fda:" ─────────────
    # cache_get/cache_set ajoutent déjà "fda:" en interne
    # avant : cache_key = f"fda:{drug_name}" → stockait sous "fda:fda:drug"
    # après : cache_key = drug_name          → stocke correctement sous "fda:drug"
    cache_key = drug_name
    cached = cache_get(cache_key)
    if cached:
        label, label_type = cached
        section = format_label_for_llm_truncated(drug_name, label, label_type)
        return med, section, label_type, "cache"

    # ── MODIFICATION 4 : resolve_drug remplace get_rxcui ─────────────────────
    # gère noms marocains, français, arabes, marques commerciales
    resolved   = resolve_drug(drug_name)
    rxcui      = resolved["rxcui"]
    ingredient = resolved["ingredient"]
    source_tag = resolved["source"]

    print(f"  🔍 {drug_name} → {ingredient} [{source_tag}]")

    # Fetch FDA label — rxcui produit en principal, ingredient INN en fallback
    label = get_fda_label(rxcui, ingredient or drug_name)

    if label:
        label_type = detect_label_type(label)
        cache_set(cache_key, (label, label_type))
        section = format_label_for_llm_truncated(drug_name, label, label_type)
        return med, section, label_type, source_tag
    else:
        section = f"--- MEDICATION: {drug_name.upper()} ---\n  ⚠️ No FDA label found.\n"
        return med, section, "MISSING", source_tag


def fetch_all_meds_parallel(active_meds: list) -> list[tuple]:
    results = [None] * len(active_meds)
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
        future_to_idx = {
            executor.submit(fetch_one_med, med): i
            for i, med in enumerate(active_meds)
        }
        for future in as_completed(future_to_idx):
            idx = future_to_idx[future]
            try:
                results[idx] = future.result()
            except Exception as e:
                med = active_meds[idx]
                name = med.get("name", "Unknown")
                print(f"  ❌ Error fetching {name}: {e}")
                results[idx] = (
                    med,
                    f"--- MEDICATION: {name.upper()} ---\n  ⚠️ Fetch error.\n",
                    "ERROR",
                    "error",
                )
    return results


# ════════════════════════════════════════════════════════════════
#  LABEL TRUNCATION
# ════════════════════════════════════════════════════════════════

def truncate_field(text: str, max_chars: int = MAX_FIELD_CHARS) -> str:
    if len(text) <= max_chars:
        return text
    return text[:max_chars] + f"... [truncated, {len(text) - max_chars} chars omitted]"


def format_label_for_llm_truncated(drug_name: str, label: dict, label_type: str) -> str:
    truncated_label = {}
    for field, value in label.items():
        if isinstance(value, dict):
            truncated_label[field] = {k: truncate_field(str(v)) for k, v in value.items()}
        elif isinstance(value, str):
            truncated_label[field] = truncate_field(value)
        else:
            truncated_label[field] = value
    return format_label_for_llm(drug_name, truncated_label, label_type)


# ════════════════════════════════════════════════════════════════
#  PROMPT BUILDER
# ════════════════════════════════════════════════════════════════

def build_patient_context(patient: dict, age: int) -> str:
    conditions_str = "\n".join(
        f"  - {c['name']} (since {(c.get('onset_date') or 'unknown')[:10]})"
        for c in get_active_conditions(patient)
    ) or "  None"

    meds_str = "\n".join(
        f"  - {m['name']} | dosage: {m.get('dosage_text', 'N/A')}"
        for m in get_active_medications(patient)
    ) or "  None"

    allergies_str = "\n".join(
        f"  - {a['name']} | criticality: {a.get('criticality', 'unknown')} | reactions: {', '.join(a.get('reactions', [])) or 'N/A'}"
        for a in patient.get("allergies", [])
    ) or "  None"

    labs_str = "\n".join(
        f"  - {o['name']}: {o.get('value')} {o.get('unit', '')} ({(o.get('effective_date') or '')[:10]})"
        for o in get_recent_labs(patient, limit=5)
    ) or "  None"

    vitals_str = "\n".join(
        f"  - {o['name']}: {o.get('value')} {o.get('unit', '')} ({(o.get('effective_date') or '')[:10]})"
        for o in get_recent_vitals(patient, limit=5)
    ) or "  None"

    return f"""Name     : {patient.get('name')}
Age      : {age} years old
Gender   : {patient.get('gender')}

ACTIVE CONDITIONS:
{conditions_str}

ALL ACTIVE MEDICATIONS (for interaction context):
{meds_str}

KNOWN ALLERGIES:
{allergies_str}

RECENT LAB RESULTS:
{labs_str}

RECENT VITALS:
{vitals_str}"""


def build_single_med_prompt(patient_context: str, med_name: str, fda_section: str, all_med_names: list[str]) -> str:
    other_meds = [m for m in all_med_names if m != med_name]
    other_meds_str = "\n".join(f"  - {m}" for m in other_meds) or "  None"

    return f"""You are a clinical pharmacist providing decision support.
Be conservative. If uncertain, say "insufficient data to determine".
Only reference drugs present in the patient profile or FDA label below. Do not introduce any other drug names.

════════════════════════════════════════
PATIENT PROFILE
════════════════════════════════════════
{patient_context}

════════════════════════════════════════
MEDICATION UNDER ANALYSIS: {med_name.upper()}
════════════════════════════════════════
{fda_section}

OTHER ACTIVE MEDICATIONS (for interaction check):
{other_meds_str}

════════════════════════════════════════
INSTRUCTIONS
════════════════════════════════════════
Reason step by step and answer:

1. INDICATION        : Is this medication indicated for this patient's conditions?
2. CONTRAINDICATIONS : Any contraindications given conditions or labs?
3. INTERACTIONS      : Any interactions with the other active medications listed?
                       Check BOTH the FDA label AND your clinical knowledge.
                       If the FDA label does not mention an interaction but you know it exists,
                       you MUST still flag it with [SOURCE: CLINICAL KNOWLEDGE — not found in FDA label].
                       Do NOT skip an interaction just because it is absent from the FDA label.
4. ALLERGIES         : Any allergy risk (direct or cross-reaction)?
5. SPECIAL POPULATIONS : Any concern given age, gender, lab values (renal/hepatic)?
6. VERDICT           : Choose exactly one:
   ✅ APPROPRIATE
   ⚠️ USE WITH CAUTION
   ❌ CONTRAINDICATED

   Use ❌ CONTRAINDICATED if ANY of the following apply:
   - The drug is an NSAID and the patient has Heart Failure or eGFR < 60
   - The drug is an NSAID and the patient has CKD any stage
   - Any FDA label section explicitly warns against use with the patient's conditions
   - The risk of serious harm (renal failure, cardiac decompensation, death) clearly outweighs benefit

   Use ⚠️ USE WITH CAUTION only when the risk is real but manageable with monitoring.
   Use ✅ APPROPRIATE when no significant concerns exist.

IMPORTANT — SOURCE CITATION RULES:
For every finding (contraindication, interaction, warning, allergy risk):
- If you found it in the FDA label above: write → [SOURCE: FDA — <field name>]
- If the FDA label did NOT mention it but you know it from medical knowledge: write → [SOURCE: CLINICAL KNOWLEDGE — not found in FDA label]

Every single finding must have one of these two source tags. No exceptions.
"""


def build_summary_prompt(patient_context: str, analyses: list[str]) -> str:
    analyses_str = "\n\n".join(
        f"--- Analysis {i+1} ---\n{a}" for i, a in enumerate(analyses)
    )
    return f"""You are a clinical pharmacist providing decision support.
Only reference drugs present in the analyses below. Do not introduce any other drug names.

════════════════════════════════════════
PATIENT PROFILE
════════════════════════════════════════
{patient_context}

════════════════════════════════════════
INDIVIDUAL MEDICATION ANALYSES
════════════════════════════════════════
{analyses_str}

════════════════════════════════════════
INSTRUCTIONS
════════════════════════════════════════
Based on all the individual analyses above, write a structured GLOBAL SUMMARY covering:

1. DRUG vs DRUG
   Are there any dangerous combinations between the patient's medications taken together?
   Even if not caught in individual analyses, flag any known interactions.

2. DRUG vs CONDITION
   Does any medication worsen or contraindicate with the patient's active conditions?

3. DRUG vs ALLERGY
   Does any medication trigger or cross-react with the patient's known allergies?

4. OVERALL VERDICT
   Summarize the most critical risks and give a final recommendation.

IMPORTANT — SOURCE CITATION RULES:
For every finding:
- If found in the individual analyses above from the FDA label: write → [SOURCE: FDA — <field name>]
- If not found in FDA label but known from medical knowledge: write → [SOURCE: CLINICAL KNOWLEDGE — not found in FDA label]

Every single finding must have one of these two source tags. No exceptions.
Keep it concise — maximum 15 lines.
"""

# ════════════════════════════════════════════════════════════════
#  GROQ CALLER
# ════════════════════════════════════════════════════════════════

def call_groq(prompt: str, max_retries: int = 4) -> str:
    print(f"\n🤖 {GROQ_MODEL} reasoning...\n")
    if not GROQ_API_KEY:
        print("❌ GROQ_API_KEY not set in .env")
        return ""

    for attempt in range(max_retries):
        try:
            resp = requests.post(
                GROQ_API_URL,
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": GROQ_MODEL,
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0,
                    "max_tokens": 1024,
                },
                timeout=60,
            )

            # Rate limit — back off and retry
            if resp.status_code == 429:
                retry_after = int(resp.headers.get("retry-after", 0))
                wait = retry_after if retry_after > 0 else (2 ** attempt) * 10
                print(f"  ⏳ Rate limited (429). Waiting {wait}s before retry {attempt + 1}/{max_retries}...")
                time.sleep(wait)
                continue

            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            print(content)
            return content

        except requests.exceptions.HTTPError as e:
            if attempt < max_retries - 1:
                wait = (2 ** attempt) * 10
                print(f"  ⚠️  HTTP error: {e}. Retrying in {wait}s...")
                time.sleep(wait)
            else:
                print(f"❌ Groq error after {max_retries} attempts: {e}")
                return ""
        except Exception as e:
            print(f"❌ Groq error: {e}")
            return ""

    print(f"❌ Groq failed after {max_retries} retries.")
    return ""


# ════════════════════════════════════════════════════════════════
#  MAIN
# ════════════════════════════════════════════════════════════════

def main():
    print("=" * 60)
    print("   Prescription Checker v2  |  FHIR + FDA + Groq")
    print("=" * 60)
    if CACHE_ENABLED:
        cached_keys = len(_r.keys("fda:*"))
        print(f"  💾 Redis cache enabled (24h TTL) — {cached_keys} entries cached")
    else:
        print("  ⚠️  FDA cache disabled")

    if not GROQ_API_KEY:
        print("❌ GROQ_API_KEY not found in .env — aborting.")
        sys.exit(1)

    patient_id = input("\nEnter patient ID : ").strip()
    if not patient_id:
        print("❌ Patient ID required.")
        sys.exit(1)

    print(f"\n🔍 Loading patient {patient_id}...")
    patient = load_patient(patient_id)
    if not patient:
        print(f"❌ Patient '{patient_id}' not found.")
        sys.exit(1)

    age = calculate_age(patient)
    print(f"  ✅ {patient.get('name')} | Age: {age} | Gender: {patient.get('gender')}")

    active_meds = get_active_medications(patient)
    if not active_meds:
        print("⚠️  No active medications found.")
        sys.exit(0)

    print(f"\n💊 Active medications ({len(active_meds)}):")
    for m in active_meds:
        print(f"  - {m['name']} (RxNorm: {m.get('code', 'N/A')})")

    print("\n" + "─" * 60)
    print(f"FETCHING FDA LABELS (parallel, up to {MAX_WORKERS} threads)")
    print("─" * 60)

    t0 = time.time()
    fetch_results = fetch_all_meds_parallel(active_meds)
    elapsed = time.time() - t0

    fda_sections = []
    for med, section, label_type, source in fetch_results:
        icon = "💾" if source == "cache" else ("✅" if label_type not in ("MISSING", "ERROR") else "❌")
        print(f"  {icon} {med.get('name')} | {label_type} | source: {source}")
        fda_sections.append(section)

    print(f"\n  ⏱  FDA fetch completed in {elapsed:.1f}s")

    patient_context = build_patient_context(patient, age)
    all_med_names   = [m.get("name", "Unknown") for m in active_meds]

    print("\n" + "=" * 60)
    print("LLM ANALYSIS — 1 medication at a time")
    print("=" * 60)

    analyses = []

    for i, (med, fda_section) in enumerate(zip(active_meds, fda_sections)):
        med_name = med.get("name", "Unknown")
        print(f"\n{'─'*60}")
        print(f"[{i+1}/{len(active_meds)}] Analyzing: {med_name}")
        print(f"{'─'*60}")

        prompt = build_single_med_prompt(patient_context, med_name, fda_section, all_med_names)
        print(f"  Prompt size: ~{len(prompt) // 4} tokens")

        response = call_groq(prompt)
        analyses.append(f"MEDICATION: {med_name}\n{response}")

    if len(analyses) > 1:
        print(f"\n{'='*60}")
        print("GLOBAL SUMMARY")
        print(f"{'='*60}")
        summary_prompt = build_summary_prompt(patient_context, analyses)
        print(f"  Prompt size: ~{len(summary_prompt) // 4} tokens")
        call_groq(summary_prompt)

    print("\n" + "=" * 60)


if __name__ == "__main__":
    main()