import Phaser from 'phaser';
import type { AudioSystem } from '../audio/AudioSystem';
import { FONT, THEME } from './theme';

export interface ListViewRow {
  id: string;
  label: string;
  /** Secondary line, e.g. unlock level or daily record. */
  sublabel?: string;
  locked?: boolean;
}

export interface ListViewOptions {
  width: number;
  height: number;
  rowHeight?: number;
  audio?: AudioSystem;
  /** Fired for unlocked rows only. */
  onSelect?: (row: ListViewRow) => void;
}

/** Scrollable, selectable list of rows with lock states. */
export class ListView extends Phaser.GameObjects.Container {
  private readonly opts: Required<Pick<ListViewOptions, 'width' | 'height'>> & ListViewOptions;
  private readonly rowHeight: number;
  private readonly content: Phaser.GameObjects.Container;
  private rows: ListViewRow[] = [];
  private selectedId: string | null = null;
  private scrollY = 0;
  private readonly rowContainers: Phaser.GameObjects.Container[] = [];

  constructor(scene: Phaser.Scene, x: number, y: number, options: ListViewOptions) {
    super(scene, x, y);
    this.opts = options;
    this.rowHeight = options.rowHeight ?? 56;

    // Top-left anchored: the container position is the list's top-left corner.
    const frame = scene.add
      .rectangle(0, 0, options.width, options.height, THEME.panelBg, 0.6)
      .setOrigin(0, 0)
      .setStrokeStyle(1, THEME.panelBorder);
    this.content = scene.add.container(0, 0);
    // Geometry masks are unreliable in this renderer (stencil writes are a
    // no-op), so rows outside the scroll window are hidden via visibility
    // culling in applyScroll instead of being masked.
    this.add([frame, this.content]);
    this.setSize(options.width, options.height);

    scene.input.on(Phaser.Input.Events.POINTER_WHEEL, this.onWheel, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_WHEEL, this.onWheel, this);
    }, this);

    scene.add.existing(this);
  }

  setRows(rows: ListViewRow[]): void {
    this.rows = rows;
    this.content.removeAll(true);
    this.rowContainers.length = 0;
    rows.forEach((row, index) => {
      const rowContainer = this.buildRow(row, index);
      this.rowContainers.push(rowContainer);
      this.content.add(rowContainer);
    });
    this.scrollY = 0;
    this.applyScroll();
    this.select(this.selectedId);
  }

  select(id: string | null): void {
    this.selectedId = id;
    this.rowContainers.forEach((container, index) => {
      const row = this.rows[index];
      if (!row) return;
      const bg = container.getByName('bg') as Phaser.GameObjects.Rectangle | undefined;
      if (!bg) return;
      bg.setFillStyle(row.id === id ? THEME.buttonHover : THEME.buttonBg);
      bg.setStrokeStyle(1, row.id === id ? THEME.accentHex : THEME.panelBorder);
    });
  }

  private buildRow(row: ListViewRow, index: number): Phaser.GameObjects.Container {
    const scene = this.scene;
    const y = index * this.rowHeight;
    const container = scene.add.container(0, y);

    const bg = scene.add
      .rectangle(this.opts.width / 2, this.rowHeight / 2, this.opts.width - 8, this.rowHeight - 6, THEME.buttonBg)
      .setStrokeStyle(1, THEME.panelBorder)
      .setName('bg');
    const label = scene.add
      .text(16, row.sublabel !== undefined ? 10 : this.rowHeight / 2, row.label, {
        ...FONT.body,
        color: row.locked ? THEME.muted : THEME.text,
      })
      .setOrigin(0, row.sublabel !== undefined ? 0 : 0.5);
    container.add([bg, label]);

    if (row.sublabel !== undefined) {
      const sub = scene.add
        .text(16, 34, row.sublabel, { ...FONT.small, color: row.locked ? THEME.warn : THEME.good })
        .setOrigin(0, 0);
      container.add(sub);
    }

    if (!row.locked) {
      bg.setInteractive({ useHandCursor: true });
      bg.on(Phaser.Input.Events.POINTER_OVER, () => {
        if (this.selectedId !== row.id) bg.setFillStyle(THEME.buttonHover);
      });
      bg.on(Phaser.Input.Events.POINTER_OUT, () => {
        if (this.selectedId !== row.id) bg.setFillStyle(THEME.buttonBg);
      });
      bg.on(Phaser.Input.Events.POINTER_UP, () => {
        this.select(row.id);
        this.opts.audio?.play('sfx:menu');
        this.opts.onSelect?.(row);
      });
    }
    return container;
  }

  private onWheel(_pointer: Phaser.Input.Pointer, _gameObjects: Phaser.GameObjects.GameObject[], _deltaX: number, deltaY: number): void {
    const maxScroll = Math.max(0, this.rows.length * this.rowHeight - this.opts.height);
    if (maxScroll === 0) return;
    this.scrollY = Phaser.Math.Clamp(this.scrollY + deltaY * 0.5, 0, maxScroll);
    this.applyScroll();
  }

  private applyScroll(): void {
    this.content.y = -this.scrollY;
    // Rows scrolled out of the window are hidden (no geometry mask) and must
    // not stay clickable.
    this.rowContainers.forEach((container, index) => {
      const rowY = index * this.rowHeight - this.scrollY;
      const visible = rowY + this.rowHeight > 0 && rowY < this.opts.height;
      container.visible = visible;
      const bg = container.getByName('bg') as Phaser.GameObjects.Rectangle | undefined;
      if (bg?.input) bg.input.enabled = visible;
    });
  }
}