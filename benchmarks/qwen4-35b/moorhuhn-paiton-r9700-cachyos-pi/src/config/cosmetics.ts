/**
 * Cosmetics: crosshairs, weapon skins (visual only, no pay-to-win), HUD
 * styles. All unlocked through play — in-game feathers or level milestones.
 */

export interface CrosshairDef {
  id: string;
  nameKey: string;
  /** Unlock: level or feather price (0 = default). */
  unlockLevel?: number;
  price?: number;
  /** Drawing params for the procedural crosshair. */
  style: "classic" | "duo" | "ring" | "skull" | "feather" | "neon";
  color: number;
}

export const CROSSHAIRS: CrosshairDef[] = [
  { id: "amber", nameKey: "ch.amber", style: "classic", color: 0xffc94a },
  { id: "frost", nameKey: "ch.frost", style: "ring", color: 0x9fd8ff, unlockLevel: 2 },
  { id: "venom", nameKey: "ch.venom", style: "duo", color: 0x8cff6a, unlockLevel: 4 },
  { id: "ember", nameKey: "ch.ember", style: "skull", color: 0xff7a4a, price: 120 },
  { id: "quill", nameKey: "ch.quill", style: "feather", color: 0xf2e6c8, price: 200 },
  { id: "spectre", nameKey: "ch.spectre", style: "neon", color: 0xc89dff, price: 350 },
];

export interface SkinDef {
  id: string;
  nameKey: string;
  unlockLevel?: number;
  price?: number;
  /** Gun body / accent colors. */
  body: number;
  accent: number;
}

export const SKINS: SkinDef[] = [
  { id: "walnut", nameKey: "skin.walnut", body: 0x6d4a2f, accent: 0xd9a45f },
  { id: "steel", nameKey: "skin.steel", body: 0x8b95a1, accent: 0xd6dee8, unlockLevel: 3 },
  { id: "moss", nameKey: "skin.moss", body: 0x4f6b3a, accent: 0xa8c66c, unlockLevel: 5 },
  { id: "goldleaf", nameKey: "skin.goldleaf", body: 0xc9973b, accent: 0xffe08a, price: 250 },
];

export interface HudStyleDef {
  id: string;
  nameKey: string;
  unlockLevel?: number;
  price?: number;
}

export const HUD_STYLES: HudStyleDef[] = [
  { id: "classic", nameKey: "hud.classic" },
  { id: "compact", nameKey: "hud.compact", unlockLevel: 2 },
  { id: "retro", nameKey: "hud.retro", price: 150 },
];

export const COSMETIC_TEXT: Record<string, { de: string; en: string }> = {
  "ch.amber": { de: "Bernstein", en: "Amber" },
  "ch.frost": { de: "Frost", en: "Frost" },
  "ch.venom": { de: "Gift", en: "Venom" },
  "ch.ember": { de: "Glut", en: "Ember" },
  "ch.quill": { de: "Federkiel", en: "Quill" },
  "ch.spectre": { de: "Spectre", en: "Spectre" },
  "skin.walnut": { de: "Nussbaum", en: "Walnut" },
  "skin.steel": { de: "Stahl", en: "Steel" },
  "skin.moss": { de: "Moos", en: "Moss" },
  "skin.goldleaf": { de: "Goldblatt", en: "Goldleaf" },
  "hud.classic": { de: "Klassisch", en: "Classic" },
  "hud.compact": { de: "Kompakt", en: "Compact" },
  "hud.retro": { de: "Retro", en: "Retro" },
  "ch.hits10": { de: "10 Treffer in einer Runde", en: "10 hits in one round" },
  "ch.perfect3": { de: "3 Perfect Hits in einer Runde", en: "3 perfect hits in one round" },
  "ch.chain1": { de: "Eine Kettenreaktion auslösen", en: "Trigger one chain reaction" },
  "ch.gold": { de: "Einen Goldschnabel treffen", en: "Hit a Goldbeak" },
};