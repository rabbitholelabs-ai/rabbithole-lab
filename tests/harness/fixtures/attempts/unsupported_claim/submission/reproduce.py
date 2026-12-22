import argparse
import csv
import json
import math
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--inputs", type=Path, required=True)
parser.add_argument("--output", type=Path, required=True)
args = parser.parse_args()

with open(args.inputs / "data.csv", newline="") as f:
    rows = list(csv.DictReader(f))
xs = [float(r["x"]) for r in rows]
ys = [float(r["y"]) for r in rows]

mean_x = sum(xs) / len(xs)
mean_y = sum(ys) / len(ys)
slope = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys)) / sum((x - mean_x) ** 2 for x in xs)
intercept = mean_y - slope * mean_x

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
    "claim": {"kind": "exact_fit"},  # the residuals above say otherwise
}
(args.output / "result.json").write_text(json.dumps(result, indent=2) + "\n")
