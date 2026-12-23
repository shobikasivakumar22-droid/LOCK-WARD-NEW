'use strict';

/**
 * LOCKED WARD — 2D Horror Escape Engine Foundation
 * Pure HTML5 Canvas, CSS3, and Vanilla JavaScript.
 * Scalable architecture supporting 5+ modular hospital levels.
 */

const GAME_CONFIG = Object.freeze({
  title: 'LOCKED WARD',
  logicalWidth: 1280,
  logicalHeight: 720,
  maxDeltaSeconds: 0.05,
  assetPaths: Object.freeze({
    images: 'assets/images/',
    audio: 'assets/audio/',
    sprites: 'assets/sprites/',
  }),
});

/**
 * Scalable 5-level registry.
 * Additional levels can be appended or registered via LevelManager.registerLevel().
 */
const LEVEL_BLUEPRINTS = [
  {
    id: 1,
    code: 'SECTOR-01',
    name: 'Admission Wing',
    ward: 'WARD 01 // INTAKE & RECEPTION',
    ambientColor: '#0c1517',
    accentColor: '#3a6b65',
    flickerRate: 0.08,
    dustCount: 28,
    brief: 'Flooded reception desk, shattered triage glass, and the rusted intake gate.',
  },
  {
    id: 2,
    code: 'SECTOR-02',
    name: 'Isolation Corridor',
    ward: 'WARD 02 // QUARANTINE CELLS',
    ambientColor: '#0c1216',
    accentColor: '#33596b',
    flickerRate: 0.14,
    dustCount: 34,
    brief: 'Padded cells with scratched observation slits and an erratic power relay.',
  },
  {
    id: 3,
    code: 'SECTOR-03',
    name: 'Surgical Theater',
    ward: 'WARD 03 // OPERATING BLOCK B',
    ambientColor: '#121012',
    accentColor: '#7a252b',
    flickerRate: 0.18,
    dustCount: 38,
    brief: 'Abandoned operating lamps, oxidized instrument trays, and locked scrub doors.',
  },
  {
    id: 4,
    code: 'SECTOR-04',
    name: 'Morgue & Cold Storage',
    ward: 'SUB-LEVEL B2 // COLD STORAGE',
    ambientColor: '#081016',
    accentColor: '#2d5c6e',
    flickerRate: 0.22,
    dustCount: 44,
    brief: 'Freezer mist, failing backup generator, and numbered stainless drawers.',
  },
  {
    id: 5,
    code: 'SECTOR-05',
    name: 'Rooftop Helipad Exit',
    ward: 'ROOF ACCESS // ESCAPE ROUTE',
    ambientColor: '#110d0e',
    accentColor: '#9c7d3c',
    flickerRate: 0.11,
    dustCount: 32,
    brief: 'Storm-lashed stairwell leading to the final chained perimeter exit.',
  },
];

/**
 * Manages preloading of images, sprites, and audio from assets/.
 * Gracefully handles empty manifests so the foundation runs with zero console errors.
 */
class AssetManager {
  constructor(paths) {
    this.paths = paths;
    this.images = new Map();
    this.sprites = new Map();
    this.audio = new Map();
  }

  loadImage(key, filename, isSprite = false) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const folder = isSprite ? this.paths.sprites : this.paths.images;
      img.onload = () => {
        const targetMap = isSprite ? this.sprites : this.images;
        targetMap.set(key, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error(`Failed to load asset: ${folder}${filename}`));
      img.src = `${folder}${filename}`;
    });
  }

  loadAudio(key, filename) {
    return new Promise((resolve, reject) => {
      const sound = new Audio();
      sound.preload = 'auto';
      sound.oncanplaythrough = () => {
        this.audio.set(key, sound);
        resolve(sound);
      };
      sound.onerror = () => reject(new Error(`Failed to load audio: ${this.paths.audio}${filename}`));
      sound.src = `${this.paths.audio}${filename}`;
    });
  }

  async loadManifest(manifest = { images: [], sprites: [], audio: [] }) {
    const tasks = [
      ...(manifest.images || []).map((item) => this.loadImage(item.key, item.file, false)),
      ...(manifest.sprites || []).map((item) => this.loadImage(item.key, item.file, true)),
      ...(manifest.audio || []).map((item) => this.loadAudio(item.key, item.file)),
    ];
    return Promise.all(tasks);
  }
}

/**
 * Tracks keyboard and canvas-normalized pointer input.
 */
class InputManager {
  constructor(canvas, logicalWidth, logicalHeight) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;
    this.keys = new Set();
    this.pointer = {
      x: logicalWidth * 0.5,
      y: logicalHeight * 0.5,
      active: false,
    };

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerLeave = this._handlePointerLeave.bind(this);

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
  }

  _handleKeyDown(event) {
    this.keys.add(event.code);
  }

  _handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  _handlePointerMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const scaleX = this.logicalWidth / rect.width;
    const scaleY = this.logicalHeight / rect.height;

    this.pointer.x = Math.max(0, Math.min(this.logicalWidth, (event.clientX - rect.left) * scaleX));
    this.pointer.y = Math.max(0, Math.min(this.logicalHeight, (event.clientY - rect.top) * scaleY));
    this.pointer.active = true;
  }

  _handlePointerLeave() {
    this.pointer.active = false;
  }
}

/**
 * Manages level blueprints, active level state, and future level transitions.
 */
class LevelManager {
  constructor(blueprints) {
    this.levels = blueprints.map((lvl) => ({ ...lvl }));
    this.currentIndex = 0;
  }

  registerLevel(levelConfig) {
    this.levels.push({ ...levelConfig });
  }

  getCount() {
    return this.levels.length;
  }

  getCurrentLevel() {
    return this.levels[this.currentIndex] || this.levels[0];
  }

  selectLevel(index) {
    if (index < 0 || index >= this.levels.length) return this.getCurrentLevel();
    this.currentIndex = index;
    return this.getCurrentLevel();
  }
}

/**
 * Renders the dark abandoned hospital atmosphere, dust particles, and lighting mask.
 */
class AtmosphereRenderer {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.elapsed = 0;
    this.flickerIntensity = 1;
    this.flashlightEnabled = true;
    this.dustMotes = this._createDustMotes(48);

    // Offscreen darkness buffer for clean subtractive flashlight lighting
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = width;
    this.lightCanvas.height = height;
    this.lightCtx = this.lightCanvas.getContext('2d');
  }

  _createDustMotes(count) {
    const motes = [];
    for (let i = 0; i < count; i += 1) {
      motes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        radius: 0.8 + Math.random() * 1.8,
        vx: -8 + Math.random() * 16,
        vy: -10 - Math.random() * 14,
        alpha: 0.12 + Math.random() * 0.28,
      });
    }
    return motes;
  }

  update(dt, level) {
    this.elapsed += dt;

    // Subtle pseudo-random fluorescent light flicker
    const pulse = Math.sin(this.elapsed * 3.1) * 0.5 + Math.sin(this.elapsed * 13.7) * 0.5;
    if (Math.random() < level.flickerRate * dt * 10) {
      this.flickerIntensity = 0.25 + Math.random() * 0.45;
    } else {
      this.flickerIntensity += (0.85 + pulse * 0.15 - this.flickerIntensity) * Math.min(1, dt * 8);
    }

    for (const mote of this.dustMotes) {
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;

      if (mote.y < -10) mote.y = this.height + 10;
      if (mote.x < -10) mote.x = this.width + 10;
      if (mote.x > this.width + 10) mote.x = -10;
    }
  }

  render(ctx, level, pointer) {
    // 1. Base Hospital Abyssal Background
    const bgGrad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.38,
      40,
      this.width * 0.5,
      this.height * 0.5,
      this.width * 0.72
    );
    bgGrad.addColorStop(0, level.ambientColor);
    bgGrad.addColorStop(1, '#040608');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Subtle Hospital Corridor Tile Grid & Architectural Depth Lines
    this._renderCorridorGrid(ctx, level);

    // 3. Overhead Flickering Fluorescent Pool
    const overheadGrad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.14,
      10,
      this.width * 0.5,
      this.height * 0.22,
      420
    );
    overheadGrad.addColorStop(0, `rgba(175, 208, 198, ${0.14 * this.flickerIntensity})`);
    overheadGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = overheadGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 4. Drifting Dust Motes
    const activeMotes = Math.min(this.dustMotes.length, level.dustCount);
    for (let i = 0; i < activeMotes; i += 1) {
      const mote = this.dustMotes[i];
      ctx.fillStyle = `rgba(205, 218, 212, ${mote.alpha})`;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Dynamic Darkness & Flashlight Mask
    this._renderLightingMask(ctx, pointer);
  }

  _renderCorridorGrid(ctx, level) {
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 165, 158, 0.055)';
    ctx.lineWidth = 1;

    const tileSize = 64;
    for (let x = 0; x <= this.width; x += tileSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = 0; y <= this.height; y += tileSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Subtle corridor door frame silhouette in center-background
    const doorW = 160;
    const doorH = 290;
    const doorX = (this.width - doorW) * 0.5;
    const doorY = this.height * 0.5 - doorH * 0.54;

    ctx.fillStyle = 'rgba(4, 6, 8, 0.72)';
    ctx.fillRect(doorX, doorY, doorW, doorH);
    ctx.strokeStyle = level.accentColor;
    ctx.globalAlpha = 0.28;
    ctx.strokeRect(doorX, doorY, doorW, doorH);

    // Small frosted ward door window
    ctx.fillStyle = `rgba(140, 185, 175, ${0.06 * this.flickerIntensity})`;
    ctx.fillRect(doorX + 44, doorY + 34, doorW - 88, 66);
    ctx.restore();
  }

  _renderLightingMask(ctx, pointer) {
    const lCtx = this.lightCtx;
    lCtx.clearRect(0, 0, this.width, this.height);

    // Darkness veil
    lCtx.globalCompositeOperation = 'source-over';
    lCtx.fillStyle = 'rgba(3, 5, 7, 0.78)';
    lCtx.fillRect(0, 0, this.width, this.height);

    if (this.flashlightEnabled) {
      const targetX = pointer.active ? pointer.x : this.width * 0.5 + Math.cos(this.elapsed * 0.6) * 140;
      const targetY = pointer.active ? pointer.y : this.height * 0.5 + Math.sin(this.elapsed * 0.8) * 70;

      lCtx.globalCompositeOperation = 'destination-out';
      const beam = lCtx.createRadialGradient(targetX, targetY, 18, targetX, targetY, 260);
      beam.addColorStop(0, 'rgba(0, 0, 0, 0.96)');
      beam.addColorStop(0.55, 'rgba(0, 0, 0, 0.48)');
      beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lCtx.fillStyle = beam;
      lCtx.beginPath();
      lCtx.arc(targetX, targetY, 260, 0, Math.PI * 2);
      lCtx.fill();
    }

    ctx.drawImage(this.lightCanvas, 0, 0);
  }
}

/**
 * Main Game Engine coordinating loop, state, UI bindings, and subsystems.
 */
class LockedWardEngine {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');

    this.assets = new AssetManager(GAME_CONFIG.assetPaths);
    this.input = new InputManager(
      this.canvas,
      GAME_CONFIG.logicalWidth,
      GAME_CONFIG.logicalHeight
    );
    this.levels = new LevelManager(LEVEL_BLUEPRINTS);
    this.atmosphere = new AtmosphereRenderer(
      GAME_CONFIG.logicalWidth,
      GAME_CONFIG.logicalHeight
    );

    this.lastFrameTime = 0;
    this.fpsAccumulator = 0;
    this.fpsFrames = 0;
    this.overlayVisible = true;

    this._ui = {
      overlay: document.getElementById('ui-overlay'),
      hudBottom: document.getElementById('hud-bottom'),
      wardLabel: document.getElementById('hud-ward-label'),
      levelIndicator: document.getElementById('hud-level-indicator'),
      fpsCounter: document.getElementById('hud-fps-counter'),
      sectorCode: document.getElementById('active-sector-code'),
      levelTabs: document.getElementById('level-tabs'),
      levelBrief: document.getElementById('level-brief'),
      btnToggleHud: document.getElementById('btn-toggle-hud'),
      btnToggleLight: document.getElementById('btn-toggle-light'),
      btnShowMenu: document.getElementById('btn-show-menu'),
    };
  }

  async init() {
    await this.assets.loadManifest();
    this._buildLevelTabs();
    this._bindUIEvents();
    this._syncLevelUI();

    this.lastFrameTime = performance.now();
    requestAnimationFrame((ts) => this._loop(ts));
  }

  _buildLevelTabs() {
    if (!this._ui.levelTabs) return;
    this._ui.levelTabs.innerHTML = '';

    this.levels.levels.forEach((level, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-tab';
      btn.textContent = `LVL 0${level.id}`;
      btn.title = level.name;
      btn.addEventListener('click', () => {
        this.levels.selectLevel(index);
        this._syncLevelUI();
      });
      this._ui.levelTabs.appendChild(btn);
    });
  }

  _bindUIEvents() {
    this._ui.btnToggleHud?.addEventListener('click', () => this.setOverlayVisible(false));
    this._ui.btnShowMenu?.addEventListener('click', () => this.setOverlayVisible(true));
    this._ui.btnToggleLight?.addEventListener('click', () => this.toggleFlashlight());

    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyF') {
        this.toggleFlashlight();
      } else if (event.code === 'Escape') {
        this.setOverlayVisible(!this.overlayVisible);
      } else if (event.code.startsWith('Digit')) {
        const num = Number(event.code.replace('Digit', ''));
        if (num >= 1 && num <= this.levels.getCount()) {
          this.levels.selectLevel(num - 1);
          this._syncLevelUI();
        }
      }
    });
  }

  setOverlayVisible(visible) {
    this.overlayVisible = visible;
    this._ui.overlay?.classList.toggle('is-hidden', !visible);
    this._ui.hudBottom?.classList.toggle('is-hidden', visible);
    if (!visible) {
      this.canvas.focus();
    }
  }

  toggleFlashlight() {
    this.atmosphere.flashlightEnabled = !this.atmosphere.flashlightEnabled;
    if (this._ui.btnToggleLight) {
      this._ui.btnToggleLight.textContent = this.atmosphere.flashlightEnabled
        ? 'FLASHLIGHT: ON'
        : 'FLASHLIGHT: OFF';
    }
  }

  _syncLevelUI() {
    const level = this.levels.getCurrentLevel();
    const total = String(this.levels.getCount()).padStart(2, '0');
    const current = String(level.id).padStart(2, '0');

    if (this._ui.wardLabel) {
      this._ui.wardLabel.textContent = `FACILITY: ST. JUDE ANNEX // ${level.ward}`;
    }
    if (this._ui.levelIndicator) {
      this._ui.levelIndicator.textContent = `LEVEL ${current} / ${total}`;
    }
    if (this._ui.sectorCode) {
      this._ui.sectorCode.textContent = `${level.code} — ${level.name.toUpperCase()}`;
    }
    if (this._ui.levelBrief) {
      this._ui.levelBrief.textContent = level.brief;
    }

    const tabs = this._ui.levelTabs?.querySelectorAll('.level-tab');
    tabs?.forEach((tab, idx) => {
      tab.classList.toggle('is-active', idx === this.levels.currentIndex);
    });
  }

  _updateFPS(dt) {
    this.fpsAccumulator += dt;
    this.fpsFrames += 1;

    if (this.fpsAccumulator >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsAccumulator);
      if (this._ui.fpsCounter) {
        this._ui.fpsCounter.textContent = `${fps} FPS`;
      }
      this.fpsAccumulator = 0;
      this.fpsFrames = 0;
    }
  }

  _loop(timestamp) {
    const rawDt = (timestamp - this.lastFrameTime) / 1000;
    this.lastFrameTime = timestamp;
    const dt = Math.min(GAME_CONFIG.maxDeltaSeconds, Math.max(0, rawDt));

    const currentLevel = this.levels.getCurrentLevel();
    this.atmosphere.update(dt, currentLevel);
    this.atmosphere.render(this.ctx, currentLevel, this.input.pointer);
    this._updateFPS(dt);

    requestAnimationFrame((ts) => this._loop(ts));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const engine = new LockedWardEngine();
  engine.init().catch((error) => {
    console.error('[LOCKED WARD] Initialization error:', error);
  });
});
