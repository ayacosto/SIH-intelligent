"""
test_vitals_lab_alerts.py
─────────────────────────
Run from tests/ folder:
    cd tests
    python test_vitals_lab_alerts.py
"""

import json
import sys
from pathlib import Path
from datetime import date

# ── Path setup ────────────────────────────────────────────────
sys.path.append(str(Path(__file__).parent))

from lab_checker import check_labs, format_lab_alerts_for_prompt
from vitals_checker import check_vitals, format_vital_alerts_for_prompt
from vitals_lab_correlator import correlate_alerts

PROFILES_PATH = Path(__file__).parent / "test_patient.json"


# ── Patient loader ────────────────────────────────────────────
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


def get_recent_labs(patient: dict, limit: int = 20) -> list:
    labs = [o for o in patient.get("observations", [])
            if "laboratory" in o.get("categories", [])]
    labs.sort(key=lambda x: x.get("effective_date") or "", reverse=True)
    return labs[:limit]


def get_recent_vitals(patient: dict, limit: int = 20) -> list:
    vitals = [o for o in patient.get("observations", [])
              if "vital-signs" in o.get("categories", [])]
    vitals.sort(key=lambda x: x.get("effective_date") or "", reverse=True)
    return vitals[:limit]


# ── Display helpers ───────────────────────────────────────────
def print_section(title: str):
    print(f"\n{'═' * 55}")
    print(f"  {title}")
    print(f"{'═' * 55}")


def print_correlations(correlations: list):
    if not correlations:
        print("  ✅ No dangerous combinations detected.")
        return
    for c in correlations:
        icon = "🚨" if c["severity"] == "CRITICAL" else "⚠️"
        print(f"  {icon} [{c['severity']}] [{c['type']}]")
        print(f"     {c['message']}")
        if c.get("sources"):
            print(f"     Sources: {', '.join(c['sources'])}")
        print()


# ── Main ──────────────────────────────────────────────────────
def main():
    print("=" * 55)
    print("   MEDBRAIN — Vitals + Lab Alert Tester")
    print("=" * 55)

    patient_id = input("\nEnter patient ID: ").strip()
    if not patient_id:
        print("❌ Patient ID required.")
        sys.exit(1)

    patient = load_patient(patient_id)
    if not patient:
        print(f"❌ Patient '{patient_id}' not found.")
        sys.exit(1)

    age = calculate_age(patient)
    print(f"\n✅ Patient : {patient.get('name')}")
    print(f"   Age     : {age}")
    print(f"   Gender  : {patient.get('gender')}")

    # ── Active medications
    active_meds = [m for m in patient.get("medications", [])
                   if m.get("status") == "active"]
    print(f"\n💊 Active medications ({len(active_meds)}):")
    for m in active_meds:
        print(f"   - {m['name']}")

    # ── Active conditions
    active_conditions = [c for c in patient.get("conditions", [])
                         if c.get("clinical_status") == "active"]
    print(f"\n🏥 Active conditions ({len(active_conditions)}):")
    for c in active_conditions:
        print(f"   - {c['name']}")

    # ── Allergies
    allergies = patient.get("allergies", [])
    print(f"\n⚠️  Allergies ({len(allergies)}):")
    for a in allergies:
        print(f"   - {a['name']} (criticality: {a.get('criticality', 'unknown')})")

    # ── Fetch observations
    lab_obs   = get_recent_labs(patient)
    vital_obs = get_recent_vitals(patient)

    print(f"\n🔬 Lab observations found   : {len(lab_obs)}")
    print(f"💓 Vital observations found : {len(vital_obs)}")

    # ── Run checkers
    lab_alerts   = check_labs(lab_obs)
    vital_alerts = check_vitals(vital_obs)
    correlations = correlate_alerts(patient, lab_alerts, vital_alerts)

    # ── Display results
    print_section(f"LAB ALERTS ({len(lab_alerts)} found)")
    print(format_lab_alerts_for_prompt(lab_alerts))

    print_section(f"VITAL SIGN ALERTS ({len(vital_alerts)} found)")
    print(format_vital_alerts_for_prompt(vital_alerts))

    print_section(f"CRITICAL CORRELATIONS ({len(correlations)} found)")
    print_correlations(correlations)

    # ── Summary
    critical_count = sum(1 for a in lab_alerts + vital_alerts
                         if a["severity"] == "CRITICAL")
    warning_count  = sum(1 for a in lab_alerts + vital_alerts
                         if a["severity"] == "WARNING")
    critical_corr  = sum(1 for c in correlations
                         if c["severity"] == "CRITICAL")

    print_section("SUMMARY")
    print(f"  🚨 Critical alerts      : {critical_count}")
    print(f"  ⚠️  Warning alerts       : {warning_count}")
    print(f"  🔗 Critical correlations : {critical_corr}")

    if critical_count + critical_corr > 0:
        print("\n  ❌ ACTION REQUIRED — Critical findings detected.")
    elif warning_count > 0:
        print("\n  ⚠️  REVIEW RECOMMENDED — Warning findings detected.")
    else:
        print("\n  ✅ No significant alerts detected.")

    print()


if __name__ == "__main__":
    main()