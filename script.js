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
  progressKey: 'locked_ward_progress_v1',
  sessionInventoryKey: 'locked_ward_session_inventory_v1',
  assetPaths: Object.freeze({
    images: 'assets/images/',
    audio: 'assets/audio/',
    sprites: 'assets/sprites/',
  }),
});

/**
 * 7 Unique Mission Items for LOCKED WARD.
 */
const ITEM_CATALOG = [
  {
    id: 'hospital_key',
    name: 'Hospital Key',
    icon: '🗝️',
    usage: 'Unlocks standard ward doors',
    description: 'A worn brass master key stamped "ST. JUDE ADMISSIONS". Fits standard interior ward locks.',
  },
  {
    id: 'security_card',
    name: 'Security Access Card',
    icon: '💳',
    usage: 'Unlocks restricted sector doors',
    description: 'Magnetic staff keycard granting clearance to Security, Operating, Generator, and Basement sectors.',
  },
  {
    id: 'generator_fuse',
    name: 'Generator Fuse',
    icon: '⚡',
    usage: 'Used at the Main Generator Panel',
    description: 'Heavy-duty 60A ceramic fuse needed to restore the hospital auxiliary power grid.',
  },
  {
    id: 'battery',
    name: 'Battery',
    icon: '🔋',
    usage: 'Powers the Security Relay Console',
    description: 'High-capacity lithium cell salvaged from patient monitoring equipment.',
  },
  {
    id: 'electrical_cable',
    name: 'Electrical Cable',
    icon: '🔌',
    usage: 'Bridges damaged generator conduits',
    description: 'Thick insulated copper jumper cable required to complete the main generator circuit.',
  },
  {
    id: 'medical_key',
    name: 'Medical Storage Key',
    icon: '🔑',
    usage: 'Unlocks the Nurse Station Medical Cabinet',
    description: 'Small silver key tagged "PHARMACY & LOCKBOX". Opens sealed medical cabinets.',
  },
  {
    id: 'exit_key',
    name: 'Emergency Exit Key',
    icon: '🚪',
    usage: 'Unlocks the Final Perimeter Exit',
    description: 'Heavy-duty steel override key for the chained Final Exit gate.',
  },
];

/**
 * Manages unique mission item collection, inspection, and sessionStorage persistence.
 */
class InventorySystem {
  constructor(catalog, sessionKey) {
    this.catalog = catalog;
    this.sessionKey = sessionKey;
    this.collected = this._loadSession();
    this.selectedId = this.collected.size > 0 ? Array.from(this.collected)[0] : null;
  }

  _loadSession() {
    try {
      const raw = sessionStorage.getItem(this.sessionKey);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed) : new Set();
    } catch {
      return new Set();
    }
  }

  _saveSession() {
    try {
      sessionStorage.setItem(this.sessionKey, JSON.stringify(Array.from(this.collected)));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  hasItem(id) {
    return this.collected.has(id);
  }

  getItemDef(id) {
    return this.catalog.find((item) => item.id === id) || null;
  }

  addItem(id) {
    if (this.collected.has(id) || !this.getItemDef(id)) {
      return false;
    }
    this.collected.add(id);
    this.selectedId = id;
    this._saveSession();
    return true;
  }

  getCount() {
    return this.collected.size;
  }

  getTotal() {
    return this.catalog.length;
  }

  renderPanel(gridEl, inspectorEls) {
    if (!gridEl) return;
    gridEl.innerHTML = '';

    this.catalog.forEach((item) => {
      const isCollected = this.collected.has(item.id);
      const isSelected = this.selectedId === item.id;

      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'inv-slot';
      if (isCollected) slot.classList.add('is-collected');
      if (isSelected) slot.classList.add('is-selected');
      slot.disabled = !isCollected;

      slot.innerHTML = `
        <span class="inv-slot-icon">${isCollected ? item.icon : '🔒'}</span>
        <span class="inv-slot-name">${isCollected ? item.name : 'UNDISCOVERED'}</span>
      `;

      if (isCollected) {
        slot.addEventListener('click', () => {
          this.selectedId = item.id;
          this.renderPanel(gridEl, inspectorEls);
        });
      }

      gridEl.appendChild(slot);
    });

    const selected = this.selectedId && this.collected.has(this.selectedId)
      ? this.getItemDef(this.selectedId)
      : null;

    if (selected) {
      if (inspectorEls.icon) inspectorEls.icon.textContent = selected.icon;
      if (inspectorEls.name) inspectorEls.name.textContent = selected.name.toUpperCase();
      if (inspectorEls.status) inspectorEls.status.textContent = selected.usage;
      if (inspectorEls.desc) inspectorEls.desc.textContent = selected.description;
    } else {
      if (inspectorEls.icon) inspectorEls.icon.textContent = '?';
      if (inspectorEls.name) inspectorEls.name.textContent = 'NO ITEM SELECTED';
      if (inspectorEls.status) inspectorEls.status.textContent = 'Select a collected item to inspect';
      if (inspectorEls.desc) {
        inspectorEls.desc.textContent =
          'Explore the abandoned hospital wards and press E near drawers, lockers, desks, and trays to collect essential survival items.';
      }
    }
  }
}

/**
 * Scalable 5-level registry.
 * Additional levels can be appended or registered via LevelManager.registerLevel().
 */
/**
 * Reusable 10-Zone Abandoned Hospital Floorplan (1280x720 single-screen).
 * Shared across all 5 levels with per-level spawn, locked doors, and lighting.
 */
class HospitalEnvironment {
  constructor() {
    this.zones = [
      { id: 'entrance', label: 'ENTRANCE', x: 24, y: 24, w: 206, h: 286, floor: '#102140' },
      { id: 'reception', label: 'RECEPTION', x: 230, y: 24, w: 240, h: 286, floor: '#13264a' },
      { id: 'nurse', label: 'NURSE STATION', x: 470, y: 24, w: 210, h: 286, floor: '#112547' },
      { id: 'patients', label: 'PATIENT ROOMS', x: 680, y: 24, w: 300, h: 286, floor: '#102242' },
      { id: 'operating', label: 'OPERATING ROOM', x: 980, y: 24, w: 276, h: 286, floor: '#0f274a' },
      { id: 'corridor', label: 'MAIN CORRIDOR', x: 24, y: 310, w: 1232, h: 100, floor: '#14294f' },
      { id: 'emergency', label: 'EMERGENCY WARD', x: 24, y: 410, w: 316, h: 286, floor: '#132344' },
      { id: 'security', label: 'SECURITY ROOM', x: 340, y: 410, w: 230, h: 286, floor: '#10203e' },
      { id: 'generator', label: 'GENERATOR ROOM', x: 570, y: 410, w: 260, h: 286, floor: '#142444' },
      { id: 'basement', label: 'BASEMENT B1', x: 830, y: 410, w: 240, h: 286, floor: '#0e1b36' },
      { id: 'exit', label: 'FINAL EXIT', x: 1070, y: 410, w: 186, h: 286, floor: '#152242' },
    ];

    this.walls = [
      // Outer Perimeter
      { x: 0, y: 0, w: 1280, h: 24, type: 'wall' },
      { x: 0, y: 696, w: 1280, h: 24, type: 'wall' },
      { x: 0, y: 0, w: 24, h: 720, type: 'wall' },
      { x: 1256, y: 0, w: 24, h: 720, type: 'wall' },

      // Top Room Vertical Partitions
      { x: 224, y: 24, w: 12, h: 286, type: 'wall' },
      { x: 464, y: 24, w: 12, h: 286, type: 'wall' },
      { x: 674, y: 24, w: 12, h: 286, type: 'wall' },
      { x: 824, y: 24, w: 12, h: 286, type: 'wall' }, // Split Patient Room 101 / 102
      { x: 974, y: 24, w: 12, h: 286, type: 'wall' },

      // Top Corridor Wall Segments (leaving 72px-80px doorways)
      { x: 24, y: 304, w: 72, h: 12, type: 'wall' },
      { x: 176, y: 304, w: 132, h: 12, type: 'wall' },
      { x: 384, y: 304, w: 152, h: 12, type: 'wall' },
      { x: 612, y: 304, w: 108, h: 12, type: 'wall' },
      { x: 792, y: 304, w: 80, h: 12, type: 'wall' },
      { x: 944, y: 304, w: 126, h: 12, type: 'wall' },
      { x: 1146, y: 304, w: 110, h: 12, type: 'wall' },

      // Bottom Room Vertical Partitions
      { x: 334, y: 410, w: 12, h: 286, type: 'wall' },
      { x: 564, y: 410, w: 12, h: 286, type: 'wall' },
      { x: 824, y: 410, w: 12, h: 286, type: 'wall' },
      { x: 1064, y: 410, w: 12, h: 286, type: 'wall' },

      // Bottom Corridor Wall Segments (leaving 72px-80px doorways)
      { x: 24, y: 404, w: 116, h: 12, type: 'wall' },
      { x: 216, y: 404, w: 204, h: 12, type: 'wall' },
      { x: 492, y: 404, w: 168, h: 12, type: 'wall' },
      { x: 736, y: 404, w: 174, h: 12, type: 'wall' },
      { x: 986, y: 404, w: 134, h: 12, type: 'wall' },
      { x: 1196, y: 404, w: 60, h: 12, type: 'wall' },
    ];

    // Doors that can be locked per level
    this.doors = [
      { id: 'door-entrance', x: 96, y: 304, w: 80, h: 12, label: 'Entrance Door' },
      { id: 'door-operating', x: 1070, y: 304, w: 76, h: 12, label: 'Operating Room Door' },
      { id: 'door-security', x: 420, y: 404, w: 72, h: 12, label: 'Security Door' },
      { id: 'door-generator', x: 660, y: 404, w: 76, h: 12, label: 'Generator Door' },
      { id: 'door-basement', x: 910, y: 404, w: 76, h: 12, label: 'Basement Gate' },
      { id: 'door-exit', x: 1236, y: 500, w: 20, h: 110, label: 'Final Perimeter Exit' },
    ];

    // Detailed Hospital Furniture & Environmental Obstacles
    this.props = [
      // Entrance
      { x: 54, y: 68, w: 40, h: 36, type: 'wheelchair', label: 'Overturned Wheelchair' },
      { x: 158, y: 56, w: 42, h: 24, type: 'bench', label: 'Entrance Bench' },
      // Reception
      { x: 274, y: 84, w: 146, h: 40, type: 'desk', label: 'Reception Desk' },
      { x: 266, y: 214, w: 54, h: 26, type: 'bench', label: 'Waiting Chairs' },
      { x: 374, y: 214, w: 54, h: 26, type: 'bench', label: 'Waiting Chairs' },
      // Nurse Station
      { x: 516, y: 104, w: 118, h: 46, type: 'desk', label: 'Nurse Station Counter' },
      { x: 500, y: 38, w: 66, h: 26, type: 'cabinet', label: 'Medicine Cabinet' },
      // Patient Rooms (101 & 102)
      { x: 702, y: 56, w: 52, h: 92, type: 'bed', label: 'Patient Bed 101' },
      { x: 774, y: 56, w: 32, h: 32, type: 'table', label: 'Nightstand' },
      { x: 856, y: 56, w: 52, h: 92, type: 'bed', label: 'Patient Bed 102' },
      { x: 926, y: 56, w: 32, h: 32, type: 'table', label: 'Nightstand' },
      // Operating Room
      { x: 1084, y: 110, w: 68, h: 104, type: 'operating_table', label: 'Operating Table' },
      { x: 1014, y: 66, w: 44, h: 30, type: 'tray', label: 'Instrument Tray' },
      { x: 1186, y: 66, w: 44, h: 38, type: 'monitor', label: 'Vitals Monitor' },
      // Emergency Ward
      { x: 58, y: 516, w: 52, h: 96, type: 'bed', label: 'Emergency Gurney A' },
      { x: 164, y: 516, w: 52, h: 96, type: 'bed', label: 'Emergency Gurney B' },
      { x: 266, y: 466, w: 44, h: 34, type: 'tray', label: 'Crash Cart' },
      // Security Room
      { x: 376, y: 590, w: 152, h: 40, type: 'console', label: 'Security Console' },
      { x: 364, y: 452, w: 36, h: 72, type: 'cabinet', label: 'Security Lockers' },
      // Electrical Generator Room
      { x: 632, y: 522, w: 128, h: 76, type: 'generator', label: 'Main Generator' },
      { x: 592, y: 436, w: 36, h: 52, type: 'breaker', label: 'Electrical Control Panel' },
      { x: 740, y: 436, w: 58, h: 24, type: 'cable_conduit', label: 'Damaged Cable Conduit' },
      { x: 778, y: 524, w: 34, h: 66, type: 'battery_bank', label: 'Backup Battery Bank' },
      // Basement
      { x: 984, y: 566, w: 66, h: 106, type: 'stairs', label: 'Basement Stairwell' },
      { x: 856, y: 462, w: 44, h: 44, type: 'crate', label: 'Supply Crate' },
      { x: 856, y: 522, w: 44, h: 44, type: 'crate', label: 'Supply Crate' },
      // Final Exit
      { x: 1104, y: 626, w: 72, h: 36, type: 'crate', label: 'Barricade Crates' },
    ];

    this.windows = [
      { x: 60, y: 20, w: 90, h: 6 },
      { x: 310, y: 20, w: 90, h: 6 },
      { x: 710, y: 20, w: 80, h: 6 },
      { x: 860, y: 20, w: 80, h: 6 },
      { x: 1060, y: 20, w: 110, h: 6 },
    ];

    this.emergencyBeacons = [
      { x: 136, y: 312 },
      { x: 290, y: 410 },
      { x: 698, y: 410 },
      { x: 1236, y: 555 },
    ];

    this.hidingSpots = [
      { id: 'hide-reception', x: 326, y: 152, w: 68, h: 46, label: 'Reception Alcove' },
      { id: 'hide-emergency', x: 112, y: 432, w: 68, h: 46, label: 'Emergency Curtain' },
      { id: 'hide-patients', x: 888, y: 196, w: 68, h: 46, label: 'Patient Room 102' },
      { id: 'hide-basement', x: 904, y: 616, w: 68, h: 46, label: 'Basement Shadows' },
    ];

    this._staticCanvas = null;
    this._staticLevelId = null;
  }

  _ensureStaticCache(level) {
    if (this._staticCanvas && this._staticLevelId === level.id) {
      return this._staticCanvas;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const sCtx = canvas.getContext('2d');

    // 1. Zone Floors & Tile Grids (cached once per level!)
    for (const zone of this.zones) {
      sCtx.fillStyle = zone.floor;
      sCtx.fillRect(zone.x, zone.y, zone.w, zone.h);

      sCtx.strokeStyle = 'rgba(75, 143, 126, 0.065)';
      sCtx.lineWidth = 1;
      const step = 32;
      for (let x = zone.x; x <= zone.x + zone.w; x += step) {
        sCtx.beginPath();
        sCtx.moveTo(x, zone.y);
        sCtx.lineTo(x, zone.y + zone.h);
        sCtx.stroke();
      }
      for (let y = zone.y; y <= zone.y + zone.h; y += step) {
        sCtx.beginPath();
        sCtx.moveTo(zone.x, y);
        sCtx.lineTo(zone.x + zone.w, y);
        sCtx.stroke();
      }
    }

    // Zone Floor Accents & Industrial Pipes
    this._renderZoneAccents(sCtx, level);

    // Walls (Navy Blue with Glowing Cyan Trim)
    for (const wall of this.walls) {
      sCtx.fillStyle = '#1b3664';
      sCtx.fillRect(wall.x, wall.y, wall.w, wall.h);
      sCtx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      sCtx.lineWidth = 1.2;
      sCtx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    }

    // Room Signs
    sCtx.font = '600 9px "Cascadia Code", Consolas, monospace';
    sCtx.textAlign = 'center';
    for (const zone of this.zones) {
      if (zone.id === 'corridor') continue;
      const sx = zone.x + zone.w * 0.5;
      const sy = zone.y < 350 ? zone.y + 18 : zone.y + zone.h - 10;
      sCtx.fillStyle = 'rgba(9, 12, 14, 0.72)';
      sCtx.fillRect(sx - 52, sy - 10, 104, 13);
      sCtx.fillStyle = zone.id === 'exit' ? 'rgba(255, 120, 128, 0.85)' : 'rgba(138, 175, 165, 0.78)';
      sCtx.fillText(zone.label, sx, sy);
    }

    // Safe Hiding Locations
    sCtx.font = '600 9px "Cascadia Code", Consolas, monospace';
    sCtx.textAlign = 'center';
    for (const spot of this.hidingSpots) {
      sCtx.fillStyle = 'rgba(34, 77, 67, 0.22)';
      sCtx.fillRect(spot.x, spot.y, spot.w, spot.h);
      sCtx.strokeStyle = 'rgba(107, 212, 182, 0.45)';
      sCtx.setLineDash([4, 4]);
      sCtx.strokeRect(spot.x, spot.y, spot.w, spot.h);
      sCtx.setLineDash([]);
      sCtx.fillStyle = 'rgba(169, 224, 209, 0.72)';
      sCtx.fillText('SAFE HIDE [H]', spot.x + spot.w * 0.5, spot.y + spot.h * 0.5 + 3);
    }

    this._staticCanvas = canvas;
    this._staticLevelId = level.id;
    return canvas;
  }

  getColliders(level, unlockedDoors = new Set()) {
    const lockedSet = new Set(level.lockedDoors || []);
    const colliders = [...this.walls];

    for (const prop of this.props) {
      colliders.push({ x: prop.x, y: prop.y, w: prop.w, h: prop.h, type: 'obstacle', label: prop.label });
    }

    for (const door of this.doors) {
      if (lockedSet.has(door.id) && !unlockedDoors.has(door.id)) {
        colliders.push({ x: door.x, y: door.y, w: door.w, h: door.h, type: 'locked', label: door.label });
      }
    }

    return colliders;
  }

  render(ctx, level, elapsed, flickerIntensity, unlockedDoors = new Set(), powerRestored = false, state = null) {
    const lockedSet = new Set(level.lockedDoors || []);

    // 1. Blit pre-rendered static hospital floor, tile grids, walls, signs, and hiding zones
    ctx.drawImage(this._ensureStaticCache(level), 0, 0);

    // 2. Furniture & Equipment with Animated Shadows & Environmental Animations
    for (const prop of this.props) {
      this._renderProp(ctx, prop, elapsed, state);
    }

    // 3. Exterior Windows (dynamic flicker)
    for (const win of this.windows) {
      ctx.fillStyle = `rgba(140, 195, 185, ${0.14 * flickerIntensity})`;
      ctx.fillRect(win.x, win.y, win.w, win.h);
    }

    // 4. Doors (Glowing Emergency Red when Locked, Luminous Cyan-Emerald when Unlocked)
    for (const door of this.doors) {
      const isLocked = lockedSet.has(door.id) && !unlockedDoors.has(door.id);
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = isLocked ? 'rgba(255, 77, 103, 0.85)' : 'rgba(56, 189, 248, 0.75)';
      ctx.fillStyle = isLocked ? '#4a1222' : 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(door.x, door.y, door.w, door.h);
      ctx.strokeStyle = isLocked ? '#ff4d67' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(door.x, door.y, door.w, door.h);
      ctx.restore();
    }

    // 6. Emergency Beacons & Corridor Ceiling Lights (Power-Dependent)
    const pulse = 0.35 + 0.35 * Math.sin(elapsed * 3.2);
    for (const beacon of this.emergencyBeacons) {
      const grad = ctx.createRadialGradient(beacon.x, beacon.y, 2, beacon.x, beacon.y, 72);
      if (powerRestored) {
        grad.addColorStop(0, 'rgba(107, 212, 182, 0.28)');
        grad.addColorStop(1, 'rgba(107, 212, 182, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 54, 66, ${0.3 * pulse})`);
        grad.addColorStop(1, 'rgba(255, 54, 66, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(beacon.x, beacon.y, 72, 0, Math.PI * 2);
      ctx.fill();
    }

    if (powerRestored) {
      // Warm-white overhead hospital ceiling light pools when electricity is restored
      const ceilingX = [140, 350, 575, 830, 1110];
      for (const lx of ceilingX) {
        const cGrad = ctx.createRadialGradient(lx, 360, 8, lx, 360, 130);
        cGrad.addColorStop(0, 'rgba(228, 240, 235, 0.16)');
        cGrad.addColorStop(1, 'rgba(228, 240, 235, 0)');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(lx, 360, 130, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _renderZoneAccents(ctx, level = null) {
    // Emergency Ward Cross
    ctx.fillStyle = 'rgba(184, 29, 38, 0.16)';
    ctx.fillRect(148, 444, 14, 42);
    ctx.fillRect(134, 458, 42, 14);

    // Industrial Overhead Pipes in Underground Basement (Level 4)
    if (level?.id === 4) {
      ctx.save();
      ctx.strokeStyle = 'rgba(75, 118, 130, 0.26)';
      ctx.lineWidth = 6;
      [328, 392, 430].forEach((py) => {
        ctx.beginPath();
        ctx.moveTo(24, py);
        ctx.lineTo(1256, py);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Generator Hazard Border
    ctx.strokeStyle = 'rgba(201, 169, 89, 0.22)';
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(618, 508, 156, 104);
    ctx.setLineDash([]);

    // Operating Table Surgical Lamp Halo
    const orGlow = ctx.createRadialGradient(1118, 162, 10, 1118, 162, 90);
    orGlow.addColorStop(0, 'rgba(160, 225, 210, 0.14)');
    orGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = orGlow;
    ctx.beginPath();
    ctx.arc(1118, 162, 90, 0, Math.PI * 2);
    ctx.fill();
  }

  _renderProp(ctx, prop, elapsed, state = null) {
    ctx.save();
    // Animated subtle swaying shadow from overhead swinging fixtures
    const shadowShiftX = 4 + Math.sin(elapsed * 1.35) * 1.8;
    const shadowShiftY = 4 + Math.cos(elapsed * 1.1) * 1.2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
    ctx.fillRect(prop.x + shadowShiftX, prop.y + shadowShiftY, prop.w, prop.h);

    switch (prop.type) {
      case 'bed':
        ctx.fillStyle = '#1d2b2a';
        ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
        ctx.fillStyle = '#c5cecb';
        ctx.fillRect(prop.x + 6, prop.y + 6, prop.w - 12, 18); // Pillow
        ctx.fillStyle = '#274942';
        ctx.fillRect(prop.x + 4, prop.y + 30, prop.w - 8, prop.h - 36); // Blanket
        break;
      case 'operating_table':
        ctx.fillStyle = '#243635';
        ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
        ctx.strokeStyle = 'rgba(228, 235, 232, 0.35)';
        ctx.strokeRect(prop.x + 4, prop.y + 4, prop.w - 8, prop.h - 8);
        break;
      case 'desk':
      case 'console':
        ctx.fillStyle = '#1c2426';
        ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
        ctx.strokeStyle = 'rgba(75, 143, 126, 0.38)';
        ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
        if (prop.type === 'console') {
          const crtFlicker = 0.45 + 0.35 * Math.sin(elapsed * 11);
          ctx.fillStyle = state?.powerRestored
            ? `rgba(107, 212, 182, ${0.7 + crtFlicker * 0.2})`
            : `rgba(75, 180, 140, ${0.28 + crtFlicker * 0.25})`;
          ctx.fillRect(prop.x + 14, prop.y + 10, 28, 14);
          ctx.fillRect(prop.x + 54, prop.y + 10, 28, 14);
          ctx.fillRect(prop.x + 94, prop.y + 10, 28, 14);
        }
        break;
      case 'generator':
        ctx.fillStyle = '#232724';
        ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
        ctx.strokeStyle = state?.generatorOnline ? 'rgba(107, 212, 182, 0.7)' : 'rgba(201, 169, 89, 0.48)';
        ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
        // Blinking status LED
        ctx.fillStyle = state?.generatorOnline
          ? '#6bd4b6'
          : Math.sin(elapsed * 5) > 0 ? '#ff3642' : '#551216';
        ctx.fillRect(prop.x + 10, prop.y + 10, 8, 8);
        break;
      case 'cable_conduit':
        ctx.fillStyle = '#1b2022';
        ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
        ctx.strokeStyle = state?.cableRepaired ? '#6bd4b6' : 'rgba(201, 169, 89, 0.55)';
        ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
        // Electrical spark animation when damaged
        if (!state?.cableRepaired && Math.sin(elapsed * 19) > 0.78) {
          ctx.fillStyle = 'rgba(255, 220, 110, 0.9)';
          ctx.beginPath();
          ctx.arc(prop.x + prop.w * 0.5, prop.y + prop.h * 0.5, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      case 'breaker':
        ctx.fillStyle = '#1f2628';
        ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
        ctx.fillStyle = state?.fuseInstalled ? '#6bd4b6' : '#c9a959';
        ctx.fillRect(prop.x + 8, prop.y + 10, 8, 8);
        break;
      case 'stairs':
        ctx.fillStyle = '#121618';
        ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
        ctx.strokeStyle = 'rgba(228, 235, 232, 0.22)';
        for (let sy = prop.y + 10; sy < prop.y + prop.h; sy += 14) {
          ctx.beginPath();
          ctx.moveTo(prop.x + 4, sy);
          ctx.lineTo(prop.x + prop.w - 4, sy);
          ctx.stroke();
        }
        break;
      default:
        ctx.fillStyle = '#1b2324';
        ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
        ctx.strokeStyle = 'rgba(228, 235, 232, 0.2)';
        ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
        break;
    }

    ctx.restore();
  }
}

/**
 * Scalable 5-level registry.
 * All 5 levels reuse the 10-zone HospitalEnvironment with distinct spawns,
 * locked doors, and atmospheric parameters.
 */
const LEVEL_BLUEPRINTS = [
  {
    id: 1,
    code: 'SECTOR-01',
    name: 'Emergency Ward',
    ward: 'WARD 01 // EMERGENCY WARD',
    ambientColor: '#0c1816',
    accentColor: '#2b5e52',
    flickerRate: 0.08,
    dustCount: 28,
    brief: 'Explore the Emergency Ward, find the Hospital Key & Fuse, unlock Maintenance, and restore the first power connection.',
    spawn: { x: 110, y: 555 },
    lockedDoors: ['door-generator', 'door-operating', 'door-basement', 'door-exit'],
    enemyConfig: {
      patrolSpeed: 105,
      chaseSpeed: 145,
      detectRange: 155,
      waypoints: [
        { x: 420, y: 360 },
        { x: 900, y: 360 },
      ],
    },
  },
  {
    id: 2,
    code: 'SECTOR-02',
    name: 'Isolation Ward',
    ward: 'WARD 02 // ISOLATION WARD',
    ambientColor: '#091115',
    accentColor: '#26534e',
    flickerRate: 0.16,
    dustCount: 36,
    brief: 'Navigate moving electrical hazards, find the Security Access Card, restore wing power, and unlock the Isolation Exit.',
    spawn: { x: 750, y: 200 },
    lockedDoors: ['door-security', 'door-operating', 'door-generator', 'door-basement', 'door-exit'],
    hazards: [
      { id: 'haz-1', x: 340, y: 360, x1: 340, y1: 360, x2: 820, y2: 360, speed: 135, radius: 15, label: 'Live Arc Sweeper' },
      { id: 'haz-2', x: 510, y: 180, x1: 510, y1: 180, x2: 510, y2: 460, speed: 110, radius: 15, label: 'Overloaded Conduit' },
      { id: 'haz-3', x: 880, y: 360, x1: 880, y1: 360, x2: 1160, y2: 360, speed: 150, radius: 15, label: 'East Corridor Arc' },
    ],
    enemyConfig: {
      patrolSpeed: 135,
      chaseSpeed: 170,
      detectRange: 195,
      waypoints: [
        { x: 260, y: 360 },
        { x: 900, y: 360 },
        { x: 900, y: 190 },
        { x: 900, y: 360 },
      ],
    },
  },
  {
    id: 3,
    code: 'SECTOR-03',
    name: 'Surgical Block',
    ward: 'WARD 03 // SURGICAL BLOCK',
    ambientColor: '#130c0e',
    accentColor: '#8f1d24',
    flickerRate: 0.18,
    dustCount: 38,
    brief: 'Navigate timed surgical hazards, unlock the Operating Room, solve the 4x4 circuit, and activate the backup panel.',
    spawn: { x: 620, y: 360 },
    lockedDoors: ['door-operating', 'door-generator', 'door-basement', 'door-exit'],
    hazards: [
      { id: 'haz-3a', x: 380, y: 360, x1: 380, y1: 360, x2: 760, y2: 360, speed: 155, radius: 16, timed: true, cycle: 3.4, activeFor: 2.0, label: 'Timed Sterilizer Arc' },
      { id: 'haz-3b', x: 860, y: 360, x1: 860, y1: 360, x2: 1160, y2: 360, speed: 165, radius: 16, timed: true, cycle: 3.0, activeFor: 1.8, label: 'Surgical Laser Sweep' },
      { id: 'haz-3c', x: 1090, y: 240, x1: 1030, y1: 240, x2: 1190, y2: 240, speed: 120, radius: 15, timed: false, label: 'Exposed OR Conduit' },
    ],
    enemyConfig: {
      patrolSpeed: 148,
      chaseSpeed: 178,
      detectRange: 208,
      waypoints: [
        { x: 220, y: 360 },
        { x: 520, y: 360 },
        { x: 520, y: 180 },
        { x: 520, y: 360 },
        { x: 1080, y: 360 },
      ],
    },
  },
  {
    id: 4,
    code: 'SECTOR-04',
    name: 'Underground Basement',
    ward: 'SUB-LEVEL B2 // UNDERGROUND BASEMENT',
    ambientColor: '#070c0f',
    accentColor: '#28525d',
    flickerRate: 0.26,
    dustCount: 48,
    limitedVisibility: true,
    brief: 'Explore dark maintenance corridors, gather generator components, repair the distribution panel, and restore main power.',
    spawn: { x: 940, y: 540 },
    lockedDoors: ['door-generator', 'door-operating', 'door-exit'],
    hazards: [
      { id: 'haz-4a', x: 320, y: 360, x1: 320, y1: 360, x2: 780, y2: 360, speed: 165, radius: 16, timed: true, cycle: 3.0, activeFor: 1.9, label: 'High-Voltage Pipe Arc' },
      { id: 'haz-4b', x: 860, y: 480, x1: 860, y1: 480, x2: 1020, y2: 480, speed: 120, radius: 15, timed: true, cycle: 2.8, activeFor: 1.7, label: 'Basement Steam Vent' },
      { id: 'haz-4c', x: 600, y: 635, x1: 600, y1: 635, x2: 790, y2: 635, speed: 140, radius: 15, timed: false, label: 'Coolant Conduit Arc' },
      { id: 'haz-4d', x: 880, y: 360, x1: 880, y1: 360, x2: 1180, y2: 360, speed: 175, radius: 16, timed: false, label: 'East Corridor Arc' },
    ],
    enemyConfig: {
      patrolSpeed: 158,
      chaseSpeed: 185,
      detectRange: 215,
      waypoints: [
        { x: 240, y: 360 },
        { x: 910, y: 360 },
        { x: 910, y: 540 },
        { x: 910, y: 360 },
        { x: 460, y: 360 },
        { x: 460, y: 520 },
        { x: 460, y: 360 },
      ],
    },
  },
  {
    id: 5,
    code: 'SECTOR-05',
    name: 'Final Escape',
    ward: 'FINAL SECTOR // ESCAPE SEQUENCE',
    ambientColor: '#120b0d',
    accentColor: '#c9242d',
    flickerRate: 0.24,
    dustCount: 36,
    brief: 'Reach the Security Control Room, activate the electrical system, solve the final puzzle, and escape.',
    spawn: { x: 136, y: 200 },
    lockedDoors: ['door-security', 'door-operating', 'door-exit'],
    hazards: [
      { id: 'haz-5a', x: 280, y: 360, x1: 280, y1: 360, x2: 740, y2: 360, speed: 170, radius: 16, timed: true, cycle: 2.8, activeFor: 1.7, label: 'Main Corridor Arc' },
      { id: 'haz-5b', x: 455, y: 340, x1: 455, y1: 340, x2: 455, y2: 470, speed: 130, radius: 15, timed: true, cycle: 2.6, activeFor: 1.6, label: 'Security Approach Arc' },
      { id: 'haz-5c', x: 880, y: 360, x1: 880, y1: 360, x2: 1180, y2: 360, speed: 185, radius: 16, timed: false, label: 'Exit Gauntlet Arc' },
      { id: 'haz-5d', x: 1150, y: 440, x1: 1150, y1: 440, x2: 1150, y2: 610, speed: 145, radius: 15, timed: true, cycle: 2.7, activeFor: 1.6, label: 'Perimeter Laser Sweep' },
    ],
    enemyConfig: {
      patrolSpeed: 165,
      chaseSpeed: 192,
      detectRange: 225,
      waypoints: [
        { x: 240, y: 360 },
        { x: 640, y: 360 },
        { x: 1140, y: 360 },
        { x: 1140, y: 540 },
        { x: 1140, y: 360 },
      ],
    },
  },
];

/**
 * Persists unlocked levels, completed levels, and best scores in localStorage.
 */
class ProgressManager {
  constructor(storageKey) {
    this.storageKey = storageKey;
    this.data = this._load();
  }

  _load() {
    const defaults = { unlockedLevel: 1, completedLevels: [], bestScores: {} };
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Math.min(5, Number(parsed.unlockedLevel) || 1)),
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
        bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
      };
    } catch {
      return defaults;
    }
  }

  _save() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  isUnlocked(levelId) {
    return levelId <= this.data.unlockedLevel;
  }

  isCompleted(levelId) {
    return this.data.completedLevels.includes(levelId);
  }

  getBestScore(levelId) {
    return this.data.bestScores[levelId] || 0;
  }

  recordLevelComplete(levelId, score) {
    if (!this.data.completedLevels.includes(levelId)) {
      this.data.completedLevels.push(levelId);
    }
    if (levelId + 1 > this.data.unlockedLevel && levelId < 5) {
      this.data.unlockedLevel = levelId + 1;
    }
    if (score > (this.data.bestScores[levelId] || 0)) {
      this.data.bestScores[levelId] = score;
    }
    this._save();
  }

  reset() {
    this.data = { unlockedLevel: 1, completedLevels: [], bestScores: {} };
    this._save();
  }
}

/**
 * Procedural Web Audio API soundscape for hospital drones, power static, and UI cues.
 * Self-contained with zero external audio dependencies.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.droneNodes = [];
    this.musicVolume = 0.7;
    this.sfxVolume = 0.8;
    this.muted = false;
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
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain.gain.value = this.muted ? 0 : this.musicVolume;
    this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;
    this.musicGain.connect(this.ctx.destination);
    this.sfxGain.connect(this.ctx.destination);
    return true;
  }

  setMusicVolume(percent) {
    this.musicVolume = Math.max(0, Math.min(1, percent / 100));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume, this.ctx.currentTime, 0.06);
    }
  }

  setSfxVolume(percent) {
    this.sfxVolume = Math.max(0, Math.min(1, percent / 100));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.06);
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.ctx) {
      if (this.musicGain) {
        this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume, this.ctx.currentTime, 0.05);
      }
      if (this.sfxGain) {
        this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.05);
      }
    }
  }

  startAmbience() {
    if (!this._ensureContext() || this.isDronePlaying) return;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;

    // Gentle breathing LFO on the filter for a warm atmospheric synth pad
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.16;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.001, now);
    padGain.gain.exponentialRampToValueAtTime(0.11, now + 2.2);

    filter.connect(padGain);
    padGain.connect(this.musicGain);

    // Warm D-minor atmospheric chord (D3, A3, C4, E4) using smooth sine/triangle waves
    const freqs = [146.83, 220.0, 261.63, 329.63];
    freqs.forEach((hz, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = hz;
      osc.connect(filter);
      osc.start(now);
      this.droneNodes.push(osc);
    });

    this.isDronePlaying = true;
  }

  _tone(type, startFreq, endFreq, duration, volume = 0.1, delay = 0) {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playFootstepCue() {
    this._tone('sine', 120, 62, 0.065, 0.045);
  }

  playDoorOpenCue() {
    this._tone('sine', 293.66, 440.0, 0.22, 0.09, 0);
    this._tone('triangle', 440.0, 587.33, 0.24, 0.07, 0.06);
  }

  playDoorLockedCue() {
    this._tone('sine', 165, 130, 0.08, 0.07, 0);
    this._tone('sine', 150, 120, 0.09, 0.07, 0.1);
  }

  playItemCollectCue() {
    this._tone('sine', 523.25, 523.25, 0.12, 0.09, 0);
    this._tone('sine', 659.25, 659.25, 0.12, 0.09, 0.07);
    this._tone('sine', 783.99, 783.99, 0.2, 0.1, 0.14);
  }

  playPuzzleCompleteCue() {
    [440.0, 554.37, 659.25, 880.0].forEach((freq, i) => {
      this._tone('sine', freq, freq, 0.24, 0.08, i * 0.07);
    });
  }

  playLevelCompleteCue() {
    [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
      this._tone('triangle', freq, freq, 0.3, 0.09, i * 0.09);
    });
  }

  playBeatCue() {
    this._tone('sine', 329.63, 293.66, 0.28, 0.055);
  }

  playConfirmCue() {
    this._tone('sine', 392.0, 523.25, 0.18, 0.085);
  }

  playWarningCue() {
    this._tone('triangle', 293.66, 220.0, 0.22, 0.09, 0);
    this._tone('sine', 220.0, 185.0, 0.24, 0.08, 0.12);
  }

  playPowerSurgeCue() {
    this._tone('sine', 220.0, 587.33, 0.42, 0.1);
    this._tone('triangle', 329.63, 659.25, 0.45, 0.07, 0.08);
  }

  playBasementRumbleCue() {
    this._tone('sine', 110.0, 73.42, 0.55, 0.1);
  }

  playVictoryCue() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this._tone('triangle', freq, freq, 0.55, 0.1, idx * 0.11);
    });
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
    const results = await Promise.allSettled(tasks);
    results.forEach((res) => {
      if (res.status === 'rejected') {
        console.warn('[LOCKED WARD] Asset fallback active:', res.reason?.message || res.reason);
      }
    });
    return results;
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

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('pointermove', (e) => this._handlePointerMove(e));
    this.canvas.addEventListener('pointerleave', () => {
      this.pointer.active = false;
    });
  }

  isDown(code) {
    return this.keys.has(code);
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
 * Interactive 6-Type Puzzle System with progressive 5-level difficulty
 * and guaranteed-solvable deterministic configurations.
 */
class PuzzleSystem {
  constructor(sound) {
    this.sound = sound;
    this.isOpen = false;
    this.activeRaf = null;
    this.onSuccess = null;

    this.els = {
      modal: document.getElementById('puzzle-modal'),
      tag: document.getElementById('puzzle-modal-tag'),
      title: document.getElementById('puzzle-modal-title'),
      instructions: document.getElementById('puzzle-instructions'),
      stage: document.getElementById('puzzle-stage'),
      feedback: document.getElementById('puzzle-feedback'),
      btnClose: document.getElementById('btn-close-puzzle'),
    };

    this.els.btnClose?.addEventListener('click', () => this.close());
  }

  open(config, onSuccess) {
    if (!this.els.modal) return;
    this._stopAnimation();
    this.isOpen = true;
    this.onSuccess = onSuccess;

    if (this.els.tag) this.els.tag.textContent = config.tag || 'SECURITY SYSTEM';
    if (this.els.title) this.els.title.textContent = config.title || 'PUZZLE';
    if (this.els.instructions) this.els.instructions.textContent = config.instructions || '';
    if (this.els.feedback) {
      this.els.feedback.textContent = '';
      this.els.feedback.className = 'puzzle-feedback';
    }
    if (this.els.stage) this.els.stage.innerHTML = '';

    const levelNum = config.levelId || 1;
    switch (config.type) {
      case 'key_tumbler':
        this._buildKeyTumbler(levelNum);
        break;
      case 'card_scan':
        this._buildCardScanner(levelNum);
        break;
      case 'circuit':
        this._buildCircuitPuzzle(levelNum);
        break;
      case 'password':
        this._buildPasswordTerminal(levelNum);
        break;
      case 'fuse_box':
        this._buildFusePuzzle(levelNum);
        break;
      case 'generator_seq':
        this._buildGeneratorPuzzle(levelNum);
        break;
      default:
        break;
    }

    this.els.modal.hidden = false;
    requestAnimationFrame(() => this.els.modal.classList.remove('is-hidden'));
  }

  close() {
    if (!this.els.modal) return;
    this._stopAnimation();
    this.isOpen = false;
    this.els.modal.classList.add('is-hidden');
    setTimeout(() => {
      if (!this.isOpen) {
        this.els.modal.hidden = true;
      }
    }, 240);
  }

  _stopAnimation() {
    if (this.activeRaf) {
      cancelAnimationFrame(this.activeRaf);
      this.activeRaf = null;
    }
  }

  _setFeedback(message, type = '') {
    if (!this.els.feedback) return;
    this.els.feedback.textContent = message;
    this.els.feedback.className = 'puzzle-feedback';
    if (type) this.els.feedback.classList.add(type);
  }

  _complete(message) {
    this.sound.playPuzzleCompleteCue();
    this._setFeedback(message, 'is-success');
    const cb = this.onSuccess;
    setTimeout(() => {
      this.close();
      cb?.();
    }, 550);
  }

  /* 1. Key-Based Door Unlocking (Ascending Pin Alignment) */
  _buildKeyTumbler(levelNum) {
    const pinCount = Math.min(6, 2 + levelNum);
    const order = Array.from({ length: pinCount }, (_, i) => i + 1);
    // Deterministic shuffle per level
    const displayOrder = [...order].sort((a, b) => ((a * 7 + levelNum) % 5) - ((b * 7 + levelNum) % 5));
    let nextExpected = 1;

    const row = document.createElement('div');
    row.className = 'tumbler-row';

    const updateButtons = () => {
      row.querySelectorAll('.tumbler-pin').forEach((btn) => {
        const val = Number(btn.dataset.pin);
        btn.classList.toggle('is-locked', val < nextExpected);
      });
    };

    displayOrder.forEach((pinNum) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tumbler-pin';
      btn.dataset.pin = String(pinNum);
      btn.textContent = `PIN ${pinNum}`;
      btn.addEventListener('click', () => {
        if (pinNum === nextExpected) {
          this.sound.playConfirmCue();
          nextExpected += 1;
          updateButtons();
          if (nextExpected > pinCount) {
            this._complete('LOCK DISENGAGED — DOOR UNLOCKED');
          } else {
            this._setFeedback(`PIN ${pinNum} SET (${nextExpected - 1}/${pinCount})`, 'is-success');
          }
        } else {
          this.sound.playBeatCue();
          nextExpected = 1;
          updateButtons();
          this._setFeedback('TUMBLER SLIPPED — ENGAGE PINS IN ORDER 1 TO ' + pinCount, 'is-error');
        }
      });
      row.appendChild(btn);
    });

    this.els.stage.appendChild(row);
  }

  /* 2. Security Access Card Scanning (Timed Alignment) */
  _buildCardScanner(levelNum) {
    const zoneWidth = Math.max(16, 36 - levelNum * 4);
    const zoneStart = 50 - zoneWidth * 0.5;
    const speed = 0.75 + levelNum * 0.22;

    const track = document.createElement('div');
    track.className = 'scanner-track';
    const zone = document.createElement('div');
    zone.className = 'scanner-zone';
    zone.style.left = `${zoneStart}%`;
    zone.style.width = `${zoneWidth}%`;
    const cursor = document.createElement('div');
    cursor.className = 'scanner-cursor';
    track.appendChild(zone);
    track.appendChild(cursor);

    const swipeBtn = document.createElement('button');
    swipeBtn.type = 'button';
    swipeBtn.className = 'btn-action';
    swipeBtn.textContent = 'SWIPE ACCESS CARD';

    let pos = 0;
    let dir = 1;
    let lastTs = performance.now();

    const tick = (ts) => {
      if (!this.isOpen) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      pos += dir * speed * 100 * dt;
      if (pos >= 98) {
        pos = 98;
        dir = -1;
      } else if (pos <= 0) {
        pos = 0;
        dir = 1;
      }
      cursor.style.left = `${pos}%`;
      this.activeRaf = requestAnimationFrame(tick);
    };
    this.activeRaf = requestAnimationFrame(tick);

    swipeBtn.addEventListener('click', () => {
      if (pos >= zoneStart && pos <= zoneStart + zoneWidth) {
        this._stopAnimation();
        this._complete('ACCESS GRANTED — DOOR UNLOCKED');
      } else {
        this.sound.playBeatCue();
        this._setFeedback('SCAN FAILED — SWIPE INSIDE THE GREEN ZONE', 'is-error');
      }
    });

    this.els.stage.appendChild(track);
    this.els.stage.appendChild(swipeBtn);
  }

  /* 3. Electrical Circuit Restoration (Guaranteed Solvable Rotatable Path) */
  _buildCircuitPuzzle(levelNum) {
    const size = levelNum <= 2 ? 3 : 4;
    // Build a deterministic L-shaped/stepped solved path from (0,0) to (size-1, size-1)
    // Connections bitmask: 1=Up, 2=Right, 4=Down, 8=Left
    const grid = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => ({ mask: 5, rot: 1 }))
    );

    // Guaranteed path: right along row 0 to col (size-1), then down col (size-1)
    for (let c = 0; c < size - 1; c += 1) {
      grid[0][c] = { mask: 10, rot: c % 2 === 0 ? 1 : 0 }; // Horizontal '─' (10 = Left+Right)
    }
    grid[0][size - 1] = { mask: 12, rot: 1 }; // Corner '┐' (Left+Down = 8+4=12)
    for (let r = 1; r < size; r += 1) {
      grid[r][size - 1] = { mask: 5, rot: r % 2 === 0 ? 1 : 0 }; // Vertical '│' (5 = Up+Down)
    }
    grid[0][0] = { mask: 10, rot: 1 };

    const rotateMask = (mask, rot) => {
      let m = mask;
      for (let i = 0; i < rot; i += 1) {
        let next = 0;
        if (m & 1) next |= 2;
        if (m & 2) next |= 4;
        if (m & 4) next |= 8;
        if (m & 8) next |= 1;
        m = next;
      }
      return m;
    };

    const getGlyph = (m) => {
      if (m === 10) return '─';
      if (m === 5) return '│';
      if (m === 6) return '┌';
      if (m === 12) return '┐';
      if (m === 9) return '┘';
      if (m === 3) return '└';
      return '┼';
    };

    const container = document.createElement('div');
    container.className = 'circuit-grid';
    container.style.gridTemplateColumns = `repeat(${size}, 58px)`;

    const checkSolved = () => {
      // BFS from (0,0) with Left-entry (8) to (size-1, size-1) with Down-exit (4)
      const visited = new Set(['0,0']);
      const queue = [[0, 0]];
      const dirs = [
        [-1, 0, 1, 4],
        [0, 1, 2, 8],
        [1, 0, 4, 1],
        [0, -1, 8, 2],
      ];

      while (queue.length > 0) {
        const [r, c] = queue.shift();
        const curMask = rotateMask(grid[r][c].mask, grid[r][c].rot);
        if (r === size - 1 && c === size - 1 && (curMask & 4)) {
          return true;
        }
        for (const [dr, dc, bit, opp] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
          const key = `${nr},${nc}`;
          if (visited.has(key)) continue;
          const nextMask = rotateMask(grid[nr][nc].mask, grid[nr][nc].rot);
          if ((curMask & bit) && (nextMask & opp)) {
            visited.add(key);
            queue.push([nr, nc]);
          }
        }
      }
      return false;
    };

    const renderGrid = () => {
      container.innerHTML = '';
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          const cell = document.createElement('button');
          cell.type = 'button';
          cell.className = 'circuit-cell';
          const m = rotateMask(grid[r][c].mask, grid[r][c].rot);
          cell.textContent = getGlyph(m);
          if ((r === 0 && c === 0) || (r === size - 1 && c === size - 1)) {
            cell.classList.add('is-energized');
          }
          cell.addEventListener('click', () => {
            grid[r][c].rot = (grid[r][c].rot + 1) % 4;
            this.sound.playBeatCue();
            renderGrid();
            if (checkSolved()) {
              this._complete('CIRCUIT RESTORED — CORRIDOR POWERED');
            }
          });
          container.appendChild(cell);
        }
      }
    };

    renderGrid();
    this.els.stage.appendChild(container);
  }

  /* 4. Password-Based Security Terminal */
  _buildPasswordTerminal(levelNum) {
    const codes = ['1964', '2408', '31425', '40962', '57319'];
    const target = codes[Math.min(codes.length - 1, levelNum - 1)];
    let entry = '';

    const clue = document.createElement('div');
    clue.className = 'puzzle-instructions';
    clue.style.marginBottom = '0';
    clue.textContent = `OVERRIDE HINT: ${target}`;

    const display = document.createElement('div');
    display.className = 'terminal-display';
    display.textContent = '_'.repeat(target.length);

    const keypad = document.createElement('div');
    keypad.className = 'terminal-keypad';

    const updateDisplay = () => {
      display.textContent = entry.padEnd(target.length, '_');
    };

    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'OK'].forEach((label) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'key-btn';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        if (label === 'CLR') {
          entry = '';
          updateDisplay();
          this._setFeedback('');
        } else if (label === 'OK') {
          if (entry === target) {
            this._complete('SECURITY TERMINAL AUTHORIZED');
          } else {
            this.sound.playBeatCue();
            entry = '';
            updateDisplay();
            this._setFeedback('INVALID PASSCODE — ACCESS DENIED', 'is-error');
          }
        } else if (entry.length < target.length) {
          this.sound.playBeatCue();
          entry += label;
          updateDisplay();
        }
      });
      keypad.appendChild(btn);
    });

    this.els.stage.appendChild(clue);
    this.els.stage.appendChild(display);
    this.els.stage.appendChild(keypad);
  }

  /* 5. Fuse Replacement Puzzle */
  _buildFusePuzzle(levelNum) {
    const slotCount = Math.min(5, 2 + levelNum);
    const ratings = [15, 30, 45, 60];
    const targets = Array.from({ length: slotCount }, (_, i) => ratings[(i + levelNum) % ratings.length]);
    const current = Array.from({ length: slotCount }, () => 15);

    const row = document.createElement('div');
    row.className = 'fuse-row';

    const verifyBtn = document.createElement('button');
    verifyBtn.type = 'button';
    verifyBtn.className = 'btn-action';
    verifyBtn.textContent = 'TEST FUSE LOAD';

    const renderSlots = () => {
      row.innerHTML = '';
      targets.forEach((targetAmp, idx) => {
        const slot = document.createElement('button');
        slot.type = 'button';
        slot.className = 'fuse-slot';
        if (current[idx] === targetAmp) slot.classList.add('is-filled');
        slot.innerHTML = `SLOT ${idx + 1}<br>REQ: ${targetAmp}A<br>SET: ${current[idx]}A`;
        slot.addEventListener('click', () => {
          const nextIdx = (ratings.indexOf(current[idx]) + 1) % ratings.length;
          current[idx] = ratings[nextIdx];
          this.sound.playBeatCue();
          renderSlots();
        });
        row.appendChild(slot);
      });
    };

    verifyBtn.addEventListener('click', () => {
      const allMatch = targets.every((t, idx) => current[idx] === t);
      if (allMatch) {
        this._complete('FUSE PANEL BALANCED — READY FOR GENERATOR');
      } else {
        this.sound.playBeatCue();
        this._setFeedback('AMPERAGE MISMATCH — MATCH EACH SLOT TO REQ RATING', 'is-error');
      }
    });

    renderSlots();
    this.els.stage.appendChild(row);
    this.els.stage.appendChild(verifyBtn);
  }

  /* 6. Generator Activation Sequence Puzzle */
  _buildGeneratorPuzzle(levelNum) {
    const allSteps = ['FUEL VALVE', 'IGNITION', 'EXCITER', 'BREAKER', 'SYNC'];
    const count = Math.min(5, 2 + levelNum);
    const activeSteps = allSteps.slice(0, count);
    let stepIndex = 0;

    const list = document.createElement('div');
    list.className = 'gen-seq-list';

    const renderSwitches = () => {
      list.innerHTML = '';
      activeSteps.forEach((name, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gen-switch-btn';
        if (idx < stepIndex) btn.classList.add('is-active');
        btn.textContent = `${idx + 1}. ${name}`;
        btn.addEventListener('click', () => {
          if (idx === stepIndex) {
            this.sound.playConfirmCue();
            stepIndex += 1;
            renderSwitches();
            if (stepIndex >= count) {
              this._complete('GENERATOR ONLINE — AUXILIARY POWER RESTORED');
            } else {
              this._setFeedback(`${name} ENGAGED (${stepIndex}/${count})`, 'is-success');
            }
          } else {
            this.sound.playBeatCue();
            stepIndex = 0;
            renderSwitches();
            this._setFeedback(`SEQUENCE FAULT — ACTIVATE 1 TO ${count} IN ORDER`, 'is-error');
          }
        });
        list.appendChild(btn);
      });
    };

    renderSwitches();
    this.els.stage.appendChild(list);
  }
}

/**
 * Reusable Interaction System supporting doors, switches, lockers, drawers,
 * medical cabinets, keycards, generator panels, documents, and puzzle objects
 * across all 5 levels.
 */
class InteractionSystem {
  constructor(hospital, sound, inventory, puzzles) {
    this.hospital = hospital;
    this.sound = sound;
    this.inventory = inventory;
    this.puzzles = puzzles;
    this.items = [];
    this.nearest = null;
    this.activeLevel = null;
    this.state = this._createInitialState();
  }

  _createInitialState() {
    return {
      fuseInstalled: false,
      cableRepaired: false,
      batteryConnected: false,
      generatorOnline: false,
      powerRestored: false,
      lightsOn: false,
      puzzleSolved: false,
      unlockedDoors: new Set(),
    };
  }

  getPowerPercentage() {
    let pct = 0;
    if (this.state.fuseInstalled) pct += 20;
    if (this.state.cableRepaired) pct += 20;
    if (this.state.batteryConnected) pct += 20;
    if (this.state.generatorOnline) pct += 20;
    if (this.state.powerRestored) pct += 20;
    return pct;
  }

  getNextObjective(levelName) {
    const levelId = this.activeLevel?.id || 1;
    if (levelId === 2) {
      if (!this.inventory.hasItem('security_card')) {
        return 'Explore Isolation Ward & find the Security Access Card at Reception';
      }
      if (!this.state.generatorOnline) {
        return 'Solve the Electrical Circuit Puzzle at the Main Corridor Breaker Switch';
      }
      if (!this.state.unlockedDoors.has('door-security')) {
        return 'Swipe the Security Access Card to unlock the Security Room';
      }
      if (!this.state.powerRestored) {
        return 'Authorize the Security Terminal inside Security Room to restore electricity';
      }
      return 'Reach and unlock the Isolation Ward Exit (Basement Gate)';
    }

    if (levelId === 3) {
      if (!this.inventory.hasItem('medical_key')) {
        return 'Explore Surgical Block & locate the Operating Room Key on the Crash Cart';
      }
      if (!this.state.unlockedDoors.has('door-operating')) {
        return 'Unlock the Operating Room (North-East) with the Operating Room Key';
      }
      if (!this.inventory.hasItem('generator_fuse')) {
        return 'Find the hidden Electrical Fuse in the Security Locker';
      }
      if (!this.state.generatorOnline) {
        return 'Solve the 4x4 Power Circuit Puzzle at the Main Corridor Switch';
      }
      if (!this.state.powerRestored) {
        return 'Unlock Maintenance & activate the Backup Electrical Panel';
      }
      return 'Unlock the Surgical Block Exit (Basement Gate) to reach Level 4';
    }

    if (levelId === 4) {
      if (!this.inventory.hasItem('electrical_cable') || !this.inventory.hasItem('generator_fuse') || !this.inventory.hasItem('battery')) {
        return 'Explore dark corridors & collect missing Generator Fuse, Cable, and Battery';
      }
      if (!this.state.fuseInstalled || !this.state.cableRepaired || !this.state.batteryConnected) {
        return 'Repair the Main Electrical Distribution Panel & conduits in Generator Room';
      }
      if (!this.state.generatorOnline) {
        return 'Activate the Main Generator (5-step startup sequence)';
      }
      if (!this.state.powerRestored) {
        return 'Solve the 4x4 Advanced Circuit Puzzle at the Main Corridor Switch';
      }
      return 'Power restored! Unlock the Final Hospital Section (Perimeter Exit)';
    }

    if (levelId === 5) {
      if (!this.inventory.hasItem('security_card')) {
        return 'Collect the Security Access Card at Reception to enter Security Control';
      }
      if (!this.state.unlockedDoors.has('door-security')) {
        return 'Reach & unlock the Hospital Security Control Room';
      }
      if (!this.state.powerRestored) {
        return 'Activate the Restored Electrical System at the Main Corridor Switch';
      }
      if (!this.state.puzzleSolved) {
        return 'Unlock Emergency Exit Controls & solve the Final Security Puzzle';
      }
      return 'Navigate the final hazards & reach the Hospital Main Exit to escape!';
    }

    const pct = this.getPowerPercentage();
    if (!this.state.fuseInstalled || !this.state.cableRepaired || !this.state.batteryConnected) {
      return `Restore Electricity (${pct}%) — Install Fuse, Repair Cable & Connect Battery in Generator Room`;
    }
    if (!this.state.generatorOnline) {
      return `Restore Electricity (${pct}%) — Activate the Main Generator`;
    }
    if (!this.state.powerRestored) {
      return `Restore Electricity (${pct}%) — Flip the Power Activation Switch in the Main Corridor`;
    }
    if (!this.state.puzzleSolved) {
      return `Power 100% Online — Authorize the Security Terminal in Security Room`;
    }
    return `Power 100% Online — Unlock the Final Exit in ${levelName}`;
  }

  loadLevel(level) {
    this.activeLevel = level;
    this.state = this._createInitialState();
    this.nearest = null;

    const lockedSet = new Set(level.lockedDoors || []);
    const doorItems = this.hospital.doors
      .filter((door) => lockedSet.has(door.id))
      .map((door) => ({
        id: door.id,
        type: 'door',
        x: door.x,
        y: door.y,
        w: door.w,
        h: door.h,
        range: 56,
        label: door.label,
        prompt: 'Press E to interact.',
      }));

    this.items = [
      ...doorItems,
      {
        id: 'pickup-hospital-key',
        type: 'keycard',
        itemId: 'hospital_key',
        x: 218,
        y: 534,
        w: 24,
        h: 16,
        range: 64,
        label: 'Hospital Key',
        prompt: 'Press E to take Hospital Key.',
        collected: this.inventory.hasItem('hospital_key'),
      },
      {
        id: 'keycard-sector',
        type: 'keycard',
        itemId: 'security_card',
        x: 332,
        y: 92,
        w: 28,
        h: 18,
        range: 64,
        label: 'Security Access Card',
        prompt: 'Press E to take Access Card.',
        collected: this.inventory.hasItem('security_card'),
      },
      {
        id: 'switch-corridor',
        type: 'switch',
        x: 432,
        y: 294,
        w: 22,
        h: 14,
        range: 54,
        label: 'Power Activation Switch',
        prompt: 'Press E to activate main power.',
      },
      {
        id: 'locker-security',
        type: 'locker',
        x: 364,
        y: 452,
        w: 36,
        h: 72,
        range: 64,
        label: 'Security Locker',
        prompt: 'Press E to search locker.',
        searched: this.inventory.hasItem('generator_fuse'),
      },
      {
        id: 'drawer-patient',
        type: 'drawer',
        x: 774,
        y: 56,
        w: 32,
        h: 32,
        range: 58,
        label: 'Nightstand Drawer',
        prompt: 'Press E to search drawer.',
        searched: this.inventory.hasItem('battery'),
      },
      {
        id: 'tray-emergency',
        type: 'tray',
        x: 266,
        y: 466,
        w: 44,
        h: 34,
        range: 62,
        label: 'Emergency Crash Cart',
        prompt: 'Press E to search cart.',
        searched: this.inventory.hasItem('medical_key'),
      },
      {
        id: 'crate-basement',
        type: 'crate',
        x: 856,
        y: 462,
        w: 44,
        h: 44,
        range: 64,
        label: 'Basement Supply Crate',
        prompt: 'Press E to search crate.',
        searched: this.inventory.hasItem('electrical_cable'),
      },
      {
        id: 'cabinet-nurse',
        type: 'cabinet',
        x: 500,
        y: 38,
        w: 66,
        h: 26,
        range: 62,
        label: 'Medical Cabinet',
        prompt: 'Press E to open cabinet.',
        searched: this.inventory.hasItem('exit_key'),
      },
      {
        id: 'breaker-fuse',
        type: 'fuse_box',
        x: 592,
        y: 436,
        w: 36,
        h: 52,
        range: 64,
        label: 'Electrical Control Panel',
        prompt: 'Press E to install fuses.',
      },
      {
        id: 'cable-conduit',
        type: 'cable_conduit',
        x: 740,
        y: 436,
        w: 58,
        h: 24,
        range: 64,
        label: 'Damaged Cable Conduit',
        prompt: 'Press E to repair cable.',
      },
      {
        id: 'battery-bank',
        type: 'battery_bank',
        x: 778,
        y: 524,
        w: 34,
        h: 66,
        range: 64,
        label: 'Backup Battery Bank',
        prompt: 'Press E to connect battery.',
      },
      {
        id: 'generator-main',
        type: 'generator',
        x: 632,
        y: 522,
        w: 128,
        h: 76,
        range: 82,
        label: 'Generator Panel',
        prompt: 'Press E to inspect generator.',
      },
      {
        id: 'doc-emergency',
        type: 'document',
        x: 136,
        y: 624,
        w: 26,
        h: 22,
        range: 64,
        label: 'Emergency Intake Note',
        prompt: 'Press E to read note.',
        docTitle: 'EMERGENCY WARD — NURSE NOTE',
        docBody:
          '02:04 AM — The main breakers tripped and locked the Maintenance Room.\n\n' +
          'I left the Hospital Key on the gurney side table, and maintenance stored a spare Electrical Fuse in the Security Locker down the hall.\n\n' +
          'Restore the first power connection so we can open the next wing.',
      },
      {
        id: 'doc-incident',
        type: 'document',
        x: 560,
        y: 116,
        w: 26,
        h: 22,
        range: 64,
        label: 'Incident Report Log',
        prompt: 'Press E to read document.',
        docTitle: `${level.code} — NIGHT SHIFT LOG`,
        docBody:
          '01:58 AM — Backup relays failed across the east wing.\n\n' +
          'The spare Generator Fuse is in the Security Locker, and Electrical Cable is stored in the Basement. ' +
          'A Battery from Patient Room 101 is needed to stabilize the Security Relay.\n\n' +
          'The Emergency Exit Key is locked inside the Nurse Station Medical Cabinet.',
      },
      {
        id: 'puzzle-relay',
        type: 'puzzle',
        x: 428,
        y: 590,
        w: 52,
        h: 40,
        range: 68,
        label: 'Security Relay Puzzle',
        prompt: 'Press E to calibrate relay.',
      },
    ];
  }

  update(player) {
    let closest = null;
    let bestDist = Infinity;

    for (const item of this.items) {
      if (item.type === 'keycard' && item.collected) continue;
      if (item.type === 'door' && this.state.unlockedDoors.has(item.id)) continue;

      const cx = item.x + item.w * 0.5;
      const cy = item.y + item.h * 0.5;
      const dist = Math.hypot(player.x - cx, player.y - cy);

      if (dist <= item.range && dist < bestDist) {
        bestDist = dist;
        closest = item;
      }
    }

    this.nearest = closest;
  }

  interact(onToast, onOpenDocument, onItemCollected, onStateChanged) {
    const item = this.nearest;
    if (!item) return;
    const levelId = this.activeLevel?.id || 1;

    switch (item.type) {
      case 'keycard':
        if (this.inventory.addItem(item.itemId)) {
          item.collected = true;
          this.sound.playItemCollectCue();
          onItemCollected?.();
          onToast(`${item.label} acquired.`, 'success');
        }
        break;

      case 'locker':
        if (!item.searched && this.inventory.addItem('generator_fuse')) {
          item.searched = true;
          this.sound.playItemCollectCue();
          onItemCollected?.();
          onToast('Found Generator Fuse inside Security Locker.', 'success');
        } else {
          this.sound.playDoorLockedCue();
          onToast('Security Locker is empty.');
        }
        break;

      case 'drawer':
        if (!item.searched && this.inventory.addItem('battery')) {
          item.searched = true;
          this.sound.playItemCollectCue();
          onItemCollected?.();
          onToast('Found Battery inside Nightstand Drawer.', 'success');
        } else {
          onToast('Nightstand drawer is empty.');
        }
        break;

      case 'tray':
        if (!item.searched && this.inventory.addItem('medical_key')) {
          item.searched = true;
          this.sound.playItemCollectCue();
          onItemCollected?.();
          onToast('Found Medical Storage Key on Crash Cart.', 'success');
        } else {
          onToast('Emergency Crash Cart is empty.');
        }
        break;

      case 'crate':
        if (!item.searched && this.inventory.addItem('electrical_cable')) {
          item.searched = true;
          this.sound.playItemCollectCue();
          onItemCollected?.();
          onToast('Found Electrical Cable in Basement Crate.', 'success');
        } else {
          onToast('Supply crate is empty.');
        }
        break;

      case 'cabinet':
        if (item.searched) {
          onToast('Medical cabinet is empty.');
        } else if (!this.inventory.hasItem('medical_key')) {
          this.sound.playDoorLockedCue();
          onToast('Locked. Find the Medical Storage Key.', 'warning');
        } else if (this.inventory.addItem('exit_key')) {
          item.searched = true;
          this.sound.playItemCollectCue();
          onItemCollected?.();
          onToast('Unlocked Medical Cabinet — Found Emergency Exit Key!', 'success');
        }
        break;

      case 'switch':
        if (levelId === 5) {
          if (this.state.powerRestored) {
            this.state.lightsOn = !this.state.lightsOn;
            this.sound.playConfirmCue();
            onToast(this.state.lightsOn ? 'Hospital grid lights ON.' : 'Lights dimmed.');
            onStateChanged?.();
          } else {
            this.puzzles.open(
              {
                type: 'circuit',
                levelId,
                tag: 'RESTORED ELECTRICAL SYSTEM',
                title: 'FINAL GRID ACTIVATION',
                instructions: 'Complete the 4x4 circuit path to activate the hospital electrical system.',
              },
              () => {
                this.state.fuseInstalled = true;
                this.state.cableRepaired = true;
                this.state.batteryConnected = true;
                this.state.generatorOnline = true;
                this.state.powerRestored = true;
                this.state.lightsOn = true;
                this.sound.playPowerSurgeCue();
                onToast('Electrical system active! Solve the Final Security Puzzle in Security Room.', 'success');
                onStateChanged?.();
              }
            );
          }
          break;
        }

        if (levelId === 3) {
          if (this.state.generatorOnline) {
            this.state.lightsOn = !this.state.lightsOn;
            this.sound.playConfirmCue();
            onToast(this.state.lightsOn ? 'Surgical corridor lights ON.' : 'Lights dimmed.');
            onStateChanged?.();
          } else {
            this.puzzles.open(
              {
                type: 'circuit',
                levelId,
                tag: 'MULTI-STEP POWER CIRCUIT',
                title: 'SURGICAL BLOCK 4x4 GRID',
                instructions: 'Rotate the 4x4 circuit nodes to connect the top-left source to the bottom-right output.',
              },
              () => {
                this.state.cableRepaired = true;
                this.state.batteryConnected = true;
                this.state.generatorOnline = true;
                this.state.unlockedDoors.add('door-generator');
                this.sound.playPowerSurgeCue();
                onToast('4x4 Circuit solved! Maintenance Room unlocked — activate Backup Panel.', 'success');
                onStateChanged?.();
              }
            );
          }
          break;
        }

        if (levelId === 2) {
          if (this.state.generatorOnline) {
            this.state.lightsOn = !this.state.lightsOn;
            this.sound.playConfirmCue();
            onToast(this.state.lightsOn ? 'Corridor lights ON.' : 'Corridor lights dimmed.');
            onStateChanged?.();
          } else {
            this.puzzles.open(
              {
                type: 'circuit',
                levelId,
                tag: 'ISOLATION ELECTRICAL CIRCUIT',
                title: 'ISOLATION GRID CIRCUIT',
                instructions: 'Rotate the 3x3 circuit nodes to route power to the Security Wing.',
              },
              () => {
                this.state.fuseInstalled = true;
                this.state.cableRepaired = true;
                this.state.batteryConnected = true;
                this.state.generatorOnline = true;
                onToast('Circuit restored (80%)! Unlock the Security Room with your Access Card.', 'success');
                onStateChanged?.();
              }
            );
          }
          break;
        }

        if (levelId === 1) {
          if (!this.state.fuseInstalled) {
            this.sound.playBeatCue();
            onToast('Power supply unavailable. Install the Electrical Fuse in Maintenance first.', 'warning');
          } else if (this.state.powerRestored) {
            this.state.lightsOn = !this.state.lightsOn;
            this.sound.playConfirmCue();
            onToast(this.state.lightsOn ? 'Hospital lights ON.' : 'Hospital lights dimmed.');
            onStateChanged?.();
          } else {
            this.puzzles.open(
              {
                type: 'circuit',
                levelId,
                tag: 'FIRST POWER CONNECTION',
                title: 'EMERGENCY GRID CIRCUIT',
                instructions: 'Rotate the nodes to connect the top-left power source to the bottom-right output.',
              },
              () => {
                this.state.cableRepaired = true;
                this.state.batteryConnected = true;
                this.state.generatorOnline = true;
                this.state.powerRestored = true;
                this.state.lightsOn = true;
                onToast('First power connection restored! Now unlock the Next Section door.', 'success');
                onStateChanged?.();
              }
            );
          }
          break;
        }

        if (!this.state.generatorOnline) {
          this.sound.playBeatCue();
          onToast('Power supply unavailable. Activate Main Generator first.', 'warning');
        } else if (this.state.powerRestored) {
          this.state.lightsOn = !this.state.lightsOn;
          this.sound.playConfirmCue();
          onToast(this.state.lightsOn ? 'Hospital lights ON.' : 'Hospital lights dimmed.');
          onStateChanged?.();
        } else {
          this.puzzles.open(
            {
              type: 'circuit',
              levelId,
              tag: 'POWER ACTIVATION SWITCH',
              title: 'HOSPITAL GRID CIRCUIT',
              instructions: 'Connect the top-left power source to the bottom-right grid output to restore 100% hospital electricity.',
            },
            () => {
              this.state.powerRestored = true;
              this.state.lightsOn = true;
              this.state.unlockedDoors.add('door-operating');
              this.state.unlockedDoors.add('door-security');
              this.state.unlockedDoors.add('door-basement');
              onToast('100% POWER RESTORED! Hospital lights ON & electronic doors unlocked!', 'success');
              onStateChanged?.();
            }
          );
        }
        break;

      case 'fuse_box':
        if (levelId === 3) {
          if (this.state.powerRestored) {
            onToast('Backup electrical panel already active.', 'success');
          } else if (!this.inventory.hasItem('generator_fuse')) {
            this.sound.playBeatCue();
            onToast('Backup panel missing fuse. Find the Electrical Fuse in Security Locker.', 'warning');
          } else {
            this.puzzles.open(
              {
                type: 'fuse_box',
                levelId,
                tag: 'BACKUP ELECTRICAL PANEL',
                title: 'SURGICAL BACKUP PANEL',
                instructions: 'Balance all 5 fuse slots to their required amperage to activate Surgical Block backup power.',
              },
              () => {
                this.state.fuseInstalled = true;
                this.state.powerRestored = true;
                this.state.lightsOn = true;
                this.sound.playPowerSurgeCue();
                onToast('Backup Electrical Panel active! Timed hazards neutralized — Exit ready!', 'success');
                onStateChanged?.();
              }
            );
          }
          break;
        }

        if (this.state.fuseInstalled) {
          onToast('Fuses already installed (20% complete).', 'success');
        } else if (!this.inventory.hasItem('generator_fuse')) {
          this.sound.playBeatCue();
          onToast('Electrical Control Panel missing fuse. Find the Generator Fuse.', 'warning');
        } else {
          this.puzzles.open(
            {
              type: 'fuse_box',
              levelId,
              tag: 'ELECTRICAL CONTROL PANEL',
              title: 'FUSE INSTALLATION PUZZLE',
              instructions: 'Click each fuse slot to cycle its amperage until every slot matches its required rating, then click TEST FUSE LOAD.',
            },
            () => {
              this.state.fuseInstalled = true;
              onToast(`Fuses installed! Power restoration: ${this.getPowerPercentage()}%`, 'success');
              onStateChanged?.();
            }
          );
        }
        break;

      case 'cable_conduit':
        if (this.state.cableRepaired) {
          onToast('Electrical cable conduit already repaired.', 'success');
        } else if (!this.inventory.hasItem('electrical_cable')) {
          this.sound.playBeatCue();
          onToast('Damaged conduit — Find the Electrical Cable in Basement.', 'warning');
        } else {
          this.state.cableRepaired = true;
          this.sound.playConfirmCue();
          onToast(`Electrical cable repaired! Power restoration: ${this.getPowerPercentage()}%`, 'success');
          onStateChanged?.();
        }
        break;

      case 'battery_bank':
        if (this.state.batteryConnected) {
          onToast('Backup battery already connected.', 'success');
        } else if (!this.inventory.hasItem('battery')) {
          this.sound.playBeatCue();
          onToast('Backup rack empty — Find the Battery in Patient Rooms.', 'warning');
        } else {
          this.state.batteryConnected = true;
          this.sound.playConfirmCue();
          onToast(`Battery connected! Power restoration: ${this.getPowerPercentage()}%`, 'success');
          onStateChanged?.();
        }
        break;

      case 'generator':
        if (this.state.generatorOnline) {
          onToast('Main Generator is online. Flip the Power Activation Switch in the corridor.', 'success');
        } else if (!this.state.fuseInstalled || !this.state.cableRepaired || !this.state.batteryConnected) {
          this.sound.playBeatCue();
          onToast('Generator requires repair: Install Fuse, Repair Cable & Connect Battery.', 'warning');
        } else {
          this.puzzles.open(
            {
              type: 'generator_seq',
              levelId,
              tag: 'GENERATOR ACTIVATION PUZZLE',
              title: 'MAIN GENERATOR STARTUP',
              instructions: 'Engage the generator startup switches in exact numerical order (1 → 2 → 3...).',
            },
            () => {
              this.state.generatorOnline = true;
              onToast(`Generator online (${this.getPowerPercentage()}%)! Flip Power Activation Switch in Main Corridor.`, 'success');
              onStateChanged?.();
            }
          );
        }
        break;

      case 'puzzle':
        if (levelId === 5) {
          if (!this.state.powerRestored) {
            this.sound.playBeatCue();
            onToast('Power supply unavailable. Activate the Electrical System first.', 'warning');
          } else if (this.state.puzzleSolved) {
            onToast('Emergency Exit controls already unlocked.', 'success');
          } else {
            this.puzzles.open(
              {
                type: 'password',
                levelId,
                tag: 'FINAL SECURITY PUZZLE',
                title: 'EMERGENCY EXIT CONTROLS',
                instructions: 'Enter the final facility override passcode to unlock the Main Exit.',
              },
              () => {
                this.state.puzzleSolved = true;
                this.inventory.addItem('exit_key');
                onItemCollected?.();
                this.sound.playPowerSurgeCue();
                onToast('Emergency Exit controls unlocked! Reach the Main Exit to escape!', 'success');
                onStateChanged?.();
              }
            );
          }
          break;
        }

        if (levelId === 2) {
          if (!this.state.generatorOnline) {
            this.sound.playBeatCue();
            onToast('Power supply unavailable. Solve the Corridor Circuit Puzzle first.', 'warning');
          } else if (this.state.puzzleSolved) {
            onToast('Isolation Ward power already restored.', 'success');
          } else {
            this.puzzles.open(
              {
                type: 'password',
                levelId,
                tag: 'ISOLATION SECURITY TERMINAL',
                title: 'WING POWER OVERRIDE',
                instructions: 'Enter the Isolation Ward passcode on the terminal keypad and press OK.',
              },
              () => {
                this.state.puzzleSolved = true;
                this.state.powerRestored = true;
                this.state.lightsOn = true;
                onToast('Isolation electricity 100% restored! Hazards neutralized — Exit unlocked!', 'success');
                onStateChanged?.();
              }
            );
          }
          break;
        }

        if (!this.state.powerRestored) {
          this.sound.playBeatCue();
          onToast('Power supply unavailable.', 'warning');
        } else if (!this.inventory.hasItem('battery')) {
          this.sound.playBeatCue();
          onToast('Relay unpowered — Battery required.', 'warning');
        } else if (this.state.puzzleSolved) {
          onToast('Security terminal already authorized.', 'success');
        } else {
          this.puzzles.open(
            {
              type: 'password',
              levelId,
              tag: 'PASSWORD SECURITY TERMINAL',
              title: 'SECURITY RELAY OVERRIDE',
              instructions: 'Enter the facility override passcode on the keypad and press OK.',
            },
            () => {
              this.state.puzzleSolved = true;
              onToast('Security terminal authorized — Final Exit override ready!', 'success');
              onStateChanged?.();
            }
          );
        }
        break;

      case 'document':
        this.sound.playBeatCue();
        onOpenDocument(item.docTitle, item.docBody);
        break;

      case 'door':
        if (item.id === 'door-exit') {
          if (!this.state.powerRestored) {
            this.sound.playBeatCue();
            onToast('Power supply unavailable.', 'warning');
          } else if (!this.inventory.hasItem('exit_key')) {
            this.sound.playBeatCue();
            onToast('Door locked. Find the Emergency Exit Key.', 'warning');
          } else if (!this.state.puzzleSolved) {
            this.sound.playBeatCue();
            onToast('Exit sealed — authorize Security Terminal first.', 'warning');
          } else {
            this.puzzles.open(
              {
                type: 'key_tumbler',
                levelId,
                tag: 'KEY-BASED DOOR UNLOCKING',
                title: 'FINAL PERIMETER LOCK',
                instructions: 'Turn the Emergency Exit Key by engaging the lock pins in ascending order (1, 2, 3...).',
              },
              () => {
                this.state.unlockedDoors.add(item.id);
                onToast('Final Perimeter Exit unlocked! Escape route clear.', 'success');
                onStateChanged?.();
              }
            );
          }
        } else if (item.id === 'door-entrance' || (levelId === 1 && item.id === 'door-generator')) {
          if (!this.inventory.hasItem('hospital_key') && !this.inventory.hasItem('security_card')) {
            this.sound.playBeatCue();
            onToast('Door locked. Find the Hospital Key in the Emergency Ward.', 'warning');
          } else {
            this.puzzles.open(
              {
                type: 'key_tumbler',
                levelId,
                tag: 'KEY-BASED DOOR UNLOCKING',
                title: levelId === 1 && item.id === 'door-generator' ? 'MAINTENANCE ROOM DOOR' : item.label.toUpperCase(),
                instructions: 'Engage the lock pins in ascending order to unlock the door.',
              },
              () => {
                this.state.unlockedDoors.add(item.id);
                onToast(
                  levelId === 1 && item.id === 'door-generator'
                    ? 'Maintenance Room unlocked! Install the fuse at the Control Panel.'
                    : `${item.label} unlocked.`,
                  'success'
                );
                onStateChanged?.();
              }
            );
          }
        } else if (levelId === 1 && item.id === 'door-operating') {
          if (!this.state.powerRestored) {
            this.sound.playBeatCue();
            onToast('Next section sealed — restore the first power connection first.', 'warning');
          } else {
            this.state.unlockedDoors.add(item.id);
            this.sound.playConfirmCue();
            onToast('Next section unlocked! Level 1 Complete!', 'success');
            onStateChanged?.('level_complete');
          }
        } else if (levelId === 5 && item.id === 'door-exit') {
          if (!this.state.powerRestored) {
            this.sound.playBeatCue();
            onToast('Main Exit sealed — activate the Electrical System first.', 'warning');
          } else if (!this.state.puzzleSolved) {
            this.sound.playBeatCue();
            onToast('Main Exit locked — solve the Final Security Puzzle in Security Room.', 'warning');
          } else {
            this.puzzles.open(
              {
                type: 'key_tumbler',
                levelId,
                tag: 'FINAL ESCAPE LOCK',
                title: 'HOSPITAL MAIN EXIT',
                instructions: 'Engage all 6 lock pins in ascending order to escape the Locked Ward!',
              },
              () => {
                this.state.unlockedDoors.add(item.id);
                this.sound.playVictoryCue();
                onToast('MAIN EXIT UNLOCKED — ESCAPING HOSPITAL!', 'success');
                onStateChanged?.('game_completed');
              }
            );
          }
        } else if (levelId === 4 && item.id === 'door-exit') {
          if (!this.state.powerRestored) {
            this.sound.playBeatCue();
            onToast('Final hospital section sealed — restore main power supply first.', 'warning');
          } else {
            this.state.unlockedDoors.add(item.id);
            this.sound.playBasementRumbleCue();
            onToast('Final hospital section unlocked! Proceeding to Level 5!', 'success');
            onStateChanged?.('level_complete');
          }
        } else if (levelId === 3 && item.id === 'door-operating') {
          if (!this.inventory.hasItem('medical_key')) {
            this.sound.playBeatCue();
            onToast('Operating Room locked. Find the Operating Room Key on the Crash Cart.', 'warning');
          } else {
            this.puzzles.open(
              {
                type: 'key_tumbler',
                levelId,
                tag: 'OPERATING ROOM LOCK',
                title: 'OPERATING ROOM ACCESS',
                instructions: 'Engage all 5 lock pins in ascending order to unlock the Operating Room.',
              },
              () => {
                this.state.unlockedDoors.add(item.id);
                onToast('Operating Room unlocked!', 'success');
                onStateChanged?.();
              }
            );
          }
        } else if (levelId === 3 && item.id === 'door-basement') {
          if (!this.state.powerRestored) {
            this.sound.playBeatCue();
            onToast('Surgical Block Exit sealed — activate Backup Electrical Panel first.', 'warning');
          } else {
            this.state.unlockedDoors.add(item.id);
            this.sound.playPowerSurgeCue();
            onToast('Surgical Block Exit unlocked! Proceeding to Level 4!', 'success');
            onStateChanged?.('level_complete');
          }
        } else if (levelId === 2 && item.id === 'door-basement') {
          if (!this.state.powerRestored) {
            this.sound.playBeatCue();
            onToast('Isolation Exit sealed — restore wing electricity in Security Room first.', 'warning');
          } else if (!this.inventory.hasItem('security_card')) {
            this.sound.playBeatCue();
            onToast('Door locked. Find the Security Access Card.', 'warning');
          } else {
            this.state.unlockedDoors.add(item.id);
            this.sound.playConfirmCue();
            onToast('Isolation Ward Exit unlocked! Level 2 Complete!', 'success');
            onStateChanged?.('level_complete');
          }
        } else if (!this.inventory.hasItem('security_card')) {
          this.sound.playBeatCue();
          onToast('Door locked. Find the access card.', 'warning');
        } else {
          this.puzzles.open(
            {
              type: 'card_scan',
              levelId,
              tag: 'SECURITY ACCESS CARD SCANNER',
              title: item.label.toUpperCase(),
              instructions: 'Click SWIPE ACCESS CARD when the red scanner aligns inside the green target zone.',
            },
            () => {
              this.state.unlockedDoors.add(item.id);
              onToast(`${item.label} unlocked.`, 'success');
              onStateChanged?.();
            }
          );
        }
        break;

      default:
        break;
    }
  }

  renderIndicators(ctx, elapsed) {
    // Draw visible pickups (keycard & document) with glowing halos
    for (const item of this.items) {
      if (item.type === 'keycard' && !item.collected) {
        const pulse = 0.7 + 0.3 * Math.sin(elapsed * 4.5);
        ctx.save();
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#38bdf8';
        ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.fillRect(item.x, item.y, item.w, item.h);
        ctx.strokeStyle = '#f0f6ff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(item.x, item.y, item.w, item.h);
        ctx.restore();
      } else if (item.type === 'document') {
        ctx.save();
        ctx.shadowBlur = 10;
        ctx.shadowColor = 'rgba(240, 246, 255, 0.55)';
        ctx.fillStyle = '#e2ecff';
        ctx.fillRect(item.x, item.y, item.w, item.h);
        ctx.fillStyle = '#1e3a6a';
        ctx.fillRect(item.x + 4, item.y + 5, item.w - 8, 2);
        ctx.fillRect(item.x + 4, item.y + 10, item.w - 10, 2);
        ctx.fillRect(item.x + 4, item.y + 15, item.w - 7, 2);
        ctx.restore();
      }
    }

    // Highlight nearest interactive object + floating [E] indicator
    if (!this.nearest) return;
    const item = this.nearest;
    const cx = item.x + item.w * 0.5;
    const cy = Math.max(36, item.y - 16 + Math.sin(elapsed * 5) * 2.5);

    ctx.save();
    ctx.strokeStyle = 'rgba(107, 212, 182, 0.88)';
    ctx.lineWidth = 2;
    ctx.strokeRect(item.x - 3, item.y - 3, item.w + 6, item.h + 6);

    const promptText = `[E] ${item.prompt}`;
    ctx.font = '600 11px "Cascadia Code", Consolas, monospace';
    const textW = ctx.measureText(promptText).width;
    const pillW = textW + 18;
    const pillH = 22;
    const pillX = Math.max(12, Math.min(1268 - pillW, cx - pillW * 0.5));
    const pillY = cy - pillH * 0.5;

    ctx.fillStyle = 'rgba(9, 12, 14, 0.92)';
    ctx.fillRect(pillX, pillY, pillW, pillH);
    ctx.strokeStyle = '#4b8f7e';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(pillX, pillY, pillW, pillH);

    ctx.fillStyle = '#e4ebe8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(promptText, pillX + pillW * 0.5, pillY + pillH * 0.5 + 0.5);
    ctx.restore();
  }
}

/**
 * Mysterious Hospital Security Entity ("The Warden").
 * States: PATROL -> CHASE -> SEARCH -> PATROL.
 * Fair, non-graphic containment AI with level-specific patrol patterns.
 */
class SecurityEntity {
  constructor(sound) {
    this.sound = sound;
    this.x = 640;
    this.y = 360;
    this.radius = 16;
    this.angle = 0;
    this.state = 'PATROL'; // 'PATROL' | 'CHASE' | 'SEARCH'
    this.patrolSpeed = 120;
    this.chaseSpeed = 160;
    this.detectRange = 180;
    this.waypoints = [{ x: 320, y: 360 }, { x: 900, y: 360 }];
    this.waypointIndex = 0;
    this.lastSeen = { x: 640, y: 360 };
    this.searchTimer = 0;
    this.animTime = 0;
    this.captureCooldown = 0;
  }

  loadLevel(level) {
    const cfg = level.enemyConfig || {
      patrolSpeed: 120,
      chaseSpeed: 160,
      detectRange: 180,
      waypoints: [{ x: 320, y: 360 }, { x: 900, y: 360 }],
    };
    this.patrolSpeed = cfg.patrolSpeed;
    this.chaseSpeed = cfg.chaseSpeed;
    this.detectRange = cfg.detectRange;
    this.waypoints = cfg.waypoints;
    this.waypointIndex = 0;
    this.x = this.waypoints[0].x;
    this.y = this.waypoints[0].y;
    this.state = 'PATROL';
    this.searchTimer = 0;
    this.captureCooldown = 1.5;
  }

  _hasLineOfSight(px, py, colliders) {
    // Simple 6-step ray check against walls so entity doesn't see through solid walls
    for (let i = 1; i <= 5; i += 1) {
      const t = i / 6;
      const sx = this.x + (px - this.x) * t;
      const sy = this.y + (py - this.y) * t;
      for (const box of colliders) {
        if (box.type === 'wall' || box.type === 'locked') {
          if (sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h) {
            return false;
          }
        }
      }
    }
    return true;
  }

  update(dt, player, colliders, callbacks) {
    this.animTime += dt * 4.5;
    if (this.captureCooldown > 0) {
      this.captureCooldown = Math.max(0, this.captureCooldown - dt);
    }

    const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);
    const canSee =
      !player.isHidden &&
      this.captureCooldown <= 0 &&
      distToPlayer <= this.detectRange &&
      this._hasLineOfSight(player.x, player.y, colliders);

    if (canSee) {
      if (this.state !== 'CHASE') {
        this.state = 'CHASE';
        this.sound.playWarningCue();
        callbacks.onAlertChange?.('CHASE');
      }
      this.lastSeen.x = player.x;
      this.lastSeen.y = player.y;
    } else if (this.state === 'CHASE') {
      this.state = 'SEARCH';
      this.searchTimer = 3.2;
      callbacks.onAlertChange?.('SEARCH');
    }

    let targetX = this.x;
    let targetY = this.y;
    let speed = this.patrolSpeed;

    if (this.state === 'CHASE') {
      targetX = player.x;
      targetY = player.y;
      speed = this.chaseSpeed;

      if (distToPlayer < this.radius + player.radius - 2) {
        this.captureCooldown = 2.5;
        this.state = 'PATROL';
        this.x = this.waypoints[0].x;
        this.y = this.waypoints[0].y;
        callbacks.onCaught?.();
        return;
      }
    } else if (this.state === 'SEARCH') {
      targetX = this.lastSeen.x;
      targetY = this.lastSeen.y;
      speed = this.patrolSpeed * 1.1;
      const distLast = Math.hypot(targetX - this.x, targetY - this.y);
      if (distLast < 14) {
        this.searchTimer -= dt;
        this.angle += dt * 2.4;
        if (this.searchTimer <= 0) {
          this.state = 'PATROL';
          callbacks.onAlertChange?.('PATROL');
        }
        return;
      }
    } else {
      const wp = this.waypoints[this.waypointIndex];
      targetX = wp.x;
      targetY = wp.y;
      if (Math.hypot(targetX - this.x, targetY - this.y) < 10) {
        this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
      }
    }

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      this.angle = Math.atan2(dy, dx);
      const stepX = (dx / dist) * speed * dt;
      const stepY = (dy / dist) * speed * dt;
      this.x += stepX;
      this._resolveAxis('x', colliders);
      this.y += stepY;
      this._resolveAxis('y', colliders);
    }
  }

  _resolveAxis(axis, colliders) {
    const r = this.radius;
    for (const box of colliders) {
      const cx = Math.max(box.x, Math.min(this.x, box.x + box.w));
      const cy = Math.max(box.y, Math.min(this.y, box.y + box.h));
      const dx = this.x - cx;
      const dy = this.y - cy;
      if (dx * dx + dy * dy < r * r) {
        if (axis === 'x') {
          this.x = this.x < box.x + box.w * 0.5 ? box.x - r : box.x + box.w + r;
        } else {
          this.y = this.y < box.y + box.h * 0.5 ? box.y - r : box.y + box.h + r;
        }
      }
    }
  }

  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Sweeping scanner cone
    const coneColor =
      this.state === 'CHASE'
        ? 'rgba(255, 54, 66, 0.22)'
        : this.state === 'SEARCH'
          ? 'rgba(201, 169, 89, 0.18)'
          : 'rgba(184, 29, 38, 0.11)';
    ctx.fillStyle = coneColor;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, this.detectRange * 0.72, this.angle - 0.36, this.angle + 0.36);
    ctx.closePath();
    ctx.fill();

    // Shadow & mysterious silhouette
    const hover = Math.sin(this.animTime) * 1.5;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, hover);
    ctx.fillStyle = '#121518';
    ctx.strokeStyle = this.state === 'CHASE' ? '#ff3642' : '#4c5955';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-12, -12, 24, 24, 7);
    ctx.fill();
    ctx.stroke();

    // Glowing visor slit
    ctx.fillStyle = this.state === 'CHASE' ? '#ff3642' : this.state === 'SEARCH' ? '#c9a959' : '#8f1d24';
    ctx.fillRect(-7, -6, 14, 4);

    // Alert Indicator Badge (! or ?)
    if (this.state !== 'PATROL') {
      ctx.font = '700 13px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.state === 'CHASE' ? '#ff3642' : '#c9a959';
      ctx.fillText(this.state === 'CHASE' ? '!' : '?', 0, -20);
    }

    ctx.restore();
  }
}

/**
 * Moving Environmental Hazards (Live Electrical Arcs / Overloaded Conduits).
 * Creates competing hazard patterns in Level 2+ with fair grace cooldowns.
 */
class HazardSystem {
  constructor(sound, atmosphere) {
    this.sound = sound;
    this.atmosphere = atmosphere;
    this.hazards = [];
    this.hitCooldown = 0;
    this.elapsed = 0;
  }

  loadLevel(level) {
    this.hitCooldown = 0;
    this.hazards = (level.hazards || []).map((h) => ({
      ...h,
      x: h.x1,
      y: h.y1,
      dir: 1,
    }));
  }

  update(dt, player, powerRestored, onHit) {
    this.elapsed += dt;
    if (this.hitCooldown > 0) {
      this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    }

    // Hazards calm down once full wing power is restored
    if (powerRestored) return;

    for (const h of this.hazards) {
      const tx = h.dir === 1 ? h.x2 : h.x1;
      const ty = h.dir === 1 ? h.y2 : h.y1;
      const dx = tx - h.x;
      const dy = ty - h.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 4) {
        h.dir *= -1;
      } else {
        h.x += (dx / dist) * h.speed * dt;
        h.y += (dy / dist) * h.speed * dt;
      }

      if (!player.isHidden && this.hitCooldown <= 0) {
        const isHazardActive = !h.timed || (this.elapsed % (h.cycle || 3.2)) < (h.activeFor || 1.8);
        if (isHazardActive) {
          const pDist = Math.hypot(player.x - h.x, player.y - h.y);
          if (pDist < h.radius + player.radius - 2) {
            this.hitCooldown = 1.8;
            this.sound.playWarningCue();
            this.atmosphere.triggerShake(4, 0.25);
            onHit?.(h.label);
          }
        }
      }
    }
  }

  render(ctx, powerRestored) {
    if (powerRestored || this.hazards.length === 0) return;

    for (const h of this.hazards) {
      ctx.save();
      const isHazardActive = !h.timed || (this.elapsed % (h.cycle || 3.2)) < (h.activeFor || 1.8);
      if (!isHazardActive) {
        // Telegraph ring during safe cooldown window
        ctx.strokeStyle = 'rgba(201, 169, 89, 0.32)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 14);
      const grad = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, h.radius * 2.1);
      grad.addColorStop(0, `rgba(255, 210, 90, ${0.75 * pulse})`);
      grad.addColorStop(0.5, `rgba(255, 54, 66, ${0.42 * pulse})`);
      grad.addColorStop(1, 'rgba(255, 54, 66, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffdf7e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * Triggers periodic non-graphic suspenseful environmental events.
 */
class HorrorEventSystem {
  constructor(sound, atmosphere) {
    this.sound = sound;
    this.atmosphere = atmosphere;
    this.timer = 14;
    this.index = 0;
    this.events = [
      'DISTANT LOCKDOWN CLANG — SOMETHING ECHOED DOWN THE HALL',
      'ELECTRICAL SURGE — CORRIDOR LIGHTS FLUCTUATING',
      'STATIC BURST — SECURITY INTERCOM CRACKLED NEARBY',
    ];
  }

  reset() {
    this.timer = 14;
  }

  update(dt, onToast) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 16 + Math.random() * 8;
      const msg = this.events[this.index % this.events.length];
      this.index += 1;
      this.sound.playBeatCue();
      this.atmosphere.triggerShake(2.2, 0.18);
      onToast(msg);
    }
  }
}

/**
 * Reusable 2D Player Controller for LOCKED WARD.
 * Handles WASD/Arrow movement, smooth acceleration, directional sprite states,
 * idle/walk animation cycles, and axis-separated AABB collision resolution.
 */
class PlayerController {
  constructor(options = {}) {
    this.x = options.x ?? 220;
    this.y = options.y ?? 360;
    this.radius = options.radius ?? 16;
    this.walkSpeed = options.walkSpeed ?? 215;
    this.sprintSpeed = options.sprintSpeed ?? 295;
    this.acceleration = options.acceleration ?? 18;

    this.vx = 0;
    this.vy = 0;
    this.facing = 'right'; // 'up' | 'down' | 'left' | 'right'
    this.aimAngle = 0;
    this.state = 'idle'; // 'idle' | 'walk'
    this.animTime = 0;
    this.stepTimer = 0;
    this.isBlockedByLocked = false;
    this.isHidden = false;
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.state = 'idle';
    this.isHidden = false;
  }

  update(dt, input, colliders = [], bounds = { width: 1280, height: 720 }) {
    if (this.isHidden) {
      this.vx = 0;
      this.vy = 0;
      this.state = 'idle';
      this.animTime += dt * 2.0;
      return;
    }
    let moveX = 0;
    let moveY = 0;

    if (input.isDown('KeyW') || input.isDown('ArrowUp')) moveY -= 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) moveY += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) moveX -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) moveX += 1;

    const isMoving = moveX !== 0 || moveY !== 0;
    if (isMoving) {
      const length = Math.hypot(moveX, moveY);
      moveX /= length;
      moveY /= length;

      // Update facing direction based on dominant movement axis
      if (Math.abs(moveX) >= Math.abs(moveY)) {
        this.facing = moveX > 0 ? 'right' : 'left';
      } else {
        this.facing = moveY > 0 ? 'down' : 'up';
      }
    }

    const isSprinting = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const targetSpeed = isSprinting ? this.sprintSpeed : this.walkSpeed;
    const targetVx = moveX * targetSpeed;
    const targetVy = moveY * targetSpeed;

    // Smooth responsive velocity interpolation
    const blend = Math.min(1, this.acceleration * dt);
    this.vx += (targetVx - this.vx) * blend;
    this.vy += (targetVy - this.vy) * blend;

    if (Math.abs(this.vx) < 1) this.vx = 0;
    if (Math.abs(this.vy) < 1) this.vy = 0;

    this.isBlockedByLocked = false;

    // Axis-separated movement & collision resolution for smooth wall-sliding
    this.x += this.vx * dt;
    this._resolveCollisions('x', colliders, bounds);

    this.y += this.vy * dt;
    this._resolveCollisions('y', colliders, bounds);

    // Update animation state & timer
    const currentSpeed = Math.hypot(this.vx, this.vy);
    this.state = currentSpeed > 12 ? 'walk' : 'idle';
    this.animTime += dt * (this.state === 'walk' ? (isSprinting ? 13 : 9.5) : 2.6);

    // Aim flashlight toward pointer if active, otherwise facing direction
    if (input.pointer.active) {
      this.aimAngle = Math.atan2(input.pointer.y - this.y, input.pointer.x - this.x);
    } else {
      const dirAngles = { right: 0, down: Math.PI * 0.5, left: Math.PI, up: -Math.PI * 0.5 };
      this.aimAngle = dirAngles[this.facing] ?? 0;
    }
  }

  _resolveCollisions(axis, colliders, bounds) {
    const r = this.radius;

    // World boundary clamping
    this.x = Math.max(r, Math.min(bounds.width - r, this.x));
    this.y = Math.max(r, Math.min(bounds.height - r, this.y));

    for (const box of colliders) {
      const closestX = Math.max(box.x, Math.min(this.x, box.x + box.w));
      const closestY = Math.max(box.y, Math.min(this.y, box.y + box.h));
      const dx = this.x - closestX;
      const dy = this.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < r * r) {
        if (box.type === 'locked') {
          this.isBlockedByLocked = true;
        }

        if (axis === 'x') {
          if (this.x < box.x + box.w * 0.5) {
            this.x = box.x - r;
          } else {
            this.x = box.x + box.w + r;
          }
          this.vx = 0;
        } else {
          if (this.y < box.y + box.h * 0.5) {
            this.y = box.y - r;
          } else {
            this.y = box.y + box.h + r;
          }
          this.vy = 0;
        }
      }
    }
  }

  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.isHidden) {
      ctx.globalAlpha = 0.42;
    }

    const isWalk = this.state === 'walk';
    const stride = isWalk ? Math.sin(this.animTime) * 5.5 : 0;
    const bob = isWalk ? Math.abs(Math.cos(this.animTime)) * -2.2 : Math.sin(this.animTime) * 1.1;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs (animated stride)
    ctx.fillStyle = '#14191c';
    if (this.facing === 'left' || this.facing === 'right') {
      ctx.fillRect(-4 + stride * 0.8, 4, 6, 12);
      ctx.fillRect(-2 - stride * 0.8, 4, 6, 12);
    } else {
      ctx.fillRect(-8, 4 + stride * 0.65, 6, 12);
      ctx.fillRect(2, 4 - stride * 0.65, 6, 12);
    }

    // Survivor Coat / Torso
    ctx.translate(0, bob);
    ctx.fillStyle = '#203b35';
    ctx.strokeStyle = '#0a0e0d';
    ctx.lineWidth = 1.5;

    if (this.facing === 'left' || this.facing === 'right') {
      ctx.beginPath();
      ctx.roundRect(-9, -9, 18, 20, 5);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-12, -9, 24, 20, 6);
      ctx.fill();
      ctx.stroke();
    }

    // Arms & Held Flashlight
    ctx.fillStyle = '#2b5249';
    if (this.facing === 'down') {
      ctx.fillRect(-15, -6 - stride * 0.35, 5, 13);
      ctx.fillRect(10, -6 + stride * 0.35, 5, 13);
      // Flashlight in right hand
      ctx.fillStyle = '#9aa8a4';
      ctx.fillRect(10, 5 + stride * 0.35, 4, 7);
    } else if (this.facing === 'up') {
      ctx.fillRect(-15, -7 + stride * 0.35, 5, 12);
      ctx.fillRect(10, -7 - stride * 0.35, 5, 12);
    } else if (this.facing === 'right') {
      ctx.fillRect(4, -3 + stride * 0.3, 11, 5);
      ctx.fillStyle = '#9aa8a4';
      ctx.fillRect(13, -3 + stride * 0.3, 6, 4);
    } else {
      ctx.fillRect(-15, -3 + stride * 0.3, 11, 5);
      ctx.fillStyle = '#9aa8a4';
      ctx.fillRect(-19, -3 + stride * 0.3, 6, 4);
    }

    // Head & Hair
    ctx.fillStyle = '#cfd6d2';
    ctx.beginPath();
    ctx.arc(0, -14, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0a0e0d';
    ctx.stroke();

    // Hair / Directional Face Features
    ctx.fillStyle = '#181c1e';
    if (this.facing === 'up') {
      ctx.beginPath();
      ctx.arc(0, -14.5, 9.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.facing === 'down') {
      ctx.beginPath();
      ctx.arc(0, -17, 9.2, Math.PI, Math.PI * 2);
      ctx.fill();
      // Subtle eyes
      ctx.fillStyle = '#111518';
      ctx.fillRect(-4, -14, 2.2, 2.5);
      ctx.fillRect(2, -14, 2.2, 2.5);
    } else if (this.facing === 'right') {
      ctx.beginPath();
      ctx.arc(-2, -15.5, 8.8, Math.PI * 0.7, Math.PI * 1.9);
      ctx.fill();
      ctx.fillStyle = '#111518';
      ctx.fillRect(4, -14.5, 2.2, 2.4);
    } else {
      ctx.beginPath();
      ctx.arc(2, -15.5, 8.8, Math.PI * 1.1, Math.PI * 2.3);
      ctx.fill();
      ctx.fillStyle = '#111518';
      ctx.fillRect(-6, -14.5, 2.2, 2.4);
    }

    ctx.restore();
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
    this.currentDarkness = 0.82;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.flashlightEnabled = true;
    this.fogEnabled = true;
    this.flickerEnabled = true;
    this.dustMotes = this._createDustMotes(54);

    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = width;
    this.lightCanvas.height = height;
    this.lightCtx = this.lightCanvas.getContext('2d');
  }

  triggerShake(intensity = 4, duration = 0.24) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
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

  update(dt, level, isGameplay = false, lightsOn = false) {
    this.elapsed += dt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }

    const targetDarkness = isGameplay
      ? lightsOn
        ? 0.16
        : level?.limitedVisibility
          ? 0.68
          : 0.56
      : 0.48;
    this.currentDarkness += (targetDarkness - this.currentDarkness) * Math.min(1, dt * 3.5);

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

  render(ctx, level, pointer, player = null, isGameplay = false, hospital = null, interaction = null, enemy = null, hazards = null) {
    ctx.save();

    // Subtle Camera Shake & Walking/Breathing Sway
    let camX = 0;
    let camY = 0;
    if (this.shakeTimer > 0) {
      camX += (Math.random() - 0.5) * this.shakeIntensity * 2;
      camY += (Math.random() - 0.5) * this.shakeIntensity * 2;
    } else if (isGameplay && player && player.state === 'walk') {
      camY += Math.sin(player.animTime * 2) * 0.9;
    }
    ctx.translate(camX, camY);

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

    // 2. Detailed 10-Zone Hospital Map (Gameplay) or Menu Perspective Corridor
    if (isGameplay && hospital) {
      hospital.render(
        ctx,
        level,
        this.elapsed,
        this.flickerIntensity,
        interaction?.state.unlockedDoors,
        interaction?.state.powerRestored,
        interaction?.state
      );
    } else {
      this._renderMenuCorridor(ctx, level);
    }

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

    // 4. Interactive Object Indicators, Moving Hazards, Security Entity & Player
    if (isGameplay && interaction) {
      interaction.renderIndicators(ctx, this.elapsed);
    }
    if (isGameplay && hazards) {
      hazards.render(ctx, interaction?.state.powerRestored);
    }
    if (isGameplay && enemy) {
      enemy.render(ctx);
    }
    if (isGameplay && player) {
      player.render(ctx);
    }

    // 5. Volumetric Flashlight Beam Tint (luminous cyan-white glow in navy atmosphere)
    if (this.flashlightEnabled && isGameplay && player) {
      const range = 340;
      const spread = 0.44;
      const tint = ctx.createRadialGradient(player.x, player.y, 12, player.x, player.y, range);
      tint.addColorStop(0, 'rgba(186, 230, 253, 0.22)');
      tint.addColorStop(0.5, 'rgba(56, 189, 248, 0.08)');
      tint.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.arc(player.x, player.y, range, player.aimAngle - spread, player.aimAngle + spread);
      ctx.closePath();
      ctx.fill();
    }

    // 6. Drifting Dust / Ash Motes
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

    // 7. Dynamic Darkness & Flashlight Mask
    this._renderLightingMask(ctx, pointer, player, isGameplay, level, interaction?.state.lightsOn);
    ctx.restore();
  }

  _renderMenuCorridor(ctx, level) {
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

    // Menu Background Perspective Corridor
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

    ctx.fillStyle = 'rgba(5, 7, 8, 0.78)';
    ctx.fillRect(doorX, doorY, doorW, doorH);
    ctx.strokeStyle = level.accentColor;
    ctx.globalAlpha = 0.36;
    ctx.strokeRect(doorX, doorY, doorW, doorH);

    ctx.beginPath();
    ctx.moveTo(cx, doorY);
    ctx.lineTo(cx, doorY + doorH);
    ctx.stroke();

    ctx.fillStyle = `rgba(228, 235, 232, ${0.07 * this.flickerIntensity})`;
    ctx.fillRect(doorX + 20, doorY + 34, 52, 74);
    ctx.fillRect(cx + 12, doorY + 34, 52, 74);

    const signAlpha = this.flickerEnabled ? 0.38 + 0.32 * Math.sin(this.elapsed * 2.4) : 0.55;
    ctx.fillStyle = `rgba(255, 54, 66, ${signAlpha})`;
    ctx.fillRect(cx - 26, doorY - 22, 52, 12);
    ctx.restore();
  }

  _renderLightingMask(ctx, pointer, player, isGameplay, level = null, lightsOn = false) {
    const lCtx = this.lightCtx;
    lCtx.clearRect(0, 0, this.width, this.height);

    lCtx.globalCompositeOperation = 'source-over';
    lCtx.fillStyle = `rgba(4, 6, 8, ${this.currentDarkness})`;
    lCtx.fillRect(0, 0, this.width, this.height);

    if (this.flashlightEnabled) {
      lCtx.globalCompositeOperation = 'destination-out';

      if (isGameplay && player) {
        // Soft ambient halo around player
        const halo = lCtx.createRadialGradient(player.x, player.y, 12, player.x, player.y, 110);
        halo.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lCtx.fillStyle = halo;
        lCtx.beginPath();
        lCtx.arc(player.x, player.y, 110, 0, Math.PI * 2);
        lCtx.fill();

        // Directional flashlight cone from player along aimAngle (tighter in limitedVisibility)
        const range = level?.limitedVisibility && !lightsOn ? 270 : 330;
        const spread = 0.42;
        const cone = lCtx.createRadialGradient(player.x, player.y, 18, player.x, player.y, range);
        cone.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
        cone.addColorStop(0.65, 'rgba(0, 0, 0, 0.55)');
        cone.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lCtx.fillStyle = cone;
        lCtx.beginPath();
        lCtx.moveTo(player.x, player.y);
        lCtx.arc(player.x, player.y, range, player.aimAngle - spread, player.aimAngle + spread);
        lCtx.closePath();
        lCtx.fill();
      } else {
        const targetX = pointer.active ? pointer.x : this.width * 0.5 + Math.cos(this.elapsed * 0.6) * 160;
        const targetY = pointer.active ? pointer.y : this.height * 0.48 + Math.sin(this.elapsed * 0.8) * 75;

        const beam = lCtx.createRadialGradient(targetX, targetY, 20, targetX, targetY, 280);
        beam.addColorStop(0, 'rgba(0, 0, 0, 0.96)');
        beam.addColorStop(0.55, 'rgba(0, 0, 0, 0.48)');
        beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lCtx.fillStyle = beam;
        lCtx.beginPath();
        lCtx.arc(targetX, targetY, 280, 0, Math.PI * 2);
        lCtx.fill();
      }
    }

    ctx.drawImage(this.lightCanvas, 0, 0);
  }
}

/**
 * Paper Pops / Confetti Celebration System for Level Completion & Final Escape.
 */
class ConfettiSystem {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.particles = [];
    this.colors = ['#38bdf8', '#34d399', '#facc15', '#f472b6', '#fb7185', '#f0f6ff'];
  }

  burst(count = 130) {
    if (!this.canvas) return;
    const origins = [
      { x: this.canvas.width * 0.2, y: this.canvas.height * 0.72 },
      { x: this.canvas.width * 0.5, y: this.canvas.height * 0.65 },
      { x: this.canvas.width * 0.8, y: this.canvas.height * 0.72 },
    ];
    for (let i = 0; i < count; i += 1) {
      const origin = origins[i % origins.length];
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const speed = 260 + Math.random() * 420;
      this.particles.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: 6 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 12,
        color: this.colors[i % this.colors.length],
        life: 3.2 + Math.random() * 1.4,
      });
    }
  }

  clear() {
    this.particles = [];
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  updateAndRender(dt) {
    if (!this.ctx || !this.canvas) return;
    if (this.particles.length === 0) return;

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const next = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += 460 * dt; // gravity
      p.vx *= 0.992;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;

      this.ctx.save();
      this.ctx.globalAlpha = Math.min(1, p.life * 0.8);
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate(p.rot);
      this.ctx.fillStyle = p.color;
      this.ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      this.ctx.restore();
      next.push(p);
    }
    this.particles = next;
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
    this.progress = new ProgressManager(GAME_CONFIG.progressKey);
    this.input = new InputManager(this.canvas, GAME_CONFIG.logicalWidth, GAME_CONFIG.logicalHeight);
    this.levels = new LevelManager(LEVEL_BLUEPRINTS);
    this.levels.selectLevel(Math.max(0, this.progress.data.unlockedLevel - 1));
    this.hospital = new HospitalEnvironment();
    this.inventory = new InventorySystem(ITEM_CATALOG, GAME_CONFIG.sessionInventoryKey);
    this.puzzles = new PuzzleSystem(this.sound);
    this.interaction = new InteractionSystem(this.hospital, this.sound, this.inventory, this.puzzles);
    this.player = new PlayerController(this.levels.getCurrentLevel().spawn);
    this.atmosphere = new AtmosphereRenderer(GAME_CONFIG.logicalWidth, GAME_CONFIG.logicalHeight);
    this.enemy = new SecurityEntity(this.sound);
    this.hazards = new HazardSystem(this.sound, this.atmosphere);
    this.horrorEvents = new HorrorEventSystem(this.sound, this.atmosphere);
    this.confetti = new ConfettiSystem(document.getElementById('confetti-canvas'));

    this.activeScreen = 'main-menu';
    this.gameState = 'MENU'; // 'MENU' | 'INTRO' | 'PLAYING' | 'PAUSED' | 'LEVEL_COMPLETE' | 'WIN' | 'LOSE'
    this.completedLevels = new Set(this.progress.data.completedLevels);
    this.introTimers = [];
    this.toastTimer = null;
    this.objectiveTimer = null;
    this.lastObjectiveText = '';
    this.isDocumentOpen = false;
    this.isInventoryOpen = false;
    this.isPaused = false;
    this.isLevelCompleteOpen = false;
    this.isGameCompletedOpen = false;
    this.isGameOverOpen = false;
    this.hasMovedInLevel1 = false;
    this.playerHealth = 100;
    this.runTimeSeconds = 0;
    this.totalTimeSeconds = 0;
    this.score = 0;
    this.totalScore = 0;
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
      hudVitalsCluster: document.getElementById('hud-vitals-cluster'),
      hudHealthWrap: document.getElementById('hud-health-wrap'),
      hudHealthText: document.getElementById('hud-health-text'),
      healthBarFill: document.getElementById('health-bar-fill'),
      hudRunStats: document.getElementById('hud-run-stats'),
      hudTimer: document.getElementById('hud-timer'),
      hudScore: document.getElementById('hud-score'),
      btnPauseGame: document.getElementById('btn-pause-game'),
      pauseModal: document.getElementById('pause-modal'),
      btnResumeGame: document.getElementById('btn-resume-game'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),
      tutorialGuide: document.getElementById('tutorial-guide'),
      tutorialStepTag: document.getElementById('tutorial-step-tag'),
      tutorialStepText: document.getElementById('tutorial-step-text'),
      levelCompleteModal: document.getElementById('level-complete-modal'),
      lcEyebrow: document.getElementById('lc-eyebrow'),
      lcTitle: document.getElementById('lc-title'),
      lcTime: document.getElementById('lc-time'),
      lcScore: document.getElementById('lc-score'),
      lcPower: document.getElementById('lc-power'),
      btnNextLevel: document.getElementById('btn-next-level'),
      btnLcMenu: document.getElementById('btn-lc-menu'),
      gameCompletedModal: document.getElementById('game-completed-modal'),
      gcTime: document.getElementById('gc-time'),
      gcScore: document.getElementById('gc-score'),
      btnRestartGame: document.getElementById('btn-restart-game'),
      btnGcMenu: document.getElementById('btn-gc-menu'),
      gameOverModal: document.getElementById('game-over-modal'),
      goReason: document.getElementById('go-reason'),
      goSector: document.getElementById('go-sector'),
      goScore: document.getElementById('go-score'),
      goTime: document.getElementById('go-time'),
      btnRetryLevel: document.getElementById('btn-retry-level'),
      btnGoRestart: document.getElementById('btn-go-restart'),
      btnGoMenu: document.getElementById('btn-go-menu'),
      objectiveNotify: document.getElementById('objective-notify'),
      objectiveNotifyText: document.getElementById('objective-notify-text'),
      gameplayObjective: document.getElementById('gameplay-objective'),
      gameplayObjectiveText: document.getElementById('gameplay-objective-text'),
      hudInventory: document.getElementById('hud-inventory'),
      invPowerWrap: document.getElementById('inv-power-wrap'),
      invPower: document.getElementById('inv-power'),
      powerProgressFill: document.getElementById('power-progress-fill'),
      invCount: document.getElementById('inv-count'),
      invStealth: document.getElementById('inv-stealth'),
      invPuzzle: document.getElementById('inv-puzzle'),
      btnToggleInventory: document.getElementById('btn-toggle-inventory'),
      btnCloseInventory: document.getElementById('btn-close-inventory'),
      inventoryPanel: document.getElementById('inventory-panel'),
      inventoryGrid: document.getElementById('inventory-grid'),
      inspectorIcon: document.getElementById('inspector-icon'),
      inspectorName: document.getElementById('inspector-name'),
      inspectorStatus: document.getElementById('inspector-status'),
      inspectorDesc: document.getElementById('inspector-desc'),
      interactionToast: document.getElementById('interaction-toast'),
      documentModal: document.getElementById('document-modal'),
      docModalTitle: document.getElementById('doc-modal-title'),
      docModalBody: document.getElementById('doc-modal-body'),
      btnCloseDoc: document.getElementById('btn-close-doc'),
      levelGrid: document.getElementById('level-grid'),
      selectedLevelSummary: document.getElementById('selected-level-summary'),
      btnLaunchLevel: document.getElementById('btn-launch-level'),
      btnReturnMenu: document.getElementById('btn-return-menu'),
      btnSkipIntro: document.getElementById('btn-skip-intro'),
      btnStartMission: document.getElementById('btn-start-mission'),
      storyLines: document.querySelectorAll('#intro-story-stage .story-line'),
      introPips: document.querySelectorAll('#intro-progress .progress-pip'),
      scanlinesLayer: document.getElementById('scanlines-layer'),
      transitionVeil: document.getElementById('screen-transition-veil'),
      settingMusicVol: document.getElementById('setting-music-vol'),
      settingMusicVal: document.getElementById('setting-music-val'),
      settingSfxVol: document.getElementById('setting-sfx-vol'),
      settingSfxVal: document.getElementById('setting-sfx-val'),
      settingMute: document.getElementById('setting-mute'),
      btnToggleFullscreen: document.getElementById('btn-toggle-fullscreen'),
      btnResetProgress: document.getElementById('btn-reset-progress'),
      confirmResetModal: document.getElementById('confirm-reset-modal'),
      btnConfirmReset: document.getElementById('btn-confirm-reset'),
      btnCancelReset: document.getElementById('btn-cancel-reset'),
      settingFog: document.getElementById('setting-fog'),
      settingFlicker: document.getElementById('setting-flicker'),
      settingScanlines: document.getElementById('setting-scanlines'),
    };
  }

  async init() {
    try {
      await this.assets.loadManifest();
      this._buildLevelGrid();
      this._bindNavigation();
      this._bindSettings();
      this._applySettings();
      this._syncLevelUI();
      this.showScreen('main-menu');

      this.lastFrameTime = performance.now();
      requestAnimationFrame((ts) => this._loop(ts));
    } catch (error) {
      console.error('[LOCKED WARD] Engine init fallback:', error);
    } finally {
      const boot = document.getElementById('boot-screen');
      if (boot) {
        setTimeout(() => boot.classList.add('is-done'), 320);
      }
    }
  }

  _loadSettings() {
    const defaults = { musicVolume: 70, sfxVolume: 80, muted: false, fog: true, flicker: true, scanlines: true };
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
    this.sound.setMusicVolume(this.settings.musicVolume);
    this.sound.setSfxVolume(this.settings.sfxVolume);
    this.sound.setMuted(this.settings.muted);

    this.container?.classList.toggle('no-fog', !this.settings.fog);
    this.container?.classList.toggle('no-flicker', !this.settings.flicker);
    this._ui.scanlinesLayer?.classList.toggle('is-disabled', !this.settings.scanlines);

    if (this._ui.settingMusicVol) this._ui.settingMusicVol.value = String(this.settings.musicVolume);
    if (this._ui.settingMusicVal) this._ui.settingMusicVal.textContent = `${this.settings.musicVolume}%`;
    if (this._ui.settingSfxVol) this._ui.settingSfxVol.value = String(this.settings.sfxVolume);
    if (this._ui.settingSfxVal) this._ui.settingSfxVal.textContent = `${this.settings.sfxVolume}%`;
    if (this._ui.settingMute) this._ui.settingMute.checked = this.settings.muted;
    if (this._ui.settingFog) this._ui.settingFog.checked = this.settings.fog;
    if (this._ui.settingFlicker) this._ui.settingFlicker.checked = this.settings.flicker;
    if (this._ui.settingScanlines) this._ui.settingScanlines.checked = this.settings.scanlines;
  }

  _bindSettings() {
    this._ui.settingMusicVol?.addEventListener('input', (e) => {
      this.settings.musicVolume = Number(e.target.value);
      this._applySettings();
      this._saveSettings();
    });

    this._ui.settingSfxVol?.addEventListener('input', (e) => {
      this.settings.sfxVolume = Number(e.target.value);
      this._applySettings();
      this._saveSettings();
    });

    this._ui.settingMute?.addEventListener('change', (e) => {
      this.settings.muted = e.target.checked;
      this._applySettings();
      this._saveSettings();
    });

    this._ui.btnToggleFullscreen?.addEventListener('click', () => this._toggleFullscreen());
    document.addEventListener('fullscreenchange', () => {
      if (this._ui.btnToggleFullscreen) {
        this._ui.btnToggleFullscreen.textContent = document.fullscreenElement
          ? 'EXIT FULLSCREEN'
          : 'ENTER FULLSCREEN';
      }
    });

    this._ui.btnResetProgress?.addEventListener('click', () => this._openResetModal(true));
    this._ui.btnCancelReset?.addEventListener('click', () => this._openResetModal(false));
    this._ui.btnConfirmReset?.addEventListener('click', () => {
      this.progress.reset();
      this.completedLevels.clear();
      this.inventory.collected.clear();
      this.inventory._saveSession();
      this.levels.selectLevel(0);
      this._buildLevelGrid();
      this._syncLevelUI();
      this._openResetModal(false);
      this.showToast('All saved progress has been reset.', 'success');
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

  _toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen errors
    }
  }

  _openResetModal(open) {
    const modal = this._ui.confirmResetModal;
    if (!modal) return;
    if (open) {
      modal.hidden = false;
      requestAnimationFrame(() => modal.classList.remove('is-hidden'));
    } else {
      modal.classList.add('is-hidden');
      setTimeout(() => {
        if (modal.classList.contains('is-hidden')) modal.hidden = true;
      }, 240);
    }
  }

  _buildLevelGrid() {
    if (!this._ui.levelGrid) return;
    this._ui.levelGrid.innerHTML = '';

    this.levels.levels.forEach((level, index) => {
      const unlocked = this.progress.isUnlocked(level.id);
      const cleared = this.progress.isCompleted(level.id);
      const best = this.progress.getBestScore(level.id);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card';
      if (!unlocked) card.classList.add('is-locked');
      card.disabled = !unlocked;

      const statusTag = cleared ? ' ✓ CLEARED' : unlocked ? '' : ' 🔒 LOCKED';
      card.innerHTML = `
        <span class="level-card-code">${level.code}${statusTag}</span>
        <span class="level-card-name">${level.name}</span>
        <span class="level-card-brief">${level.brief}</span>
        <span class="level-card-meta">BEST: ${String(best).padStart(4, '0')}</span>
      `;
      card.addEventListener('click', () => {
        if (!unlocked) return;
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
    this._ui.btnCloseDoc?.addEventListener('click', () => this.closeDocumentModal());
    this._ui.btnToggleInventory?.addEventListener('click', () => this.toggleInventoryPanel());
    this._ui.btnCloseInventory?.addEventListener('click', () => this.toggleInventoryPanel(false));
    this._ui.btnPauseGame?.addEventListener('click', () => this.togglePause());
    this._ui.btnResumeGame?.addEventListener('click', () => this.togglePause(false));
    this._ui.btnPauseMenu?.addEventListener('click', () => {
      this.togglePause(false);
      this.showScreen('main-menu');
    });
    this._ui.btnNextLevel?.addEventListener('click', () => this.advanceToNextLevel());
    this._ui.btnLcMenu?.addEventListener('click', () => {
      this.closeLevelComplete();
      this.showScreen('main-menu');
    });
    this._ui.btnRestartGame?.addEventListener('click', () => this.restartFullGame());
    this._ui.btnGcMenu?.addEventListener('click', () => {
      this.closeGameCompleted();
      this.showScreen('main-menu');
    });
    this._ui.btnRetryLevel?.addEventListener('click', () => this.retryCurrentLevel());
    this._ui.btnGoRestart?.addEventListener('click', () => this.restartFullGame());
    this._ui.btnGoMenu?.addEventListener('click', () => {
      this.closeGameOver();
      this.showScreen('main-menu');
    });

    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyE' && this.activeScreen === 'gameplay' && !event.repeat) {
        if (this.isDocumentOpen) {
          this.closeDocumentModal();
        } else if (!this.isInventoryOpen && !this.puzzles.isOpen && !this.isPaused) {
          this.interaction.interact(
            (msg, tone) => this.showToast(msg, tone),
            (title, body) => this.openDocumentModal(title, body),
            () => {
              this.addScore(100);
              this._pulseInventoryPill();
            },
            (reason) => {
              this.addScore(250);
              this._syncInventoryHUD();
              if (reason === 'level_complete') {
                this.showLevelComplete();
              } else if (reason === 'game_completed') {
                this.showGameCompleted();
              }
            }
          );
          this._syncInventoryHUD();
        }
      } else if (event.code === 'KeyI' && this.activeScreen === 'gameplay' && !event.repeat) {
        if (!this.isDocumentOpen && !this.puzzles.isOpen && !this.isPaused) {
          this.toggleInventoryPanel();
        }
      } else if (event.code === 'KeyP' && this.activeScreen === 'gameplay' && !event.repeat) {
        if (!this.isDocumentOpen && !this.isInventoryOpen && !this.puzzles.isOpen) {
          this.togglePause();
        }
      } else if (event.code === 'KeyH' && this.activeScreen === 'gameplay' && !event.repeat) {
        if (!this.isDocumentOpen && !this.isInventoryOpen && !this.puzzles.isOpen && !this.isPaused) {
          this.toggleHide();
        }
      } else if (event.code === 'KeyF') {
        this.atmosphere.flashlightEnabled = !this.atmosphere.flashlightEnabled;
      } else if (event.code === 'Escape') {
        if (this.isPaused) {
          this.togglePause(false);
        } else if (this.puzzles.isOpen) {
          this.puzzles.close();
        } else if (this.isDocumentOpen) {
          this.closeDocumentModal();
        } else if (this.isInventoryOpen) {
          this.toggleInventoryPanel(false);
        } else if (this.activeScreen !== 'main-menu') {
          this.showScreen('main-menu');
        }
      } else if (this.activeScreen === 'gameplay' && event.code.startsWith('Digit')) {
        const num = Number(event.code.replace('Digit', ''));
        if (num >= 1 && num <= this.levels.getCount() && this.progress.isUnlocked(num)) {
          const level = this.levels.selectLevel(num - 1);
          this.player.setPosition(level.spawn.x, level.spawn.y);
          this.interaction.loadLevel(level);
          this.enemy.loadLevel(level);
          this.hazards.loadLevel(level);
          this.horrorEvents.reset();
          this._syncLevelUI();
          this._syncInventoryHUD();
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

  _flashTransition() {
    const veil = this._ui.transitionVeil;
    if (!veil) return;
    veil.classList.add('is-active');
    setTimeout(() => veil.classList.remove('is-active'), 260);
  }

  toggleHide() {
    if (this.player.isHidden) {
      this.player.isHidden = false;
      this.showToast('Exited hiding spot.');
      this._syncInventoryHUD();
      return;
    }

    const spot = this.hospital.hidingSpots.find(
      (s) =>
        this.player.x >= s.x - 10 &&
        this.player.x <= s.x + s.w + 10 &&
        this.player.y >= s.y - 10 &&
        this.player.y <= s.y + s.h + 10
    );

    if (spot) {
      this.player.isHidden = true;
      this.sound.playBeatCue();
      this.showToast(`Hidden inside ${spot.label} — Safe from detection.`, 'success');
      this._syncInventoryHUD();
    } else {
      this.showToast('Move to a SAFE HIDE [H] zone to hide.');
    }
  }

  addScore(points) {
    this.score += points;
    if (this._ui.hudScore) {
      this._ui.hudScore.textContent = `★ ${String(this.score).padStart(4, '0')}`;
    }
  }

  togglePause(forceState) {
    if (!this._ui.pauseModal) return;
    this.isPaused = typeof forceState === 'boolean' ? forceState : !this.isPaused;
    if (this.isPaused) {
      this.gameState = 'PAUSED';
      this._ui.pauseModal.hidden = false;
      requestAnimationFrame(() => this._ui.pauseModal.classList.remove('is-hidden'));
    } else {
      if (this.activeScreen === 'gameplay' && !this.isLevelCompleteOpen && !this.isGameCompletedOpen && !this.isGameOverOpen) {
        this.gameState = 'PLAYING';
      }
      this._ui.pauseModal.classList.add('is-hidden');
      setTimeout(() => {
        if (!this.isPaused) this._ui.pauseModal.hidden = true;
      }, 240);
    }
  }

  _notifyObjectiveChange(text) {
    const el = this._ui.objectiveNotify;
    if (!el || text === this.lastObjectiveText) return;
    this.lastObjectiveText = text;
    if (this._ui.objectiveNotifyText) {
      this._ui.objectiveNotifyText.textContent = text;
    }
    clearTimeout(this.objectiveTimer);
    el.classList.remove('is-hidden');
    this.objectiveTimer = setTimeout(() => {
      el.classList.add('is-hidden');
    }, 3600);
  }

  showLevelComplete() {
    if (!this._ui.levelCompleteModal) return;
    this.isLevelCompleteOpen = true;
    this.gameState = 'LEVEL_COMPLETE';
    const level = this.levels.getCurrentLevel();
    this.addScore(500);
    this.sound.playLevelCompleteCue();
    this.confetti.burst(140);
    this.completedLevels.add(level.id);
    this.progress.recordLevelComplete(level.id, this.score);
    this._buildLevelGrid();
    const mins = String(Math.floor(this.runTimeSeconds / 60)).padStart(2, '0');
    const secs = String(Math.floor(this.runTimeSeconds % 60)).padStart(2, '0');

    if (this._ui.lcEyebrow) this._ui.lcEyebrow.textContent = `${level.code} CLEARED // POWER RESTORED`;
    if (this._ui.lcTitle) this._ui.lcTitle.textContent = `${level.name.toUpperCase()} COMPLETE`;
    if (this._ui.lcTime) this._ui.lcTime.textContent = `${mins}:${secs}`;
    if (this._ui.lcScore) this._ui.lcScore.textContent = String(this.score).padStart(4, '0');
    if (this._ui.lcPower) this._ui.lcPower.textContent = `${this.interaction.getPowerPercentage()}%`;

    this._ui.levelCompleteModal.hidden = false;
    requestAnimationFrame(() => this._ui.levelCompleteModal.classList.remove('is-hidden'));
  }

  closeLevelComplete() {
    if (!this._ui.levelCompleteModal) return;
    this.isLevelCompleteOpen = false;
    this._ui.levelCompleteModal.classList.add('is-hidden');
    setTimeout(() => {
      if (!this.isLevelCompleteOpen) this._ui.levelCompleteModal.hidden = true;
    }, 240);
  }

  advanceToNextLevel() {
    this.totalScore += this.score;
    this.totalTimeSeconds += this.runTimeSeconds;
    this.closeLevelComplete();
    const nextIdx = (this.levels.currentIndex + 1) % this.levels.getCount();
    this.levels.selectLevel(nextIdx);
    this.launchGameplay();
  }

  showGameCompleted() {
    if (!this._ui.gameCompletedModal) return;
    this.isGameCompletedOpen = true;
    this.gameState = 'WIN';
    const level = this.levels.getCurrentLevel();
    this.addScore(1000);
    this.sound.playVictoryCue();
    this.confetti.burst(180);
    this.completedLevels.add(level.id);
    this.progress.recordLevelComplete(level.id, this.score);
    this._buildLevelGrid();
    const finalScore = this.totalScore + this.score;
    const finalTime = this.totalTimeSeconds + this.runTimeSeconds;
    const mins = String(Math.floor(finalTime / 60)).padStart(2, '0');
    const secs = String(Math.floor(finalTime % 60)).padStart(2, '0');

    if (this._ui.gcTime) this._ui.gcTime.textContent = `${mins}:${secs}`;
    if (this._ui.gcScore) this._ui.gcScore.textContent = String(finalScore).padStart(4, '0');

    this._flashTransition();
    this._ui.gameCompletedModal.hidden = false;
    requestAnimationFrame(() => this._ui.gameCompletedModal.classList.remove('is-hidden'));
  }

  closeGameCompleted() {
    if (!this._ui.gameCompletedModal) return;
    this.isGameCompletedOpen = false;
    this._ui.gameCompletedModal.classList.add('is-hidden');
    setTimeout(() => {
      if (!this.isGameCompletedOpen) this._ui.gameCompletedModal.hidden = true;
    }, 280);
  }

  triggerGameOver(reason = 'Your vitals dropped to zero inside the Locked Ward.') {
    if (!this._ui.gameOverModal || this.isGameOverOpen) return;
    this.isGameOverOpen = true;
    this.gameState = 'LOSE';
    this.puzzles.close();
    this.closeDocumentModal();
    this.toggleInventoryPanel(false);
    this.sound.playWarningCue();

    const level = this.levels.getCurrentLevel();
    const mins = String(Math.floor(this.runTimeSeconds / 60)).padStart(2, '0');
    const secs = String(Math.floor(this.runTimeSeconds % 60)).padStart(2, '0');

    if (this._ui.goReason) this._ui.goReason.textContent = reason;
    if (this._ui.goSector) this._ui.goSector.textContent = String(level.id).padStart(2, '0');
    if (this._ui.goScore) this._ui.goScore.textContent = String(this.score).padStart(4, '0');
    if (this._ui.goTime) this._ui.goTime.textContent = `${mins}:${secs}`;

    this._flashTransition();
    this._ui.gameOverModal.hidden = false;
    requestAnimationFrame(() => this._ui.gameOverModal.classList.remove('is-hidden'));
  }

  closeGameOver() {
    if (!this._ui.gameOverModal) return;
    this.isGameOverOpen = false;
    this._ui.gameOverModal.classList.add('is-hidden');
    setTimeout(() => {
      if (!this.isGameOverOpen) this._ui.gameOverModal.hidden = true;
    }, 280);
  }

  retryCurrentLevel() {
    this.closeGameOver();
    this.launchGameplay();
  }

  restartFullGame() {
    this.closeGameCompleted();
    this.closeGameOver();
    this.completedLevels.clear();
    this.inventory.collected.clear();
    this.inventory._saveSession();
    this._buildLevelGrid();
    this.totalScore = 0;
    this.totalTimeSeconds = 0;
    this.levels.selectLevel(0);
    this.launchGameplay();
  }

  _updateLevel1Tutorial() {
    const isLevel1 = this.levels.getCurrentLevel().id === 1 && this.activeScreen === 'gameplay';
    if (!this._ui.tutorialGuide) return;
    this._ui.tutorialGuide.classList.toggle('is-hidden', !isLevel1);
    if (!isLevel1) return;

    const st = this.interaction.state;
    let step = 1;
    let text = 'Use WASD or Arrow Keys to move and explore the Emergency Ward.';

    if (!this.hasMovedInLevel1) {
      step = 2;
      text = 'Move with WASD or Arrow Keys (hold SHIFT to sprint) to explore the Emergency Ward.';
    } else if (!this.inventory.hasItem('hospital_key')) {
      step = 3;
      text = 'Approach the glowing Hospital Key in the Emergency Ward and press E to collect it.';
    } else if (!this.inventory.hasItem('generator_fuse')) {
      step = 4;
      text = 'Explore the Security Room down the hall and press E at the Locker to find the Electrical Fuse.';
    } else if (!st.unlockedDoors.has('door-generator')) {
      step = 5;
      text = 'Approach the Maintenance Room door (Generator Room) and press E to unlock it with the Hospital Key.';
    } else if (!st.fuseInstalled) {
      step = 6;
      text = 'Press E at the Electrical Control Panel inside Maintenance to solve the Fuse Puzzle.';
    } else if (!st.powerRestored) {
      step = 7;
      text = 'Press E at the Power Activation Switch in the Main Corridor to restore the first power connection.';
    } else {
      step = 8;
      text = 'Power restored! Approach the Operating Room door (Next Section) and press E to unlock it.';
    }

    if (this._ui.tutorialStepTag) this._ui.tutorialStepTag.textContent = `TUTORIAL ${step}/8`;
    if (this._ui.tutorialStepText) this._ui.tutorialStepText.textContent = text;
  }

  launchGameplay() {
    this._clearIntroTimers();
    this._flashTransition();
    this.sound.startAmbience();
    this.sound.playConfirmCue();
    this.atmosphere.triggerShake(3.5, 0.22);
    const level = this.levels.getCurrentLevel();
    this.player.setPosition(level.spawn.x, level.spawn.y);
    this.hasMovedInLevel1 = false;
    this.closeLevelComplete();
    this.closeGameCompleted();
    this.closeGameOver();
    this.puzzles.close();
    this.closeDocumentModal();
    this.toggleInventoryPanel(false);
    clearTimeout(this.toastTimer);
    clearTimeout(this.objectiveTimer);
    this.gameState = 'PLAYING';
    this.playerHealth = 100;
    this.runTimeSeconds = 0;
    this.score = this.inventory.getCount() * 100;
    this.lastObjectiveText = '';
    this.togglePause(false);
    this.interaction.loadLevel(level);
    this.enemy.loadLevel(level);
    this.hazards.loadLevel(level);
    this.horrorEvents.reset();
    this._syncLevelUI();
    this._syncInventoryHUD();
    this._updateLevel1Tutorial();
    this.showScreen('gameplay');
    this._notifyObjectiveChange(this.interaction.getNextObjective(level.name));
  }

  showToast(message, tone = 'info') {
    const toast = this._ui.interactionToast;
    if (!toast) return;
    clearTimeout(this.toastTimer);
    toast.textContent = message;
    toast.classList.remove('is-hidden', 'is-warning', 'is-success');
    if (tone === 'warning') {
      toast.classList.add('is-warning');
      this.atmosphere.triggerShake(2.5, 0.16);
    }
    if (tone === 'success') toast.classList.add('is-success');

    this.toastTimer = setTimeout(() => {
      toast.classList.add('is-hidden');
    }, 3200);
  }

  openDocumentModal(title, body) {
    if (!this._ui.documentModal) return;
    this.isDocumentOpen = true;
    if (this._ui.docModalTitle) this._ui.docModalTitle.textContent = title;
    if (this._ui.docModalBody) this._ui.docModalBody.textContent = body;
    this._ui.documentModal.hidden = false;
    requestAnimationFrame(() => this._ui.documentModal.classList.remove('is-hidden'));
  }

  closeDocumentModal() {
    if (!this._ui.documentModal) return;
    this.isDocumentOpen = false;
    this._ui.documentModal.classList.add('is-hidden');
    setTimeout(() => {
      if (!this.isDocumentOpen) {
        this._ui.documentModal.hidden = true;
      }
    }, 240);
  }

  toggleInventoryPanel(forceState) {
    if (!this._ui.inventoryPanel) return;
    this.isInventoryOpen = typeof forceState === 'boolean' ? forceState : !this.isInventoryOpen;

    if (this.isInventoryOpen) {
      this.inventory.renderPanel(this._ui.inventoryGrid, {
        icon: this._ui.inspectorIcon,
        name: this._ui.inspectorName,
        status: this._ui.inspectorStatus,
        desc: this._ui.inspectorDesc,
      });
      this._ui.inventoryPanel.hidden = false;
      requestAnimationFrame(() => this._ui.inventoryPanel.classList.remove('is-hidden'));
    } else {
      this._ui.inventoryPanel.classList.add('is-hidden');
      setTimeout(() => {
        if (!this.isInventoryOpen) {
          this._ui.inventoryPanel.hidden = true;
        }
      }, 240);
    }
  }

  _pulseInventoryPill() {
    const pill = this._ui.invCount;
    if (!pill) return;
    pill.classList.remove('is-pulse');
    void pill.offsetWidth;
    pill.classList.add('is-pulse');
  }

  _syncInventoryHUD() {
    const st = this.interaction.state;
    const pct = this.interaction.getPowerPercentage();
    this.container?.classList.toggle('power-online', st.powerRestored);

    if (this._ui.hudHealthText) {
      this._ui.hudHealthText.textContent = `${this.playerHealth}%`;
    }
    if (this._ui.healthBarFill) {
      this._ui.healthBarFill.style.width = `${this.playerHealth}%`;
    }
    if (this._ui.hudHealthWrap) {
      this._ui.hudHealthWrap.classList.toggle('is-low', this.playerHealth <= 50);
    }
    if (this._ui.hudScore) {
      this._ui.hudScore.textContent = `★ ${String(this.score).padStart(4, '0')}`;
    }

    if (this._ui.invPower) {
      this._ui.invPower.textContent = st.powerRestored ? 'POWER: 100% ON' : `POWER: ${pct}%`;
    }
    if (this._ui.powerProgressFill) {
      this._ui.powerProgressFill.style.width = `${pct}%`;
    }
    if (this._ui.invPowerWrap) {
      this._ui.invPowerWrap.classList.toggle('is-off', !st.powerRestored && pct === 0);
      this._ui.invPowerWrap.classList.toggle('is-ready', st.powerRestored);
    }
    if (this._ui.invCount) {
      const count = this.inventory.getCount();
      this._ui.invCount.textContent = `ITEMS: ${count} / ${this.inventory.getTotal()}`;
      this._ui.invCount.classList.toggle('is-ready', count > 0);
    }
    if (this._ui.invStealth) {
      if (this.player.isHidden) {
        this._ui.invStealth.textContent = 'STATUS: HIDDEN';
        this._ui.invStealth.classList.add('is-ready');
        this._ui.invStealth.classList.remove('is-off');
      } else if (this.enemy.state === 'CHASE') {
        this._ui.invStealth.textContent = 'ALERT: CHASE!';
        this._ui.invStealth.classList.add('is-off');
        this._ui.invStealth.classList.remove('is-ready');
      } else if (this.enemy.state === 'SEARCH') {
        this._ui.invStealth.textContent = 'ALERT: SEARCHING';
        this._ui.invStealth.classList.remove('is-ready', 'is-off');
      } else {
        this._ui.invStealth.textContent = 'STATUS: EXPOSED';
        this._ui.invStealth.classList.remove('is-ready', 'is-off');
      }
    }
    this.container?.classList.toggle('enemy-alert', this.enemy.state === 'CHASE');
    if (this._ui.invPuzzle) {
      this._ui.invPuzzle.textContent = st.puzzleSolved ? 'RELAY: AUTHORIZED' : 'RELAY: LOCKED';
      this._ui.invPuzzle.classList.toggle('is-ready', st.puzzleSolved);
    }
  }

  showScreen(screenName) {
    if (screenName !== 'intro') {
      this._clearIntroTimers();
    }
    if (screenName !== 'gameplay') {
      this.closeDocumentModal();
      this.toggleInventoryPanel(false);
      this.puzzles.close();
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
    this._ui.hudVitalsCluster?.classList.toggle('is-hidden', !inGameplay);
    this._ui.gameplayObjective?.classList.toggle('is-hidden', !inGameplay);
    this._ui.hudInventory?.classList.toggle('is-hidden', !inGameplay);
    this._ui.hudRunStats?.classList.toggle('is-hidden', !inGameplay);
    this._ui.btnPauseGame?.classList.toggle('is-hidden', !inGameplay);
    if (!inGameplay) {
      this.gameState = screenName === 'intro' ? 'INTRO' : 'MENU';
      this.togglePause(false);
      this.closeLevelComplete();
      this.closeGameCompleted();
      this.closeGameOver();
      this._ui.tutorialGuide?.classList.add('is-hidden');
    } else {
      this.gameState = 'PLAYING';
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
    const isGameplay = this.activeScreen === 'gameplay';

    if (isGameplay) {
      const colliders = this.hospital.getColliders(currentLevel, this.interaction.state.unlockedDoors);
      const modalOpen =
        this.isDocumentOpen ||
        this.isInventoryOpen ||
        this.puzzles.isOpen ||
        this.isPaused ||
        this.isLevelCompleteOpen ||
        this.isGameCompletedOpen ||
        this.isGameOverOpen;
      if (!modalOpen) {
        this.runTimeSeconds += dt;
        if (this._ui.hudTimer) {
          const mins = String(Math.floor(this.runTimeSeconds / 60)).padStart(2, '0');
          const secs = String(Math.floor(this.runTimeSeconds % 60)).padStart(2, '0');
          this._ui.hudTimer.textContent = `⏱ ${mins}:${secs}`;
        }

        this.player.update(dt, this.input, colliders, {
          width: GAME_CONFIG.logicalWidth,
          height: GAME_CONFIG.logicalHeight,
        });
        if (this.player.state === 'walk') {
          this.player.stepTimer -= dt;
          if (this.player.stepTimer <= 0) {
            this.sound.playFootstepCue();
            this.player.stepTimer = this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight') ? 0.24 : 0.34;
          }
        } else {
          this.player.stepTimer = 0.05;
        }
        if (!this.hasMovedInLevel1 && Math.hypot(this.player.x - currentLevel.spawn.x, this.player.y - currentLevel.spawn.y) > 40) {
          this.hasMovedInLevel1 = true;
        }
        this._updateLevel1Tutorial();
        this.enemy.update(dt, this.player, colliders, {
          onAlertChange: () => this._syncInventoryHUD(),
          onCaught: () => {
            this._flashTransition();
            this.sound.playWarningCue();
            this.atmosphere.triggerShake(5, 0.35);
            this.playerHealth = Math.max(0, this.playerHealth - 25);
            if (this.playerHealth <= 0) {
              this._syncInventoryHUD();
              this.triggerGameOver('Caught by the Hospital Warden — Vitals depleted.');
              return;
            }
            this.showToast('CONTAINMENT BREACH (-25% Vitals) — Returned to entry.', 'warning');
            this.player.setPosition(currentLevel.spawn.x, currentLevel.spawn.y);
            this._syncInventoryHUD();
          },
        });
        this.hazards.update(dt, this.player, this.interaction.state.powerRestored, (hazardLabel) => {
          this.playerHealth = Math.max(0, this.playerHealth - 20);
          if (this.playerHealth <= 0) {
            this._syncInventoryHUD();
            this.triggerGameOver(`Fatal electrical shock from ${hazardLabel}.`);
            return;
          }
          this.showToast(`ELECTRICAL SHOCK: ${hazardLabel} (-20% Vitals)`, 'warning');
          this._syncInventoryHUD();
        });
        this.horrorEvents.update(dt, (msg) => this.showToast(msg));
      }
      this.interaction.update(this.player);

      const nextObj = this.interaction.getNextObjective(currentLevel.name);
      this._notifyObjectiveChange(nextObj);

      if (this._ui.gameplayObjectiveText) {
        this._ui.gameplayObjectiveText.textContent = this.interaction.nearest
          ? `${this.interaction.nearest.label} — ${this.interaction.nearest.prompt}`
          : this.player.isBlockedByLocked
            ? 'DOOR LOCKED — Find the Access Card or restore power'
            : nextObj;
      }
    }

    this.atmosphere.update(dt, currentLevel, isGameplay, this.interaction.state.lightsOn);
    this.atmosphere.render(
      this.ctx,
      currentLevel,
      this.input.pointer,
      this.player,
      isGameplay,
      this.hospital,
      this.interaction,
      this.enemy,
      this.hazards
    );
    this.confetti.updateAndRender(dt);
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
