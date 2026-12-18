/**
 * Pure tutorial step machine: welcome → shoot → hit → reload → hit → done.
 * Each step expects exactly one action; any other action is ignored and the
 * machine never moves backwards or past `done`.
 */

export type TutorialAction = 'start' | 'shoot' | 'hit' | 'reload';

export type TutorialStep =
  | 'welcome'
  | 'shoot'
  | 'hit'
  | 'reload'
  | 'hit-2'
  | 'done';

const STEPS: readonly TutorialStep[] = [
  'welcome',
  'shoot',
  'hit',
  'reload',
  'hit-2',
  'done',
];

/** Action expected at each step; the final step expects nothing. */
const EXPECTED: readonly (TutorialAction | undefined)[] = [
  'start',
  'shoot',
  'hit',
  'reload',
  'hit',
  undefined,
];

export class TutorialMachine {
  private index = 0;

  /** Current step; `done` once the full sequence completed. */
  get step(): TutorialStep {
    return STEPS[this.index] ?? 'done';
  }

  get done(): boolean {
    return this.index >= STEPS.length - 1;
  }

  /** i18n key describing what the player must do at the current step. */
  get promptKey(): string {
    return `tutorial.${this.step}`;
  }

  /**
   * Feeds one player action. Returns whether the machine advanced; wrong
   * actions and actions after `done` never advance.
   */
  advance(action: TutorialAction): boolean {
    if (this.done) return false;
    if (EXPECTED[this.index] !== action) return false;
    this.index += 1;
    return true;
  }
}