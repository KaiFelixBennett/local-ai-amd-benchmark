# Spec Delta — round-results

## MODIFIED Requirements

### Requirement: Results screen with full breakdown

The results screen SHALL show total score, hits, misses, shots fired,
accuracy, perfect hits, best combo, most valuable hit, average reaction time,
hit target types, event bonuses (zero until events exist), the personal record
and the rank, with an animated count-up of the score. The screen SHALL
provide navigation exits: restart the round with the same mode and map, go
to the main menu, and open the highscore view.

#### Scenario: Breakdown lists all fields

- **WHEN** the results screen opens
- **THEN** every listed field is visible with its value

#### Scenario: New record is flagged

- **WHEN** the round score beats the previous personal best
- **THEN** the results screen shows the new-record indication

#### Scenario: Exit to main menu

- **WHEN** the player activates the menu exit on the results screen
- **THEN** the main menu is shown

#### Scenario: Exit to highscores

- **WHEN** the player activates the highscore exit on the results screen
- **THEN** the highscore view is shown