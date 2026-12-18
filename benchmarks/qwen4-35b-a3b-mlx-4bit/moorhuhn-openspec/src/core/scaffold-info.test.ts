import { describe, expect, it } from 'vitest';
import { GAME_TITLE, LOGICAL_HEIGHT, LOGICAL_WIDTH, scaffoldInfo } from './scaffold-info';

describe('scaffold-info', () => {
  it('exposes the game title in the scaffold info string', () => {
    expect(scaffoldInfo()).toContain(GAME_TITLE);
  });

  it('defines a 16:9 logical resolution', () => {
    expect(LOGICAL_WIDTH / LOGICAL_HEIGHT).toBeCloseTo(16 / 9, 5);
  });
});