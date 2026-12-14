# Bot playtest (Phase 8)

Simulated players (see docs/GAME_DESIGN.md §6) over the real schedule; each district
uses its tier, size and distinctiveness. Mean over 6 seeds per day.

## Day totals

|       |   beginner |   expert |   naive |
|:------|-----------:|---------:|--------:|
| count |        365 |      365 |     365 |
| mean  |        399 |      700 |     483 |
| std   |         43 |       44 |      44 |
| min   |        288 |      564 |     362 |
| 25%   |        370 |      671 |     450 |
| 50%   |        397 |      704 |     484 |
| 75%   |        427 |      732 |     510 |
| max   |        526 |      812 |     610 |

## Mean base score per round (0-100)

|   round |   beginner |   expert |   naive |
|--------:|-----------:|---------:|--------:|
|       1 |       59.5 |     85.4 |    67.9 |
|       2 |       48.3 |     78.6 |    57.4 |
|       3 |       42.5 |     73.4 |    50.9 |
|       4 |       37   |     67.9 |    45.5 |
|       5 |       31.8 |     61.7 |    39.7 |

## Outlier days (naive mean more than 3 IQR from the median): 0

none

![playtest](playtest_days.png)
