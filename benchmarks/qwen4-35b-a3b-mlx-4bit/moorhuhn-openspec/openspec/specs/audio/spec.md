# audio Specification

## Purpose

TBD - created by archiving change add-audio. Update Purpose after archive.

## Requirements

### Requirement: Procedural sound catalog

The system SHALL define every game sound as a data-driven catalog entry with a
unique id, a family (shot, reload, hit, perfect, combo, rare, boss, chain,
event, ambient, menu, results), synthesis parameters and a pitch spread. The
catalog SHALL contain an entry for every `sfxId` declared by a target
definition and for the weapon, reload, empty, perfect, combo-milestone,
mini-boss, chain, event-announcement, ambience, menu and results sounds used
by the game layer.

#### Scenario: Target hit sounds are covered

- WHEN the catalog is checked against the target definitions
- THEN every target's `sfxId` resolves to a catalog entry

#### Scenario: Sound ids are unique and well-formed

- WHEN the catalog entries are inspected
- THEN each id is unique and each entry has a known family and positive
  duration

### Requirement: Autoplay-safe audio startup

The audio engine SHALL create its `AudioContext` lazily and resume it after
the first user interaction. Until the context is running, sound requests SHALL
be silently ignored. No audio failure SHALL break gameplay.

#### Scenario: No sound before interaction

- WHEN the game boots without any user interaction
- THEN no audio nodes are started and the game runs normally

#### Scenario: Sound after first interaction

- WHEN the user clicks or presses a key for the first time
- THEN the context resumes and subsequent sound requests play

### Requirement: Volume mixing with live settings

The engine SHALL mix four channels — master, music, sound effects and
ambience — as `master × channel`, clamped to 0..1, and SHALL update the gain
nodes live when the settings change.

#### Scenario: Muting the master channel silences everything

- WHEN the master volume is set to 0
- THEN the effective gain of every channel is 0

#### Scenario: Volume slider takes effect immediately

- WHEN the sfx volume changes while a round is running
- THEN the sfx gain node reflects the new value without a restart

### Requirement: Deterministic pitch variation

Sound playback SHALL vary pitch within the catalog's spread using the seeded
RNG, so the same event stream produces the same variation sequence.

#### Scenario: Pitch stays inside the spread

- WHEN a sound is played with spread 0.06
- THEN its pitch multiplier is within ±0.06 of 1

### Requirement: Dynamic music intensity

A pure model SHALL map round phase, combo count, boss activity and event
activity to a music intensity in 0..1. The music layer SHALL add arpeggio and
percussion layers as intensity rises and SHALL react to phase changes.

#### Scenario: Finale is hotter than intro

- WHEN intensity is computed for the finale phase and for the intro phase
  with equal other inputs
- THEN the finale intensity is higher

#### Scenario: Combo raises intensity monotonically

- WHEN the combo count increases with all other inputs fixed
- THEN the intensity does not decrease and stays within 0..1

### Requirement: Per-map ambience

Each map SHALL have its own procedural ambience bed derived from its weather
spec (fog/moor wind for Nebelmoor, storm wind with rain for Sturmklippen,
night air with crickets for Mondbruch), gated by the ambience volume.

#### Scenario: Ambience follows the active map

- WHEN a round starts on Sturmklippen
- THEN the storm ambience bed plays and the Nebelmoor bed does not

### Requirement: In-game sound wiring

The play scene SHALL dispatch catalog sounds for: shots (with variants),
empty magazine, reload start/end, target hits (per-target id), perfect hits,
combo milestones, rare-target hits, mini-boss announce/phase/defeat/escape,
environment chain completion, event announcements and the results rank sting.

#### Scenario: Firing plays a shot variant

- WHEN the player fires the weapon
- THEN a shot sound plays and the shot counter increments

#### Scenario: Perfect hit plays the perfect sound

- WHEN a hit lands in the perfect region
- THEN the hit sound and the perfect chime both play
