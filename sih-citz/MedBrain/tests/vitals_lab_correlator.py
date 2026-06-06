"""
vitals_lab_correlator.py
─────────────────────────
Crosses lab + vital alerts with the patient's active medications,
conditions, and allergies to detect dangerous combinations.
"""

from lab_checker import check_labs, format_lab_alerts_for_prompt
from vitals_checker import check_vitals, format_vital_alerts_for_prompt


def _normalize(name: str) -> str:
    return name.lower().strip()


def correlate_alerts(patient: dict, lab_alerts: list, vital_alerts: list) -> list[dict]:
    """
    Cross-references alerts with active medications, conditions, and allergies.
    Returns a list of critical correlations.
    """
    correlations = []

    active_med_names = [
        _normalize(m.get("name", "")) for m in patient.get("medications", [])
        if m.get("status") == "active"
    ]
    active_conditions = [
        _normalize(c.get("name", "")) for c in patient.get("conditions", [])
        if c.get("clinical_status") == "active"
    ]
    allergies = [
        _normalize(a.get("name", "")) for a in patient.get("allergies", [])
    ]

    all_alerts = lab_alerts + vital_alerts

    for alert in all_alerts:
        # Check drug correlations
        for dangerous_drug in alert.get("dangerous_drugs", []):
            dd_lower = _normalize(dangerous_drug)
            for med in active_med_names:
                if dd_lower in med or med in dd_lower:
                    correlations.append({
                        "severity": "CRITICAL",
                        "type": "DRUG x LAB/VITAL",
                        "message": (
                            f"{alert['parameter']} {alert['severity']} "
                            f"({alert['value']} {alert['unit']}) + active medication '{med}' "
                            f"-> dangerous combination [{dangerous_drug}]"
                        ),
                        "sources": alert.get("sources", [])
                    })

        # Check condition correlations
        for condition in alert.get("worsened_conditions", []):
            cond_lower = _normalize(condition)
            for active_cond in active_conditions:
                if cond_lower in active_cond or active_cond in cond_lower:
                    correlations.append({
                        "severity": "WARNING",
                        "type": "CONDITION x LAB/VITAL",
                        "message": (
                            f"{alert['parameter']} {alert['severity']} "
                            f"({alert['value']} {alert['unit']}) may worsen "
                            f"active condition: '{active_cond}'"
                        ),
                        "sources": alert.get("sources", [])
                    })

        # Check allergy correlations
        for dangerous_drug in alert.get("dangerous_drugs", []):
            dd_lower = _normalize(dangerous_drug)
            for allergy in allergies:
                if dd_lower in allergy or allergy in dd_lower:
                    correlations.append({
                        "severity": "CRITICAL",
                        "type": "ALLERGY x LAB/VITAL",
                        "message": (
                            f"{alert['parameter']} {alert['severity']} "
                            f"({alert['value']} {alert['unit']}) combined with "
                            f"known allergy to '{allergy}' -> high risk"
                        ),
                        "sources": alert.get("sources", [])
                    })

    # Deduplicate
    seen = set()
    unique = []
    for c in correlations:
        key = c["message"]
        if key not in seen:
            seen.add(key)
            unique.append(c)

    # Sort CRITICAL first
    unique.sort(key=lambda x: 0 if x["severity"] == "CRITICAL" else 1)
    return unique