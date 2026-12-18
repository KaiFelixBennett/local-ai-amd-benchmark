export type PauseState = 'running' | 'paused';

/** Small state machine for pause transitions; returns whether a change happened. */
export class PauseStateMachine {
  private state: PauseState = 'running';

  get current(): PauseState {
    return this.state;
  }

  get isPaused(): boolean {
    return this.state === 'paused';
  }

  pause(): boolean {
    if (this.state === 'running') {
      this.state = 'paused';
      return true;
    }
    return false;
  }

  resume(): boolean {
    if (this.state === 'paused') {
      this.state = 'running';
      return true;
    }
    return false;
  }

  toggle(): PauseState {
    this.state = this.state === 'running' ? 'paused' : 'running';
    return this.state;
  }
}