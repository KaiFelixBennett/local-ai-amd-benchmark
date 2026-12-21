/**
 * Art specification for interactive environment objects and animated decor.
 *
 * Texture sheet layout generated from a painter: rows = states, columns = frames.
 * The painter receives a canvas context translated to the top-left of one cell and
 * must draw inside (0,0)-(frameW,frameH). originX/originY (0..1) is the anchor that
 * is placed at the object's world position (e.g. 0.5,1 = bottom centre on the ground).
 *
 * "Anchors" are local offsets in pixels from the origin point to notable parts
 * (e.g. where a rope is tied). Painters must draw those parts at these positions.
 */

export interface EnvArtSpec {
  frameW: number;
  frameH: number;
  originX: number;
  originY: number;
  /** Rows: gameplay states (0 = initial). */
  states: number;
  /** Columns: animation frames or map variants (see notes). */
  frames: number;
  anchors?: Record<string, { x: number; y: number }>;
  notes: string;
}

export const ENV_ART = {
  windmill: {
    frameW: 260,
    frameH: 400,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 1,
    anchors: { hub: { x: 0, y: -330 } },
    notes:
      'Rickety wooden moor windmill tower (no blades), little door, patched roof. Hub cap at anchor hub.',
  },
  windmillBlades: {
    frameW: 320,
    frameH: 320,
    originX: 0.5,
    originY: 0.5,
    states: 1,
    frames: 1,
    notes: 'Four cloth-covered lattice blades around a central hub, rotated in code.',
  },
  lantern: {
    frameW: 70,
    frameH: 160,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 3,
    anchors: { flame: { x: 0, y: -118 } },
    notes:
      'Old iron lantern on a short wooden post. state0 = dark/unlit glass, state1 = lit warm glass. frame = map variant (0 nebelmoor wood, 1 sturmklippen ship lantern, 2 mondbruch green-ish witchy).',
  },
  can: {
    frameW: 40,
    frameH: 56,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 3,
    notes: 'Dented tin can with torn cartoon label. frame = colour variant (red, green, blue labels).',
  },
  fence: {
    frameW: 380,
    frameH: 130,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 1,
    anchors: { railLeft: { x: -150, y: -96 }, railRight: { x: 150, y: -96 } },
    notes: 'Crooked wooden fence, top rail at y=-96 (cans stand on it). state1 = smashed, broken planks.',
  },
  sign: {
    frameW: 160,
    frameH: 200,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 1,
    notes:
      'Rotten wooden sign on a post with a painted cartoon bird crossed out and "!!" – no readable words. state1 = cracked, a plank hanging loose.',
  },
  rope: {
    frameW: 24,
    frameH: 140,
    originX: 0.5,
    originY: 0,
    states: 2,
    frames: 1,
    notes:
      'Frayed hemp rope hanging down from its top. state0 intact (full length), state1 snapped stub (top 40px only, frayed end).',
  },
  bucket: {
    frameW: 76,
    frameH: 76,
    originX: 0.5,
    originY: 0.15,
    states: 2,
    frames: 1,
    notes:
      'Old wooden/metal bucket hanging by its handle (handle top at origin). state1 = dented, water dripping.',
  },
  bellPost: {
    frameW: 170,
    frameH: 270,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 1,
    anchors: { hook: { x: 0, y: -205 } },
    notes:
      'Two wooden posts with a crossbar and a tiny shingle roof; bell hangs from hook (bell drawn separately).',
  },
  bellBody: {
    frameW: 84,
    frameH: 92,
    originX: 0.5,
    originY: 0.08,
    states: 1,
    frames: 1,
    notes: 'Brass bell, slightly green patina, clapper visible, hanging from its top (origin).',
  },
  scarecrow: {
    frameW: 190,
    frameH: 290,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 1,
    anchors: { hat: { x: 0, y: -250 } },
    notes:
      'Goofy scarecrow on a pole, patched coat, straw sticking out, button eyes, crooked grin. state0 WITHOUT hat drawn (hat separate), state1 = coat torn open (straw bursting).',
  },
  scarecrowHat: {
    frameW: 110,
    frameH: 70,
    originX: 0.5,
    originY: 0.8,
    states: 1,
    frames: 1,
    notes: 'Floppy battered straw hat with a feather.',
  },
  pumpkin: {
    frameW: 110,
    frameH: 96,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 2,
    notes:
      'frame0 plain fat orange pumpkin, frame1 carved glowing jack-o-lantern (friendly face). state1 = smashed pulp halves (no gore, just orange mush).',
  },
  mushroom: {
    frameW: 96,
    frameH: 110,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 2,
    notes:
      'frame0 red-capped white-spotted moor mushroom cluster, frame1 bioluminescent blue/teal glowing mushroom cluster. state1 = deflated/squashed.',
  },
  deadTree: {
    frameW: 460,
    frameH: 580,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 2,
    anchors: { branchTip: { x: 180, y: -470 }, hollow: { x: -30, y: -260 } },
    notes:
      'Gnarled dead tree with one long branch reaching right (tip at branchTip) and a dark hollow (radius ~36) at anchor hollow. frame = variant (0 moor brown, 1 night bluish silhouette).',
  },
  reeds: {
    frameW: 210,
    frameH: 240,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 1,
    notes: 'Dense bundle of cattail reeds with brown cattail heads. state1 = flattened/trampled.',
  },
  cart: {
    frameW: 310,
    frameH: 200,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 1,
    anchors: { wheelL: { x: -88, y: -46 }, wheelR: { x: 88, y: -46 } },
    notes:
      'Abandoned wooden hay cart WITHOUT wheels (wheels separate), a wedge stone under it. state1 = wrecked, planks splayed.',
  },
  cartWheel: {
    frameW: 96,
    frameH: 96,
    originX: 0.5,
    originY: 0.5,
    states: 1,
    frames: 1,
    notes: 'Wooden spoked wheel with iron rim.',
  },
  bottle: {
    frameW: 36,
    frameH: 72,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 3,
    notes:
      'frame0 green glass bottle with cork, frame1 message-in-a-bottle (rolled paper inside), frame2 glowing violet potion flask.',
  },
  lighthouse: {
    frameW: 300,
    frameH: 640,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 1,
    anchors: { lamp: { x: 0, y: -535 } },
    notes:
      'Stout striped red/white lighthouse, slightly crooked cartoon style, gallery railing, lamp room at anchor lamp. state0 lamp dark, state1 lamp glowing yellow.',
  },
  weathervane: {
    frameW: 140,
    frameH: 270,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 1,
    anchors: { pivot: { x: 0, y: -232 } },
    notes: 'Iron pole on a small stone base with N/E/S/W arms (letters optional as glyphs). Arrow separate.',
  },
  vaneArrow: {
    frameW: 170,
    frameH: 84,
    originX: 0.5,
    originY: 0.5,
    states: 1,
    frames: 1,
    notes: 'Weathervane arrow with a rooster-like bird silhouette on top, pointing right.',
  },
  buoyBell: {
    frameW: 120,
    frameH: 180,
    originX: 0.5,
    originY: 0.86,
    states: 1,
    frames: 1,
    notes: 'Red/white bell buoy with cage and bell on top; bottom 14% is under the waterline.',
  },
  crane: {
    frameW: 320,
    frameH: 460,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 1,
    anchors: { armTip: { x: 125, y: -405 } },
    notes: 'Wooden harbour crane/gallows on the pier, arm reaching right to armTip with a pulley.',
  },
  trap: {
    frameW: 96,
    frameH: 84,
    originX: 0.5,
    originY: 0.1,
    states: 2,
    frames: 1,
    notes: 'Wooden lobster trap hanging from top. state1 = open lid, empty.',
  },
  crate: {
    frameW: 116,
    frameH: 104,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 1,
    notes: 'Weathered fish crate with stencil fish icon. state1 = broken planks.',
  },
  flagPole: {
    frameW: 56,
    frameH: 340,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 1,
    anchors: { flag: { x: 4, y: -318 } },
    notes: 'Thin wooden mast with a rope and a round top knob.',
  },
  flag: {
    frameW: 140,
    frameH: 86,
    originX: 0,
    originY: 0.5,
    states: 1,
    frames: 4,
    notes: 'Tattered pennant flag (teal with a white feather emblem) attached at left edge, 4 waving frames.',
  },
  crab: {
    frameW: 96,
    frameH: 64,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 2,
    notes:
      'Cartoon red crab with eye stalks. state0 idle, state1 angry with raised claws. frames = claw animation.',
  },
  wisp: {
    frameW: 64,
    frameH: 64,
    originX: 0.5,
    originY: 0.5,
    states: 1,
    frames: 4,
    notes:
      'Small ghost light: teal-white flame orb with tiny cute eyes, 4 flicker frames. Transparent soft edges.',
  },
  runestone: {
    frameW: 130,
    frameH: 210,
    originX: 0.5,
    originY: 1,
    states: 2,
    frames: 4,
    notes:
      'Mossy standing stone with a carved rune. frame = rune variant (4 different invented rune glyphs). state0 dormant grey rune, state1 rune glowing cyan.',
  },
  chapelArch: {
    frameW: 440,
    frameH: 480,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 1,
    anchors: { hook: { x: 0, y: -340 } },
    notes:
      'Ruined overgrown stone arch of an old chapel bell gable, ivy, a beam with hook where a bell hangs (bell separate).',
  },
  frog: {
    frameW: 76,
    frameH: 64,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 3,
    notes:
      'Round green cartoon frog. frame0 sitting, frame1 croaking with inflated throat sac, frame2 jumping stretched.',
  },
  fish: {
    frameW: 80,
    frameH: 44,
    originX: 0.5,
    originY: 0.5,
    states: 1,
    frames: 2,
    notes: 'Silly silver-blue fish facing right, frame1 tail flicked.',
  },
  // ---------- animated decor ----------
  cloud: {
    frameW: 520,
    frameH: 230,
    originX: 0.5,
    originY: 0.5,
    states: 1,
    frames: 4,
    notes:
      'Soft painterly cumulus clouds, white with light-grey shading, transparent edges; frame = shape variant. Tinted in code.',
  },
  fogBank: {
    frameW: 1024,
    frameH: 260,
    originX: 0.5,
    originY: 0.5,
    states: 1,
    frames: 2,
    notes:
      'Very soft wide white fog band, alpha max ~0.8 in the middle, fully transparent edges all around. Tinted in code.',
  },
  reedTuft: {
    frameW: 130,
    frameH: 300,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 3,
    notes:
      'Foreground reed/cattail tuft (dark, silhouette-ish with rim light). frames = shape variants. Swayed in code.',
  },
  grassTuft: {
    frameW: 180,
    frameH: 150,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 3,
    notes: 'Foreground coastal dune-grass tuft. frames = shape variants. Swayed in code.',
  },
  glowPlant: {
    frameW: 120,
    frameH: 190,
    originX: 0.5,
    originY: 1,
    states: 1,
    frames: 3,
    notes: 'Night plant with glowing teal bulbs/fronds. frames = shape variants. Swayed in code.',
  },
  waveStrip: {
    frameW: 512,
    frameH: 120,
    originX: 0,
    originY: 0,
    states: 1,
    frames: 1,
    notes:
      'Horizontally TILEABLE (left edge matches right edge) band of stylised sea waves with foam crests, transparent above the crests.',
  },
  waterShimmer: {
    frameW: 512,
    frameH: 60,
    originX: 0,
    originY: 0,
    states: 1,
    frames: 1,
    notes:
      'Horizontally TILEABLE thin white/cream light glints on water, mostly transparent, drawn additive in code.',
  },
} satisfies Record<string, EnvArtSpec>;

export type EnvArtKind = keyof typeof ENV_ART;

export const ENV_ART_KINDS = Object.keys(ENV_ART) as EnvArtKind[];
