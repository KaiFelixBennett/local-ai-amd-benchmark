import { describe, it, expect } from 'vitest';
import { migrateSave, defaultSave } from './save';

describe('save migration', () => {
  it('migrates v1 saves to v2', () => {
    const migrated = migrateSave({ version: 1, totalGames: 3 });
    expect(migrated?.version).toBe(2);
    expect(migrated?.totalGames).toBe(3);
    expect(migrated?.totalPerfectHits).toBe(0);
  });
  it('rejects non-objects', () => {
    expect(migrateSave(null)).toBeNull();
    expect(migrateSave(42)).toBeNull();
  });
  it('default save has correct version', () => {
    expect(defaultSave().version).toBe(2);
  });
});