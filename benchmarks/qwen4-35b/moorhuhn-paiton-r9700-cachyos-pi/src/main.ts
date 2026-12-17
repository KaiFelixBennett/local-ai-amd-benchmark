/**
 * Moorland Mayhem – Featherstorm entry point.
 * Boots the Phaser game (launcher) and the HTML UI overlay.
 */

import type { Game } from "phaser";
import "./ui/Overlay";
import { game } from "./game/launcher";

// Expose for debugging tools / E2E tests (harmless in production builds).
(window as unknown as { __game: Game }).__game = game;