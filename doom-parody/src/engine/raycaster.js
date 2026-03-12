// DDA Raycaster — DOOM-style pseudo-3D renderer
// Internal resolution: 320x200, scaled up to fill canvas

import { MAP, MAP_W, MAP_H, getCell } from './map.js';
import { TEXTURES, TEX_SIZE_PX, sampleTexture } from './textures.js';

export const INTERNAL_W = 320;
export const INTERNAL_H = 200;
const HALF_H    = INTERNAL_H / 2;
const FOV       = Math.PI / 3;          // 60 degrees
const HALF_FOV  = FOV / 2;
const PROJ_DIST = (INTERNAL_W / 2) / Math.tan(HALF_FOV);

// Z-buffer shared with sprite renderer
export const zBuffer = new Float32Array(INTERNAL_W);

export class Raycaster {
  constructor() {
    // Off-screen canvas at internal resolution
    this.offscreen = document.createElement('canvas');
    this.offscreen.width  = INTERNAL_W;
    this.offscreen.height = INTERNAL_H;
    this.ctx = this.offscreen.getContext('2d', { willReadFrequently: true });
    this.imageData = this.ctx.createImageData(INTERNAL_W, INTERNAL_H);
    this.buf = this.imageData.data;
  }

  render(player) {
    this._drawCeilingFloor(player);
    this._castWalls(player);
    // NOTE: do NOT call putImageData here — sprites write into imageData.data too.
    // Call flush() after all sprite rendering is done.
  }

  // Flush imageData buffer to the offscreen canvas (called after sprites are done)
  flush() {
    this.ctx.putImageData(this.imageData, 0, 0);
  }

  // Fill ceiling/floor with flat shaded colors (no per-pixel texture for perf, but can upgrade)
  _drawCeilingFloor(player) {
    const buf = this.buf;

    for (let y = 0; y < INTERNAL_H; y++) {
      const isFloor = y >= HALF_H;

      // Horizon distance for this scanline
      const rowDist = isFloor
        ? PROJ_DIST / (y - HALF_H + 0.001)
        : PROJ_DIST / (HALF_H - y + 0.001);

      // Left and right ray direction
      const rayDirX0 = Math.cos(player.angle - HALF_FOV);
      const rayDirY0 = Math.sin(player.angle - HALF_FOV);
      const rayDirX1 = Math.cos(player.angle + HALF_FOV);
      const rayDirY1 = Math.sin(player.angle + HALF_FOV);

      const floorX0 = player.x + rayDirX0 * rowDist;
      const floorY0 = player.y + rayDirY0 * rowDist;
      const floorX1 = player.x + rayDirX1 * rowDist;
      const floorY1 = player.y + rayDirY1 * rowDist;

      const stepX = (floorX1 - floorX0) / INTERNAL_W;
      const stepY = (floorY1 - floorY0) / INTERNAL_W;

      let fx = floorX0, fy = floorY0;

      const brightness = isFloor
        ? Math.min(1, 0.35 + 0.65 * (1 - (y - HALF_H) / HALF_H))
        : Math.min(1, 0.15 + 0.15 * (1 - (HALF_H - y) / HALF_H));

      const texData = isFloor ? TEXTURES.FLOOR : TEXTURES.CEIL;
      const rowBase = y * INTERNAL_W * 4;

      for (let x = 0; x < INTERNAL_W; x++) {
        const [r, g, b] = sampleTexture(texData, fx, fy);
        const i = rowBase + x * 4;
        buf[i]     = r * brightness;
        buf[i + 1] = g * brightness;
        buf[i + 2] = b * brightness;
        buf[i + 3] = 255;
        fx += stepX;
        fy += stepY;
      }
    }
  }

  _castWalls(player) {
    const buf  = this.buf;
    const px   = player.x;
    const py   = player.y;
    const pang = player.angle;

    for (let col = 0; col < INTERNAL_W; col++) {
      // Ray angle for this column
      const rayAngle = pang - HALF_FOV + (col / INTERNAL_W) * FOV;
      const rayDirX  = Math.cos(rayAngle);
      const rayDirY  = Math.sin(rayAngle);

      // DDA setup
      let mapX = Math.floor(px);
      let mapY = Math.floor(py);

      const deltaDistX = Math.abs(1 / (rayDirX || 0.000001));
      const deltaDistY = Math.abs(1 / (rayDirY || 0.000001));

      let stepX, stepY;
      let sideDistX, sideDistY;

      if (rayDirX < 0) { stepX = -1; sideDistX = (px - mapX) * deltaDistX; }
      else              { stepX =  1; sideDistX = (mapX + 1 - px) * deltaDistX; }
      if (rayDirY < 0) { stepY = -1; sideDistY = (py - mapY) * deltaDistY; }
      else              { stepY =  1; sideDistY = (mapY + 1 - py) * deltaDistY; }

      let side = 0; // 0=X side, 1=Y side
      let hit  = false;
      let cell = 0;

      // March
      for (let i = 0; i < 64; i++) {
        if (sideDistX < sideDistY) {
          sideDistX += deltaDistX;
          mapX += stepX;
          side = 0;
        } else {
          sideDistY += deltaDistY;
          mapY += stepY;
          side = 1;
        }
        cell = getCell(mapX, mapY);
        if (cell !== 0) { hit = true; break; }
      }

      if (!hit) { zBuffer[col] = 1e10; continue; }

      // Perpendicular wall distance (removes fisheye)
      const perpDist = side === 0
        ? sideDistX - deltaDistX
        : sideDistY - deltaDistY;

      zBuffer[col] = perpDist;

      // Wall height
      const wallH = Math.floor(PROJ_DIST / perpDist);
      const drawStart = Math.max(0, Math.floor(HALF_H - wallH / 2));
      const drawEnd   = Math.min(INTERNAL_H, Math.floor(HALF_H + wallH / 2));

      // Texture coordinate on wall face
      let wallX;
      if (side === 0) wallX = py + perpDist * rayDirY;
      else            wallX = px + perpDist * rayDirX;
      wallX -= Math.floor(wallX);

      const texData = TEXTURES[cell] || TEXTURES[1];

      // Shade: Y-side walls are darker (classic DOOM look)
      const sideDim = side === 1 ? 0.5 : 1.0;
      // Distance fog
      const fog = Math.max(0, 1 - perpDist / 12);

      for (let row = drawStart; row < drawEnd; row++) {
        // Texture V coordinate
        const wallTY = ((row - (HALF_H - wallH / 2)) / wallH);
        const [r, g, b] = sampleTexture(texData, wallX, wallTY);
        const bright = sideDim * fog;
        const i = (row * INTERNAL_W + col) * 4;
        buf[i]     = r * bright;
        buf[i + 1] = g * bright;
        buf[i + 2] = b * bright;
        buf[i + 3] = 255;
      }
    }
  }

  // Blit the offscreen canvas onto the main display canvas, scaling to fit
  blit(displayCtx, displayW, displayH) {
    displayCtx.imageSmoothingEnabled = false;
    displayCtx.drawImage(this.offscreen, 0, 0, displayW, displayH);
  }
}
