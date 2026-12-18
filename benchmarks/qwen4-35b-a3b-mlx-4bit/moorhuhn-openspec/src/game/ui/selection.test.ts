import { beforeEach, describe, expect, it } from 'vitest';
import { clearSelection, getSelection, setSelection } from './selection';

describe('selection store', () => {
  beforeEach(() => {
    clearSelection();
  });

  it('starts unselected', () => {
    expect(getSelection()).toBeNull();
  });

  it('stores the chosen mode and map', () => {
    setSelection('blitz', 'sturmklippen');
    expect(getSelection()).toEqual({ mode: 'blitz', map: 'sturmklippen' });
  });

  it('overwrites a previous selection', () => {
    setSelection('classic', 'nebelmoor');
    setSelection('zen', 'mondbruch');
    expect(getSelection()).toEqual({ mode: 'zen', map: 'mondbruch' });
  });

  it('clears back to unselected', () => {
    setSelection('classic', 'nebelmoor');
    clearSelection();
    expect(getSelection()).toBeNull();
  });
});