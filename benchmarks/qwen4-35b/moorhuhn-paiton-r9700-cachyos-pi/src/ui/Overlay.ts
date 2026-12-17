/**
 * HTML UI overlay: title screen, mode/map pickers, HUD, pause, results and
 * toasts. Lives above the Phaser canvas. All text goes through i18n.
 */

import { MAPS, MAP_ORDER, type MapId } from "../config/maps";
import { MODES, MODE_ORDER, type ModeId } from "../config/modes";
import {
  backToMenu,
  endRoundNow,
  game,
  startRound,
  toggleFullscreen,
  type RoundOptions,
} from "../game/launcher";
import { bus } from "../core/bus";
import { store } from "../core/store";
import { t } from "../core/i18n";
import { dailySeed, localDateKey } from "../logic/rng";
import type { RoundResult } from "../logic/rank";
import { audio } from "../core/audio";
import { buildPanels, openPanel, type PanelId } from "./Panels";
import { finishRoundPersistence } from "./persistence";

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

let selectedMode: ModeId = "classic";
let selectedMap: MapId = "nebelmoor";
let roundOptions: RoundOptions | null = null;

const root = document.getElementById("ui-root")!;

/* ------------------------------------------------------------------ */
/* Screen scaffolding                                                  */
/* ------------------------------------------------------------------ */

const screens: Record<string, HTMLElement> = {};

function makeScreen(id: string): HTMLElement {
  const div = el("div", "screen");
  div.id = `screen-${id}`;
  div.style.display = "none";
  root.appendChild(div);
  screens[id] = div;
  return div;
}

function showScreen(id: string | null): void {
  for (const [key, node] of Object.entries(screens)) {
    node.style.display = key === id ? "" : "none";
  }
  if (id === null) {
    for (const node of Object.values(screens)) node.style.display = "none";
  }
}

function clickSfx(): void {
  audio.init();
  audio.play("uiClick");
}

/* ------------------------------------------------------------------ */
/* Title screen                                                        */
/* ------------------------------------------------------------------ */

function buildTitle(): void {
  const screen = makeScreen("title");
  const wrap = el("div", "title-wrap");

  const logo = el("div", "logo");
  logo.appendChild(el("h1", "logo-title", t("app.title", store.lang)));
  logo.appendChild(el("div", "logo-sub", t("app.subtitle", store.lang)));
  wrap.appendChild(logo);

  const daily = el("div", "daily-badge");
  daily.id = "daily-badge";
  wrap.appendChild(daily);

  const columns = el("div", "title-columns");

  // Mode picker
  const modeCol = el("div", "picker");
  modeCol.appendChild(el("h2", "picker-title", t("menu.modes", store.lang)));
  const modeList = el("div", "card-list");
  modeList.id = "mode-list";
  modeCol.appendChild(modeList);
  columns.appendChild(modeCol);

  // Map picker
  const mapCol = el("div", "picker");
  mapCol.appendChild(el("h2", "picker-title", t("menu.maps", store.lang)));
  const mapList = el("div", "card-list");
  mapList.id = "map-list";
  mapCol.appendChild(mapList);
  columns.appendChild(mapCol);

  wrap.appendChild(columns);

  const actions = el("div", "title-actions");
  const startBtn = el("button", "btn btn-primary btn-big", t("menu.play", store.lang));
  startBtn.id = "btn-start";
  startBtn.addEventListener("click", () => {
    clickSfx();
    launchRound();
  });
  actions.appendChild(startBtn);

  const tutBtn = el("button", "btn btn-ghost", t("menu.tutorial", store.lang));
  tutBtn.addEventListener("click", () => {
    clickSfx();
    roundOptions = { mode: selectedMode, map: selectedMap, tutorial: true };
    showScreen(null);
    startRound(roundOptions);
  });
  actions.appendChild(tutBtn);

  const navButtons: [PanelId, string][] = [
    ["howto", t("menu.howto", store.lang)],
    ["scores", t("menu.scores", store.lang)],
    ["stats", t("menu.stats", store.lang)],
    ["progress", t("menu.progress", store.lang)],
    ["achievements", t("menu.achievements", store.lang)],
    ["settings", t("menu.settings", store.lang)],
    ["credits", t("menu.credits", store.lang)],
  ];
  for (const [panel, label] of navButtons) {
    const btn = el("button", "btn btn-ghost", label);
    btn.addEventListener("click", () => {
      clickSfx();
      openPanel(panel);
    });
    actions.appendChild(btn);
  }
  wrap.appendChild(actions);

  screen.appendChild(wrap);
  refreshPickers();
}

function refreshPickers(): void {
  const modeList = document.getElementById("mode-list");
  const mapList = document.getElementById("map-list");
  if (!modeList || !mapList) return;
  modeList.textContent = "";
  mapList.textContent = "";

  for (const id of MODE_ORDER) {
    const def = MODES[id];
    const unlocked = store.isModeUnlocked(id, def.unlockLevel);
    const card = el(
      "button",
      `card ${selectedMode === id ? "card-selected" : ""} ${unlocked ? "" : "card-locked"}`,
    );
    card.appendChild(el("div", "card-name", t(def.nameKey, store.lang)));
    card.appendChild(el("div", "card-desc", t(def.descKey, store.lang)));
    if (!unlocked) {
      card.appendChild(
        el("div", "card-lock", `${t("common.locked", store.lang)} · ${t("common.level", store.lang)} ${def.unlockLevel}`),
      );
      card.disabled = true;
    } else {
      card.addEventListener("click", () => {
        clickSfx();
        selectedMode = id;
        refreshPickers();
      });
    }
    modeList.appendChild(card);
  }

  for (const id of MAP_ORDER) {
    const def = MAPS[id];
    const unlocked = store.isMapUnlocked(id, def.unlockLevel);
    const card = el(
      "button",
      `card ${selectedMap === id ? "card-selected" : ""} ${unlocked ? "" : "card-locked"}`,
    );
    card.appendChild(el("div", "card-name", t(def.nameKey, store.lang)));
    card.appendChild(el("div", "card-desc", t(def.descKey, store.lang)));
    if (!unlocked) {
      card.appendChild(
        el("div", "card-lock", `${t("common.locked", store.lang)} · ${t("common.level", store.lang)} ${def.unlockLevel}`),
      );
      card.disabled = true;
    } else {
      card.addEventListener("click", () => {
        clickSfx();
        selectedMap = id;
        bus.emit("menu:map", { mapId: id });
        refreshPickers();
      });
    }
    mapList.appendChild(card);
  }

  const badge = document.getElementById("daily-badge");
  if (badge) {
    const key = localDateKey();
    const seed = dailySeed(key);
    const best = store.save.stats.dailyBest[key] ?? 0;
    badge.textContent = `${t("daily.today", store.lang)} · #${seed % 100000} · ${t("common.best", store.lang)}: ${best}`;
  }
}

function launchRound(): void {
  const opts: RoundOptions = { mode: selectedMode, map: selectedMap };
  if (selectedMode === "daily") {
    opts.seed = dailySeed(localDateKey());
  }
  roundOptions = opts;
  showScreen(null);
  startRound(opts);
}

/* ------------------------------------------------------------------ */
/* HUD                                                                 */
/* ------------------------------------------------------------------ */

let hudRoot: HTMLElement | null = null;

function buildHud(): void {
  hudRoot = el("div", "hud");
  hudRoot.style.display = "none";

  const topLeft = el("div", "hud-topleft");
  const timeRow = el("div", "hud-time");
  timeRow.id = "hud-time";
  topLeft.appendChild(timeRow);
  const scoreRow = el("div", "hud-score");
  scoreRow.id = "hud-score";
  topLeft.appendChild(scoreRow);
  hudRoot.appendChild(topLeft);

  const topRight = el("div", "hud-topright");
  const combo = el("div", "hud-combo");
  combo.id = "hud-combo";
  topRight.appendChild(combo);
  const challenges = el("div", "hud-challenges");
  challenges.id = "hud-challenges";
  topRight.appendChild(challenges);
  hudRoot.appendChild(topRight);

  const bottom = el("div", "hud-bottom");
  const ammo = el("div", "hud-ammo");
  ammo.id = "hud-ammo";
  bottom.appendChild(ammo);
  hudRoot.appendChild(bottom);

  const eventBanner = el("div", "hud-event");
  eventBanner.id = "hud-event";
  hudRoot.appendChild(eventBanner);

  const bossBar = el("div", "hud-boss");
  bossBar.id = "hud-boss";
  bossBar.style.display = "none";
  bossBar.appendChild(el("div", "hud-boss-name"));
  const bossTrack = el("div", "hud-boss-track");
  bossTrack.appendChild(el("div", "hud-boss-fill"));
  bossBar.appendChild(bossTrack);
  hudRoot.appendChild(bossBar);

  root.appendChild(hudRoot);
}

function updateHud(payload: {
  timeLeft: number;
  score: number;
  combo: number;
  multiplier: number;
  windowLeft: number;
  ammo: { state: string; rounds: number; reserve: number; progress: number };
  eventName?: string;
  boss?: { name: string; hp: number; maxHp: number } | null;
}): void {
  const timeEl = document.getElementById("hud-time");
  const scoreEl = document.getElementById("hud-score");
  const comboEl = document.getElementById("hud-combo");
  const ammoEl = document.getElementById("hud-ammo");
  if (!timeEl || !scoreEl || !comboEl || !ammoEl) return;

  const total = Math.max(0, Math.ceil(payload.timeLeft));
  const mm = Math.floor(total / 60);
  const ss = String(total % 60).padStart(2, "0");
  timeEl.textContent = payload.timeLeft <= 0 ? "∞" : `${mm}:${ss}`;
  timeEl.classList.toggle("hud-time-low", payload.timeLeft > 0 && payload.timeLeft <= 10);
  scoreEl.textContent = payload.score.toLocaleString(store.lang === "de" ? "de-DE" : "en-US");

  if (payload.combo > 0) {
    comboEl.style.display = "";
    comboEl.innerHTML = "";
    comboEl.appendChild(el("span", "combo-count", `×${payload.multiplier}`));
    comboEl.appendChild(el("span", "combo-streak", `${payload.combo} ${t("hud.combo", store.lang)}`));
    const bar = el("div", "combo-bar");
    const fill = el("div", "combo-fill");
    fill.style.width = `${Math.min(100, (payload.windowLeft / 3.2) * 100)}%`;
    bar.appendChild(fill);
    comboEl.appendChild(bar);
  } else {
    comboEl.style.display = "none";
  }

  // Ammo shells
  ammoEl.innerHTML = "";
  const cfgRounds = 6;
  for (let i = 0; i < cfgRounds; i++) {
    const shell = el("div", `shell ${i < payload.ammo.rounds ? "shell-full" : "shell-empty"}`);
    ammoEl.appendChild(shell);
  }
  const label = el(
    "div",
    "ammo-label",
    payload.ammo.state === "reloading"
      ? t("hud.reload", store.lang)
      : payload.ammo.reserve === Infinity
        ? ""
        : `${payload.ammo.reserve}`,
  );
  ammoEl.appendChild(label);
  if (payload.ammo.state === "reloading") {
    const bar = el("div", "reload-bar");
    const fill = el("div", "reload-fill");
    fill.style.width = `${payload.ammo.progress * 100}%`;
    bar.appendChild(fill);
    ammoEl.appendChild(bar);
  }

  const eventEl = document.getElementById("hud-event");
  if (eventEl) {
    if (payload.eventName) {
      eventEl.style.display = "";
      eventEl.textContent = payload.eventName;
    } else {
      eventEl.style.display = "none";
    }
  }

  const bossEl = document.getElementById("hud-boss");
  if (bossEl) {
    if (payload.boss) {
      bossEl.style.display = "";
      (bossEl.firstElementChild as HTMLElement).textContent = payload.boss.name;
      const fill = bossEl.querySelector(".hud-boss-fill") as HTMLElement;
      fill.style.width = `${(payload.boss.hp / payload.boss.maxHp) * 100}%`;
    } else {
      bossEl.style.display = "none";
    }
  }
}

/* ------------------------------------------------------------------ */
/* Pause + Results                                                     */
/* ------------------------------------------------------------------ */

function buildPause(): void {
  const screen = makeScreen("pause");
  const box = el("div", "pause-box");
  box.appendChild(el("h2", "", t("pause.title", store.lang)));
  const buttons: [string, () => void][] = [
    [t("pause.resume", store.lang), () => resumeGame()],
    [
      t("pause.restart", store.lang),
      () => {
        clickSfx();
        if (roundOptions) {
          game.scene.stop("game");
          startRound(roundOptions);
        }
      },
    ],
    [t("pause.settings", store.lang), () => openPanel("settings")],
    [
      t("pause.quit", store.lang),
      () => {
        clickSfx();
        endRoundNow();
      },
    ],
    [
      t("pause.menu", store.lang),
      () => {
        clickSfx();
        quitToMenu();
      },
    ],
  ];
  for (const [label, fn] of buttons) {
    const btn = el("button", "btn", label);
    btn.addEventListener("click", fn);
    box.appendChild(btn);
  }
  screen.appendChild(box);
}

function resumeGame(): void {
  clickSfx();
  game.scene.resume("game");
  showScreen(null);
  bus.emit("game:resume", undefined);
}

function quitToMenu(): void {
  game.scene.stop("game");
  backToMenu(selectedMap);
  showScreen("title");
  if (hudRoot) hudRoot.style.display = "none";
  refreshPickers();
}

function buildResults(): void {
  const screen = makeScreen("results");
  const box = el("div", "results-box");
  box.id = "results-box";
  screen.appendChild(box);
}

function animateCount(node: HTMLElement, target: number, durationMs = 900): void {
  const start = performance.now();
  const step = (now: number): void => {
    const p = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - p, 3);
    node.textContent = Math.round(target * eased).toLocaleString(
      store.lang === "de" ? "de-DE" : "en-US",
    );
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function showResults(result: RoundResult): void {
  const box = document.getElementById("results-box");
  if (!box) return;
  box.innerHTML = "";

  const head = el("div", "results-head");
  const rank = el("div", `rank rank-${result.rank}`, result.rank);
  head.appendChild(rank);
  const headText = el("div", "results-headtext");
  headText.appendChild(el("h2", "", t("results.title", store.lang)));
  const scoreNode = el("div", "results-score", "0");
  headText.appendChild(scoreNode);
  head.appendChild(headText);
  box.appendChild(head);
  animateCount(scoreNode, result.score);

  if (result.isNewRecord) {
    const rec = el("div", "results-record", `★ ${t("results.record", store.lang)}`);
    box.appendChild(rec);
  }

  const grid = el("div", "results-grid");
  const rows: [string, string][] = [
    [t("results.hits", store.lang), String(result.hits)],
    [t("results.misses", store.lang), String(result.misses)],
    [t("results.shots", store.lang), String(result.shots)],
    [t("results.accuracy", store.lang), `${Math.round(result.accuracyPct * 100)} %`],
    [t("results.perfect", store.lang), String(result.perfectHits)],
    [t("results.bestCombo", store.lang), `×${result.bestMultiplier} (${result.bestCombo})`],
    [t("results.bestShot", store.lang), `${result.bestShotLabel}: ${result.bestShotPoints}`],
    [t("results.reaction", store.lang), `${Math.round(result.averageReactionMs)} ms`],
    [t("results.bonuses", store.lang), `+${result.eventBonusTotal + result.chainBonuses}`],
    [t("results.compare", store.lang), result.previousBest.toLocaleString(store.lang === "de" ? "de-DE" : "en-US")],
  ];
  for (const [label, value] of rows) {
    const row = el("div", "results-row");
    row.appendChild(el("span", "results-label", label));
    row.appendChild(el("span", "results-value", value));
    grid.appendChild(row);
  }
  box.appendChild(grid);

  if (result.birdsHitLabels.length > 0) {
    const birds = el("div", "results-birds");
    for (const label of result.birdsHitLabels) {
      birds.appendChild(el("span", "results-bird-chip", label));
    }
    box.appendChild(birds);
  }

  const rewards = el("div", "results-rewards");
  rewards.appendChild(el("span", "", `+${result.xpGained} XP`));
  rewards.appendChild(el("span", "", `+${result.feathersGained} 🪶`));
  if (result.newLevel !== null) {
    rewards.appendChild(el("span", "reward-level", `${t("common.level", store.lang)} ${result.newLevel}!`));
  }
  box.appendChild(rewards);

  const actions = el("div", "results-actions");
  const again = el("button", "btn btn-primary", t("results.again", store.lang));
  again.addEventListener("click", () => {
    clickSfx();
    showScreen(null);
    if (roundOptions) startRound(roundOptions);
  });
  const menu = el("button", "btn", t("results.menu", store.lang));
  menu.addEventListener("click", () => {
    clickSfx();
    quitToMenu();
  });
  actions.appendChild(again);
  actions.appendChild(menu);
  box.appendChild(actions);

  showScreen("results");
}

/* ------------------------------------------------------------------ */
/* Toasts + panels                                                     */
/* ------------------------------------------------------------------ */

function toast(text: string, kind = ""): void {
  let stack = document.getElementById("toast-stack");
  if (!stack) {
    stack = el("div", "toast-stack");
    stack.id = "toast-stack";
    root.appendChild(stack);
  }
  const node = el("div", `toast ${kind}`, text);
  stack.appendChild(node);
  window.setTimeout(() => node.classList.add("toast-out"), 2600);
  window.setTimeout(() => node.remove(), 3200);
}

/* ------------------------------------------------------------------ */
/* Wiring                                                              */
/* ------------------------------------------------------------------ */

export function initOverlay(): void {
  buildTitle();
  buildHud();
  buildPause();
  buildResults();
  buildPanels();
  showScreen("title");

  bus.on("hud:update", updateHud);
  bus.on("toast", ({ key, params }) => {
    toast(t(key, store.lang, ...(params ?? [])), "toast-good");
  });
  bus.on("game:pause", () => {
    showScreen("pause");
  });
  bus.on("game:resume", () => {
    showScreen(null);
  });
  bus.on("round:end", (result) => {
    const persisted = finishRoundPersistence(result, roundOptions);
    showResults(persisted);
    if (hudRoot) hudRoot.style.display = "none";
  });
  bus.on("round:start", () => {
    if (hudRoot) hudRoot.style.display = "";
    showScreen(null);
    refreshPickers();
  });

  // Fullscreen button hook for the settings panel.
  bus.on("ui:fullscreen", () => toggleFullscreen());
}

initOverlay();