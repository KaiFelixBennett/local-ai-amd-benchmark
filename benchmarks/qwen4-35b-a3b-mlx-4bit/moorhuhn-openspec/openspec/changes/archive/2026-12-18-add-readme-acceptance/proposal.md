# add-readme-acceptance

## Why

Acceptance criterion 14 of `prompt.md` requires a complete README, and the
final criterion set (1–15) must be provably met before the goal is done.
The repository has no `README.md` yet, and no single artifact records the
evidence for the acceptance criteria.

## What Changes

- Add a complete `README.md` covering every section `prompt.md` lists:
  installation, development start, production build, tests, controls, game
  modes, target types, maps, architecture, asset provenance, extension
  possibilities, debug mode, and the actually remaining limitations.
- Run the final acceptance sweep against all 15 criteria of `prompt.md`
  (automated checks, a full browser round from menu to results, stability
  over consecutive rounds, console-error watch) and record the evidence in
  `docs/acceptance.md`.
- Fix any gap the sweep uncovers before archiving.

## Impact

- Affected specs: `project-scaffold` (new documentation requirement).
- Affected files: `README.md` (new), `docs/acceptance.md` (new).
- No gameplay code changes expected; fixes only if the sweep finds defects.