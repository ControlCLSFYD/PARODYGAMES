// Enemy AI — state machine: idle → alert → chase → attack → pain → dead
import { isSolid } from './map.js';

const ENEMY_SPEED   = 1.8;  // tiles/sec
const SIGHT_RANGE   = 10;
const ATTACK_RANGE  = 1.8;
const ATTACK_CD     = [1.5, 1.2, 0.9]; // by type index
const PAIN_DURATION = 0.3;
const DEATH_ANIM_T  = 0.6;
const AGGRO_RANGE   = 12;

const TYPE_DEFS = {
  zombie:     { health: 20,  damage: 8,  speed: 1.8, attackRange: 1.8, attackCd: 1.5 },
  imp:        { health: 30,  damage: 12, speed: 2.2, attackRange: 2.2, attackCd: 1.2 },
  shotgunner: { health: 25,  damage: 15, speed: 1.6, attackRange: 5.0, attackCd: 1.8 },
};

export const STATES = Object.freeze({
  IDLE:   'idle',
  ALERT:  'alert',
  CHASE:  'chase',
  ATTACK: 'attack',
  PAIN:   'pain',
  DEAD:   'dead',
});

let _nextId = 1;

export class Enemy {
  constructor(x, y, type) {
    this.id     = _nextId++;
    this.x      = x;
    this.y      = y;
    this.type   = type;
    this.state  = STATES.IDLE;
    this.angle  = Math.random() * Math.PI * 2;

    const def = TYPE_DEFS[type] || TYPE_DEFS.zombie;
    this.health     = def.health;
    this.maxHealth  = def.health;
    this.damage     = def.damage;
    this.speed      = def.speed;
    this.attackRange= def.attackRange;
    this.attackCd   = def.attackCd;

    this.attackTimer    = 0;
    this.stateTimer     = 0;
    this.walkFrame      = 0;
    this.walkFrameTimer = 0;

    // Sprite info used by SpriteRenderer
    this.spriteType  = type;
    this.spriteFrame = 0;
    this.removed     = false;
  }

  update(dt, player, allEnemies) {
    if (this.removed) return;

    this.stateTimer     += dt;
    this.attackTimer     = Math.max(0, this.attackTimer - dt);
    this.walkFrameTimer += dt;

    const dx   = player.x - this.x;
    const dy   = player.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    switch (this.state) {
      case STATES.IDLE:
        this._idle(dt, player, dist);
        break;
      case STATES.ALERT:
        this._alert(dt, player, dist);
        break;
      case STATES.CHASE:
        this._chase(dt, player, dist);
        break;
      case STATES.ATTACK:
        this._attack(dt, player, dist);
        break;
      case STATES.PAIN:
        if (this.stateTimer > PAIN_DURATION) {
          this._setState(STATES.CHASE);
        }
        break;
      case STATES.DEAD:
        // Decay animation
        if (this.stateTimer < DEATH_ANIM_T) {
          const t = this.stateTimer / DEATH_ANIM_T;
          this.spriteFrame = 5; // dead frame
        } else {
          this.spriteFrame = 5;
        }
        break;
    }

    this._updateWalkFrame(dt);
  }

  _idle(dt, player, dist) {
    this.spriteFrame = 0;
    if (dist < AGGRO_RANGE && this._hasLineOfSight(player)) {
      this._setState(STATES.ALERT);
    }
  }

  _alert(dt, player, dist) {
    // Brief alertness before chasing
    if (this.stateTimer > 0.5) {
      this._setState(STATES.CHASE);
    }
  }

  _chase(dt, player, dist) {
    if (dist < this.attackRange && this.attackTimer <= 0) {
      this._setState(STATES.ATTACK);
      return;
    }

    // Move toward player
    const ang = Math.atan2(player.y - this.y, player.x - this.x);
    this.angle = ang;
    const mvspd = this.speed * dt;
    const nx = this.x + Math.cos(ang) * mvspd;
    const ny = this.y + Math.sin(ang) * mvspd;

    // Simple collision
    if (!isSolid(nx, this.y)) this.x = nx;
    if (!isSolid(this.x, ny)) this.y = ny;

    // Re-check sight regularly; if lost go idle after 5s
    if (dist > AGGRO_RANGE * 1.5) {
      this._setState(STATES.IDLE);
    }
  }

  _attack(dt, player, dist) {
    if (this.stateTimer > 0.4) {
      // Deal damage once per attack window
      player.takeDamage(this.damage + Math.floor(Math.random() * 5));
      this.attackTimer = this.attackCd;
      this._setState(STATES.CHASE);
    }
    this.spriteFrame = 2; // attack frame
  }

  takeDamage(amount) {
    if (this.state === STATES.DEAD) return;
    this.health -= amount;
    if (this.health <= 0) {
      this.health = 0;
      this._setState(STATES.DEAD);
    } else {
      this._setState(STATES.PAIN);
    }
  }

  isDead() { return this.state === STATES.DEAD; }

  _setState(newState) {
    this.state      = newState;
    this.stateTimer = 0;
    if (newState === STATES.PAIN) this.spriteFrame = 4;
    if (newState === STATES.DEAD) this.spriteFrame = 5;
  }

  _hasLineOfSight(player) {
    // Simple raymarch on grid
    const steps = 30;
    const dx = (player.x - this.x) / steps;
    const dy = (player.y - this.y) / steps;
    for (let i = 1; i < steps; i++) {
      if (isSolid(this.x + dx * i, this.y + dy * i)) return false;
    }
    return true;
  }

  _updateWalkFrame(dt) {
    if (this.state === STATES.DEAD || this.state === STATES.PAIN || this.state === STATES.ATTACK) return;
    if (this.state === STATES.CHASE) {
      if (this.walkFrameTimer > 0.2) {
        this.walkFrame = (this.walkFrame + 1) % 4;
        this.walkFrameTimer = 0;
        this.spriteFrame = this.walkFrame;
      }
    } else {
      this.spriteFrame = 0;
    }
  }
}

// -----------------------------------------------------------------------
// Pickup entity (static, collected when player walks over)
// -----------------------------------------------------------------------
export class Pickup {
  constructor(x, y, type) {
    this.x          = x;
    this.y          = y;
    this.type       = type;
    this.spriteType = type;
    this.spriteFrame= 0;
    this.removed    = false;
    this.bobOffset  = Math.random() * Math.PI * 2; // random phase
    this._baseY     = y;
  }

  update(dt, player) {
    if (this.removed) return;
    this.bobOffset += dt * 2;
    this.y = this._baseY + Math.sin(this.bobOffset) * 0.05;

    // Collect check
    const dx = player.x - this.x;
    const dy = player.y - this._baseY;
    if (Math.sqrt(dx * dx + dy * dy) < 0.6) {
      this._collect(player);
    }
  }

  _collect(player) {
    switch (this.type) {
      case 'health':
        player.heal(25);
        break;
      case 'ammo':
        player.addAmmo('pistol', 20);
        player.addAmmo('shotgun', 10);
        player.addAmmo('chaingun', 40);
        break;
      case 'shotgun':
        player.addWeapon('shotgun');
        player.addAmmo('shotgun', 20);
        break;
      case 'chaingun':
        player.addWeapon('chaingun');
        player.addAmmo('chaingun', 60);
        break;
    }
    this.removed = true;
  }
}
