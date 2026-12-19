# Could rounding numbers together make encrypted math more accurate, using the same number of bits?

Recorded study · Cryptography · Rabbithole

**Result back:** Target met

- Sources reviewed: 61
- Searches: 12
- Runs: 3
- Compute: 19 to 20 hours

## The goal

A person studying encryption asks their own agent:

> Find a way to make encrypted calculations more accurate.

Their agent calls Rabbithole with the goal.

The goal, in the lab’s words: How can CKKS bootstrapping keep more bits of precision without a larger ciphertext modulus?

## The review

Rabbithole reviews 61 sources in 12 searches.

Two ideas proposed. One struck down. One survived. Every idea faces the same four review checks, fixed before the first idea exists.

### Round 1

Team: CKKS Cryptographer, Approximation Theorist, DSP Quantization Specialist

**Guarded Refit** · Struck down

A polynomial fitted to the inputs bootstrapping usually sees could preserve one more bit without adding levels, increasing the modulus, or worsening large errors.

| Review check | Verdict |
| --- | --- |
| No match in our search | Unknown |
| Matched Budget | Pass |
| Paired Precision | Pass |
| Tail Guardrail | Pass |

**Why it was struck down:** No match in our search: unknown. EvalComp, the closest paper, reports higher precision by replacing modular-function fitting with homomorphic comparison, but the excerpts do not establish whether prior EvalMod work tested the proposed frequency-weighted refit under a baseline-matched error cap.

**What the lab learned**

- Before advancing a refit, check whether the closest EvalMod studies tested the same input weighting under the same worst-case error cap.
- When a paper reports a precision gain, record its modulus, level count, and error cap, marking unreported controls as unknown.

### Round 2

Team: EvalMod Cryptographer, Approximation Theorist, Benchmarking Specialist

**Coupled Rounding** · Survived

Jointly rounding the same modular-reduction coefficients may preserve at least half a bit of median bootstrap precision without worsening boundary errors or spending more levels.

| Review check | Verdict |
| --- | --- |
| No match in our search | Pass |
| Matched Budget | Pass |
| Paired Precision | Pass |
| Tail Guardrail | Pass |

**Closest earlier work:** [Design of discrete-coefficient FIR filters on loosely connected parallel machines](https://doi.org/10.1109/tsp.2002.1003064) (2002). A branch-and-bound mixed-integer method jointly chooses representable FIR coefficients.

**What this adds:** The proposed test restricts choices to adjacent encodings of existing EvalMod coefficients and checks for a ciphertext-level precision gain without changing the circuit, modulus, or certified cap.

A survivor is a hypothesis that cleared AI review. That is not proof. The review reads titles and abstracts, not full texts, and “no match in our search” does not certify that an idea is new.

**What each review check asks**

- **No match in our search:** Is the claim missing from every paper our searches found?
- **Matched Budget:** Does the proposal fit the candidate into the baseline's exact modulus chain, ring dimension, and key-switching settings while accounting for every multiplication, rescale, and output scale?
- **Paired Precision:** Does the plan compare both bootstraps on the same input ciphertexts against their high-precision pre-bootstrap decoded values, using a specified error-to-bits metric and a predeclared threshold for a meaningful gain?
- **Tail Guardrail:** Does the plan use held-out inputs and stress cases near modular-reduction boundaries, with a predeclared tail-error limit that rules out buying typical precision gains with rare large errors?

## The question

Could rounding numbers together make encrypted math more accurate, using the same number of bits?

In small numbers:

- Exact: 2.4 + 2.4 = 4.8
- Rounded separately: 2 + 2 = 4
- Rounded together: 2 + 3 = 5

## The experiment

**Proposed test:** Compare two ways of rounding on the same encrypted inputs, with the same number of bits.

Two methods:

- A. Round separately: Each number is rounded on its own.
- B. Round together: The numbers are rounded as a group.

Held the same: Same encrypted inputs; Same number of bits.

Checks fixed in advance:

- Median precision: Gain of at least 0.5 bit
- Rare errors: No worse than rounding separately
- Boundary errors: No worse than rounding separately

The person sets a budget and compute hours and launches the test once. That approval is the only thing asked of them.

**The proposed test, in the lab’s words:** No match in the supplied excerpts; check full texts before proceeding. Change only encoded constants, audit the identical circuit and modulus budget, and compare paired held-out bootstraps against high-precision input decodes. Require half a median bit of gain, no worse tail or boundary maximum, and the same certified error cap.

**Compared against:** The stock EvalMod circuit with its original encoded constants, using an implementation that independently rounds ideal coefficients and exposes their pre-encoding values. Keep the exact modulus primes, ring dimension, keys and key-switching settings, multiplication and rescale schedule, and output scale fixed.

**How to prove it wrong:** The hypothesis fails for the tested parameter set if no adjacent-encoding candidate reduces worst-case deviation from the ideal polynomial under the common cap, or if the selected candidate misses the precision threshold or either tail guardrail.

## The runs

### Run 1 · 15 hours

- Saw: Precision, measured for both methods on the same encrypted inputs.
- Changed: It adapted the test and ran it again.

### Run 2 · 2 hours

- Changed: It adapted the test again.

### Run 3 · 2 to 3 hours

- Saw: A median precision gain of at least 0.5 bit. Rare errors and boundary errors both pass.
- Changed: Nothing.
- Because: The target set before launch was met.

## The result

**≥ 0.5 bit** · Median precision gain

Target: at least 0.5 bit

Verdict: Target met

- Median precision: Target met
- Rare errors: Pass
- Boundary errors: Pass

## Run history

- Run 1: 15 hours
- Run 2: 2 hours
- Run 3: 2 to 3 hours

One launch, three runs, 19 to 20 hours of compute. No new prompts, no manual restarts.

## What the agent received

- The result: Median precision gain: ≥ 0.5 bit. Target met.
- The checks: Median precision: Target met. Rare errors: Pass. Boundary errors: Pass.
- The run history: Three runs, 19 to 20 hours of compute.
- The full report: https://rabbitholelabs.dev/reports/encrypted-math
