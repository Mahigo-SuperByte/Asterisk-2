export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type EnemyKind = 'seed-roller' | 'sour-drop' | 'wasp-drone';

export type CitrusKind = 'orange' | 'lemon' | 'mosambi';

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  grounded: boolean;
  jumpsLeft: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashTimer: number;
  dashCooldown: number;
  invulnTimer: number;
  hp: number;
  maxHp: number;
  scaleX: number;
  scaleY: number;
  facing: 1 | -1;
}

export interface ObstacleEnemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  baseY: number;
  defeated: boolean;
  defeatTimer: number;
  telegraphTimer: number;
}

export interface CitrusPickup {
  id: number;
  kind: CitrusKind;
  x: number;
  y: number;
  radius: number;
  value: number;
  collected: boolean;
  bobOffset: number;
}

export interface PlatformTile {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GameConfig {
  groundY: number;
  worldWidth: number;
  gravity: number;
  jumpVelocity: number;
  doubleJumpVelocity: number;
  moveSpeed: number;
  dashSpeed: number;
  coyoteDuration: number;
  jumpBufferDuration: number;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  groundY: 500,
  worldWidth: 1120,
  gravity: 1950,
  jumpVelocity: -720,
  doubleJumpVelocity: -640,
  moveSpeed: 330,
  dashSpeed: 760,
  coyoteDuration: 0.11,
  jumpBufferDuration: 0.13,
};

export function createInitialPlayer(config: GameConfig = DEFAULT_GAME_CONFIG): PlayerState {
  const height = 58;
  const width = 58;
  return {
    x: 210,
    y: config.groundY - height,
    vx: 0,
    vy: 0,
    width,
    height,
    grounded: true,
    jumpsLeft: 2,
    coyoteTimer: config.coyoteDuration,
    jumpBufferTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    invulnTimer: 0,
    hp: 3,
    maxHp: 3,
    scaleX: 1,
    scaleY: 1,
    facing: 1,
  };
}

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function computeScrollSpeed(elapsedSec: number): number {
  const clamped = Math.max(0, elapsedSec);
  // Smooth approachable ramp from 240 px/s up to 540 px/s
  return Math.min(540, 240 + clamped * 6.5);
}

export function computeCitrusValue(kind: CitrusKind): number {
  if (kind === 'orange') return 10;
  if (kind === 'lemon') return 15;
  return 25; // Mosambi bonus!
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= radius * radius;
}

export function stepPlayerPhysics(
  player: PlayerState,
  input: {
    left: boolean;
    right: boolean;
    jumpJustPressed: boolean;
    jumpHeld: boolean;
    dashJustPressed: boolean;
  },
  platforms: PlatformTile[],
  dt: number,
  config: GameConfig = DEFAULT_GAME_CONFIG,
): { jumped: boolean; dashed: boolean; landed: boolean } {
  const safeDt = clampDt(dt);
  let jumped = false;
  let dashed = false;
  let landed = false;

  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - safeDt);
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - safeDt);

  // Horizontal movement
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) {
    player.facing = dir as 1 | -1;
  }

  if (input.dashJustPressed && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    player.dashTimer = 0.16;
    player.dashCooldown = 0.9;
    player.vx = player.facing * config.dashSpeed;
    player.vy = Math.min(player.vy, 0) * 0.2;
    player.scaleX = 1.24;
    player.scaleY = 0.8;
    dashed = true;
  }

  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - safeDt);
    player.vx = player.facing * config.dashSpeed;
  } else {
    const targetVx = dir * config.moveSpeed;
    const accel = player.grounded ? 18 : 11;
    player.vx += (targetVx - player.vx) * Math.min(1, accel * safeDt);
  }

  // Coyote & Jump Buffer
  if (player.grounded) {
    player.coyoteTimer = config.coyoteDuration;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - safeDt);
  }

  if (input.jumpJustPressed) {
    player.jumpBufferTimer = config.jumpBufferDuration;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - safeDt);
  }

  if (player.jumpBufferTimer > 0) {
    if (player.coyoteTimer > 0) {
      player.vy = config.jumpVelocity;
      player.grounded = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.jumpsLeft = 1;
      player.scaleX = 0.84;
      player.scaleY = 1.2;
      jumped = true;
    } else if (player.jumpsLeft > 0) {
      player.vy = config.doubleJumpVelocity;
      player.jumpBufferTimer = 0;
      player.jumpsLeft -= 1;
      player.scaleX = 0.88;
      player.scaleY = 1.15;
      jumped = true;
    }
  }

  // Variable jump height cut
  if (!input.jumpHeld && player.vy < -220) {
    player.vy *= 0.45;
  }

  // Apply gravity when not dashing
  if (player.dashTimer <= 0) {
    player.vy += config.gravity * safeDt;
  }

  const prevBottom = player.y + player.height;
  player.x += player.vx * safeDt;
  player.y += player.vy * safeDt;

  // Keep player inside arena horizontal bounds
  const minX = 48;
  const maxX = config.worldWidth - player.width - 80;
  if (player.x < minX) {
    player.x = minX;
    player.vx = 0;
  } else if (player.x > maxX) {
    player.x = maxX;
    player.vx = 0;
  }

  const wasGrounded = player.grounded;
  player.grounded = false;

  // One-way platform landing
  if (player.vy >= 0) {
    for (const plat of platforms) {
      const overlapsX = player.x + player.width - 8 > plat.x && player.x + 8 < plat.x + plat.width;
      const crossedTop = prevBottom <= plat.y + 10 && player.y + player.height >= plat.y;
      if (overlapsX && crossedTop) {
        player.y = plat.y - player.height;
        player.vy = 0;
        player.grounded = true;
        player.jumpsLeft = 2;
        if (!wasGrounded) landed = true;
        break;
      }
    }
  }

  // Ground collision
  if (player.y + player.height >= config.groundY) {
    player.y = config.groundY - player.height;
    player.vy = 0;
    player.grounded = true;
    player.jumpsLeft = 2;
    if (!wasGrounded) landed = true;
  }

  if (landed) {
    player.scaleX = 1.2;
    player.scaleY = 0.8;
  }

  // Damp squash & stretch back to (1, 1)
  player.scaleX += (1 - player.scaleX) * Math.min(1, 14 * safeDt);
  player.scaleY += (1 - player.scaleY) * Math.min(1, 14 * safeDt);

  return { jumped, dashed, landed };
}

export function stepEnemyBehavior(
  enemy: ObstacleEnemy,
  scrollSpeed: number,
  dt: number,
  groundY: number,
): void {
  const safeDt = clampDt(dt);
  if (enemy.defeated) {
    enemy.defeatTimer += safeDt;
    enemy.y += enemy.vy * safeDt;
    enemy.vy += 1200 * safeDt;
    enemy.x -= scrollSpeed * 0.4 * safeDt;
    return;
  }

  enemy.phase += safeDt;
  if (enemy.telegraphTimer > 0) {
    enemy.telegraphTimer = Math.max(0, enemy.telegraphTimer - safeDt);
  }

  if (enemy.kind === 'seed-roller') {
    // Rolls steadily toward the player along the ground
    enemy.x -= (scrollSpeed + 55) * safeDt;
    enemy.y = groundY - enemy.radius;
  } else if (enemy.kind === 'sour-drop') {
    // Bounces in readable arcs along the track
    enemy.x -= (scrollSpeed + 20) * safeDt;
    const bounce = Math.abs(Math.sin(enemy.phase * 3.1));
    enemy.y = groundY - enemy.radius - bounce * 135;
  } else {
    // Hovering wasp drone patrols mid-air with smooth sine weave & brief windup lunge
    const speedFactor = enemy.telegraphTimer > 0 ? 0.45 : 1.35;
    enemy.x -= scrollSpeed * speedFactor * safeDt;
    enemy.y = enemy.baseY + Math.sin(enemy.phase * 4.4) * 26;
  }
}

export function isPlayerStompingEnemy(player: PlayerState, enemy: ObstacleEnemy): boolean {
  if (enemy.defeated) return false;
  if (player.vy <= 40) return false;
  const playerBottom = player.y + player.height;
  return playerBottom <= enemy.y + enemy.radius * 0.45;
}
