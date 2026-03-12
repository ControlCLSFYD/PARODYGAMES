import { initInput, keys, mouseDown, isPointerLocked } from './engine/input.js';
import { Player }                                       from './engine/player.js';
import { Raycaster, INTERNAL_W, INTERNAL_H }           from './engine/raycaster.js';
import { SpriteRenderer }                               from './engine/sprites.js';
import { Enemy, Pickup }                                from './engine/enemy.js';
import { WeaponRenderer, WeaponState }                  from './engine/weapon.js';
import { HUD }                                          from './engine/hud.js';
import { PLAYER_START, ENEMY_SPAWNS, PICKUPS }          from './engine/map.js';

// -----------------------------------------------------------------------
// Canvas setup — scale to fit window while preserving DOOM aspect ratio
// -----------------------------------------------------------------------
const canvas   = document.getElementById('gameCanvas');
const ctx      = canvas.getContext('2d');

const ASPECT   = INTERNAL_W / INTERNAL_H; // ~1.6

function resizeCanvas() {
  const maxH  = window.innerHeight;
  const maxW  = window.innerWidth;
  let h = maxH;
  let w = Math.floor(h * ASPECT);
  if (w > maxW) { w = maxW; h = Math.floor(w / ASPECT); }
  canvas.width  = w;
  canvas.height = h;
  canvas.style.width  = w + 'px';
  canvas.style.height = h + 'px';
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// -----------------------------------------------------------------------
// Game state
// -----------------------------------------------------------------------
let gameStarted = false;
let gameOver    = false;
let gameWon     = false;

let player;
let enemies;
let pickups;
let raycaster;
let spriteRenderer;
let weaponRenderer;
let weaponState;
let hud;

let lastTime = 0;

function initGame() {
  player         = new Player(PLAYER_START.x, PLAYER_START.y, PLAYER_START.angle);
  enemies        = ENEMY_SPAWNS.map(s => new Enemy(s.x, s.y, s.type));
  pickups        = PICKUPS.map(p => new Pickup(p.x, p.y, p.type));
  raycaster      = new Raycaster();
  spriteRenderer = new SpriteRenderer(raycaster);
  weaponRenderer = new WeaponRenderer();
  weaponState    = new WeaponState();
  hud            = new HUD();
  gameOver       = false;
  gameWon        = false;
  lastTime       = performance.now();
}

// -----------------------------------------------------------------------
// Shooting — ray vs enemy AABB check
// -----------------------------------------------------------------------
function playerShoot() {
  const shot = player.shoot();
  if (!shot) return;

  weaponState.requestFire();

  const { pellets, spread, damage } = shot;

  for (let p = 0; p < pellets; p++) {
    const angle = player.angle + (Math.random() - 0.5) * spread * 2;
    const dx    = Math.cos(angle);
    const dy    = Math.sin(angle);

    // Find closest enemy hit along this ray
    let bestDist = 20;
    let bestEnemy = null;

    for (const enemy of enemies) {
      if (enemy.isDead() || enemy.removed) continue;
      // Check if ray passes near enemy center (AABB-ish)
      const ex = enemy.x - player.x;
      const ey = enemy.y - player.y;
      const t  = ex * dx + ey * dy;
      if (t < 0.3) continue;
      const cx = player.x + dx * t;
      const cy = player.y + dy * t;
      const d2 = (cx - enemy.x) ** 2 + (cy - enemy.y) ** 2;
      if (d2 < 0.25 && t < bestDist) {
        bestDist  = t;
        bestEnemy = enemy;
      }
    }

    if (bestEnemy) {
      bestEnemy.takeDamage(damage + Math.floor(Math.random() * damage * 0.5));
    }
  }
}

// -----------------------------------------------------------------------
// Main game loop
// -----------------------------------------------------------------------
function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05); // cap at 50ms
  lastTime = timestamp;

  if (!gameStarted || gameOver || gameWon) {
    requestAnimationFrame(gameLoop);
    return;
  }

  // --- Update ---
  player.update(dt, enemies);

  for (const e of enemies) e.update(dt, player, enemies);
  for (const p of pickups) p.update(dt, player);

  weaponState.update(dt);

  // Shoot on mouse click or space
  if ((mouseDown || keys['Space']) && isPointerLocked(canvas)) {
    playerShoot();
  }

  // Check win — all enemies dead
  const aliveEnemies = enemies.filter(e => !e.isDead());
  if (aliveEnemies.length === 0 || player.onExitTile) {
    gameWon = true;
    document.getElementById('winScreen').style.display = 'flex';
    return;
  }

  // Check death
  if (player.dead) {
    gameOver = true;
    document.getElementById('deathScreen').style.display = 'flex';
    return;
  }

  // --- Render ---
  const W = canvas.width;
  const H = canvas.height;

  // Raycaster fills imageData with walls + floor/ceiling (does NOT flush yet)
  raycaster.render(player);

  // Sprite renderer writes enemies/pickups into the same imageData buffer
  const allEntities = [
    ...enemies.filter(e => !e.removed),
    ...pickups.filter(p => !p.removed),
  ];
  spriteRenderer.renderSprites(player, allEntities);

  // Flush combined imageData → offscreen canvas, then blit to display
  raycaster.flush();
  raycaster.blit(ctx, W, H);

  // Weapon overlay (drawn on display canvas)
  weaponRenderer.render(ctx, W, H, player.currentWeapon, weaponState.frame, player.bobOffset);

  // HUD status bar
  hud.render(ctx, W, H, player);

  // Pointer lock hint
  if (!isPointerLocked(canvas)) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = `${Math.floor(W / 25)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('Click to capture mouse', W / 2, H / 2);
    ctx.textAlign = 'left';
  }

  requestAnimationFrame(gameLoop);
}

// -----------------------------------------------------------------------
// UI wiring
// -----------------------------------------------------------------------
document.getElementById('startBtn').addEventListener('click', () => {
  document.getElementById('overlay').style.display = 'none';
  initInput(canvas);
  initGame();
  gameStarted = true;
  canvas.requestPointerLock();
  requestAnimationFrame(gameLoop);
});

function restartGame() {
  document.getElementById('deathScreen').style.display = 'none';
  document.getElementById('winScreen').style.display   = 'none';
  initGame();
  gameStarted = true;
  canvas.requestPointerLock();
}

document.getElementById('restartBtn').addEventListener('click', restartGame);
document.getElementById('winRestartBtn').addEventListener('click', restartGame);

// Start the animation loop immediately (so the start screen shows)
requestAnimationFrame(gameLoop);
