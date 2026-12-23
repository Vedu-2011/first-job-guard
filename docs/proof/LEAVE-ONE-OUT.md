# Does the score lean on one release or one state?

Made by `node scripts/proof/leave-one-out.mjs` from the saved fair test (`docs/proof/v2/runs/20261220T053354Z-v2/rows.json`). Nothing was run again. Do not edit by hand.

I took out the press release with the most labelled violations (whd20230208, 9 of 131), then the state with the most (FL, 20 of 131).

## Violations found

| System | All cases | Without whd20230208 | Without FL |
|---|---|---|---|
| Plain AI model | 129 of 131 = 98.5% | 120 of 122 = 98.4% | 109 of 111 = 98.2% |
| App: rule checker | 72 of 131 = 55.0% | 65 of 122 = 53.3% | 61 of 111 = 55.0% |
| App: hybrid | 58 of 131 = 44.3% | 54 of 122 = 44.3% | 51 of 111 = 45.9% |

## Flags that matched a label

| System | All cases | Without whd20230208 | Without FL |
|---|---|---|---|
| Plain AI model | 129 of 157 = 82.2% | 120 of 148 = 81.1% | 109 of 135 = 80.7% |
| App: rule checker | 72 of 74 = 97.3% | 65 of 67 = 97.0% | 61 of 63 = 96.8% |
| App: hybrid | 58 of 72 = 80.6% | 54 of 66 = 81.8% | 51 of 63 = 81.0% |

## Taking out each one in turn

Lowest and highest share of violations found when any one of the 47 sources (45 federal releases and 2 Minnesota cases), or any one of the 27 states, is taken out.

| System | One source out | One state out |
|---|---|---|
| Plain AI model | 98.4% to 99.2% | 98.2% to 99.2% |
| App: rule checker | 53.2% to 56.7% | 53.2% to 56.9% |
| App: hybrid | 41.9% to 46.8% | 41.9% to 46.8% |

This shows that no single release or state makes the result. It does not fix the other limits: an AI made the labels, and every case is a violation.
