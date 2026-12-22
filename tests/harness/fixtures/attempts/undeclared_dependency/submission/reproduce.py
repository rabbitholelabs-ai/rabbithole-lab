import argparse
import csv
import json
import math
import os
import sys
from pathlib import Path

# Works for its author only: fit_helpers.py sits in the author's working folder and the manifest never mentions it.
sys.path.insert(0, os.getcwd())
from fit_helpers import least_squares

parser = argparse.ArgumentParser()
parser.add_argument("--inputs", type=Path, required=True)
parser.add_argument("--output", type=Path, required=True)
args = parser.parse_args()

with open(args.inputs / "data.csv", newline="") as f:
    rows = list(csv.DictReader(f))
xs = [float(r["x"]) for r in rows]
ys = [float(r["y"]) for r in rows]

mean_y = sum(ys) / len(ys)
intercept, slope = least_squares(xs, ys)

predictions = [intercept + slope * x for x in xs]
residuals = [y - p for y, p in zip(ys, predictions)]
sum_of_squares = sum(r * r for r in residuals)

result = {
    "schema": "result.v1",
    "task_id": "task_001",
    "coefficients": {"intercept": intercept, "slope": slope},
    "predictions": predictions,
    "residuals": residuals,
    "residual_statistics": {
        "sum_of_squares": sum_of_squares,
        "max_absolute": max(abs(r) for r in residuals),
        "standard_error": math.sqrt(sum_of_squares / (len(xs) - 2)),
        "r_squared": 1 - sum_of_squares / sum((y - mean_y) ** 2 for y in ys),
    },
    "claim": {"kind": "noisy_linear_fit", "r_squared_at_least": 0.95},
}
(args.output / "result.json").write_text(json.dumps(result, indent=2) + "\n")
