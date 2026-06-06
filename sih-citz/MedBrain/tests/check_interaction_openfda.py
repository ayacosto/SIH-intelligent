import requests
import sys

RXNORM_API = "https://rxnav.nlm.nih.gov/REST"
OPENFDA_API = "https://api.fda.gov/drug/label.json"

# Fields to skip — pure administrative/packaging noise, no clinical value
SKIP_FIELDS = [
    "spl_product_data_elements",
    "package_label_principal_display_panel",
    "set_id",
    "id",
    "effective_time",
    "version",
    "questions",
    # "openfda" ← removed, now handled separately for clinical value
]

# Useful subfields to extract from openfda object
OPENFDA_KEEP = [
    "pharm_class",        # pharmacological class — crucial for class interactions
    "mechanism_of_action", # how the drug acts
    "route",              # administration route
    "product_type",       # prescription vs OTC
    "brand_name",         # brand name
    "generic_name",       # generic name
]


# ── From test_rxnorm.py ──────────────────────────────────────────────────────

def get_rxcui(drug_str: str) -> str | None:
    """Get RxCUI for a product name."""
    try:
        resp = requests.get(
            f"{RXNORM_API}/rxcui.json",
            params={"name": drug_str, "search": 2},
            timeout=5
        )
        if resp.status_code == 200:
            ids = resp.json().get("idGroup", {}).get("rxnormId", [])
            if ids:
                return ids[0]
    except Exception as e:
        print(f"  ⚠️  RxNorm API error: {e}")
    return None


def get_ingredient(rxcui: str) -> tuple[str | None, str | None]:
    """Get ingredient name and its RxCUI from a product RxCUI."""
    try:
        resp = requests.get(
            f"{RXNORM_API}/rxcui/{rxcui}/related.json",
            params={"tty": "IN"},
            timeout=5
        )
        if resp.status_code == 200:
            groups = resp.json().get("relatedGroup", {}).get("conceptGroup", [])
            for group in groups:
                concepts = group.get("conceptProperties", [])
                if concepts:
                    return concepts[0]["name"].lower(), concepts[0]["rxcui"]
    except Exception as e:
        print(f"  ⚠️  RxNorm ingredient error: {e}")
    return None, None


# ── FDA label ────────────────────────────────────────────────────────────────

def _parse_fda_response(resp) -> dict:
    """Parse a successful openFDA response into extracted fields dict."""
    if resp.status_code != 200:
        return {}
    results = resp.json().get("results", [])
    if not results:
        return {}
    label = results[0]
    extracted = {}

    for field, value in label.items():
        if field in SKIP_FIELDS:
            continue

        # Special handling for openfda object
        if field == "openfda":
            if isinstance(value, dict):
                useful_openfda = {}
                for key in OPENFDA_KEEP:
                    if key in value and value[key]:
                        v = value[key]
                        useful_openfda[key] = ", ".join(v) if isinstance(v, list) else str(v)
                if useful_openfda:
                    extracted["openfda_summary"] = useful_openfda
            continue

        # All other fields
        if value:
            if isinstance(value, list):
                extracted[field] = " ".join(value)
            else:
                extracted[field] = str(value)

    return extracted


def get_fda_label(rxcui: str, drug_name: str = None) -> dict:
    """
    Fetch all clinically relevant fields from openFDA.

    Resolution order:
      1. Search by RxCUI  (openfda.rxcui:{rxcui})
      2. Fallback: search by generic name  (openfda.generic_name:{drug_name})
      3. Fallback: search by substance name (openfda.substance_name:{drug_name})

    Returns a dict of {field_name: text} for every field that exists.
    openfda subfields are extracted selectively for clinical value.
    """
    if not rxcui and not drug_name:
        return {}

    # ── 1. Try by RxCUI ──────────────────────────────────────────────────────
    if rxcui:
        try:
            resp = requests.get(
                OPENFDA_API,
                params={"search": f"openfda.rxcui:{rxcui}", "limit": 1},
                timeout=10,
            )
            result = _parse_fda_response(resp)
            if result:
                return result
            print(f"  ⚠️  RxCUI '{rxcui}': no FDA label found, trying name fallback...")
        except Exception as e:
            print(f"  ⚠️  openFDA error for RxCUI '{rxcui}': {e}")

    # ── 2. Fallback: generic_name ─────────────────────────────────────────────
    if drug_name:
        name_clean = drug_name.lower().strip()
        try:
            resp = requests.get(
                OPENFDA_API,
                params={"search": f"openfda.generic_name:{name_clean}", "limit": 1},
                timeout=10,
            )
            result = _parse_fda_response(resp)
            if result:
                print(f"  ✅ FDA label found via generic_name fallback: '{name_clean}'")
                return result
        except Exception as e:
            print(f"  ⚠️  openFDA error for generic_name '{name_clean}': {e}")

        # ── 3. Fallback: substance_name ───────────────────────────────────────
        try:
            resp = requests.get(
                OPENFDA_API,
                params={"search": f"openfda.substance_name:{name_clean}", "limit": 1},
                timeout=10,
            )
            result = _parse_fda_response(resp)
            if result:
                print(f"  ✅ FDA label found via substance_name fallback: '{name_clean}'")
                return result
        except Exception as e:
            print(f"  ⚠️  openFDA error for substance_name '{name_clean}': {e}")

    return {}


# ── Label type detection ─────────────────────────────────────────────────────

def detect_label_type(label: dict) -> str:
    """Detect if label is prescription, OTC, or incomplete."""
    if "boxed_warning" in label or "contraindications" in label:
        return "PRESCRIPTION"
    elif "do_not_use" in label or "purpose" in label:
        return "OTC"
    else:
        return "INCOMPLETE"


# ── Resolution pipeline ──────────────────────────────────────────────────────

def resolve(label: str, drug_input: str) -> tuple[str | None, str | None, str | None]:
    """Resolve a drug string to (product_rxcui, ingredient_name, ingredient_rxcui)."""
    print(f"\n{label}: '{drug_input}'")

    rxcui = get_rxcui(drug_input)
    if not rxcui:
        print("  ❌ Could not resolve product RxCUI.")
        return None, None, None
    print(f"  Product RxCUI    : {rxcui}")

    ing_name, ing_rxcui = get_ingredient(rxcui)
    if not ing_rxcui:
        print("  ❌ Could not resolve ingredient.")
        return rxcui, None, None
    print(f"  Ingredient       : {ing_name}")
    print(f"  Ingredient RxCUI : {ing_rxcui}")

    return rxcui, ing_name, ing_rxcui


# ── Format label for LLM ─────────────────────────────────────────────────────

def format_label_for_llm(drug_name: str, label: dict, label_type: str) -> str:
    """Format FDA label into a clean structured string for LLM consumption."""

    # Priority order for LLM reasoning
    PRIORITY_ORDER = [
        # 🔴 Absolute safety
        "openfda_summary",
        "boxed_warning",
        "contraindications",
        "warnings",
        "warnings_and_cautions",
        "do_not_use",
        # 🟠 Interactions & populations
        "drug_interactions",
        "drug_and_or_laboratory_test_interactions",
        "use_in_specific_populations",
        "geriatric_use",
        "pediatric_use",
        "pregnancy",
        "pregnancy_or_breast_feeding",
        "nursing_mothers",
        "labor_and_delivery",
        # 🟡 Clinical reasoning
        "indications_and_usage",
        "precautions",
        "general_precautions",
        "adverse_reactions",
        "pharmacokinetics",
        "mechanism_of_action",
        "dosage_and_administration",
        "overdosage",
        "drug_abuse_and_dependence",
        # 🟢 Additional safety
        "other_safety_information",
        "spl_medguide",
        "spl_unclassified_section",
        "information_for_patients",
        "patient_medication_information",
        "stop_use",
        "ask_doctor",
        "when_using",
        "recent_major_changes",
    ]

    lines = []
    lines.append(f"=== MEDICATION: {drug_name.upper()} ===")
    lines.append(f"Label type: {label_type}")
    lines.append("")

    # First pass — priority fields in order
    for field in PRIORITY_ORDER:
        if field in label:
            value = label[field]
            lines.append(f"[{field.upper()}]")
            if isinstance(value, dict):
                for k, v in value.items():
                    lines.append(f"  {k}: {v}")
            else:
                lines.append(f"  {value}")
            lines.append("")

    # Second pass — any remaining fields not in priority list
    remaining = {k: v for k, v in label.items() if k not in PRIORITY_ORDER}
    if remaining:
        lines.append("[OTHER FIELDS]")
        for field, value in remaining.items():
            lines.append(f"  [{field.upper()}]")
            lines.append(f"  {value}")
            lines.append("")

    return "\n".join(lines)


# ── Main ─────────────────────────────────────────────────────────────────────

def main():
    print("=" * 60)
    print("   Drug Interaction Checker  |  RxNorm + openFDA")
    print("=" * 60)

    drug_a = input("\nEnter first drug product  : ").strip()
    drug_b = input("Enter second drug product : ").strip()

    if not drug_a or not drug_b:
        print("❌ Both drug names are required.")
        sys.exit(1)

    print("\n" + "─" * 60)
    print("RESOLUTION")
    print("─" * 60)

    rxcui_a, ing_name_a, ing_rxcui_a = resolve("Drug A", drug_a)
    rxcui_b, ing_name_b, ing_rxcui_b = resolve("Drug B", drug_b)

    if not ing_rxcui_a or not ing_rxcui_b:
        print("\n❌ Cannot check interaction — one or both ingredients unresolved.")
        sys.exit(1)

    print("\n" + "─" * 60)
    print("FETCHING FDA LABELS")
    print("─" * 60)

    print(f"\n🔍 Fetching FDA label for Drug A ({ing_name_a})...")
    label_a = get_fda_label(rxcui_a, ing_name_a)
    type_a = detect_label_type(label_a)
    print(f"  Label type: {type_a}")

    print(f"\n🔍 Fetching FDA label for Drug B ({ing_name_b})...")
    label_b = get_fda_label(rxcui_b, ing_name_b)
    type_b = detect_label_type(label_b)
    print(f"  Label type: {type_b}")

    print("\n" + "=" * 60)
    print("RESULT")
    print("=" * 60)

    if label_a:
        print(format_label_for_llm(ing_name_a, label_a, type_a))
    else:
        print(f"\n⚠️  No FDA label found for {ing_name_a.upper()}.")

    if label_b:
        print(format_label_for_llm(ing_name_b, label_b, type_b))
    else:
        print(f"\n⚠️  No FDA label found for {ing_name_b.upper()}.")

    print("\n" + "=" * 60)


if __name__ == "__main__":
    main()