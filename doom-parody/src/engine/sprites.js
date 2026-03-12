// Sprite renderer — billboard sprites always face player
// Draws sprites onto the raycaster's offscreen pixel buffer

import { INTERNAL_W, INTERNAL_H, zBuffer } from './raycaster.js';

const HALF_H    = INTERNAL_H / 2;
const FOV       = Math.PI / 3;
const PROJ_DIST = (INTERNAL_W / 2) / Math.tan(FOV / 2);

// -----------------------------------------------------------------------
// Procedural sprite pixel maps  (32x32 pixels)
// Each sprite is [frameCount][32*32 packed colors as Uint32 ARGB array]
// We'll draw them into ImageData directly.
// -----------------------------------------------------------------------

const S = 32; // sprite size

function mkSprite(drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, S);
  return ctx.getImageData(0, 0, S, S);
}

// ----- ZOMBIE sprite (4 walk frames + 1 pain + 1 dead) -----
function drawZombie(ctx, S, frame) {
  ctx.clearRect(0, 0, S, S);
  const dead = frame === 5;
  const pain = frame === 4;

  // Legs (walk cycle offset)
  const legSwing = [0, 3, 0, -3][frame % 4] || 0;
  ctx.fillStyle = '#2a5c2a'; // army green pants
  if (dead) {
    ctx.fillRect(4, 22, 24, 8); // lying down
  } else {
    ctx.fillRect(8 + legSwing, 20, 6, 10);   // left leg
    ctx.fillRect(18 - legSwing, 20, 6, 10);  // right leg
  }

  // Torso
  ctx.fillStyle = pain ? '#ff4444' : '#3a6c3a';
  if (dead) {
    ctx.fillRect(2, 16, 28, 8);
  } else {
    ctx.fillRect(7, 12, 18, 10);
  }

  // Head
  ctx.fillStyle = '#c8a070';
  if (dead) {
    ctx.fillRect(10, 14, 12, 9);
  } else {
    ctx.fillRect(10, 4, 12, 10);
  }

  // Eyes — glowing red
  if (!dead) {
    ctx.fillStyle = '#ff2200';
    ctx.fillRect(12, 7, 2, 2);
    ctx.fillRect(18, 7, 2, 2);
    // Mouth
    ctx.fillStyle = '#660000';
    ctx.fillRect(13, 10, 6, 1);
  }

  // Arms
  ctx.fillStyle = '#3a6c3a';
  if (!dead) {
    const armSwing = [-legSwing, legSwing][frame % 2];
    ctx.fillRect(4,  13 + armSwing,  5, 7);  // left arm
    ctx.fillRect(23, 13 - armSwing,  5, 7);  // right arm
  }

  // Blood on dead
  if (dead) {
    ctx.fillStyle = 'rgba(180,0,0,0.8)';
    ctx.fillRect(8, 18, 4, 4);
    ctx.fillRect(18, 16, 3, 3);
  }
}

// ----- IMP sprite -----
function drawImp(ctx, S, frame) {
  ctx.clearRect(0, 0, S, S);
  const dead = frame === 5;
  const pain = frame === 4;
  const legSwing = [0, 4, 0, -4][frame % 4] || 0;

  // Body — brownish demon
  ctx.fillStyle = pain ? '#ff6600' : '#7a3a1a';
  if (dead) {
    ctx.fillRect(2, 18, 28, 10);
  } else {
    ctx.fillRect(6, 10, 20, 14);
  }

  // Head with horns
  ctx.fillStyle = '#8a4a2a';
  if (!dead) {
    ctx.fillRect(9, 2, 14, 10);
    // Horns
    ctx.fillStyle = '#3a1a0a';
    ctx.fillRect(9, 0, 3, 4);
    ctx.fillRect(20, 0, 3, 4);
  }

  // Eyes
  if (!dead) {
    ctx.fillStyle = '#ffaa00';
    ctx.fillRect(11, 5, 3, 2);
    ctx.fillRect(18, 5, 3, 2);
  }

  // Legs
  ctx.fillStyle = '#5a2a0a';
  if (!dead) {
    ctx.fillRect(9 + legSwing, 22, 5, 8);
    ctx.fillRect(18 - legSwing, 22, 5, 8);
  }

  // Arms — raised claw pose
  ctx.fillStyle = '#7a3a1a';
  if (!dead) {
    const at = frame === 2 ? -4 : 0; // attack frame
    ctx.fillRect(2, 9 + at, 6, 8);
    ctx.fillRect(24, 9 + at, 6, 8);
    // Claws
    ctx.fillStyle = '#cc6622';
    ctx.fillRect(2, 17 + at, 2, 3);
    ctx.fillRect(5, 18 + at, 2, 3);
    ctx.fillRect(24, 17 + at, 2, 3);
    ctx.fillRect(27, 18 + at, 2, 3);
  }
}

// ----- SHOTGUNNER sprite -----
function drawShotgunner(ctx, S, frame) {
  ctx.clearRect(0, 0, S, S);
  const dead = frame === 5;
  const pain = frame === 4;
  const legSwing = [0, 3, 0, -3][frame % 4] || 0;

  // Legs
  ctx.fillStyle = '#2a3a5a'; // blue uniform
  if (dead) {
    ctx.fillRect(2, 20, 28, 10);
  } else {
    ctx.fillRect(8 + legSwing, 19, 6, 11);
    ctx.fillRect(18 - legSwing, 19, 6, 11);
  }

  // Torso
  ctx.fillStyle = pain ? '#ff4444' : '#2a3a6a';
  if (dead) {
    ctx.fillRect(2, 12, 28, 10);
  } else {
    ctx.fillRect(7, 10, 18, 11);
  }

  // Head — helmet
  ctx.fillStyle = '#1a2a4a';
  if (!dead) ctx.fillRect(9, 2, 14, 10);
  ctx.fillStyle = '#c8a070'; // face
  if (!dead) ctx.fillRect(11, 4, 10, 7);

  // Eyes
  if (!dead) {
    ctx.fillStyle = '#ff2200';
    ctx.fillRect(12, 6, 2, 2);
    ctx.fillRect(18, 6, 2, 2);
  }

  // Shotgun in hand
  ctx.fillStyle = '#5a3a1a';
  if (!dead) {
    const gunY = frame === 2 ? 11 : 13; // recoil on fire frame
    ctx.fillRect(22, gunY, 4, 10);
    ctx.fillRect(24, gunY - 2, 2, 3);   // barrel
  }
}

// ----- PICKUP sprites -----
function drawHealthPickup(ctx, S) {
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#22aa44';
  ctx.fillRect(6, 6, S - 12, S - 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(13, 8, 6, 16);
  ctx.fillRect(8, 13, 16, 6);
  ctx.strokeStyle = '#006622';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, S - 12, S - 12);
}

function drawAmmoPickup(ctx, S) {
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#886622';
  ctx.fillRect(4, 10, 24, 14);
  ctx.fillStyle = '#ccaa44';
  ctx.fillRect(6, 6, 4, 6);
  ctx.fillRect(12, 6, 4, 6);
  ctx.fillRect(18, 6, 4, 6);
  ctx.fillStyle = '#ffee88';
  ctx.fillRect(6, 7, 2, 4);
  ctx.fillRect(12, 7, 2, 4);
  ctx.fillRect(18, 7, 2, 4);
}

function drawShotgunPickup(ctx, S) {
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#4a2a0a';
  ctx.fillRect(2, 14, 28, 6);   // stock+body
  ctx.fillRect(16, 10, 4, 10);  // pump
  ctx.fillStyle = '#888';
  ctx.fillRect(20, 13, 10, 4);  // barrel
  ctx.fillRect(24, 11, 2, 8);   // barrel tip
}

function drawChaingunPickup(ctx, S) {
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#444';
  ctx.fillRect(4, 10, 20, 12);  // body
  ctx.fillStyle = '#666';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(22 + i * 0, 9 + i * 3, 8, 3); // triple barrels
  }
  ctx.fillStyle = '#888';
  ctx.fillRect(24, 9, 2, 14);
  ctx.fillRect(27, 9, 2, 14);
}

// Pre-render all sprite frames
function buildSpriteFrames(drawFn, frameCount) {
  return Array.from({ length: frameCount }, (_, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = S;
    const ctx = canvas.getContext('2d');
    drawFn(ctx, S, i);
    return ctx.getImageData(0, 0, S, S);
  });
}

export const SPRITE_SHEETS = {
  zombie:     buildSpriteFrames(drawZombie,     6), // 0-3 walk, 4 pain, 5 dead
  imp:        buildSpriteFrames(drawImp,        6),
  shotgunner: buildSpriteFrames(drawShotgunner, 6),
  health:     [mkSprite(drawHealthPickup)],
  ammo:       [mkSprite(drawAmmoPickup)],
  shotgun:    [mkSprite(drawShotgunPickup)],
  chaingun:   [mkSprite(drawChaingunPickup)],
};

// -----------------------------------------------------------------------
// Sprite renderer
// -----------------------------------------------------------------------

export class SpriteRenderer {
  constructor(raycaster) {
    this.rc = raycaster; // reference to Raycaster for offscreen ctx + buf
  }

  renderSprites(player, entities) {
    // Sort entities back-to-front (painter's algorithm for sprites)
    const sorted = entities
      .filter(e => !e.removed)
      .map(e => {
        const dx = e.x - player.x;
        const dy = e.y - player.y;
        return { e, dist2: dx * dx + dy * dy };
      })
      .sort((a, b) => b.dist2 - a.dist2);

    for (const { e } of sorted) {
      this._drawSprite(player, e);
    }
  }

  _drawSprite(player, entity) {
    const dx = entity.x - player.x;
    const dy = entity.y - player.y;

    // Angle relative to player view
    const spriteAngle = Math.atan2(dy, dx) - player.angle;
    const spriteDist  = Math.sqrt(dx * dx + dy * dy);

    if (spriteDist < 0.2) return;

    // Check if sprite is within FOV (with some margin)
    let relAngle = spriteAngle;
    while (relAngle >  Math.PI) relAngle -= 2 * Math.PI;
    while (relAngle < -Math.PI) relAngle += 2 * Math.PI;
    if (Math.abs(relAngle) > Math.PI / 2 + 0.3) return;

    // Screen X
    const screenX = Math.floor((INTERNAL_W / 2) * (1 + Math.tan(relAngle)));

    // Sprite projected height
    const projH = Math.floor(PROJ_DIST / spriteDist);
    const projW = projH; // square sprites

    const drawTop  = Math.floor(HALF_H - projH / 2);
    const drawLeft = Math.floor(screenX - projW / 2);

    const sheet  = SPRITE_SHEETS[entity.spriteType] || SPRITE_SHEETS.zombie;
    const frame  = entity.spriteFrame || 0;
    const imgData = sheet[Math.min(frame, sheet.length - 1)];
    const sprData = imgData.data;

    const buf = this.rc.imageData.data;

    for (let px = 0; px < projW; px++) {
      const screenCol = drawLeft + px;
      if (screenCol < 0 || screenCol >= INTERNAL_W) continue;
      if (zBuffer[screenCol] < spriteDist) continue; // wall occlusion

      const texX = Math.floor((px / projW) * S);

      for (let py = 0; py < projH; py++) {
        const screenRow = drawTop + py;
        if (screenRow < 0 || screenRow >= INTERNAL_H) continue;

        const texY = Math.floor((py / projH) * S);
        const ti   = (texY * S + texX) * 4;
        const alpha = sprData[ti + 3];
        if (alpha < 128) continue; // transparent pixel

        // Distance fog
        const fog = Math.max(0, 1 - spriteDist / 12);
        const r   = sprData[ti]     * fog;
        const g   = sprData[ti + 1] * fog;
        const b   = sprData[ti + 2] * fog;

        const bi = (screenRow * INTERNAL_W + screenCol) * 4;
        buf[bi]     = r;
        buf[bi + 1] = g;
        buf[bi + 2] = b;
        buf[bi + 3] = 255;
      }
    }
  }
}
