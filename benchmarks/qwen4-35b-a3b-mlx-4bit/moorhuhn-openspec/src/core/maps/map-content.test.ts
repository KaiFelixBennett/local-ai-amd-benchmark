import { describe, expect, it } from 'vitest';
import {
  chainAvailable,
  chainsForMap,
  environmentsForMap,
  eventsForMap,
  targetsForMap,
  validateMapContent,
} from './map-content';
import { EVENT_DEFINITIONS, type EventDefinition } from '../events/event-definitions';
import { CHAIN_DEFINITIONS } from '../environment/chain-registry';
import { TARGET_DEFINITIONS, type TargetDefinition } from '../targets/definitions';
import type { MapId } from './map-definitions';

describe('targetsForMap', () => {
  it('includes global targets on every map', () => {
    for (const mapId of ['nebelmoor', 'sturmklippen', 'mondbruch'] as const) {
      const ids = targetsForMap(mapId);
      expect(ids).toContain('moorflatterer');
      expect(ids).toContain('goldschnabel');
    }
  });

  it('shows each exclusive target only on its own map', () => {
    expect(targetsForMap('nebelmoor')).toContain('schilfschleicher');
    expect(targetsForMap('nebelmoor')).not.toContain('klippentaucher');
    expect(targetsForMap('nebelmoor')).not.toContain('irlewicht');

    expect(targetsForMap('sturmklippen')).toContain('klippentaucher');
    expect(targetsForMap('sturmklippen')).not.toContain('schilfschleicher');

    const mondbruch = targetsForMap('mondbruch');
    expect(mondbruch).toContain('irlewicht');
    expect(mondbruch).not.toContain('schilfschleicher');
    expect(mondbruch).not.toContain('klippentaucher');
  });
});

describe('environmentsForMap', () => {
  it('shows each exclusive object only on its own map', () => {
    const nebelmoor = environmentsForMap('nebelmoor');
    expect(nebelmoor).toContain('holzkasten');
    expect(nebelmoor).toContain('lantern');
    expect(nebelmoor).not.toContain('leuchtturm');
    expect(nebelmoor).not.toContain('lichtpflanze');

    expect(environmentsForMap('sturmklippen')).toContain('leuchtturm');
    expect(environmentsForMap('sturmklippen')).not.toContain('holzkasten');

    const mondbruch = environmentsForMap('mondbruch');
    expect(mondbruch).toContain('lichtpflanze');
    expect(mondbruch).not.toContain('holzkasten');
    expect(mondbruch).not.toContain('leuchtturm');
  });
});

describe('eventsForMap', () => {
  it('shows global events everywhere and exclusive events only on their map', () => {
    for (const mapId of ['nebelmoor', 'sturmklippen', 'mondbruch'] as const) {
      const ids = eventsForMap(mapId).map((def) => def.id);
      expect(ids).toContain('fog');
    }
    expect(eventsForMap('nebelmoor').map((d) => d.id)).toContain('nebelueberfall');
    expect(eventsForMap('nebelmoor').map((d) => d.id)).not.toContain('sturmfront');
    expect(eventsForMap('sturmklippen').map((d) => d.id)).toContain('sturmfront');
    expect(eventsForMap('mondbruch').map((d) => d.id)).toContain('geisterstunde');
    expect(eventsForMap('mondbruch').map((d) => d.id)).not.toContain('nebelueberfall');
  });
});

describe('chainsForMap / chainAvailable', () => {
  it('scopes secret chains to their map', () => {
    expect(chainsForMap('nebelmoor').map((c) => c.id)).toContain('crate-spore-cache');
    expect(chainsForMap('nebelmoor').map((c) => c.id)).not.toContain('lighthouse-gale-startle');
    expect(chainsForMap('sturmklippen').map((c) => c.id)).toContain('lighthouse-gale-startle');
    expect(chainsForMap('mondbruch').map((c) => c.id)).toContain('glowplant-wisp-ritual');
  });

  it('global chains stay available on every map', () => {
    for (const mapId of ['nebelmoor', 'sturmklippen', 'mondbruch'] as const) {
      expect(chainsForMap(mapId).map((c) => c.id)).toContain('bucket-bell-swarm');
    }
  });

  it('chainAvailable matches the scope', () => {
    const gale = CHAIN_DEFINITIONS['lighthouse-gale-startle'];
    const bellSwarm = CHAIN_DEFINITIONS['bucket-bell-swarm'];
    expect(gale).toBeDefined();
    expect(bellSwarm).toBeDefined();
    if (!gale || !bellSwarm) throw new Error('missing chain definition');
    expect(chainAvailable(gale, 'sturmklippen')).toBe(true);
    expect(chainAvailable(gale, 'nebelmoor')).toBe(false);
    expect(chainAvailable(bellSwarm, 'mondbruch')).toBe(true);
  });
});

describe('validateMapContent', () => {
  it('validates the shipped registries clean', () => {
    expect(validateMapContent()).toEqual([]);
  });

  it('reports a missing exclusive event per map', () => {
    const problems = validateMapContent({
      events: EVENT_DEFINITIONS.filter((def) => def.id !== 'geisterstunde'),
    });
    expect(problems).toContain('mondbruch: no exclusive event');
  });

  it('reports a chain trigger that is not available on the scoped map', () => {
    const problems = validateMapContent({
      chains: [
        ...Object.values(CHAIN_DEFINITIONS),
        {
          id: 'bogus-moon-crate',
          trigger: 'holzkasten',
          maps: ['mondbruch' as MapId],
          steps: [{ delayMs: 100, activate: 'holzkasten' }],
        },
      ],
    });
    expect(
      problems.some(
        (p) => p.includes('bogus-moon-crate') && p.includes('not available on mondbruch'),
      ),
    ).toBe(true);
  });

  it('reports an event spawn target that is not available on the scoped map', () => {
    const problems = validateMapContent({
      events: [
        ...EVENT_DEFINITIONS,
        {
          id: 'bogus-wisp-fog',
          labelKey: 'event.fog',
          minDurationMs: 1000,
          maxDurationMs: 2000,
          announceLeadMs: 2500,
          weight: 1,
          effects: [{ kind: 'spawn', targetId: 'irlewicht', count: 1 }],
          maps: ['nebelmoor' as MapId],
        } as unknown as EventDefinition,
      ],
    });
    expect(
      problems.some(
        (p) =>
          p.includes('bogus-wisp-fog') &&
          p.includes('irlewicht') &&
          p.includes('not available on nebelmoor'),
      ),
    ).toBe(true);
  });

  it('reports unknown map ids in a scope', () => {
    const problems = validateMapContent({
      targets: [
        ...Object.values(TARGET_DEFINITIONS),
        {
          ...TARGET_DEFINITIONS.moorflatterer,
          id: 'bogus-target',
          maps: ['atlantis'] as unknown as readonly MapId[],
        } as unknown as TargetDefinition,
      ],
    });
    expect(problems.some((p) => p.includes('unknown map id atlantis'))).toBe(true);
  });
});