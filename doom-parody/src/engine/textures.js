// Procedurally generated textures — all 64x64 pixels, DOOM-palette inspired

const TEX_SIZE = 64;

function makeTexture(drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_SIZE;
  canvas.height = TEX_SIZE;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, TEX_SIZE);
  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

// Noise helper
function noise(x, y, seed = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.3) * 43758.5453;
  return n - Math.floor(n);
}

// --- WALL TEXTURES ---

// WALL_BRICK: classic grey stone brick like DOOM's GRAY1
export const TEX_WALL_BRICK = makeTexture((ctx, S) => {
  ctx.fillStyle = '#666';
  ctx.fillRect(0, 0, S, S);
  const colors = ['#888', '#555', '#777', '#444', '#666'];
  // Draw horizontal mortar lines every 16px
  for (let row = 0; row < 4; row++) {
    const y0 = row * 16;
    const offset = (row % 2) * 32;
    // Bricks in this row
    for (let col = -1; col < 3; col++) {
      const x0 = col * 32 + offset;
      const shade = colors[Math.floor(noise(col, row) * colors.length)];
      ctx.fillStyle = shade;
      ctx.fillRect(x0 + 1, y0 + 1, 30, 14);
      // Subtle internal variation
      for (let px = 0; px < 30; px += 4) {
        for (let py = 0; py < 14; py += 4) {
          const v = noise(x0 + px, y0 + py, 1);
          if (v > 0.6) {
            ctx.fillStyle = `rgba(0,0,0,${(v - 0.6) * 0.5})`;
            ctx.fillRect(x0 + 1 + px, y0 + 1 + py, 2, 2);
          }
        }
      }
    }
    // Mortar
    ctx.fillStyle = '#333';
    ctx.fillRect(0, y0, S, 1);
    for (let col = -1; col < 3; col++) {
      const x0 = col * 32 + offset;
      ctx.fillRect(x0, y0, 1, 16);
    }
  }
});

// WALL_REDSTONE: reddish for inner corridors
export const TEX_WALL_REDSTONE = makeTexture((ctx, S) => {
  ctx.fillStyle = '#5a1a1a';
  ctx.fillRect(0, 0, S, S);
  for (let row = 0; row < 4; row++) {
    const y0 = row * 16;
    const offset = (row % 2) * 32;
    for (let col = -1; col < 3; col++) {
      const x0 = col * 32 + offset;
      const r = 100 + Math.floor(noise(col, row, 3) * 60);
      ctx.fillStyle = `rgb(${r},${Math.floor(r * 0.25)},${Math.floor(r * 0.25)})`;
      ctx.fillRect(x0 + 1, y0 + 1, 30, 14);
      for (let px = 0; px < 30; px += 6) {
        for (let py = 0; py < 14; py += 6) {
          const v = noise(x0 + px, y0 + py, 7);
          if (v > 0.55) {
            ctx.fillStyle = `rgba(0,0,0,${(v - 0.55) * 0.7})`;
            ctx.fillRect(x0 + 1 + px, y0 + 1 + py, 3, 3);
          }
        }
      }
    }
    ctx.fillStyle = '#2a0a0a';
    ctx.fillRect(0, y0, S, 1);
    for (let col = -1; col < 3; col++) {
      ctx.fillRect(col * 32 + (row % 2) * 32, y0, 1, 16);
    }
  }
});

// WALL_METAL: corrugated metal panels
export const TEX_WALL_METAL = makeTexture((ctx, S) => {
  for (let y = 0; y < S; y++) {
    const band = Math.floor(y / 8);
    const v = 120 + Math.floor(noise(0, band, 5) * 40);
    ctx.fillStyle = `rgb(${v},${v},${v + 10})`;
    ctx.fillRect(0, y, S, 1);
  }
  // Vertical rivets
  for (let x = 8; x < S; x += 16) {
    ctx.fillStyle = '#888';
    ctx.fillRect(x - 1, 0, 2, S);
    for (let y = 8; y < S; y += 16) {
      ctx.fillStyle = '#aaa';
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = '#555';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  // Horizontal seams
  for (let y = 16; y < S; y += 16) {
    ctx.fillStyle = '#444';
    ctx.fillRect(0, y, S, 1);
  }
});

// WALL_EXIT: green lit exit door texture
export const TEX_WALL_EXIT = makeTexture((ctx, S) => {
  ctx.fillStyle = '#1a3a1a';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#2a5a2a';
  ctx.fillRect(4, 4, S - 8, S - 8);
  // "EXIT" text pixel-art style
  ctx.fillStyle = '#00ff44';
  const letters = [
    // E
    [[0,0],[0,1],[0,2],[0,3],[0,4],[1,0],[2,0],[1,2],[2,4],[1,4]],
    // X
    [[4,0],[8,0],[5,1],[7,1],[6,2],[5,3],[7,3],[4,4],[8,4]],
    // I
    [[10,0],[11,0],[12,0],[11,1],[11,2],[11,3],[10,4],[11,4],[12,4]],
    // T
    [[14,0],[15,0],[16,0],[15,1],[15,2],[15,3],[15,4]],
  ];
  const scale = 3;
  const startX = 6, startY = 22;
  letters.forEach(letter => {
    letter.forEach(([lx, ly]) => {
      ctx.fillRect(startX + lx * scale, startY + ly * scale, scale - 1, scale - 1);
    });
  });
  // Border glow
  ctx.strokeStyle = '#00ff44';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, S - 8, S - 8);
});

// --- FLOOR / CEILING TEXTURES ---

// FLOOR_DARK: dark grey floor with subtle variation
export const TEX_FLOOR_DARK = makeTexture((ctx, S) => {
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const v = 40 + Math.floor(noise(x, y, 12) * 25);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Tile lines every 16
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  for (let i = 0; i < S; i += 16) {
    ctx.fillRect(i, 0, 1, S);
    ctx.fillRect(0, i, S, 1);
  }
});

// FLOOR_BLOOD: brownish red floor with blood splatters
export const TEX_FLOOR_BLOOD = makeTexture((ctx, S) => {
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const v = 30 + Math.floor(noise(x, y, 9) * 20);
      ctx.fillStyle = `rgb(${v + 10},${v - 10},${v - 15})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Random blood spots
  const spots = [[12, 20], [40, 10], [55, 45], [25, 50], [8, 8], [48, 30]];
  spots.forEach(([sx, sy]) => {
    const r = 2 + Math.floor(noise(sx, sy, 2) * 5);
    ctx.fillStyle = `rgba(120,0,0,0.7)`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  });
});

// CEIL_DARK: dark ceiling
export const TEX_CEIL_DARK = makeTexture((ctx, S) => {
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const v = 20 + Math.floor(noise(x, y, 15) * 15);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
});

// Compile all texture pixel arrays indexed by ID
export const TEXTURES = {
  1: TEX_WALL_BRICK,
  2: TEX_WALL_REDSTONE,
  3: TEX_WALL_METAL,
  4: TEX_WALL_EXIT,
  FLOOR: TEX_FLOOR_DARK,
  FLOOR_BLOOD: TEX_FLOOR_BLOOD,
  CEIL: TEX_CEIL_DARK,
};

export const TEX_SIZE_PX = TEX_SIZE;

// Helper: sample a texture at (u, v) both in [0,1]
export function sampleTexture(texData, u, v) {
  const x = Math.floor(((u % 1) + 1) % 1 * TEX_SIZE) & (TEX_SIZE - 1);
  const y = Math.floor(((v % 1) + 1) % 1 * TEX_SIZE) & (TEX_SIZE - 1);
  const idx = (y * TEX_SIZE + x) * 4;
  return [texData.data[idx], texData.data[idx + 1], texData.data[idx + 2]];
}
