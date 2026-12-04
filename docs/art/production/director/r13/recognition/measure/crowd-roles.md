# Roles in a crowd, at the game's zoom

From `node tools/audit/rolecheck.mjs --crowd baseline/crowd.json,baseline-s2/crowd.json`: two recog-crops sets (seeds 1 and 2) of current main.


crowd: screen read between units of the two roles on one side in the fight; floor: between two units of one role; blurs: crowd within 0.05 of the floor. Sprite: rolecheck's read (bar 0.45).

### crown

| pair | sprite read | vale day crowd | − floor | vale night crowd | − floor | winter night crowd | − floor |
|---|---|---|---|---|---|---|---|
| (floor) | | 0.51 |  | 0.51 |  | 0.45 |  |
| worker ~ melee | 0.64 | 0.67 | +0.16 | 0.62 | +0.10 | 0.62 | +0.17 |
| worker ~ ranged | 0.64 | 0.67 | +0.17 | 0.65 | +0.13 | 0.62 | +0.17 |
| worker ~ caster | 0.73 | 0.65 | +0.14 | 0.60 | +0.09 | 0.63 | +0.18 |
| worker ~ cavalry | 0.81 | 0.63 | +0.12 | 0.62 | +0.11 | 0.64 | +0.19 |
| worker ~ siege | 0.85 | 0.63 | +0.12 | 0.58 | +0.06 | 0.60 | +0.15 |
| worker ~ hero | 0.90 | 0.75 | +0.25 | 0.66 | +0.15 | 0.68 | +0.24 |
| melee ~ ranged | 0.57 | 0.62 | +0.11 | 0.63 | +0.12 | 0.57 | +0.13 |
| melee ~ caster | 0.60 | 0.57 | +0.06 | 0.57 | +0.06 | 0.60 | +0.16 |
| melee ~ cavalry | 0.76 | 0.60 | +0.10 | 0.61 | +0.10 | 0.61 | +0.16 |
| melee ~ siege | 0.84 | 0.60 | +0.10 | 0.58 | +0.07 | 0.54 | +0.10 |
| melee ~ hero | 0.91 | 0.74 | +0.23 | 0.68 | +0.16 | 0.67 | +0.22 |
| ranged ~ caster | 0.64 | 0.58 | +0.08 | 0.61 | +0.10 | 0.60 | +0.15 |
| ranged ~ cavalry | 0.70 | 0.61 | +0.10 | 0.64 | +0.12 | 0.60 | +0.16 |
| ranged ~ siege | 0.86 | 0.58 | +0.08 | 0.62 | +0.10 | 0.54 | +0.09 |
| ranged ~ hero | 0.86 | 0.75 | +0.25 | 0.70 | +0.18 | 0.67 | +0.22 |
| caster ~ cavalry | 0.70 | 0.57 | +0.06 | 0.61 | +0.10 | 0.60 | +0.16 |
| caster ~ siege | 0.82 | 0.55 | +0.04 blurs | 0.59 | +0.08 | 0.54 | +0.09 |
| caster ~ hero | 0.90 | 0.73 | +0.22 | 0.67 | +0.16 | 0.65 | +0.20 |
| cavalry ~ siege | 0.81 | 0.59 | +0.09 | 0.58 | +0.06 | 0.55 | +0.10 |
| cavalry ~ hero | 0.78 | 0.73 | +0.23 | 0.67 | +0.15 | 0.64 | +0.19 |
| siege ~ hero | 0.84 | 0.71 | +0.21 | 0.62 | +0.11 | 0.61 | +0.16 |
| **mean** | 0.77 | 0.64 | 1 blur | 0.62 | 0 blur | 0.61 | 0 blur |

### horn

| pair | sprite read | vale day crowd | − floor | vale night crowd | − floor | winter night crowd | − floor |
|---|---|---|---|---|---|---|---|
| (floor) | | 0.49 |  | 0.43 |  | 0.51 |  |
| worker ~ melee | 0.70 | 0.61 | +0.12 | 0.58 | +0.14 | 0.64 | +0.14 |
| worker ~ ranged | 0.70 | 0.60 | +0.11 | 0.55 | +0.12 | 0.62 | +0.12 |
| worker ~ caster | 0.68 | 0.59 | +0.10 | 0.56 | +0.13 | 0.61 | +0.11 |
| worker ~ cavalry | 0.80 | 0.58 | +0.09 | 0.55 | +0.12 | 0.60 | +0.09 |
| worker ~ siege | 0.82 | 0.59 | +0.11 | 0.52 | +0.08 | 0.57 | +0.07 |
| worker ~ hero | 0.73 | 0.61 | +0.12 | 0.57 | +0.13 | 0.64 | +0.13 |
| melee ~ ranged | 0.60 | 0.58 | +0.10 | 0.53 | +0.09 | 0.58 | +0.08 |
| melee ~ caster | 0.69 | 0.59 | +0.10 | 0.57 | +0.14 | 0.61 | +0.10 |
| melee ~ cavalry | 0.74 | 0.57 | +0.08 | 0.56 | +0.13 | 0.58 | +0.08 |
| melee ~ siege | 0.82 | 0.57 | +0.08 | 0.53 | +0.10 | 0.57 | +0.06 |
| melee ~ hero | 0.72 | 0.60 | +0.11 | 0.55 | +0.12 | 0.59 | +0.08 |
| ranged ~ caster | 0.72 | 0.58 | +0.09 | 0.54 | +0.10 | 0.58 | +0.07 |
| ranged ~ cavalry | 0.81 | 0.59 | +0.11 | 0.55 | +0.11 | 0.55 | +0.04 blurs |
| ranged ~ siege | 0.86 | 0.60 | +0.11 | 0.51 | +0.07 | 0.56 | +0.06 |
| ranged ~ hero | 0.74 | 0.60 | +0.11 | 0.53 | +0.10 | 0.56 | +0.05 blurs |
| caster ~ cavalry | 0.78 | 0.53 | +0.04 blurs | 0.56 | +0.13 | 0.58 | +0.08 |
| caster ~ siege | 0.81 | 0.54 | +0.05 | 0.52 | +0.08 | 0.56 | +0.06 |
| caster ~ hero | 0.61 | 0.55 | +0.06 | 0.56 | +0.12 | 0.59 | +0.08 |
| cavalry ~ siege | 0.58 | 0.47 | -0.02 blurs | 0.45 | +0.02 blurs | 0.51 | +0.01 blurs |
| cavalry ~ hero | 0.74 | 0.57 | +0.08 | 0.56 | +0.12 | 0.58 | +0.07 |
| siege ~ hero | 0.81 | 0.57 | +0.08 | 0.52 | +0.08 | 0.61 | +0.10 |
| **mean** | 0.74 | 0.58 | 2 blur | 0.54 | 1 blur | 0.59 | 3 blur |

### wild

| pair | sprite read | vale day crowd | − floor | vale night crowd | − floor |
|---|---|---|---|---|---|
| (floor) | | 0.45 |  | 0.44 |  |
| worker ~ melee | 1.00 | 0.71 | +0.26 | 0.66 | +0.22 |
| worker ~ ranged | 1.00 | 0.66 | +0.22 | 0.62 | +0.17 |
| worker ~ caster | 0.98 | 0.71 | +0.26 | 0.66 | +0.22 |
| worker ~ cavalry | 0.99 | 0.67 | +0.22 | 0.63 | +0.18 |
| worker ~ siege | 1.00 | 0.56 | +0.11 | 0.53 | +0.08 |
| worker ~ hero | 1.00 | 0.68 | +0.24 | 0.60 | +0.16 |
| melee ~ ranged | 0.70 | 0.56 | +0.11 | 0.57 | +0.12 |
| melee ~ caster | 0.68 | 0.61 | +0.16 | 0.57 | +0.12 |
| melee ~ cavalry | 0.80 | 0.62 | +0.18 | 0.63 | +0.18 |
| melee ~ siege | 0.80 | 0.57 | +0.12 | 0.51 | +0.06 |
| melee ~ hero | 0.75 | 0.60 | +0.15 | 0.57 | +0.12 |
| ranged ~ caster | 0.65 | 0.59 | +0.15 | 0.56 | +0.12 |
| ranged ~ cavalry | 0.81 | 0.60 | +0.15 | 0.61 | +0.16 |
| ranged ~ siege | 0.77 | 0.53 | +0.09 | 0.47 | +0.03 blurs |
| ranged ~ hero | 0.70 | 0.59 | +0.15 | 0.52 | +0.08 |
| caster ~ cavalry | 0.80 | 0.65 | +0.20 | 0.63 | +0.19 |
| caster ~ siege | 0.77 | 0.56 | +0.11 | 0.50 | +0.05 |
| caster ~ hero | 0.74 | 0.61 | +0.16 | 0.54 | +0.10 |
| cavalry ~ siege | 0.77 | 0.59 | +0.15 | 0.57 | +0.13 |
| cavalry ~ hero | 0.78 | 0.63 | +0.19 | 0.62 | +0.18 |
| siege ~ hero | 0.70 | 0.57 | +0.12 | 0.48 | +0.04 blurs |
| **mean** | 0.82 | 0.61 | 0 blur | 0.57 | 2 blur |

### rime

| pair | sprite read | vale day crowd | − floor | vale night crowd | − floor |
|---|---|---|---|---|---|
| (floor) | | 0.55 |  | 0.56 |  |
| worker ~ melee | 0.65 | 0.59 | +0.04 blurs | 0.63 | +0.07 |
| worker ~ ranged | 0.71 | 0.62 | +0.07 | 0.65 | +0.09 |
| worker ~ caster | 0.75 | 0.61 | +0.06 | 0.60 | +0.05 blurs |
| worker ~ cavalry | 0.72 | 0.70 | +0.15 | 0.57 | +0.01 blurs |
| worker ~ siege | 0.84 | 0.69 | +0.14 | 0.62 | +0.06 |
| worker ~ hero | 0.90 | 0.67 | +0.12 | 0.58 | +0.03 blurs |
| melee ~ ranged | 0.76 | 0.61 | +0.06 | 0.63 | +0.08 |
| melee ~ caster | 0.78 | 0.58 | +0.03 blurs | 0.60 | +0.04 blurs |
| melee ~ cavalry | 0.73 | 0.70 | +0.15 | 0.58 | +0.02 blurs |
| melee ~ siege | 0.86 | 0.67 | +0.11 | 0.68 | +0.12 |
| melee ~ hero | 0.93 | 0.65 | +0.10 | 0.62 | +0.06 |
| ranged ~ caster | 0.68 | 0.61 | +0.06 | 0.60 | +0.04 blurs |
| ranged ~ cavalry | 0.79 | 0.72 | +0.17 | 0.57 | +0.01 blurs |
| ranged ~ siege | 0.77 | 0.66 | +0.11 | 0.65 | +0.09 |
| ranged ~ hero | 0.83 | 0.65 | +0.10 | 0.60 | +0.04 blurs |
| caster ~ cavalry | 0.80 | 0.67 | +0.12 | 0.54 | -0.02 blurs |
| caster ~ siege | 0.87 | 0.67 | +0.12 | 0.63 | +0.07 |
| caster ~ hero | 0.88 | 0.65 | +0.09 | 0.61 | +0.06 |
| cavalry ~ siege | 0.75 | 0.76 | +0.21 | 0.64 | +0.08 |
| cavalry ~ hero | 0.89 | 0.72 | +0.17 | 0.59 | +0.04 blurs |
| siege ~ hero | 0.83 | 0.68 | +0.12 | 0.59 | +0.04 blurs |
| **mean** | 0.80 | 0.66 | 2 blur | 0.61 | 11 blur |

### well

| pair | sprite read | vale day crowd | − floor | vale night crowd | − floor |
|---|---|---|---|---|---|
| (floor) | | 0.56 |  | 0.55 |  |
| worker ~ melee | 0.80 | 0.67 | +0.11 | 0.62 | +0.07 |
| worker ~ ranged | 0.84 | 0.67 | +0.11 | 0.63 | +0.08 |
| worker ~ caster | 0.82 | 0.69 | +0.13 | 0.64 | +0.09 |
| worker ~ cavalry | 0.89 | 0.69 | +0.14 | 0.63 | +0.07 |
| worker ~ siege | 0.84 | 0.63 | +0.07 | 0.59 | +0.04 blurs |
| worker ~ hero | 0.88 | 0.68 | +0.12 | 0.61 | +0.06 |
| melee ~ ranged | 0.73 | 0.66 | +0.10 | 0.61 | +0.05 |
| melee ~ caster | 0.72 | 0.67 | +0.11 | 0.64 | +0.09 |
| melee ~ cavalry | 0.76 | 0.66 | +0.11 | 0.63 | +0.08 |
| melee ~ siege | 0.70 | 0.64 | +0.09 | 0.60 | +0.05 blurs |
| melee ~ hero | 0.71 | 0.67 | +0.11 | 0.61 | +0.06 |
| ranged ~ caster | 0.72 | 0.66 | +0.10 | 0.64 | +0.08 |
| ranged ~ cavalry | 0.80 | 0.66 | +0.10 | 0.62 | +0.07 |
| ranged ~ siege | 0.77 | 0.63 | +0.07 | 0.60 | +0.05 blurs |
| ranged ~ hero | 0.78 | 0.67 | +0.11 | 0.61 | +0.06 |
| caster ~ cavalry | 0.76 | 0.69 | +0.13 | 0.64 | +0.08 |
| caster ~ siege | 0.78 | 0.66 | +0.10 | 0.61 | +0.06 |
| caster ~ hero | 0.79 | 0.68 | +0.12 | 0.64 | +0.08 |
| cavalry ~ siege | 0.76 | 0.63 | +0.07 | 0.60 | +0.05 blurs |
| cavalry ~ hero | 0.79 | 0.67 | +0.11 | 0.64 | +0.08 |
| siege ~ hero | 0.69 | 0.66 | +0.10 | 0.58 | +0.03 blurs |
| **mean** | 0.78 | 0.66 | 0 blur | 0.62 | 5 blur |

### coin

| pair | sprite read | vale day crowd | − floor | vale night crowd | − floor |
|---|---|---|---|---|---|
| (floor) | | 0.51 |  | 0.45 |  |
| worker ~ melee | 0.56 | 0.58 | +0.07 | 0.53 | +0.09 |
| worker ~ ranged | 0.61 | 0.62 | +0.11 | 0.57 | +0.12 |
| worker ~ caster | 0.66 | 0.61 | +0.11 | 0.59 | +0.14 |
| worker ~ cavalry | 0.79 | 0.63 | +0.12 | 0.61 | +0.16 |
| worker ~ siege | 0.66 | 0.60 | +0.09 | 0.58 | +0.13 |
| worker ~ hero | 0.80 | 0.62 | +0.11 | 0.61 | +0.16 |
| melee ~ ranged | 0.61 | 0.59 | +0.08 | 0.54 | +0.09 |
| melee ~ caster | 0.70 | 0.60 | +0.09 | 0.59 | +0.14 |
| melee ~ cavalry | 0.77 | 0.61 | +0.10 | 0.59 | +0.14 |
| melee ~ siege | 0.71 | 0.58 | +0.07 | 0.56 | +0.11 |
| melee ~ hero | 0.82 | 0.60 | +0.09 | 0.58 | +0.13 |
| ranged ~ caster | 0.65 | 0.60 | +0.09 | 0.58 | +0.13 |
| ranged ~ cavalry | 0.68 | 0.62 | +0.11 | 0.60 | +0.15 |
| ranged ~ siege | 0.67 | 0.61 | +0.10 | 0.56 | +0.12 |
| ranged ~ hero | 0.73 | 0.62 | +0.11 | 0.59 | +0.14 |
| caster ~ cavalry | 0.75 | 0.61 | +0.10 | 0.61 | +0.16 |
| caster ~ siege | 0.77 | 0.58 | +0.07 | 0.58 | +0.14 |
| caster ~ hero | 0.80 | 0.62 | +0.11 | 0.60 | +0.15 |
| cavalry ~ siege | 0.74 | 0.60 | +0.09 | 0.58 | +0.13 |
| cavalry ~ hero | 0.70 | 0.59 | +0.09 | 0.57 | +0.12 |
| siege ~ hero | 0.74 | 0.59 | +0.08 | 0.55 | +0.10 |
| **mean** | 0.71 | 0.60 | 0 blur | 0.58 | 0 blur |
