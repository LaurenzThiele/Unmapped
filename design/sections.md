# Sections

## Home `#/`

The accent budget for this page is the ink Play button, plus the seven clue colours in the key (the page's one moment of colour).

| Section | Job | Content | Form | What makes it Unmapped |
|---|---|---|---|---|
| Top bar | Wayfinding, dialogs | Wordmark, day number, help/stats/map/settings icons | Thin bar, hairline below | Wordmark in Bricolage; the "Un" is muted, since the place is not yet mapped |
| Hero | Say what the game is in three beats | "Five places. Seven clues. No map." and the existing tagline sentence | Big display type, left aligned, no card | The three numbers are the actual rules |
| Today | Get into today's game | Day number, date, Play/Continue/See result, countdown, round multipliers | Plain block. If today is played: your 5×7 grid of clues opened per round, coloured by clue, plus your score | The grid is the player's real record, not decoration |
| Seven clues key | Teach the clue order before play | The seven clue names in their order and colours | The legend strip itself, labelled | Same component as the play screen, so the player learns it here |
| More | Secondary routes | Practice, Archive, Your discovered world | Three secondary buttons in one row (stacked under 360 px) | |
| Credits | Trust, portfolio | The data credits line and source link | Fine print | Real dataset names |

## Play `#/play`

| Section | Job | Form |
|---|---|---|
| Round bar | Where am I, what is this round worth | Round pips (ink), "Round 2 of 5", ×1, "max 95 pts" tabular |
| Seg control (phone) | Switch clue/map | Two-button segmented control, "Clues" / "Map" |
| Clue card | Read the current clue | White card. Title with the clue's colour chip and "clue 2 of 7". Clue tile on clue paper. Hint, legend or ramp |
| Legend strip | Progress through the seven clues; jump back to earlier ones | `.clue-tabs` as seven coloured cells. Revealed cells are buttons; locked cells show their cost |
| Actions | Reveal the next clue (cost stated), or go to the map | Secondary "Reveal terrain −8 pts", primary "Guess on the map" (phone) |
| Map | Place the guess | Globe on a hairline card. Hint pill, confirm button (ink, floating shadow), clue thumbnail on phone |

## Round result (inside the play screen)

| Section | Job | Form |
|---|---|---|
| Score | How did I do | Score tile in the score colour; "2,000 km south-west"; "53 of 81, ×1 = 53"; "4 clues, par 3: 1 over" |
| Your clues | What it cost | Mini legend strip of the clues opened (new, real data from the round record) |
| Place | Teach | Place name in display type; region and country; level as a muted line; six facts as a 2- or 3-column definition grid with muted sentence-case labels; "why"; links |
| Next | Move on | Primary "Next round" / "See your score" |

## Day summary

| Section | Job | Form |
|---|---|---|
| Total | The one big number | Title ("Puzzle #2"), total in display type, "out of 1,000" |
| Rounds | Recap | Five rows. Score square (score colour, not emoji), name, country, distance, mini clue strip, points and multiplier |
| Share | Share spoiler-free | Preview of the unchanged share text, primary Share button |
| Next | Return tomorrow | Countdown; stats, map, practice and archive as secondary buttons |

## Archive, Discovered, dialogs

Product UI: tokens only, no decoration. Archive items are flat tiles; a played day shows a small score-colour bar. Dialogs use the new card, table and segmented styles. Stats bars use ink.
