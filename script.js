'use strict';

/**
 * LOCKED WARD — 2D Horror Escape Engine & Main Menu Controller
 * Pure HTML5 Canvas, CSS3, and Vanilla JavaScript.
 * Scalable architecture supporting 5+ modular hospital levels.
 */

const GAME_CONFIG = Object.freeze({
  title: 'LOCKED WARD',
  logicalWidth: 1280,
  logicalHeight: 720,
  maxDeltaSeconds: 0.05,
  storageKey: 'locked_ward_settings_v1',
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
    ambientColor: '#0c1816',
    accentColor: '#2b5e52',
    flickerRate: 0.08,
    dustCount: 28,
    brief: 'Flooded reception desk, shattered triage glass, and the rusted intake gate.',
  },
  {
    id: 2,
    code: 'SECTOR-02',
    name: 'Isolation Corridor',
    ward: 'WARD 02 // QUARANTINE CELLS',
    ambientColor: '#0b1416',
    accentColor: '#26534e',
    flickerRate: 0.14,
    dustCount: 34,
    brief: 'Padded cells with scratched observation slits and an erratic power relay.',
  },
  {
    id: 3,
    code: 'SECTOR-03',
    name: 'Surgical Theater',
    ward: 'WARD 03 // OPERATING BLOCK B',
    ambientColor: '#130f11',
    accentColor: '#8f1d24',
    flickerRate: 0.18,
    dustCount: 38,
    brief: 'Abandoned operating lamps, oxidized instrument trays, and locked scrub doors.',
  },
  {
    id: 4,
    code: 'SECTOR-04',
    name: 'Morgue & Cold Storage',
    ward: 'SUB-LEVEL B2 // COLD STORAGE',
    ambientColor: '#091216',
    accentColor: '#28525d',
    flickerRate: 0.22,
    dustCount: 44,
    brief: 'Freezer mist, failing backup generator, and numbered stainless drawers.',
  },
  {
    id: 5,
    code: 'SECTOR-05',
    name: 'Rooftop Helipad Exit',
    ward: 'ROOF ACCESS // ESCAPE ROUTE',
    ambientColor: '#110d0f',
    accentColor: '#a6383e',
    flickerRate: 0.11,
    dustCount: 32,
    brief: 'Storm-lashed stairwell leading to the final chained perimeter exit.',
  },
];

/**
 * Procedural Web Audio API soundscape for hospital drones, power static, and UI cues.
 * Self-contained with zero external audio dependencies.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.droneNodes = [];
    this.volume = 0.75;
    this.isDronePlaying = false;
  }

  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;
    this.masterGain.connect(this.ctx.destination);
    return true;
  }

  setVolume(percent) {
    this.volume = Math.max(0, Math.min(1, percent / 100));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  startAmbience() {
    if (!this._ensureContext() || this.isDronePlaying) return;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(0.001, now);
    droneGain.gain.exponentialRampToValueAtTime(0.18, now + 1.8);

    filter.connect(droneGain);
    droneGain.connect(this.masterGain);

    const freqs = [52, 78, 103.5];
    freqs.forEach((hz, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      osc.frequency.value = hz;
      osc.connect(filter);
      osc.start(now);
      this.droneNodes.push(osc);
    });

    this.isDronePlaying = true;
  }

  playBeatCue() {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.65);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  playConfirmCue() {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.35);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }
}

/**
 * Manages preloading of images, sprites, and audio from assets/.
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
        (isSprite ? this.sprites : this.images).set(key, img);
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

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('pointermove', (e) => this._handlePointerMove(e));
    this.canvas.addEventListener('pointerleave', () => {
      this.pointer.active = false;
    });
  }

  _handlePointerMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const scaleX = this.logicalWidth / rect.width;
    const scaleY = this.logicalHeight / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;

    if (x >= 0 && x <= this.logicalWidth && y >= 0 && y <= this.logicalHeight) {
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.active = true;
    }
  }
}

/**
 * Manages level blueprints and active sector selection.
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
 * Renders the abandoned hospital corridor, emergency glow, fog particles, and flashlight mask.
 */
class AtmosphereRenderer {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.elapsed = 0;
    this.flickerIntensity = 1;
    this.flashlightEnabled = true;
    this.fogEnabled = true;
    this.flickerEnabled = true;
    this.dustMotes = this._createDustMotes(48);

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
        radius: 0.9 + Math.random() * 1.9,
        vx: -8 + Math.random() * 16,
        vy: -10 - Math.random() * 14,
        alpha: 0.14 + Math.random() * 0.28,
      });
    }
    return motes;
  }

  update(dt, level) {
    this.elapsed += dt;

    if (!this.flickerEnabled) {
      this.flickerIntensity = 0.85;
    } else {
      const pulse = Math.sin(this.elapsed * 3.1) * 0.5 + Math.sin(this.elapsed * 13.7) * 0.5;
      if (Math.random() < level.flickerRate * dt * 10) {
        this.flickerIntensity = 0.22 + Math.random() * 0.45;
      } else {
        this.flickerIntensity += (0.85 + pulse * 0.15 - this.flickerIntensity) * Math.min(1, dt * 8);
      }
    }

    if (this.fogEnabled) {
      for (const mote of this.dustMotes) {
        mote.x += mote.vx * dt;
        mote.y += mote.vy * dt;

        if (mote.y < -10) mote.y = this.height + 10;
        if (mote.x < -10) mote.x = this.width + 10;
        if (mote.x > this.width + 10) mote.x = -10;
      }
    }
  }

  render(ctx, level, pointer) {
    // 1. Charcoal + Hospital Green Base
    const bgGrad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.38,
      40,
      this.width * 0.5,
      this.height * 0.5,
      this.width * 0.74
    );
    bgGrad.addColorStop(0, level.ambientColor);
    bgGrad.addColorStop(1, '#060809');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Hospital Corridor Perspective & Door Silhouette
    this._renderHospitalCorridor(ctx, level);

    // 3. Subtle White Overhead Fluorescent Pool
    const overheadGrad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.12,
      12,
      this.width * 0.5,
      this.height * 0.2,
      440
    );
    overheadGrad.addColorStop(0, `rgba(228, 235, 232, ${0.15 * this.flickerIntensity})`);
    overheadGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = overheadGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 4. Drifting Dust / Ash Motes
    if (this.fogEnabled) {
      const activeMotes = Math.min(this.dustMotes.length, level.dustCount);
      for (let i = 0; i < activeMotes; i += 1) {
        const mote = this.dustMotes[i];
        ctx.fillStyle = `rgba(228, 235, 232, ${mote.alpha})`;
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Dynamic Darkness & Flashlight Mask
    this._renderLightingMask(ctx, pointer);
  }

  _renderHospitalCorridor(ctx, level) {
    ctx.save();
    ctx.strokeStyle = 'rgba(75, 143, 126, 0.08)';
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

    // Perspective corridor walls converging toward center ward door
    const cx = this.width * 0.5;
    const cy = this.height * 0.48;
    const doorW = 168;
    const doorH = 296;
    const doorX = cx - doorW * 0.5;
    const doorY = cy - doorH * 0.5;

    ctx.strokeStyle = 'rgba(228, 235, 232, 0.06)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(doorX - 110, doorY - 40);
    ctx.moveTo(this.width, 0);
    ctx.lineTo(doorX + doorW + 110, doorY - 40);
    ctx.moveTo(0, this.height);
    ctx.lineTo(doorX - 110, doorY + doorH + 40);
    ctx.moveTo(this.width, this.height);
    ctx.lineTo(doorX + doorW + 110, doorY + doorH + 40);
    ctx.stroke();

    // Ward double-door silhouette
    ctx.fillStyle = 'rgba(5, 7, 8, 0.78)';
    ctx.fillRect(doorX, doorY, doorW, doorH);
    ctx.strokeStyle = level.accentColor;
    ctx.globalAlpha = 0.36;
    ctx.strokeRect(doorX, doorY, doorW, doorH);

    // Door center seam & frosted glass panes
    ctx.beginPath();
    ctx.moveTo(cx, doorY);
    ctx.lineTo(cx, doorY + doorH);
    ctx.stroke();

    ctx.fillStyle = `rgba(228, 235, 232, ${0.07 * this.flickerIntensity})`;
    ctx.fillRect(doorX + 20, doorY + 34, 52, 74);
    ctx.fillRect(cx + 12, doorY + 34, 52, 74);

    // Emergency exit sign glow above door
    const signAlpha = this.flickerEnabled ? 0.38 + 0.32 * Math.sin(this.elapsed * 2.4) : 0.55;
    ctx.fillStyle = `rgba(255, 54, 66, ${signAlpha})`;
    ctx.fillRect(cx - 26, doorY - 22, 52, 12);
    ctx.restore();
  }

  _renderLightingMask(ctx, pointer) {
    const lCtx = this.lightCtx;
    lCtx.clearRect(0, 0, this.width, this.height);

    lCtx.globalCompositeOperation = 'source-over';
    lCtx.fillStyle = 'rgba(5, 7, 8, 0.76)';
    lCtx.fillRect(0, 0, this.width, this.height);

    if (this.flashlightEnabled) {
      const targetX = pointer.active ? pointer.x : this.width * 0.5 + Math.cos(this.elapsed * 0.6) * 160;
      const targetY = pointer.active ? pointer.y : this.height * 0.48 + Math.sin(this.elapsed * 0.8) * 75;

      lCtx.globalCompositeOperation = 'destination-out';
      const beam = lCtx.createRadialGradient(targetX, targetY, 20, targetX, targetY, 280);
      beam.addColorStop(0, 'rgba(0, 0, 0, 0.96)');
      beam.addColorStop(0.55, 'rgba(0, 0, 0, 0.48)');
      beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lCtx.fillStyle = beam;
      lCtx.beginPath();
      lCtx.arc(targetX, targetY, 280, 0, Math.PI * 2);
      lCtx.fill();
    }

    ctx.drawImage(this.lightCanvas, 0, 0);
  }
}

/**
 * Main Engine coordinating Menu Screens, Settings, Level Selection, and Render Loop.
 */
class LockedWardEngine {
  constructor() {
    this.container = document.getElementById('game-container');
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');

    this.assets = new AssetManager(GAME_CONFIG.assetPaths);
    this.sound = new SoundEngine();
    this.input = new InputManager(this.canvas, GAME_CONFIG.logicalWidth, GAME_CONFIG.logicalHeight);
    this.levels = new LevelManager(LEVEL_BLUEPRINTS);
    this.atmosphere = new AtmosphereRenderer(GAME_CONFIG.logicalWidth, GAME_CONFIG.logicalHeight);

    this.activeScreen = 'main-menu';
    this.introTimers = [];
    this.lastFrameTime = 0;
    this.fpsAccumulator = 0;
    this.fpsFrames = 0;

    this.settings = this._loadSettings();

    this.screens = {
      'main-menu': document.getElementById('screen-main-menu'),
      intro: document.getElementById('screen-intro'),
      'level-select': document.getElementById('screen-level-select'),
      'how-to-play': document.getElementById('screen-how-to-play'),
      settings: document.getElementById('screen-settings'),
      credits: document.getElementById('screen-credits'),
    };

    this._ui = {
      wardLabel: document.getElementById('hud-ward-label'),
      levelIndicator: document.getElementById('hud-level-indicator'),
      fpsCounter: document.getElementById('hud-fps-counter'),
      hudBottom: document.getElementById('hud-bottom'),
      gameplaySectorBadge: document.getElementById('gameplay-sector-badge'),
      gameplayObjective: document.getElementById('gameplay-objective'),
      gameplayObjectiveText: document.getElementById('gameplay-objective-text'),
      levelGrid: document.getElementById('level-grid'),
      selectedLevelSummary: document.getElementById('selected-level-summary'),
      btnLaunchLevel: document.getElementById('btn-launch-level'),
      btnReturnMenu: document.getElementById('btn-return-menu'),
      btnSkipIntro: document.getElementById('btn-skip-intro'),
      btnStartMission: document.getElementById('btn-start-mission'),
      storyLines: document.querySelectorAll('#intro-story-stage .story-line'),
      introPips: document.querySelectorAll('#intro-progress .progress-pip'),
      scanlinesLayer: document.getElementById('scanlines-layer'),
      settingVolume: document.getElementById('setting-volume'),
      settingVolumeVal: document.getElementById('setting-volume-val'),
      settingFog: document.getElementById('setting-fog'),
      settingFlicker: document.getElementById('setting-flicker'),
      settingScanlines: document.getElementById('setting-scanlines'),
    };
  }

  async init() {
    await this.assets.loadManifest();
    this._buildLevelGrid();
    this._bindNavigation();
    this._bindSettings();
    this._applySettings();
    this._syncLevelUI();
    this.showScreen('main-menu');

    this.lastFrameTime = performance.now();
    requestAnimationFrame((ts) => this._loop(ts));
  }

  _loadSettings() {
    const defaults = { volume: 75, fog: true, flicker: true, scanlines: true };
    try {
      const raw = localStorage.getItem(GAME_CONFIG.storageKey);
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch {
      return defaults;
    }
  }

  _saveSettings() {
    try {
      localStorage.setItem(GAME_CONFIG.storageKey, JSON.stringify(this.settings));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  _applySettings() {
    this.atmosphere.fogEnabled = this.settings.fog;
    this.atmosphere.flickerEnabled = this.settings.flicker;
    this.sound.setVolume(this.settings.volume);

    this.container?.classList.toggle('no-fog', !this.settings.fog);
    this.container?.classList.toggle('no-flicker', !this.settings.flicker);
    this._ui.scanlinesLayer?.classList.toggle('is-disabled', !this.settings.scanlines);

    if (this._ui.settingVolume) this._ui.settingVolume.value = String(this.settings.volume);
    if (this._ui.settingVolumeVal) this._ui.settingVolumeVal.textContent = `${this.settings.volume}%`;
    if (this._ui.settingFog) this._ui.settingFog.checked = this.settings.fog;
    if (this._ui.settingFlicker) this._ui.settingFlicker.checked = this.settings.flicker;
    if (this._ui.settingScanlines) this._ui.settingScanlines.checked = this.settings.scanlines;
  }

  _bindSettings() {
    this._ui.settingVolume?.addEventListener('input', (e) => {
      this.settings.volume = Number(e.target.value);
      this._applySettings();
      this._saveSettings();
    });

    this._ui.settingFog?.addEventListener('change', (e) => {
      this.settings.fog = e.target.checked;
      this._applySettings();
      this._saveSettings();
    });

    this._ui.settingFlicker?.addEventListener('change', (e) => {
      this.settings.flicker = e.target.checked;
      this._applySettings();
      this._saveSettings();
    });

    this._ui.settingScanlines?.addEventListener('change', (e) => {
      this.settings.scanlines = e.target.checked;
      this._applySettings();
      this._saveSettings();
    });
  }

  _buildLevelGrid() {
    if (!this._ui.levelGrid) return;
    this._ui.levelGrid.innerHTML = '';

    this.levels.levels.forEach((level, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card';
      card.innerHTML = `
        <span class="level-card-code">${level.code}</span>
        <span class="level-card-name">${level.name}</span>
        <span class="level-card-brief">${level.brief}</span>
      `;
      card.addEventListener('click', () => {
        this.levels.selectLevel(index);
        this._syncLevelUI();
      });
      this._ui.levelGrid.appendChild(card);
    });
  }

  _bindNavigation() {
    document.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-action');
        if (action === 'play') {
          this.startIntro();
        } else if (action === 'back') {
          this.showScreen('main-menu');
        } else if (this.screens[action]) {
          this.showScreen(action);
        }
      });
    });

    this._ui.btnSkipIntro?.addEventListener('click', () => this.launchGameplay());
    this._ui.btnStartMission?.addEventListener('click', () => this.launchGameplay());
    this._ui.btnLaunchLevel?.addEventListener('click', () => this.launchGameplay());
    this._ui.btnReturnMenu?.addEventListener('click', () => this.showScreen('main-menu'));

    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyF') {
        this.atmosphere.flashlightEnabled = !this.atmosphere.flashlightEnabled;
      } else if (event.code === 'Escape') {
        if (this.activeScreen !== 'main-menu') {
          this.showScreen('main-menu');
        }
      } else if (this.activeScreen === 'gameplay' && event.code.startsWith('Digit')) {
        const num = Number(event.code.replace('Digit', ''));
        if (num >= 1 && num <= this.levels.getCount()) {
          this.levels.selectLevel(num - 1);
          this._syncLevelUI();
        }
      }
    });
  }

  _clearIntroTimers() {
    this.introTimers.forEach((id) => clearTimeout(id));
    this.introTimers = [];
  }

  startIntro() {
    this._clearIntroTimers();
    this.sound.startAmbience();
    this.sound.playConfirmCue();
    this.showScreen('intro');

    this._ui.btnStartMission?.classList.remove('is-ready');
    this._ui.storyLines?.forEach((line) => {
      line.classList.remove('is-visible', 'is-dimmed');
    });
    this._ui.introPips?.forEach((pip, idx) => {
      pip.classList.toggle('is-active', idx === 0);
    });

    const beatDelayMs = 3100;
    const totalBeats = this._ui.storyLines?.length || 0;

    for (let i = 0; i < totalBeats; i += 1) {
      const timerId = setTimeout(() => {
        if (this.activeScreen !== 'intro') return;
        this._revealStoryBeat(i, totalBeats);
      }, i === 0 ? 280 : i * beatDelayMs);
      this.introTimers.push(timerId);
    }
  }

  _revealStoryBeat(beatIndex, totalBeats) {
    this._ui.storyLines?.forEach((line, idx) => {
      if (idx < beatIndex) {
        line.classList.add('is-visible', 'is-dimmed');
      } else if (idx === beatIndex) {
        line.classList.add('is-visible');
        line.classList.remove('is-dimmed');
      }
    });

    this._ui.introPips?.forEach((pip, idx) => {
      pip.classList.toggle('is-active', idx <= beatIndex);
    });

    if (beatIndex > 0) {
      this.sound.playBeatCue();
    }

    if (beatIndex === totalBeats - 1) {
      this._ui.btnStartMission?.classList.add('is-ready');
    }
  }

  launchGameplay() {
    this._clearIntroTimers();
    this.sound.startAmbience();
    this.sound.playConfirmCue();
    this._syncLevelUI();
    this.showScreen('gameplay');
  }

  showScreen(screenName) {
    if (screenName !== 'intro') {
      this._clearIntroTimers();
    }
    this.activeScreen = screenName;

    Object.entries(this.screens).forEach(([key, el]) => {
      if (!el) return;
      const isTarget = key === screenName;
      if (isTarget) {
        el.hidden = false;
        requestAnimationFrame(() => el.classList.add('is-active'));
      } else {
        el.classList.remove('is-active');
        setTimeout(() => {
          if (this.activeScreen !== key) {
            el.hidden = true;
          }
        }, 280);
      }
    });

    const inGameplay = screenName === 'gameplay';
    this._ui.hudBottom?.classList.toggle('is-hidden', !inGameplay);
    this._ui.gameplayObjective?.classList.toggle('is-hidden', !inGameplay);
    if (inGameplay) {
      this.canvas.focus();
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
    if (this._ui.selectedLevelSummary) {
      this._ui.selectedLevelSummary.textContent = `${level.code}: ${level.name.toUpperCase()}`;
    }
    if (this._ui.gameplaySectorBadge) {
      this._ui.gameplaySectorBadge.textContent = `${level.code}: ${level.name.toUpperCase()}`;
    }
    if (this._ui.gameplayObjectiveText) {
      this._ui.gameplayObjectiveText.textContent = `Explore ${level.name} • Restore auxiliary power & unlock the sector door`;
    }

    const cards = this._ui.levelGrid?.querySelectorAll('.level-card');
    cards?.forEach((card, idx) => {
      card.classList.toggle('is-selected', idx === this.levels.currentIndex);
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
