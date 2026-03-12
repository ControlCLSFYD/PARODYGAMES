// HUD — classic DOOM-style status bar rendered on a 2D canvas
// Drawn at the bottom of the screen in native pixels (not internal res)

const BAR_HEIGHT_RATIO = 0.16; // fraction of total canvas height

// Pixel font — 5x7 digits 0-9 and letters %
const DIGIT_MAP = {
  '0': [0b11111,0b10001,0b10001,0b10001,0b10001,0b10001,0b11111],
  '1': [0b00100,0b01100,0b00100,0b00100,0b00100,0b00100,0b11111],
  '2': [0b11111,0b00001,0b00001,0b11111,0b10000,0b10000,0b11111],
  '3': [0b11111,0b00001,0b00001,0b11111,0b00001,0b00001,0b11111],
  '4': [0b10001,0b10001,0b10001,0b11111,0b00001,0b00001,0b00001],
  '5': [0b11111,0b10000,0b10000,0b11111,0b00001,0b00001,0b11111],
  '6': [0b11111,0b10000,0b10000,0b11111,0b10001,0b10001,0b11111],
  '7': [0b11111,0b00001,0b00010,0b00100,0b01000,0b01000,0b01000],
  '8': [0b11111,0b10001,0b10001,0b11111,0b10001,0b10001,0b11111],
  '9': [0b11111,0b10001,0b10001,0b11111,0b00001,0b00001,0b11111],
  '%': [0b11000,0b11001,0b00010,0b00100,0b01001,0b10011,0b00011],
  '-': [0b00000,0b00000,0b00000,0b11111,0b00000,0b00000,0b00000],
};

function drawDigit(ctx, char, x, y, size, color) {
  const rows = DIGIT_MAP[char];
  if (!rows) return;
  ctx.fillStyle = color;
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      if (rows[row] & (1 << (4 - col))) {
        ctx.fillRect(x + col * size, y + row * size, size, size);
      }
    }
  }
}

function drawNumber(ctx, num, x, y, size, color) {
  const str = String(Math.max(0, Math.min(999, Math.floor(num))));
  for (let i = 0; i < str.length; i++) {
    drawDigit(ctx, str[i], x + i * (5 * size + size), y, size, color);
  }
}

// Face states
const FACE_STATES = {
  normal:  '#skin',
  pain:    '#pain',
  happy:   '#happy',
};

// Draw the DOOM marine face procedurally (simplified)
function drawFace(ctx, x, y, size, health, painFlash) {
  const w = size, h = size;

  // Helmet/head
  ctx.fillStyle = '#8a6040';
  ctx.fillRect(x, y, w, h);

  // Face skin
  ctx.fillStyle = painFlash > 0.3 ? '#cc3322' : '#c09060';
  ctx.fillRect(x + Math.floor(w * 0.15), y + Math.floor(h * 0.1),
               Math.floor(w * 0.7), Math.floor(h * 0.75));

  // Helmet top
  ctx.fillStyle = '#4a3a2a';
  ctx.fillRect(x, y, w, Math.floor(h * 0.15));

  // Eyes
  const eyeY = y + Math.floor(h * 0.3);
  if (health <= 0) {
    // X eyes when dead
    ctx.fillStyle = '#880000';
    ctx.fillRect(x + Math.floor(w * 0.2), eyeY, Math.floor(w * 0.15), Math.floor(h * 0.1));
    ctx.fillRect(x + Math.floor(w * 0.6), eyeY, Math.floor(w * 0.15), Math.floor(h * 0.1));
  } else if (health < 20) {
    // Half closed eyes
    ctx.fillStyle = '#222';
    ctx.fillRect(x + Math.floor(w * 0.2), eyeY, Math.floor(w * 0.15), Math.floor(h * 0.06));
    ctx.fillRect(x + Math.floor(w * 0.6), eyeY, Math.floor(w * 0.15), Math.floor(h * 0.06));
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(x + Math.floor(w * 0.22), eyeY + 2, Math.floor(w * 0.1), Math.floor(h * 0.08));
    ctx.fillRect(x + Math.floor(w * 0.62), eyeY + 2, Math.floor(w * 0.1), Math.floor(h * 0.08));
  } else {
    // Normal eyes
    ctx.fillStyle = '#223366';
    ctx.fillRect(x + Math.floor(w * 0.2), eyeY, Math.floor(w * 0.15), Math.floor(h * 0.12));
    ctx.fillRect(x + Math.floor(w * 0.6), eyeY, Math.floor(w * 0.15), Math.floor(h * 0.12));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + Math.floor(w * 0.21), eyeY + 1, Math.floor(w * 0.06), Math.floor(h * 0.05));
    ctx.fillRect(x + Math.floor(w * 0.61), eyeY + 1, Math.floor(w * 0.06), Math.floor(h * 0.05));
  }

  // Mouth
  const mouthY = y + Math.floor(h * 0.6);
  if (health <= 0) {
    ctx.fillStyle = '#660000';
    ctx.fillRect(x + Math.floor(w * 0.25), mouthY, Math.floor(w * 0.5), Math.floor(h * 0.08));
  } else if (painFlash > 0.3) {
    ctx.fillStyle = '#aa0000';
    ctx.fillRect(x + Math.floor(w * 0.3), mouthY, Math.floor(w * 0.4), Math.floor(h * 0.1));
  } else {
    ctx.fillStyle = '#884422';
    ctx.fillRect(x + Math.floor(w * 0.3), mouthY, Math.floor(w * 0.4), Math.floor(h * 0.06));
  }

  // Blood drip when low health
  if (health < 40 && health > 0) {
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(x + Math.floor(w * 0.35), y + Math.floor(h * 0.2), 3, Math.floor(h * 0.3));
  }
}

// Weapon silhouettes in the arms area
function drawArms(ctx, x, y, w, h, weapon) {
  ctx.fillStyle = '#444';
  // Simple weapon silhouettes
  switch (weapon) {
    case 'pistol':
      ctx.fillRect(x + w / 2, y + h * 0.4, w * 0.3, h * 0.15);  // barrel
      ctx.fillRect(x + w / 2, y + h * 0.5, w * 0.12, h * 0.25); // handle
      break;
    case 'shotgun':
      ctx.fillRect(x + w * 0.2, y + h * 0.35, w * 0.6, h * 0.12);
      ctx.fillRect(x + w * 0.2, y + h * 0.48, w * 0.6, h * 0.12);
      ctx.fillRect(x + w * 0.1, y + h * 0.4, w * 0.2, h * 0.25);
      break;
    case 'chaingun':
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x + w * 0.3, y + h * (0.25 + i * 0.12), w * 0.5, h * 0.08);
      }
      ctx.fillRect(x + w * 0.2, y + h * 0.5, w * 0.15, h * 0.3);
      break;
  }
}

export class HUD {
  constructor() {
    this._canvas = document.createElement('canvas');
    this._ctx    = this._canvas.getContext('2d');
  }

  render(displayCtx, displayW, displayH, player) {
    const barH = Math.floor(displayH * BAR_HEIGHT_RATIO);
    const barY = displayH - barH;

    this._canvas.width  = displayW;
    this._canvas.height = barH;
    const ctx  = this._ctx;

    // Background — dark grey with a slight texture
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, displayW, barH);
    ctx.fillStyle = '#222';
    for (let y = 0; y < barH; y += 4) {
      ctx.fillRect(0, y, displayW, 1);
    }

    // Top separator
    ctx.fillStyle = '#555';
    ctx.fillRect(0, 0, displayW, 2);
    ctx.fillStyle = '#888';
    ctx.fillRect(0, 2, displayW, 1);

    const pad    = Math.floor(barH * 0.1);
    const numSz  = Math.max(1, Math.floor(barH / 16)); // pixel size for digit segments

    // --- HEALTH section (left) ---
    const hlthX = Math.floor(displayW * 0.02);
    ctx.fillStyle = '#cc4444';
    ctx.font = `bold ${Math.floor(barH * 0.18)}px monospace`;
    ctx.fillText('HEALTH', hlthX, pad + Math.floor(barH * 0.18));

    drawNumber(ctx,
      player.health,
      hlthX,
      pad + Math.floor(barH * 0.22),
      numSz + 1,
      player.health > 50 ? '#44ff44'
        : player.health > 25 ? '#ffaa00'
        : '#ff2222'
    );

    // Health bar
    const hbW = Math.floor(displayW * 0.15);
    const hbH = Math.floor(barH * 0.12);
    const hbY = barH - pad - hbH;
    ctx.fillStyle = '#333';
    ctx.fillRect(hlthX, hbY, hbW, hbH);
    const hPct = player.health / player.maxHealth;
    ctx.fillStyle = hPct > 0.5 ? '#22cc22' : hPct > 0.25 ? '#ccaa00' : '#cc2222';
    ctx.fillRect(hlthX, hbY, Math.floor(hbW * hPct), hbH);
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 1;
    ctx.strokeRect(hlthX, hbY, hbW, hbH);

    // --- FACE (center-left) ---
    const faceSize = Math.floor(barH * 0.82);
    const faceX    = Math.floor(displayW / 2 - faceSize / 2);
    const faceY    = Math.floor(barH / 2 - faceSize / 2);
    // Face border
    ctx.fillStyle = '#555';
    ctx.fillRect(faceX - 2, faceY - 2, faceSize + 4, faceSize + 4);
    ctx.fillStyle = '#333';
    ctx.fillRect(faceX - 1, faceY - 1, faceSize + 2, faceSize + 2);
    drawFace(ctx, faceX, faceY, faceSize, player.health, player.painFlash);

    // --- AMMO section (right side) ---
    const ammoX = Math.floor(displayW * 0.7);
    ctx.fillStyle = '#ccaa44';
    ctx.font = `bold ${Math.floor(barH * 0.18)}px monospace`;
    ctx.fillText('AMMO', ammoX, pad + Math.floor(barH * 0.18));

    drawNumber(ctx,
      player.currentAmmo,
      ammoX,
      pad + Math.floor(barH * 0.22),
      numSz + 1,
      '#ffdd44'
    );

    // Weapon name
    const wnameX = Math.floor(displayW * 0.55);
    ctx.fillStyle = '#888';
    ctx.font = `${Math.floor(barH * 0.16)}px monospace`;
    ctx.fillText(player.currentWeapon.toUpperCase(), wnameX, pad + Math.floor(barH * 0.18));

    // Weapon list
    const weaponList = ['PISTOL', 'SHOTGUN', 'CHAINGUN'];
    ctx.font = `${Math.floor(barH * 0.12)}px monospace`;
    for (let i = 0; i < 3; i++) {
      const owned = player.weapons.includes(weaponList[i].toLowerCase());
      const active= player.currentWeapon === weaponList[i].toLowerCase();
      ctx.fillStyle = !owned ? '#333' : active ? '#ffff44' : '#888';
      ctx.fillText(`${i + 1} ${weaponList[i]}`, wnameX, pad + Math.floor(barH * 0.35) + i * Math.floor(barH * 0.2));
    }

    // --- Pain overlay (full screen red flash) ---
    // Drawn directly on displayCtx not the bar
    if (player.painFlash > 0) {
      displayCtx.fillStyle = `rgba(180,0,0,${player.painFlash * 0.4})`;
      displayCtx.fillRect(0, 0, displayW, displayH);
    }

    // Blit HUD bar
    displayCtx.drawImage(this._canvas, 0, barY);
  }
}
