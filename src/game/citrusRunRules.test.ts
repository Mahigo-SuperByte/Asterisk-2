import test from 'node:test';
import assert from 'node:assert/strict';
import {
  circleIntersectsRect,
  clampDt,
  computeCitrusValue,
  computeScrollSpeed,
  createInitialPlayer,
  DEFAULT_GAME_CONFIG,
  isPlayerStompingEnemy,
  stepEnemyBehavior,
  stepPlayerPhysics,
  type ObstacleEnemy,
} from './citrusRunRules';

test('clampDt caps frame delta at 0.05s and guards invalid inputs', () => {
  assert.equal(clampDt(0.25), 0.05);
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(-1), 0);
  assert.equal(clampDt(Number.NaN), 0);
});

test('scroll speed ramps smoothly and caps at 540', () => {
  assert.equal(computeScrollSpeed(0), 240);
  assert.ok(computeScrollSpeed(10) > computeScrollSpeed(0));
  assert.equal(computeScrollSpeed(1000), 540);
});

test('citrus values differentiate orange, lemon, and mosambi', () => {
  assert.equal(computeCitrusValue('orange'), 10);
  assert.equal(computeCitrusValue('lemon'), 15);
  assert.equal(computeCitrusValue('mosambi'), 25);
});

test('jump buffering and double jump work cleanly', () => {
  const player = createInitialPlayer(DEFAULT_GAME_CONFIG);
  const first = stepPlayerPhysics(
    player,
    { left: false, right: true, jumpJustPressed: true, jumpHeld: true, dashJustPressed: false },
    [],
    0.016,
  );
  assert.equal(first.jumped, true);
  assert.equal(player.grounded, false);
  assert.equal(player.jumpsLeft, 1);

  const second = stepPlayerPhysics(
    player,
    { left: false, right: true, jumpJustPressed: true, jumpHeld: true, dashJustPressed: false },
    [],
    0.016,
  );
  assert.equal(second.jumped, true);
  assert.equal(player.jumpsLeft, 0);
});

test('distinct enemy archetypes exhibit different trajectories', () => {
  const roller: ObstacleEnemy = {
    id: 1,
    kind: 'seed-roller',
    x: 900,
    y: 470,
    vx: 0,
    vy: 0,
    radius: 22,
    phase: 0,
    baseY: 470,
    defeated: false,
    defeatTimer: 0,
    telegraphTimer: 0,
  };
  const drop: ObstacleEnemy = { ...roller, id: 2, kind: 'sour-drop' };
  const drone: ObstacleEnemy = {
    ...roller,
    id: 3,
    kind: 'wasp-drone',
    baseY: 320,
    y: 320,
    telegraphTimer: 0.4,
  };

  stepEnemyBehavior(roller, 300, 0.05, 500);
  stepEnemyBehavior(drop, 300, 0.05, 500);
  stepEnemyBehavior(drone, 300, 0.05, 500);

  assert.equal(roller.y, 478); // ground-hugging
  assert.ok(drop.y < 478); // bouncing upward
  assert.ok(drone.x > roller.x); // windup slows drone briefly
});

test('circleIntersectsRect and stomp detection behave accurately', () => {
  assert.equal(circleIntersectsRect(50, 50, 10, 45, 45, 20, 20), true);
  assert.equal(circleIntersectsRect(10, 10, 5, 45, 45, 20, 20), false);

  const player = createInitialPlayer(DEFAULT_GAME_CONFIG);
  player.y = 400;
  player.vy = 260;
  const enemy: ObstacleEnemy = {
    id: 9,
    kind: 'seed-roller',
    x: player.x + 20,
    y: 470,
    vx: 0,
    vy: 0,
    radius: 22,
    phase: 0,
    baseY: 470,
    defeated: false,
    defeatTimer: 0,
    telegraphTimer: 0,
  };
  assert.equal(isPlayerStompingEnemy(player, enemy), true);
});
