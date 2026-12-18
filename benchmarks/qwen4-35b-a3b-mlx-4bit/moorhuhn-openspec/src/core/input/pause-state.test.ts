import { describe, expect, it } from 'vitest';
import { PauseStateMachine } from './pause-state';

describe('PauseStateMachine', () => {
  it('starts running', () => {
    expect(new PauseStateMachine().current).toBe('running');
  });

  it('pauses once and ignores repeated pauses', () => {
    const sm = new PauseStateMachine();
    expect(sm.pause()).toBe(true);
    expect(sm.pause()).toBe(false);
    expect(sm.isPaused).toBe(true);
  });

  it('resumes from paused', () => {
    const sm = new PauseStateMachine();
    sm.pause();
    expect(sm.resume()).toBe(true);
    expect(sm.current).toBe('running');
  });

  it('toggles between states', () => {
    const sm = new PauseStateMachine();
    expect(sm.toggle()).toBe('paused');
    expect(sm.toggle()).toBe('running');
  });
});