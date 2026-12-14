# Bot playtest (Phase 8)

Simulated players (see docs/GAME_DESIGN.md §6) over the real schedule; each district
uses its tier, size and distinctiveness. Mean over 6 seeds per day.

## Day totals

|       |   beginner |   expert |   naive |
|:------|-----------:|---------:|--------:|
| count |        365 |      365 |     365 |
| mean  |        394 |      695 |     478 |
| std   |         42 |       43 |      45 |
| min   |        290 |      571 |     357 |
| 25%   |        363 |      667 |     450 |
| 50%   |        394 |      697 |     483 |
| 75%   |        422 |      724 |     507 |
| max   |        509 |      815 |     624 |

## Mean base score per round (0-100)

|   round |   beginner |   expert |   naive |
|--------:|-----------:|---------:|--------:|
|       1 |       59.7 |     85.6 |    68   |
|       2 |       47.7 |     78.4 |    56.7 |
|       3 |       41.3 |     72.3 |    49.8 |
|       4 |       36.6 |     67.4 |    45.1 |
|       5 |       31.4 |     61.3 |    39.5 |

## Outlier days (naive mean more than 3 IQR from the median): 0

none

![playtest](playtest_days.png)
