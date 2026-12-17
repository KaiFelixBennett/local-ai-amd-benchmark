/**
 * Secondary UI panels: settings, statistics, achievements, progress &
 * cosmetics, highscores, how-to-play and credits. Built once, refreshed on
 * open so they always reflect the current save game.
 */

import { ACHIEVEMENTS, ACHIEVEMENT_TEXT } from "../config/achievements";
import { COSMETIC_TEXT, CROSSHAIRS, HUD_STYLES, SKINS } from "../config/cosmetics";
import { MAPS, MAP_ORDER } from "../config/maps";
import { MODES, MODE_ORDER } from "../config/modes";
import { store } from "../core/store";
import { t } from "../core/i18n";
import { bus } from "../core/bus";
import { audio } from "../core/audio";
import { localDateKey } from "../logic/rng";
import { resetSave, xpForLevel } from "../core/save";
import { el } from "./Overlay";

export type PanelId =
  | "settings"
  | "stats"
  | "achievements"
  | "progress"
  | "credits"
  | "howto"
  | "scores";

const panelRoots = new Map<PanelId, HTMLElement>();

function makePanel(id: PanelId, titleKey: string): HTMLElement {
  const div = el("div", "panel-overlay");
  div.id = `panel-${id}`;
  div.style.display = "none";
  const box = el("div", "panel-box");
  const head = el("div", "panel-head");
  head.appendChild(el("h2", "", t(titleKey, store.lang)));
  const close = el("button", "btn btn-ghost panel-close", "✕");
  close.addEventListener("click", () => {
    audio.play("uiBack");
    closePanel(id);
  });
  head.appendChild(close);
  box.appendChild(head);
  const body = el("div", "panel-body");
  body.id = `panel-body-${id}`;
  box.appendChild(body);
  div.appendChild(box);
  document.getElementById("ui-root")!.appendChild(div);
  panelRoots.set(id, div);
  return div;
}

function closePanel(id: PanelId): void {
  const node = panelRoots.get(id);
  if (node) node.style.display = "none";
}

/** Open a panel by id (used by the title screen and pause menu). */
export function openPanel(panel: PanelId): void {
  switch (panel) {
    case "settings":
      renderSettings();
      break;
    case "stats":
      renderStats();
      break;
    case "achievements":
      renderAchievements();
      break;
    case "progress":
      renderProgress();
      break;
    case "credits":
      renderCredits();
      break;
    case "howto":
      renderHowto();
      break;
    case "scores":
      renderScores();
      break;
  }
  const node = panelRoots.get(panel);
  if (node) node.style.display = "";
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

function slider(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  onChange: (v: number) => void,
): HTMLElement {
  const row = el("div", "set-row");
  row.appendChild(el("span", "set-label", label));
  const input = document.createElement("input");
  input.type = "range";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.className = "set-slider";
  input.addEventListener("input", () => onChange(Number(input.value)));
  row.appendChild(input);
  const val = el("span", "set-value", String(Math.round(value * 100) / 100));
  input.addEventListener("input", () => {
    val.textContent = String(Math.round(Number(input.value) * 100) / 100);
  });
  row.appendChild(val);
  return row;
}

function toggleRow(label: string, value: boolean, onChange: (v: boolean) => void): HTMLElement {
  const row = el("div", "set-row");
  row.appendChild(el("span", "set-label", label));
  const btn = el("button", `btn btn-toggle ${value ? "on" : ""}`, value ? t("common.on", store.lang) : t("common.off", store.lang));
  btn.addEventListener("click", () => {
    const next = !value;
    onChange(next);
    btn.textContent = next ? t("common.on", store.lang) : t("common.off", store.lang);
    btn.classList.toggle("on", next);
    audio.play("uiClick");
  });
  row.appendChild(btn);
  return row;
}

function renderSettings(): void {
  const body = document.getElementById("panel-body-settings");
  if (!body) return;
  body.innerHTML = "";
  const s = store.save.settings;

  const audioSec = el("div", "set-section");
  audioSec.appendChild(el("h3", "", t("settings.audio", store.lang)));
  audioSec.appendChild(slider(t("settings.master", store.lang), s.masterVolume, 0, 1, 0.05, (v) => store.updateSettings({ masterVolume: v })));
  audioSec.appendChild(slider(t("settings.music", store.lang), s.musicVolume, 0, 1, 0.05, (v) => store.updateSettings({ musicVolume: v })));
  audioSec.appendChild(slider(t("settings.sfx", store.lang), s.sfxVolume, 0, 1, 0.05, (v) => store.updateSettings({ sfxVolume: v })));
  audioSec.appendChild(slider(t("settings.ambient", store.lang), s.ambientVolume, 0, 1, 0.05, (v) => store.updateSettings({ ambientVolume: v })));
  body.appendChild(audioSec);

  const videoSec = el("div", "set-section");
  videoSec.appendChild(el("h3", "", t("settings.video", store.lang)));
  videoSec.appendChild(toggleRow(t("settings.fullscreen", store.lang), Boolean(document.fullscreenElement), () => bus.emit("ui:fullscreen", undefined)));
  const qualityRow = el("div", "set-row");
  qualityRow.appendChild(el("span", "set-label", t("settings.quality", store.lang)));
  for (const q of ["low", "medium", "high"] as const) {
    const btn = el(
      "button",
      `btn btn-seg ${s.quality === q ? "on" : ""}`,
      t(`settings.${q}`, store.lang),
    );
    btn.addEventListener("click", () => {
      store.updateSettings({ quality: q });
      audio.play("uiClick");
      renderSettings();
    });
    qualityRow.appendChild(btn);
  }
  videoSec.appendChild(qualityRow);
  body.appendChild(videoSec);

  const feelSec = el("div", "set-section");
  feelSec.appendChild(el("h3", "", t("settings.gameplay", store.lang)));
  feelSec.appendChild(slider(t("settings.screenshake", store.lang), s.screenshake, 0, 2, 0.1, (v) => store.updateSettings({ screenshake: v })));
  feelSec.appendChild(slider(t("settings.particles", store.lang), s.particles, 0.25, 1.5, 0.05, (v) => store.updateSettings({ particles: v })));
  feelSec.appendChild(slider(t("settings.crosshairSize", store.lang), s.crosshairSize, 0.6, 2, 0.05, (v) => store.updateSettings({ crosshairSize: v })));
  const colorRow = el("div", "set-row");
  colorRow.appendChild(el("span", "set-label", t("settings.crosshairColor", store.lang)));
  for (const ch of CROSSHAIRS) {
    if (!store.save.progress.unlockedCrosshairs.includes(ch.id)) continue;
    const swatch = el("button", "swatch");
    swatch.style.background = `#${ch.color.toString(16).padStart(6, "0")}`;
    if (s.crosshairColor === ch.id) swatch.classList.add("on");
    swatch.addEventListener("click", () => {
      store.updateSettings({ crosshairColor: ch.id });
      audio.play("uiClick");
      renderSettings();
    });
    colorRow.appendChild(swatch);
  }
  feelSec.appendChild(colorRow);
  const keyRow = el("div", "set-row");
  keyRow.appendChild(el("span", "set-label", "Reload-Taste"));
  const keyBtn = el("button", "btn btn-seg", s.reloadKey.replace("Key", ""));
  keyBtn.addEventListener("click", () => {
    keyBtn.textContent = "…";
    const onKey = (ev: KeyboardEvent): void => {
      window.removeEventListener("keydown", onKey);
      store.updateSettings({ reloadKey: ev.code });
      keyBtn.textContent = ev.code.replace("Key", "");
      audio.play("uiClick");
    };
    window.addEventListener("keydown", onKey);
  });
  keyRow.appendChild(keyBtn);
  feelSec.appendChild(keyRow);
  body.appendChild(feelSec);

  const accSec = el("div", "set-section");
  accSec.appendChild(el("h3", "", t("settings.accessibility", store.lang)));
  accSec.appendChild(toggleRow(t("settings.colorblind", store.lang), s.colorblind, (v) => store.updateSettings({ colorblind: v })));
  accSec.appendChild(toggleRow(t("settings.highContrast", store.lang), s.highContrast, (v) => store.updateSettings({ highContrast: v })));
  accSec.appendChild(toggleRow(t("settings.reducedMotion", store.lang), s.reducedMotion, (v) => store.updateSettings({ reducedMotion: v })));
  accSec.appendChild(toggleRow(t("settings.reducedFlashes", store.lang), s.reducedFlashes, (v) => store.updateSettings({ reducedFlashes: v })));
  if (import.meta.env.DEV) {
    accSec.appendChild(
      toggleRow(t("settings.debug", store.lang), s.showDebug, (v) =>
        store.updateSettings({ showDebug: v }),
      ),
    );
  }
  body.appendChild(accSec);

  const langSec = el("div", "set-section");
  langSec.appendChild(el("h3", "", t("settings.language", store.lang)));
  const langRow = el("div", "set-row");
  for (const [code, label] of [
    ["auto", "Auto"],
    ["de", "Deutsch"],
    ["en", "English"],
  ] as const) {
    const btn = el(
      "button",
      `btn btn-seg ${s.language === code ? "on" : ""}`,
      label,
    );
    btn.addEventListener("click", () => {
      store.updateSettings({ language: code });
      audio.play("uiClick");
      window.location.reload();
    });
    langRow.appendChild(btn);
  }
  langSec.appendChild(langRow);
  body.appendChild(langSec);

  const dangerSec = el("div", "set-section");
  const resetBtn = el("button", "btn btn-danger", "Fortschritt zurücksetzen");
  resetBtn.addEventListener("click", () => {
    if (window.confirm("Wirklich alles zurücksetzen?")) {
      resetSave();
      window.location.reload();
    }
  });
  dangerSec.appendChild(resetBtn);
  body.appendChild(dangerSec);
}

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

function fmtTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function renderStats(): void {
  const body = document.getElementById("panel-body-stats");
  if (!body) return;
  body.innerHTML = "";
  const st = store.save.stats;
  const acc = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 0;
  const rows: [string, string][] = [
    [t("stats.rounds", store.lang), String(st.roundsPlayed)],
    [t("stats.shots", store.lang), String(st.shots)],
    [t("stats.hits", store.lang), String(st.hits)],
    [t("stats.accuracy", store.lang), `${acc} %`],
    [t("stats.perfect", store.lang), String(st.perfect)],
    [t("stats.bestCombo", store.lang), String(st.bestCombo)],
    [t("stats.bestScore", store.lang), st.bestScore.toLocaleString("de-DE")],
    [t("stats.playtime", store.lang), fmtTime(st.playTimeSeconds)],
    [t("stats.bosses", store.lang), String(st.bossKills)],
    [t("stats.chains", store.lang), String(st.chains)],
  ];
  const grid = el("div", "stat-grid");
  for (const [label, value] of rows) {
    const row = el("div", "stat-row");
    row.appendChild(el("span", "stat-label", label));
    row.appendChild(el("span", "stat-value", value));
    grid.appendChild(row);
  }
  body.appendChild(grid);

  const birdSec = el("div", "set-section");
  birdSec.appendChild(el("h3", "", t("stats.birds", store.lang)));
  const birdGrid = el("div", "stat-grid");
  for (const [birdId, count] of Object.entries(st.birdsHit)) {
    const row = el("div", "stat-row");
    row.appendChild(el("span", "stat-label", t(`bird.${birdId}`, store.lang)));
    row.appendChild(el("span", "stat-value", String(count)));
    birdGrid.appendChild(row);
  }
  birdSec.appendChild(birdGrid);
  body.appendChild(birdSec);
}

/* ------------------------------------------------------------------ */
/* Achievements                                                        */
/* ------------------------------------------------------------------ */

function renderAchievements(): void {
  const body = document.getElementById("panel-body-achievements");
  if (!body) return;
  body.innerHTML = "";
  const list = el("div", "ach-list");
  for (const def of ACHIEVEMENTS) {
    const entry = store.save.progress.achievements[def.id] ?? { progress: 0, unlocked: false };
    const card = el("div", `ach-card ${entry.unlocked ? "ach-done" : ""}`);
    const text = ACHIEVEMENT_TEXT[def.id];
    card.appendChild(el("div", "ach-name", entry.unlocked ? (text?.[store.lang] ?? def.id) : t("ach.locked", store.lang)));
    if (!entry.unlocked && text) {
      card.appendChild(el("div", "ach-hint", text[store.lang === "de" ? "de" : "en"]));
      const bar = el("div", "ach-bar");
      const fill = el("div", "ach-fill");
      fill.style.width = `${Math.min(100, (entry.progress / def.target) * 100)}%`;
      bar.appendChild(fill);
      card.appendChild(bar);
      card.appendChild(el("div", "ach-progress", `${entry.progress} / ${def.target}`));
    }
    list.appendChild(card);
  }
  body.appendChild(list);
}

/* ------------------------------------------------------------------ */
/* Progress & cosmetics                                                */
/* ------------------------------------------------------------------ */

function renderProgress(): void {
  const body = document.getElementById("panel-body-progress");
  if (!body) return;
  body.innerHTML = "";
  const prog = store.save.progress;
  const { level, into, need } = store.xpIntoLevel();

  const head = el("div", "prog-head");
  head.appendChild(el("div", "prog-level", `${t("common.level", store.lang)} ${level}`));
  const bar = el("div", "prog-bar");
  const fill = el("div", "prog-fill");
  fill.style.width = `${(into / need) * 100}%`;
  bar.appendChild(fill);
  head.appendChild(bar);
  head.appendChild(el("div", "prog-xp", `${into} / ${need} XP · ${xpForLevel(level)} für ${level + 1}`));
  head.appendChild(el("div", "prog-feathers", `🪶 ${prog.feathers} ${t("prog.feathers", store.lang)}`));
  body.appendChild(head);

  const sections: [string, { id: string; nameKey: string; unlockLevel?: number; price?: number }[], string, string][] = [
    [t("prog.crosshairs", store.lang), CROSSHAIRS, "unlockedCrosshairs", "equippedCrosshair"],
    [t("prog.skins", store.lang), SKINS, "unlockedSkins", "equippedSkin"],
    [t("prog.huds", store.lang), HUD_STYLES, "unlockedHudStyles", "equippedHud"],
  ];

  for (const [title, items, unlockField, equipField] of sections) {
    const sec = el("div", "set-section");
    sec.appendChild(el("h3", "", title));
    const grid = el("div", "cosmetic-grid");
    for (const item of items) {
      const unlocked = (prog[unlockField as keyof typeof prog] as string[]).includes(item.id);
      const equipped = prog[equipField as keyof typeof prog] === item.id;
      const card = el("div", `cosmetic-card ${equipped ? "cosmetic-equipped" : ""} ${unlocked ? "" : "cosmetic-locked"}`);
      const name = COSMETIC_TEXT[item.nameKey]?.[store.lang] ?? item.nameKey;
      card.appendChild(el("div", "cosmetic-name", name));
      if (unlocked) {
        if (equipped) {
          card.appendChild(el("div", "cosmetic-state", "✓"));
        } else {
          const btn = el("button", "btn btn-small", "Ausrüsten");
          btn.addEventListener("click", () => {
            (store.save.progress as unknown as Record<string, string>)[equipField] = item.id;
            store.persist();
            audio.play("uiClick");
            renderProgress();
          });
          card.appendChild(btn);
        }
      } else {
        const req = item.price !== undefined ? `🪶 ${item.price}` : `${t("common.level", store.lang)} ${item.unlockLevel}`;
        const btn = el("button", "btn btn-small", item.price !== undefined ? `Kaufen (${req})` : req);
        btn.disabled = item.price !== undefined && prog.feathers < item.price;
        btn.addEventListener("click", () => {
          if (item.price !== undefined) {
            if (prog.feathers >= item.price) {
              prog.feathers -= item.price;
              (prog[unlockField as keyof typeof prog] as string[]).push(item.id);
              (store.save.progress as unknown as Record<string, string>)[equipField] = item.id;
              store.persist();
              audio.play("streak");
              bus.emit("toast", { key: "toast.unlocked", params: [name] });
              renderProgress();
            }
          }
        });
        card.appendChild(btn);
      }
      grid.appendChild(card);
    }
    sec.appendChild(grid);
    body.appendChild(sec);
  }
}

/* ------------------------------------------------------------------ */
/* Highscores                                                          */
/* ------------------------------------------------------------------ */

function renderScores(): void {
  const body = document.getElementById("panel-body-scores");
  if (!body) return;
  body.innerHTML = "";
  const st = store.save.stats;

  const modeSec = el("div", "set-section");
  modeSec.appendChild(el("h3", "", t("menu.scores", store.lang)));
  const grid = el("div", "stat-grid");
  for (const id of MODE_ORDER) {
    const best = st.modeBest[id] ?? 0;
    const row = el("div", "stat-row");
    row.appendChild(el("span", "stat-label", t(MODES[id].nameKey, store.lang)));
    row.appendChild(el("span", "stat-value", best > 0 ? best.toLocaleString("de-DE") : "—"));
    grid.appendChild(row);
  }
  modeSec.appendChild(grid);
  body.appendChild(modeSec);

  const dailySec = el("div", "set-section");
  dailySec.appendChild(el("h3", "", t("daily.today", store.lang)));
  const dailyList = el("div", "daily-list");
  const today = localDateKey();
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = localDateKey(d);
    const best = st.dailyBest[key] ?? 0;
    const row = el("div", "stat-row");
    row.appendChild(el("span", "stat-label", key === today ? `${t("common.today", store.lang)} (${key})` : key));
    row.appendChild(el("span", "stat-value", best > 0 ? best.toLocaleString("de-DE") : "—"));
    dailyList.appendChild(row);
  }
  dailySec.appendChild(dailyList);
  body.appendChild(dailySec);

  const mapSec = el("div", "set-section");
  mapSec.appendChild(el("h3", "", t("menu.maps", store.lang)));
  const mapGrid = el("div", "stat-grid");
  for (const id of MAP_ORDER) {
    const found = (store.save.progress.hiddenFound[id] ?? []).length;
    const row = el("div", "stat-row");
    row.appendChild(el("span", "stat-label", t(MAPS[id].nameKey, store.lang)));
    row.appendChild(el("span", "stat-value", `🫙 ${found}/${MAPS[id].hiddenCount}`));
    mapGrid.appendChild(row);
  }
  mapSec.appendChild(mapGrid);
  body.appendChild(mapSec);
}

/* ------------------------------------------------------------------ */
/* Howto + Credits                                                     */
/* ------------------------------------------------------------------ */

function renderHowto(): void {
  const body = document.getElementById("panel-body-howto");
  if (!body) return;
  body.innerHTML = "";
  const lines = [
    t("howto.shoot", store.lang),
    t("howto.reload", store.lang),
    t("howto.pause", store.lang),
    t("howto.combo", store.lang),
    t("howto.perfect", store.lang),
    t("howto.env", store.lang),
  ];
  const list = el("ul", "howto-list");
  for (const line of lines) list.appendChild(el("li", "", line));
  body.appendChild(list);
}

function renderCredits(): void {
  const body = document.getElementById("panel-body-credits");
  if (!body) return;
  body.innerHTML = "";
  body.appendChild(el("pre", "credits-text", t("credits.text", store.lang)));
}

/* ------------------------------------------------------------------ */

export function buildPanels(): void {
  makePanel("settings", "settings.title");
  makePanel("stats", "stats.title");
  makePanel("achievements", "ach.title");
  makePanel("progress", "prog.title");
  makePanel("scores", "menu.scores");
  makePanel("howto", "howto.title");
  makePanel("credits", "credits.title");
}