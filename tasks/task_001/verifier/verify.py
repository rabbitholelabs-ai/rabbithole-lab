"""Grades task_001. Prints one verdict.v1 JSON object. Any other exit means the grader is at fault, not the submission.

The answer is worked out here from the inputs in exact rational arithmetic, a different method from the floating-point
one a submission would use. Nothing a submission says about itself is taken as an expected value.
"""

import argparse
import csv
import json
import math
from fractions import Fraction
from pathlib import Path


def least_squares(path):
    """The exact fit, from the decimal text of the data file."""
    with open(path, newline="") as f:
        rows = [(Fraction(r["x"]), Fraction(r["y"])) for r in csv.DictReader(f)]
    n = len(rows)
    sx, sy = sum(x for x, _ in rows), sum(y for _, y in rows)
    sxx, sxy = sum(x * x for x, _ in rows), sum(x * y for x, y in rows)
    slope = (n * sxy - sx * sy) / (n * sxx - sx * sx)
    intercept = (sy - slope * sx) / n
    predictions = [intercept + slope * x for x, _ in rows]
    residuals = [y - p for (_, y), p in zip(rows, predictions)]
    sum_of_squares = sum(r * r for r in residuals)
    return {
        "intercept": intercept,
        "slope": slope,
        "predictions": predictions,
        "residuals": residuals,
        "sum_of_squares": sum_of_squares,
        "max_absolute": max(abs(r) for r in residuals),
        "standard_error": math.sqrt(sum_of_squares / (n - 2)),
        "r_squared": 1 - sum_of_squares / sum((y - sy / n) ** 2 for _, y in rows),
    }


def numbers(result):
    """The numbers in a result, by the name of the check they belong to."""
    return {
        "coefficients": result["coefficients"],
        "predictions": dict(enumerate(result["predictions"])),
        "residuals": dict(enumerate(result["residuals"])),
        "residual_statistics": result["residual_statistics"],
    }


def compare(got, want, tolerance):
    """The names whose values differ by more than the tolerance. Written so that NaN is a difference."""
    return [f"{k}: {float(got[k])!r}, expected {float(want[k])!r}" for k in want if not abs(float(got[k]) - float(want[k])) <= tolerance]


def summarise(differences):
    more = len(differences) - 2
    return "; ".join(differences[:2]) + (f"; and {more} more" if more > 0 else "")


def judge_claim(claim, fit, tolerances):
    largest, r_squared = float(fit["max_absolute"]), float(fit["r_squared"])
    exact = largest <= tolerances["exact_fit"]
    if claim["kind"] == "exact_fit":
        return exact, f"claims an exact fit; the largest residual is {largest:.6g}"
    if claim["kind"] == "noisy_linear_fit":
        least = claim["r_squared_at_least"]
        return not exact and r_squared >= least, f"claims a noisy fit with R squared of at least {least}; it is {r_squared:.6g}, and the largest residual is {largest:.6g}"
    raise ValueError(f"no rule for the claim {claim['kind']!r}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--inputs", type=Path, required=True)
    parser.add_argument("--reference", type=Path, required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()

    tolerances = json.loads((args.evidence / "tolerances.json").read_text())
    submitted = json.loads((args.evidence / "submitted.json").read_text())
    regenerated = json.loads((args.evidence / "regenerated.json").read_text())
    fit = least_squares(args.inputs / "data.csv")

    # The private reference guards the grader: if the data or this file drifted, nobody is graded.
    for name, value in json.loads((args.reference / "expected.json").read_text()).items():
        if fit[name] != Fraction(value):
            raise SystemExit(f"the grader computed {name} = {fit[name]}, but the reference says {value}")

    expected = numbers({"coefficients": {k: fit[k] for k in ("intercept", "slope")}, "predictions": fit["predictions"], "residuals": fit["residuals"],
                        "residual_statistics": {k: fit[k] for k in ("sum_of_squares", "max_absolute", "standard_error", "r_squared")}})
    found, handed_in = numbers(regenerated), numbers(submitted)

    checks, reasons = [], []

    def check(name, passed, detail, reason):
        checks.append({"name": name, "passed": passed, "detail": detail})
        if not passed:
            reasons.append(reason)

    for name, want in expected.items():
        wrong = compare(found[name], want, tolerances["absolute"])
        check(name, not wrong, summarise(wrong) or f"{len(want)} within {tolerances['absolute']}", "numerical_mismatch")

    differing = [f"{name} {d}" for name in expected for d in compare(handed_in[name], found[name], tolerances["absolute"])]
    if submitted["claim"] != regenerated["claim"]:
        differing.append(f"claim: handed in {submitted['claim']}, regenerated {regenerated['claim']}")
    check("reproduces_submission", not differing, summarise(differing) or "the handed-in result and the regenerated one agree", "not_reproducible")

    check("claim", *judge_claim(regenerated["claim"], fit, tolerances), "claim_not_supported")

    print(json.dumps({"schema": "verdict.v1", "failure_reason": reasons[0] if reasons else None, "checks": checks}))


main()
