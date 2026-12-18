import { describe, expect, it } from 'vitest';
import { TutorialMachine, type TutorialAction } from './tutorial';

describe('TutorialMachine', () => {
  it('starts at the welcome step', () => {
    const machine = new TutorialMachine();
    expect(machine.step).toBe('welcome');
    expect(machine.done).toBe(false);
  });

  it('never advances on wrong actions', () => {
    const machine = new TutorialMachine();
    expect(machine.advance('shoot')).toBe(false);
    expect(machine.advance('hit')).toBe(false);
    expect(machine.advance('reload')).toBe(false);
    expect(machine.step).toBe('welcome');
    expect(machine.advance('start')).toBe(true);
    expect(machine.step).toBe('shoot');
    // Wrong action at the shoot step.
    expect(machine.advance('reload')).toBe(false);
    expect(machine.advance('hit')).toBe(false);
    expect(machine.step).toBe('shoot');
  });

  it('completes the full sequence welcome → shoot → hit → reload → hit → done', () => {
    const machine = new TutorialMachine();
    const sequence: TutorialAction[] = ['start', 'shoot', 'hit', 'reload', 'hit'];
    for (const action of sequence) {
      expect(machine.advance(action)).toBe(true);
    }
    expect(machine.step).toBe('done');
    expect(machine.done).toBe(true);
  });

  it('stays done when actions keep arriving', () => {
    const machine = new TutorialMachine();
    for (const action of ['start', 'shoot', 'hit', 'reload', 'hit'] as TutorialAction[]) {
      machine.advance(action);
    }
    expect(machine.advance('hit')).toBe(false);
    expect(machine.advance('shoot')).toBe(false);
    expect(machine.step).toBe('done');
  });

  it('exposes localized prompt keys per step', () => {
    const machine = new TutorialMachine();
    expect(machine.promptKey).toBe('tutorial.welcome');
    machine.advance('start');
    expect(machine.promptKey).toBe('tutorial.shoot');
    machine.advance('shoot');
    expect(machine.promptKey).toBe('tutorial.hit');
  });
});