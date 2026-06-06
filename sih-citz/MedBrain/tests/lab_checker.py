"""
lab_checker.py
──────────────
Checks patient lab results against clinical thresholds from alert_rules.json.
Returns structured alerts to be injected into the LLM prompt.
"""

import json
from pathlib import Path

RULES_PATH = Path(__file__).parent / "alert_rules.json"

with open(RULES_PATH, "r") as f:
    RULES = json.load(f)

LAB_RULES = RULES["labs"]


def _match_rule(lab_name: str) -> dict | None:
    """Fuzzy match lab name from FHIR to a rule key."""
    lab_lower = lab_name.lower().replace(" ", "_")
    for key in LAB_RULES:
        if key.lower().replace(" ", "_") in lab_lower or lab_lower in key.lower().replace(" ", "_"):
            return LAB_RULES[key], key
    return None, None


def check_labs(observations: list) -> list[dict]:
    """
    Takes a list of lab observations from patient FHIR data.
    Returns a list of alerts sorted by severity.

    Each alert:
    {
        "parameter": "Potassium",
        "value": 2.8,
        "unit": "mmol/L",
        "severity": "CRITICAL",  # CRITICAL | WARNING | INFO
        "message": "Potassium 2.8 mmol/L — below critical threshold (2.5)",
        "dangerous_drugs": ["digoxin", "ACEi"],
        "worsened_conditions": ["arrhythmia"],
        "sources": ["KDIGO", "NLM"]
    }
    """
    alerts = []

    for obs in observations:
        name = obs.get("name", "")
        raw_value = obs.get("value")
        unit = obs.get("unit", "")

        if raw_value is None:
            continue

        try:
            value = float(str(raw_value).split("/")[0].strip())
        except (ValueError, TypeError):
            continue

        rule, matched_key = _match_rule(name)
        if not rule:
            continue

        severity = None
        message = None

        crit_low = rule.get("critical_low")
        crit_high = rule.get("critical_high")
        warn_low = rule.get("warning_low")
        warn_high = rule.get("warning_high")

        if crit_low is not None and value < crit_low:
            severity = "CRITICAL"
            message = f"{matched_key} {value} {unit} — critically LOW (threshold: {crit_low})"
        elif crit_high is not None and value > crit_high:
            severity = "CRITICAL"
            message = f"{matched_key} {value} {unit} — critically HIGH (threshold: {crit_high})"
        elif warn_low is not None and value < warn_low:
            severity = "WARNING"
            message = f"{matched_key} {value} {unit} — below normal range (threshold: {warn_low})"
        elif warn_high is not None and value > warn_high:
            severity = "WARNING"
            message = f"{matched_key} {value} {unit} — above normal range (threshold: {warn_high})"

        if severity:
            alerts.append({
                "parameter": matched_key,
                "value": value,
                "unit": unit,
                "severity": severity,
                "message": message,
                "dangerous_drugs": rule.get("dangerous_drugs", []),
                "worsened_conditions": rule.get("worsened_conditions", []),
                "sources": rule.get("sources", [])
            })

    # Sort: CRITICAL first, then WARNING
    severity_order = {"CRITICAL": 0, "WARNING": 1, "INFO": 2}
    alerts.sort(key=lambda a: severity_order.get(a["severity"], 3))

    return alerts


def format_lab_alerts_for_prompt(alerts: list[dict]) -> str:
    """Formats lab alerts as a string block to inject into LLM prompt."""
    if not alerts:
        return "  No lab alerts detected."

    lines = []
    for a in alerts:
        icon = "🚨" if a["severity"] == "CRITICAL" else "⚠️"
        line = f"  {icon} [{a['severity']}] {a['message']}"
        if a["dangerous_drugs"]:
            line += f"\n      → Dangerous with: {', '.join(a['dangerous_drugs'])}"
        if a["worsened_conditions"]:
            line += f"\n      → Worsens: {', '.join(a['worsened_conditions'])}"
        if a["sources"]:
            line += f"\n      → Sources: {', '.join(a['sources'])}"
        lines.append(line)

    return "\n".join(lines)