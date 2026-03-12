// Weapon rendering — draws gun sprite on screen, manages fire/idle animation
// All weapon art is drawn procedurally on a canvas

import { INTERNAL_W, INTERNAL_H } from './raycaster.js';

const GUN_SCALE = 3; // scale factor for weapon sprites

// ---- Weapon sprite definitions (pixel art, drawn with canvas 2D) ----

function drawPistol(ctx, frame, bob) {
  // frame 0=idle, 1=raise, 2=fire, 3=lower
  ctx.clearRect(0, 0, 64, 64);

  const yOff = Math.round(bob * 8) + (frame === 2 ? -4 : 0);

  // Handle
  ctx.fillStyle = '#4a2a0a';
  ctx.fillRect(24, 36 + yOff, 12, 18);
  ctx.fillStyle = '#3a1a00';
  ctx.fillRect(25, 37 + yOff, 10, 16);

  // Guard
  ctx.fillStyle = '#555';
  ctx.fillRect(20, 34 + yOff, 20, 4);

  // Slide
  ctx.fillStyle = frame === 2 ? '#888' : '#666';
  ctx.fillRect(22, 22 + yOff, 16, 14);
  ctx.fillStyle = '#444';
  ctx.fillRect(22, 22 + yOff, 2, 14);

  // Barrel
  ctx.fillStyle = '#555';
  ctx.fillRect(34, 24 + yOff, 20, 6);
  ctx.fillStyle = '#333';
  ctx.fillRect(34, 25 + yOff, 20, 4);
  ctx.fillStyle = '#111';
  ctx.fillRect(52, 26 + yOff, 3, 2);

  // Muzzle flash
  if (frame === 2) {
    ctx.fillStyle = '#ffdd00';
    ctx.fillRect(53, 22 + yOff, 8, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(55, 24 + yOff, 4, 6);
    ctx.fillStyle = '#ff6600';
    ctx.fillRect(54, 23 + yOff, 6, 8);
  }
}

function drawShotgun(ctx, frame, bob) {
  ctx.clearRect(0, 0, 80, 64);
  const yOff = Math.round(bob * 8) + (frame === 2 ? 6 : 0); // recoil goes down

  // Stock
  ctx.fillStyle = '#5a2a0a';
  ctx.fillRect(8, 30 + yOff, 24, 20);
  ctx.fillStyle = '#3a1500';
  ctx.fillRect(10, 32 + yOff, 20, 16);

  // Pump
  ctx.fillStyle = '#4a2000';
  ctx.fillRect(30, 32 + yOff + (frame === 2 ? -4 : 0), 14, 10);

  // Receiver
  ctx.fillStyle = '#555';
  ctx.fillRect(30, 26 + yOff, 20, 14);

  // Barrel (double)
  ctx.fillStyle = '#444';
  ctx.fillRect(48, 24 + yOff, 28, 5);
  ctx.fillRect(48, 31 + yOff, 28, 5);
  ctx.fillStyle = '#222';
  ctx.fillRect(48, 25 + yOff, 28, 3);
  ctx.fillRect(48, 32 + yOff, 28, 3);

  // Muzzle flash
  if (frame === 2) {
    ctx.fillStyle = '#ff8800';
    ctx.fillRect(74, 20 + yOff, 14, 18);
    ctx.fillStyle = '#ffff00';
    ctx.fillRect(76, 22 + yOff, 10, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(78, 24 + yOff, 6, 10);
  }
}

function drawChaingun(ctx, frame, bob) {
  ctx.clearRect(0, 0, 80, 64);
  const yOff = Math.round(bob * 8);
  const spin = frame === 2 ? 6 : 0; // barrel spin offset

  // Body
  ctx.fillStyle = '#444';
  ctx.fillRect(10, 28 + yOff, 28, 18);
  ctx.fillStyle = '#333';
  ctx.fillRect(12, 30 + yOff, 24, 14);

  // Three rotating barrels
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + spin * 0.5;
    const ox = Math.round(Math.cos(ang) * 4);
    const oy = Math.round(Math.sin(ang) * 4);
    ctx.fillStyle = '#666';
    ctx.fillRect(36 + ox, 31 + yOff + oy, 34, 4);
    ctx.fillStyle = '#888';
    ctx.fillRect(37 + ox, 32 + yOff + oy, 32, 2);
  }

  // Belt feed
  ctx.fillStyle = '#886600';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(12 + i * 4, 46 + yOff, 3, 6);
  }

  // Muzzle flash
  if (frame === 2) {
    ctx.fillStyle = '#ff4400';
    ctx.fillRect(68, 28 + yOff, 10, 10);
    ctx.fillStyle = '#ffaa00';
    ctx.fillRect(70, 30 + yOff, 6, 6);
    ctx.fillStyle = '#fff';
    ctx.fillRect(71, 31 + yOff, 4, 4);
  }
}

// Build weapon canvas for each type
const WEAPON_ART = {};

function buildWeaponCanvas(type, w, h, drawFn) {
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    WEAPON_ART[type] = WEAPON_ART[type] || [];
    WEAPON_ART[type].push({ canvas: c, draw: drawFn, frame: f, w, h });
  }
}

// -----------------------------------------------------------------------
export class WeaponRenderer {
  constructor() {
    this._offscreen = {};
    this._buildAll();
  }

  _buildAll() {
    this._offscreen = {
      pistol:   { w: 64,  h: 64,  drawFn: drawPistol   },
      shotgun:  { w: 80,  h: 64,  drawFn: drawShotgun  },
      chaingun: { w: 80,  h: 64,  drawFn: drawChaingun },
    };
    for (const [name, def] of Object.entries(this._offscreen)) {
      const canvas = document.createElement('canvas');
      canvas.width  = def.w * GUN_SCALE;
      canvas.height = def.h * GUN_SCALE;
      def.canvas    = canvas;
      def.ctx       = canvas.getContext('2d');
      def.innerCanvas = document.createElement('canvas');
      def.innerCanvas.width  = def.w;
      def.innerCanvas.height = def.h;
      def.innerCtx   = def.innerCanvas.getContext('2d');
    }
  }

  // Draw the weapon onto the main display context
  // frame: 0=idle, 1=raise, 2=fire, 3=lower
  render(displayCtx, displayW, displayH, weaponName, frame, bobOffset) {
    const def = this._offscreen[weaponName];
    if (!def) return;

    // Draw at inner resolution
    def.drawFn(def.innerCtx, frame, bobOffset);

    // Scale up
    def.ctx.imageSmoothingEnabled = false;
    def.ctx.clearRect(0, 0, def.canvas.width, def.canvas.height);
    def.ctx.drawImage(def.innerCanvas, 0, 0, def.canvas.width, def.canvas.height);

    // Blit to display — bottom center
    const scaleX = displayW / INTERNAL_W;
    const scaleY = displayH / INTERNAL_H;
    const scaledW = def.canvas.width  * scaleX;
    const scaledH = def.canvas.height * scaleY;

    const x = (displayW - scaledW) / 2 + displayW * 0.1; // slightly right of center
    const y = displayH - scaledH * 1.1;

    displayCtx.imageSmoothingEnabled = false;
    displayCtx.drawImage(def.canvas, x, y, scaledW, scaledH);
  }
}

// -----------------------------------------------------------------------
// Weapon state machine
// -----------------------------------------------------------------------
export class WeaponState {
  constructor() {
    this.frame        = 0; // 0=idle, 1=raise, 2=fire, 3=lower
    this.frameTimer   = 0;
    this.isFiring     = false;
    this.fireQueued   = false;
  }

  requestFire() {
    if (this.frame === 0) {
      this.frame      = 2;
      this.frameTimer = 0;
      this.isFiring   = true;
    }
  }

  update(dt) {
    if (this.frame === 2) {
      this.frameTimer += dt;
      if (this.frameTimer > 0.08) {
        this.frame      = 0;
        this.frameTimer = 0;
        this.isFiring   = false;
      }
    }
  }
}
