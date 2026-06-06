"""
vitals_checker.py
─────────────────
Checks patient vital signs against clinical thresholds from alert_rules.json.
Returns structured alerts to be injected into the LLM prompt.
"""

import json
from pathlib import Path

RULES_PATH = Path(__file__).parent / "alert_rules.json"

with open(RULES_PATH, "r") as f:
    RULES = json.load(f)

VITAL_RULES = RULES["vitals"]


def _match_rule(vital_name: str) -> tuple[dict | None, str | None]:
    """Fuzzy match vital name from FHIR to a rule key."""
    vital_lower = vital_name.lower()
    for key in VITAL_RULES:
        if key.lower() in vital_lower or vital_lower in key.lower():
            return VITAL_RULES[key], key
    # Extra aliases
    aliases = {
        "heart rate": "Heart Rate",
        "pulse": "Heart Rate",
        "hr": "Heart Rate",
        "bp systolic": "Systolic BP",
        "systolic": "Systolic BP",
        "bp diastolic": "Diastolic BP",
        "diastolic": "Diastolic BP",
        "spo2": "SpO2",
        "oxygen saturation": "SpO2",
        "o2 sat": "SpO2",
        "temp": "Temperature",
        "rr": "Respiratory Rate",
        "resp rate": "Respiratory Rate",
        "gcs": "GCS",
        "glasgow": "GCS",
        "map": "MAP",
        "mean arterial": "MAP",
        "bmi": "BMI",
        "pain": "Pain Score",
        "glucose": "Blood Glucose fasting",
        "blood sugar": "Blood Glucose fasting",
        "urine output": "Urine Output",
    }
    for alias, rule_key in aliases.items():
        if alias in vital_lower:
            return VITAL_RULES.get(rule_key), rule_key
    return None, None


def check_vitals(observations: list) -> list[dict]:
    """
    Takes a list of vital observations from patient FHIR data.
    Returns a list of alerts sorted by severity.

    Each alert:
    {
        "parameter": "Heart Rate",
        "value": 112,
        "unit": "bpm",
        "severity": "WARNING",
        "message": "Heart Rate 112 bpm — above normal range (threshold: 100)",
        "dangerous_drugs": ["beta blockers", "digoxin"],
        "worsened_conditions": ["shock", "arrhythmia"],
        "sources": ["ACC/AHA"]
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

    severity_order = {"CRITICAL": 0, "WARNING": 1, "INFO": 2}
    alerts.sort(key=lambda a: severity_order.get(a["severity"], 3))

    return alerts


def format_vital_alerts_for_prompt(alerts: list[dict]) -> str:
    """Formats vital alerts as a string block to inject into LLM prompt."""
    if not alerts:
        return "  No vital sign alerts detected."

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