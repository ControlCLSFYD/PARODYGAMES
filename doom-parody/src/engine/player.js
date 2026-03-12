import { keys, consumeMouseDX, mouseDown } from './input.js';
import { isSolid, isExit } from './map.js';

const MOVE_SPEED   = 3.5;  // tiles/sec
const RUN_MULT     = 1.7;
const TURN_SPEED   = 2.0;  // rad/sec (keyboard turning)
const MOUSE_SENS   = 0.0018;
const PLAYER_R     = 0.25; // collision radius in tiles
const BOB_SPEED    = 8.0;
const BOB_AMP      = 0.03;

export class Player {
  constructor(startX, startY, startAngle) {
    this.x      = startX;
    this.y      = startY;
    this.angle  = startAngle;
    this.health = 100;
    this.maxHealth = 100;

    // Ammo per weapon
    this.ammo = { pistol: 50, shotgun: 0, chaingun: 0 };
    this.weapons = ['pistol'];   // owned weapons
    this.weaponIndex = 0;        // current weapon index into this.weapons

    this.shootCooldown = 0;      // seconds remaining before can shoot again
    this.bobPhase = 0;
    this.bobOffset = 0;
    this.isMoving = false;
    this.onExitTile = false;

    // Damage flash
    this.painFlash = 0;          // 0..1, fades quickly
    this.dead = false;
  }

  get currentWeapon() { return this.weapons[this.weaponIndex]; }

  get currentAmmo() { return this.ammo[this.currentWeapon]; }

  addWeapon(name) {
    if (!this.weapons.includes(name)) this.weapons.push(name);
  }

  takeDamage(amount) {
    if (this.dead) return;
    this.health = Math.max(0, this.health - amount);
    this.painFlash = 1.0;
    if (this.health <= 0) this.dead = true;
  }

  heal(amount) {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  addAmmo(weapon, amount) {
    if (weapon in this.ammo) this.ammo[weapon] = Math.min(999, this.ammo[weapon] + amount);
  }

  canShoot() {
    return this.shootCooldown <= 0 && this.currentAmmo > 0 && !this.dead;
  }

  // Returns shot info or null
  shoot() {
    if (!this.canShoot()) return null;
    const w = this.currentWeapon;
    const specs = WEAPON_SPECS[w];
    this.ammo[w] = Math.max(0, this.ammo[w] - specs.ammoPerShot);
    this.shootCooldown = specs.cooldown;
    return { weapon: w, ...specs };
  }

  update(dt, enemies) {
    if (this.dead) return;

    // Timers
    this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    this.painFlash     = Math.max(0, this.painFlash - dt * 4);

    // Keyboard weapon switch
    if (keys['Digit1']) this._selectWeapon(0);
    if (keys['Digit2']) this._selectWeapon(1);
    if (keys['Digit3']) this._selectWeapon(2);

    // Turn (keyboard)
    const turnDir = (keys['ArrowLeft'] ? -1 : 0) + (keys['ArrowRight'] ? 1 : 0);
    this.angle += turnDir * TURN_SPEED * dt;

    // Mouse look
    const mdx = consumeMouseDX();
    this.angle += mdx * MOUSE_SENS;

    // Movement
    const run = keys['ShiftLeft'] || keys['ShiftRight'];
    const spd = MOVE_SPEED * (run ? RUN_MULT : 1) * dt;

    let dx = 0, dy = 0;
    const fwd  = (keys['KeyW'] || keys['ArrowUp'])    ? 1 : 0;
    const back = (keys['KeyS'] || keys['ArrowDown'])   ? 1 : 0;
    const left = keys['KeyA']  ? 1 : 0;
    const right= keys['KeyQ'] || keys['KeyD'] ? 1 : 0;

    dx += Math.cos(this.angle) * (fwd - back) * spd;
    dy += Math.sin(this.angle) * (fwd - back) * spd;
    // Strafe
    dx += Math.cos(this.angle + Math.PI / 2) * (right - left) * spd;
    dy += Math.sin(this.angle + Math.PI / 2) * (right - left) * spd;

    this.isMoving = (dx !== 0 || dy !== 0);

    // Collision resolution (slide)
    this._move(dx, 0);
    this._move(0, dy);

    // Head bob
    if (this.isMoving) {
      this.bobPhase += BOB_SPEED * dt;
      this.bobOffset = Math.sin(this.bobPhase) * BOB_AMP;
    } else {
      this.bobOffset *= 0.85;
    }

    // Exit check
    this.onExitTile = isExit(this.x, this.y);
  }

  _move(dx, dy) {
    const nx = this.x + dx;
    const ny = this.y + dy;
    if (!this._collidesAt(nx, this.y)) this.x = nx;
    if (!this._collidesAt(this.x, ny)) this.y = ny;
  }

  _collidesAt(cx, cy) {
    const r = PLAYER_R;
    return (
      isSolid(cx - r, cy - r) ||
      isSolid(cx + r, cy - r) ||
      isSolid(cx - r, cy + r) ||
      isSolid(cx + r, cy + r)
    );
  }

  _selectWeapon(idx) {
    if (idx < this.weapons.length) this.weaponIndex = idx;
  }
}

export const WEAPON_SPECS = {
  pistol:   { damage: 10,  ammoPerShot: 1,  cooldown: 0.45, spread: 0.03, pellets: 1 },
  shotgun:  { damage: 8,   ammoPerShot: 1,  cooldown: 0.9,  spread: 0.10, pellets: 7 },
  chaingun: { damage: 7,   ammoPerShot: 1,  cooldown: 0.12, spread: 0.05, pellets: 1 },
};
