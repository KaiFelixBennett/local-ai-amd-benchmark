/**
 * Game instance + round launcher. Kept in its own module so the UI overlay
 * and the Phaser scenes can communicate without circular imports.
 */

import Phaser from "phaser";
import { BootScene } from "./scenes/BootScene";
import { MenuScene } from "./scenes/MenuScene";
import { GameScene } from "./scenes/GameScene";
import type { ModeId } from "../config/modes";
import type { MapId } from "../config/maps";
import { audio } from "../core/audio";
import { bus } from "../core/bus";

export interface RoundOptions {
  mode: ModeId;
  map: MapId;
  /** Deterministic seed (Daily Challenge passes its daily seed). */
  seed?: number;
  tutorial?: boolean;
}

export const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game-container",
  backgroundColor: "#10141f",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 1280,
    height: 720,
  },
  render: {
    antialias: true,
    roundPixels: false,
  },
  scene: [BootScene, MenuScene, GameScene],
  banner: false,
});

/** Start a round. Must be called from a user gesture (audio unlock). */
export function startRound(opts: RoundOptions): void {
  audio.init();
  audio.resume();
  bus.emit("audio:gesture", undefined);
  game.scene.stop("menu");
  if (game.scene.isActive("game")) game.scene.stop("game");
  game.scene.start("game", opts);
}

/** Return to the animated menu (optionally previewing another map). */
export function backToMenu(map?: MapId): void {
  game.scene.stop("game");
  game.scene.start("menu", map ? { map } : undefined);
}

/** Abort the running round through the normal result pipeline. */
export function endRoundNow(): void {
  const scene = game.scene.getScene("game") as GameScene | undefined;
  scene?.abortRound();
}

/** Fullscreen toggle respecting the browser API. */
export function toggleFullscreen(): void {
  if (!document.fullscreenElement) {
    void document.documentElement.requestFullscreen().catch(() => undefined);
  } else {
    void document.exitFullscreen().catch(() => undefined);
  }
}