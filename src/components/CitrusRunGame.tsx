import { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Pause, Play, RotateCw, Upload, Volume2, VolumeX, X } from 'lucide-react';
import type { AstyAvatar } from '../types/os';
import { IMAGE_ASSETS, PRESET_ASTYS, type ThemePalette } from '../data/defaults';
import { AstyAvatarSvg, drawAstyOnCanvas } from './AstyAvatar';
import { soundEngine } from '../audio/soundEngine';
import { parseAty } from '../utils/astyFormat';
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
  type CitrusKind,
  type CitrusPickup,
  type GamePhase,
  type ObstacleEnemy,
  type PlatformTile,
} from '../game/citrusRunRules';

interface CitrusRunGameProps {
  theme: ThemePalette;
  profileAsty: AstyAvatar;
  bestScore: number;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onBankReward: (coinsEarned: number, score: number) => void;
  onExit: () => void;
  autoStart?: boolean;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const WORLD_W = DEFAULT_GAME_CONFIG.worldWidth;
const WORLD_H = 620;
const GROUND_Y = DEFAULT_GAME_CONFIG.groundY;
const PARTICLE_POOL_SIZE = 72;

export function CitrusRunGame({
  theme,
  profileAsty,
  bestScore,
  sfxEnabled,
  onToggleSfx,
  onBankReward,
  onExit,
  autoStart = false,
}: CitrusRunGameProps) {
  const [phase, setPhase] = useState<GamePhase>(autoStart ? 'playing' : 'title');
  const [activeAsty, setActiveAsty] = useState<AstyAvatar>(profileAsty);
  const [hudScore, setHudScore] = useState(0);
  const [hudCoins, setHudCoins] = useState(0);
  const [hudHp, setHudHp] = useState(3);
  const [hudCombo, setHudCombo] = useState(0);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [finalStats, setFinalStats] = useState({ score: 0, coins: 0, distance: 0, best: bestScore });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const astyRef = useRef<AstyAvatar>(activeAsty);
  const phaseRef = useRef<GamePhase>(phase);
  const fileRef = useRef<HTMLInputElement>(null);
  const bankedRef = useRef(false);
  const onBankRewardRef = useRef(onBankReward);
  const bestScoreRef = useRef(bestScore);

  useEffect(() => {
    astyRef.current = activeAsty;
  }, [activeAsty]);

  useEffect(() => {
    onBankRewardRef.current = onBankReward;
  }, [onBankReward]);

  useEffect(() => {
    bestScoreRef.current = bestScore;
  }, [bestScore]);

  useEffect(() => {
    phaseRef.current = phase;
    document.body.dataset.state = phase;
    return () => {
      delete document.body.dataset.state;
    };
  }, [phase]);

  // Persistent mutable sim state inside ref (zero 60Hz React renders)
  const simRef = useRef({
    player: createInitialPlayer(DEFAULT_GAME_CONFIG),
    enemies: [] as ObstacleEnemy[],
    pickups: [] as CitrusPickup[],
    platforms: [] as PlatformTile[],
    particles: Array.from({ length: PARTICLE_POOL_SIZE }, (): Particle => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 6,
      color: '#FF6B1A',
    })),
    particleCursor: 0,
    nextId: 1,
    score: 0,
    coins: 0,
    combo: 0,
    comboTimer: 0,
    elapsed: 0,
    distance: 0,
    bgOffset: 0,
    enemyTimer: 2.2,
    pickupTimer: 0.8,
    platformTimer: 1.6,
    hitstop: 0,
    shake: 0,
    blinkTimer: 2.5,
    isBlinking: false,
    keys: new Set<string>(),
    jumpJustPressed: false,
    dashJustPressed: false,
    lastHudPush: 0,
  });

  const spawnBurst = (x: number, y: number, color: string, count: number) => {
    const sim = simRef.current;
    for (let i = 0; i < count; i += 1) {
      const p = sim.particles[sim.particleCursor];
      sim.particleCursor = (sim.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 110 + Math.random() * 210;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 80;
      p.life = 0.35 + Math.random() * 0.2;
      p.maxLife = p.life;
      p.size = 4 + Math.random() * 5;
      p.color = color;
    }
  };

  const resetSim = useCallback(() => {
    const sim = simRef.current;
    sim.player = createInitialPlayer(DEFAULT_GAME_CONFIG);
    sim.enemies = [];
    sim.pickups = [
      { id: sim.nextId++, kind: 'orange', x: 560, y: 420, radius: 18, value: 10, collected: false, bobOffset: 0 },
      { id: sim.nextId++, kind: 'lemon', x: 640, y: 380, radius: 18, value: 15, collected: false, bobOffset: 1 },
      { id: sim.nextId++, kind: 'mosambi', x: 720, y: 420, radius: 19, value: 25, collected: false, bobOffset: 2 },
    ];
    sim.platforms = [{ x: 620, y: 365, width: 170, height: 22 }];
    sim.score = 0;
    sim.coins = 0;
    sim.combo = 0;
    sim.comboTimer = 0;
    sim.elapsed = 0;
    sim.distance = 0;
    sim.enemyTimer = 2.6;
    sim.pickupTimer = 1.1;
    sim.platformTimer = 2.2;
    sim.hitstop = 0;
    sim.shake = 0;
    sim.keys.clear();
    sim.jumpJustPressed = false;
    sim.dashJustPressed = false;
    bankedRef.current = false;
    setHudScore(0);
    setHudCoins(0);
    setHudHp(3);
    setHudCombo(0);
  }, []);

  const startGame = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playLaunch();
    resetSim();
    setPhase('playing');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, [resetSim]);

  const togglePause = useCallback(() => {
    setPhase((prev) => {
      if (prev === 'playing') {
        soundEngine.playBack();
        return 'paused';
      }
      if (prev === 'paused') {
        soundEngine.playPop();
        return 'playing';
      }
      return prev;
    });
  }, []);

  const loadAstyFile = async (file: File) => {
    try {
      const text = await file.text();
      const res = parseAty(text);
      if (res.asty) {
        setActiveAsty(res.asty);
        soundEngine.playInstall();
        setImportMsg(`Imported "${res.asty.name || 'Asty'}" into Citrus Run!`);
        return;
      }
      throw new Error(res.error || 'Invalid Asty file');
    } catch {
      soundEngine.playError();
      setImportMsg('Could not import file. Expected a .aty or .asty.json file.');
    }
  };

  const handleImportAstyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await loadAstyFile(file);
    e.target.value = '';
  };

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const cur = phaseRef.current;

      if (cur === 'title' && (code === 'Enter' || code === 'Space')) {
        e.preventDefault();
        startGame();
        return;
      }

      if ((code === 'Escape' || code === 'KeyP') && (cur === 'playing' || cur === 'paused')) {
        e.preventDefault();
        togglePause();
        return;
      }

      if (cur === 'playing') {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }
        const sim = simRef.current;
        if (!sim.keys.has(code)) {
          if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
            sim.jumpJustPressed = true;
          }
          if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyX') {
            sim.dashJustPressed = true;
          }
        }
        sim.keys.add(code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keys.delete(e.code);
    };

    const onBlur = () => {
      simRef.current.keys.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [startGame, togglePause]);

  // Main Canvas2D simulation & rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bgImg = new Image();
    bgImg.src = IMAGE_ASSETS.gameBackdrop;
    let bgLoaded = false;
    bgImg.onload = () => {
      bgLoaded = true;
    };

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = clampDt((now - lastTime) / 1000);
      lastTime = now;
      const sim = simRef.current;
      const curPhase = phaseRef.current;

      // Ambient blink timer
      sim.blinkTimer -= dt;
      if (sim.blinkTimer <= 0) {
        sim.isBlinking = !sim.isBlinking;
        sim.blinkTimer = sim.isBlinking ? 0.11 : 2.3 + Math.random() * 2.2;
      }

      if (sim.shake > 0) {
        sim.shake = Math.max(0, sim.shake - dt * 3.8);
      }

      if (curPhase === 'playing') {
        if (sim.hitstop > 0) {
          sim.hitstop = Math.max(0, sim.hitstop - dt);
        } else {
          sim.elapsed += dt;
          const scrollSpeed = computeScrollSpeed(sim.elapsed);
          sim.distance += scrollSpeed * dt * 0.05;
          sim.bgOffset = (sim.bgOffset + scrollSpeed * 0.24 * dt) % WORLD_W;

          if (sim.comboTimer > 0) {
            sim.comboTimer -= dt;
            if (sim.comboTimer <= 0) sim.combo = 0;
          }

          const moveLeft = sim.keys.has('ArrowLeft') || sim.keys.has('KeyA');
          const moveRight = sim.keys.has('ArrowRight') || sim.keys.has('KeyD');
          const jumpHeld =
            sim.keys.has('Space') || sim.keys.has('ArrowUp') || sim.keys.has('KeyW');

          const ev = stepPlayerPhysics(
            sim.player,
            {
              left: moveLeft,
              right: moveRight,
              jumpJustPressed: sim.jumpJustPressed,
              jumpHeld,
              dashJustPressed: sim.dashJustPressed,
            },
            sim.platforms,
            dt,
            DEFAULT_GAME_CONFIG,
          );
          sim.jumpJustPressed = false;
          sim.dashJustPressed = false;

          if (ev.jumped) {
            soundEngine.playJump();
            spawnBurst(sim.player.x + sim.player.width / 2, sim.player.y + sim.player.height, '#FFF4D8', 5);
          }
          if (ev.dashed) {
            soundEngine.playPop();
            spawnBurst(sim.player.x + sim.player.width / 2, sim.player.y + sim.player.height / 2, astyRef.current.bodyColor, 9);
          }

          // Scroll & spawn platforms
          sim.platformTimer -= dt;
          if (sim.platformTimer <= 0) {
            sim.platformTimer = 2.1 + Math.random() * 1.4;
            const w = 135 + Math.random() * 90;
            const y = 300 + Math.random() * 95;
            sim.platforms.push({ x: WORLD_W + 40, y, width: w, height: 22 });
          }
          for (const plat of sim.platforms) {
            plat.x -= scrollSpeed * dt;
          }
          sim.platforms = sim.platforms.filter((p) => p.x + p.width > -40);

          // Spawn pickups
          sim.pickupTimer -= dt;
          if (sim.pickupTimer <= 0) {
            sim.pickupTimer = 0.72 + Math.random() * 0.65;
            const roll = Math.random();
            const kind: CitrusKind = roll > 0.84 ? 'mosambi' : roll > 0.45 ? 'lemon' : 'orange';
            const y = 260 + Math.random() * 195;
            sim.pickups.push({
              id: sim.nextId++,
              kind,
              x: WORLD_W + 36,
              y,
              radius: kind === 'mosambi' ? 20 : 17,
              value: computeCitrusValue(kind),
              collected: false,
              bobOffset: Math.random() * Math.PI * 2,
            });
          }

          // Spawn 3 distinct enemy archetypes
          sim.enemyTimer -= dt;
          if (sim.enemyTimer <= 0) {
            const minGap = Math.max(1.1, 2.5 - sim.elapsed * 0.025);
            sim.enemyTimer = minGap + Math.random() * 0.9;
            const r = Math.random();
            const kind = r < 0.4 ? 'seed-roller' : r < 0.72 ? 'sour-drop' : 'wasp-drone';
            const baseY = kind === 'wasp-drone' ? 285 + Math.random() * 105 : GROUND_Y - 22;
            sim.enemies.push({
              id: sim.nextId++,
              kind,
              x: WORLD_W + 55,
              y: baseY,
              vx: 0,
              vy: 0,
              radius: kind === 'wasp-drone' ? 20 : 22,
              phase: 0,
              baseY,
              defeated: false,
              defeatTimer: 0,
              telegraphTimer: kind === 'wasp-drone' ? 0.55 : 0,
            });
          }

          // Step pickups
          for (const p of sim.pickups) {
            p.x -= scrollSpeed * dt;
            p.bobOffset += dt * 4;
            if (
              !p.collected &&
              circleIntersectsRect(
                p.x,
                p.y + Math.sin(p.bobOffset) * 5,
                p.radius + 4,
                sim.player.x,
                sim.player.y,
                sim.player.width,
                sim.player.height,
              )
            ) {
              p.collected = true;
              sim.combo += 1;
              sim.comboTimer = 2.6;
              const mult = Math.min(4, 1 + Math.floor(sim.combo / 4));
              sim.score += p.value * mult;
              sim.coins += Math.ceil(p.value / 5);
              soundEngine.playCoin();
              const color =
                p.kind === 'orange' ? '#FF6B1A' : p.kind === 'lemon' ? '#F4D03F' : '#9FD33C';
              spawnBurst(p.x, p.y, color, 8);
            }
          }
          sim.pickups = sim.pickups.filter((p) => !p.collected && p.x > -60);

          // Step enemies & collisions
          for (const en of sim.enemies) {
            stepEnemyBehavior(en, scrollSpeed, dt, GROUND_Y);
            if (
              !en.defeated &&
              circleIntersectsRect(
                en.x,
                en.y,
                en.radius - 2,
                sim.player.x + 6,
                sim.player.y + 6,
                sim.player.width - 12,
                sim.player.height - 10,
              )
            ) {
              if (isPlayerStompingEnemy(sim.player, en) || sim.player.dashTimer > 0) {
                en.defeated = true;
                en.vy = -340;
                if (sim.player.dashTimer <= 0) {
                  sim.player.vy = -480;
                }
                sim.score += 50;
                sim.coins += 5;
                sim.hitstop = 0.045;
                sim.shake = 0.35;
                soundEngine.playPurchase();
                spawnBurst(en.x, en.y, '#F4D03F', 14);
              } else if (sim.player.invulnTimer <= 0) {
                sim.player.hp -= 1;
                sim.player.invulnTimer = 1.25;
                sim.combo = 0;
                sim.hitstop = 0.06;
                sim.shake = 0.72;
                soundEngine.playHit();
                spawnBurst(sim.player.x + sim.player.width / 2, sim.player.y + 24, '#E84A1B', 16);
                if (sim.player.hp <= 0) {
                  const snapScore = Math.round(sim.score + sim.distance * 2);
                  const snapCoins = Math.round(sim.coins);
                  const snapDist = Math.round(sim.distance);
                  setFinalStats({
                    score: snapScore,
                    coins: snapCoins,
                    distance: snapDist,
                    best: Math.max(bestScoreRef.current, snapScore),
                  });
                  setHudHp(0);
                  setPhase('gameover');
                  if (!bankedRef.current) {
                    bankedRef.current = true;
                    onBankRewardRef.current(snapCoins, snapScore);
                  }
                }
              }
            }
          }
          sim.enemies = sim.enemies.filter((e) => e.x > -80 && (!e.defeated || e.defeatTimer < 0.7));
        }

        // Particles update
        for (const pt of sim.particles) {
          if (!pt.active) continue;
          pt.life -= dt;
          if (pt.life <= 0) {
            pt.active = false;
            continue;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 650 * dt;
        }

        // Throttle React HUD updates
        if (now - sim.lastHudPush > 90) {
          sim.lastHudPush = now;
          setHudScore(Math.round(sim.score + sim.distance * 2));
          setHudCoins(Math.round(sim.coins));
          setHudHp(sim.player.hp);
          setHudCombo(sim.combo);
        }
      }

      // --- Render ---
      ctx.save();
      if (sim.shake > 0) {
        const mag = sim.shake * sim.shake * 14;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Sky & meadow backdrop
      if (bgLoaded) {
        ctx.drawImage(bgImg, -sim.bgOffset, 0, WORLD_W, WORLD_H);
        ctx.drawImage(bgImg, WORLD_W - sim.bgOffset, 0, WORLD_W, WORLD_H);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
        grad.addColorStop(0, '#D4F0F7');
        grad.addColorStop(0.75, '#FFF8D8');
        grad.addColorStop(1, '#9FD33C');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }

      // Track ground strip
      ctx.fillStyle = '#191C20';
      ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
      ctx.fillStyle = '#9FD33C';
      ctx.fillRect(0, GROUND_Y, WORLD_W, 14);
      ctx.fillStyle = '#F4D03F';
      for (let x = -(sim.bgOffset * 3.8) % 88; x < WORLD_W; x += 88) {
        ctx.beginPath();
        ctx.roundRect(x, GROUND_Y + 38, 42, 8, 4);
        ctx.fill();
      }

      // Floating citrus platforms
      for (const plat of sim.platforms) {
        ctx.fillStyle = '#141619';
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y + 4, plat.width, plat.height, 10);
        ctx.fill();
        ctx.fillStyle = '#FF6B1A';
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y, plat.width, plat.height - 6, 10);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.roundRect(plat.x + 8, plat.y + 3, plat.width - 16, 4, 2);
        ctx.fill();
      }

      // Pickups (glossy citrus slices)
      for (const p of sim.pickups) {
        const py = p.y + Math.sin(p.bobOffset) * 5;
        const outer = p.kind === 'orange' ? '#FF6B1A' : p.kind === 'lemon' ? '#F4D03F' : '#9FD33C';
        ctx.save();
        ctx.translate(p.x, py);
        ctx.fillStyle = outer;
        ctx.strokeStyle = '#141619';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.62, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = outer;
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i += 1) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * p.radius * 0.62, Math.sin(a) * p.radius * 0.62);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Enemies
      for (const en of sim.enemies) {
        ctx.save();
        ctx.translate(en.x, en.y);
        if (en.defeated) {
          ctx.globalAlpha = Math.max(0, 1 - en.defeatTimer * 1.6);
          ctx.scale(1.15, 0.55);
        }
        if (en.kind === 'seed-roller') {
          ctx.rotate(-en.phase * 7);
          ctx.fillStyle = '#241B17';
          ctx.strokeStyle = '#FF6B1A';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, en.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // spikes
          for (let i = 0; i < 6; i += 1) {
            const a = (i * Math.PI) / 3;
            ctx.fillStyle = '#FF6B1A';
            ctx.beginPath();
            ctx.arc(Math.cos(a) * en.radius, Math.sin(a) * en.radius, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (en.kind === 'sour-drop') {
          ctx.fillStyle = '#4B1F63';
          ctx.strokeStyle = '#141619';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, -en.radius - 4);
          ctx.bezierCurveTo(en.radius * 1.2, 0, en.radius, en.radius, 0, en.radius);
          ctx.bezierCurveTo(-en.radius, en.radius, -en.radius * 1.2, 0, 0, -en.radius - 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F4D03F';
          ctx.beginPath();
          ctx.arc(-6, 3, 3, 0, Math.PI * 2);
          ctx.arc(6, 3, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Wasp Drone with windup ring telegraph
          if (en.telegraphTimer > 0) {
            ctx.strokeStyle = '#E84A1B';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, en.radius + 10 + Math.sin(now * 0.03) * 4, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = '#141619';
          ctx.strokeStyle = '#F4D03F';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 0, en.radius + 4, en.radius - 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          const flap = Math.sin(now * 0.05) * 6;
          ctx.beginPath();
          ctx.ellipse(-4, -14 + flap, 10, 6, -0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Player Asty (exact imported avatar!)
      const pl = sim.player;
      const blinkFlash = pl.invulnTimer > 0 && Math.floor(now / 80) % 2 === 0;
      if (!blinkFlash) {
        // Ground contact shadow
        const shadowScale = Math.max(0.4, 1 - (GROUND_Y - (pl.y + pl.height)) / 320);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(pl.x + pl.width / 2, GROUND_Y + 4, 28 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        const bob = pl.grounded ? Math.sin(now * 0.014) * 2.5 : 0;
        drawAstyOnCanvas(
          ctx,
          astyRef.current,
          pl.x + pl.width / 2,
          pl.y + pl.height / 2 + bob,
          68,
          {
            scaleX: pl.scaleX,
            scaleY: pl.scaleY,
            facing: pl.facing,
            blink: sim.isBlinking,
          },
        );
      }

      // Particles
      for (const pt of sim.particles) {
        if (!pt.active) continue;
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#121417]">
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        <canvas
          ref={canvasRef}
          width={WORLD_W}
          height={WORLD_H}
          data-testid="citrus-run-canvas"
          className="h-full w-full object-cover"
        />

        {/* Minimal Playing HUD */}
        {phase === 'playing' && (
          <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-4 md:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-[#121417]/82 px-4 py-2 text-white shadow-lg">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/65">
                    Score
                  </div>
                  <div className="font-display text-2xl font-extrabold leading-tight tabular-nums">
                    {hudScore.toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-2xl bg-[#121417]/82 px-4 py-2 text-[#F4D03F] shadow-lg">
                  <Coins className="h-5 w-5" />
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-white/65">
                      Coins
                    </div>
                    <div className="font-display text-xl font-extrabold leading-tight tabular-nums">
                      +{hudCoins}
                    </div>
                  </div>
                </div>
                {hudCombo >= 2 && (
                  <div className="rounded-2xl bg-[#FF6B1A] px-3 py-1.5 font-display text-sm font-extrabold text-white shadow-lg">
                    {hudCombo}x
                  </div>
                )}
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                <div
                  className="mr-1 flex items-center gap-1.5 rounded-2xl bg-[#121417]/82 px-3 py-2 shadow-lg"
                  aria-label={`Health ${hudHp} of 3`}
                >
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="h-4 w-4 rounded-full border-2 border-[#121417]"
                      style={{ backgroundColor: i < hudHp ? '#9FD33C' : 'rgba(255,255,255,0.2)' }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={sfxEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleSfx();
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#121417]/82 text-white shadow-lg"
                >
                  {sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Pause game"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    togglePause();
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#121417]/82 text-white shadow-lg"
                >
                  <Pause className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Exit Citrus Run"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onExit();
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B1A] text-white shadow-lg"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-end justify-between">
              <div className="text-xs font-semibold text-white/90 drop-shadow-sm">
                A/D Move · Space Jump (x2) · Shift Dash · Esc Pause
              </div>
              {/* Touch controls for mobile */}
              <div className="pointer-events-auto flex gap-2 md:hidden">
                <button
                  type="button"
                  onPointerDown={() => {
                    simRef.current.jumpJustPressed = true;
                    simRef.current.keys.add('Space');
                  }}
                  onPointerUp={() => simRef.current.keys.delete('Space')}
                  className="rounded-2xl bg-[#FF6B1A] px-5 py-3 text-sm font-extrabold text-white shadow-lg"
                >
                  Jump
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    simRef.current.dashJustPressed = true;
                  }}
                  className="rounded-2xl bg-[#141619] px-4 py-3 text-sm font-extrabold text-[#F4D03F] shadow-lg"
                >
                  Dash
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Title Overlay with Asty Importer */}
        {phase === 'title' && (
          <div className="fixed inset-0 flex flex-col items-center justify-between bg-black/28 p-6 md:p-10">
            <div className="flex w-full max-w-5xl items-center justify-between">
              <div className="font-display text-sm font-bold text-white drop-shadow-sm">
                Citrus Run · Best {bestScore.toLocaleString()}
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playBack();
                  onExit();
                }}
                className="flex items-center gap-2 rounded-2xl bg-[#141619] px-4 py-2 text-xs font-bold text-white"
              >
                <X className="h-4 w-4" />
                Home Menu
              </button>
            </div>

            <div
              className="flex w-full max-w-2xl flex-col items-center gap-5 rounded-[34px] p-7 text-center shadow-2xl md:p-9"
              style={{
                backgroundColor: theme.surfaceElevated,
                color: theme.ink,
                border: `2px solid ${theme.ink}`,
              }}
            >
              <div className="flex items-center gap-4">
                <AstyAvatarSvg asty={activeAsty} size={96} animated />
                <div className="text-left">
                  <h1 className="font-display text-4xl font-extrabold tracking-tight md:text-5xl">
                    Citrus Run
                  </h1>
                  <div className="mt-1 text-sm font-semibold" style={{ color: theme.accent }}>
                    Playing as {activeAsty.name || 'Your Asty'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    setActiveAsty(profileAsty);
                    setImportMsg('Loaded your active profile Asty!');
                  }}
                  className="rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                  style={{
                    backgroundColor: theme.activeChipBg,
                    color: theme.activeChipInk,
                  }}
                >
                  Use My Asty
                </button>
                {PRESET_ASTYS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      setActiveAsty(preset);
                      setImportMsg(`Switched to ${preset.name}.`);
                    }}
                    className="rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                    style={{
                      backgroundColor: theme.bg,
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  >
                    {preset.name.split(' ')[0]}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const file = e.dataTransfer?.files?.[0];
                    if (file) await loadAstyFile(file);
                  }}
                  className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                  style={{ backgroundColor: theme.tertiary, color: '#141619' }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import / Drop .aty
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".aty,.json,text/plain,application/json"
                  onChange={handleImportAstyFile}
                  className="hidden"
                />
              </div>

              {importMsg && (
                <div className="text-xs font-semibold" style={{ color: theme.accent }}>
                  {importMsg}
                </div>
              )}

              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="flex items-center gap-2.5 rounded-2xl px-9 py-4 font-display text-lg font-extrabold shadow-lg transition-transform hover:scale-105 active:scale-95"
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              >
                <Play className="h-5 w-5" />
                Start Run
              </button>
            </div>

            <div className="text-xs font-semibold text-white/90 drop-shadow-sm">
              A/D Move · Space / W Double Jump · Shift Dash · Stomp enemies &amp; collect Citrus Coins
            </div>
          </div>
        )}

        {/* Pause Modal */}
        {phase === 'paused' && (
          <div className="fixed inset-0 flex items-center justify-center bg-black/55 p-6">
            <div
              className="flex w-full max-w-sm flex-col gap-4 rounded-[30px] p-7 text-center shadow-2xl"
              style={{ backgroundColor: theme.surfaceElevated, color: theme.ink }}
            >
              <h2 className="font-display text-3xl font-extrabold">Paused</h2>
              <button
                type="button"
                onClick={togglePause}
                className="rounded-2xl py-3 text-sm font-bold"
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              >
                Resume
              </button>
              <button
                type="button"
                onClick={startGame}
                className="rounded-2xl py-3 text-sm font-bold"
                style={{ backgroundColor: theme.activeChipBg, color: theme.activeChipInk }}
              >
                Restart
              </button>
              <button
                type="button"
                onClick={() => setPhase('title')}
                className="rounded-2xl py-3 text-sm font-semibold"
                style={{ backgroundColor: theme.bg }}
              >
                Switch Asty / Title
              </button>
            </div>
          </div>
        )}

        {/* Game Over Modal */}
        {phase === 'gameover' && (
          <div className="fixed inset-0 flex items-center justify-center bg-black/60 p-6">
            <div
              className="flex w-full max-w-md flex-col items-center gap-5 rounded-[32px] p-8 text-center shadow-2xl"
              style={{ backgroundColor: theme.surfaceElevated, color: theme.ink }}
            >
              <AstyAvatarSvg asty={activeAsty} size={78} />
              <h2 className="font-display text-3xl font-extrabold">Run Complete!</h2>
              <div className="grid w-full grid-cols-3 gap-3">
                <div className="rounded-2xl p-3" style={{ backgroundColor: theme.bg }}>
                  <div className="text-[11px] font-semibold" style={{ color: theme.inkMuted }}>
                    Score
                  </div>
                  <div className="font-display text-xl font-extrabold tabular-nums">
                    {finalStats.score.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-2xl p-3" style={{ backgroundColor: theme.bg }}>
                  <div className="text-[11px] font-semibold" style={{ color: theme.inkMuted }}>
                    Coins
                  </div>
                  <div className="font-display text-xl font-extrabold tabular-nums" style={{ color: theme.accent }}>
                    +{finalStats.coins}
                  </div>
                </div>
                <div className="rounded-2xl p-3" style={{ backgroundColor: theme.bg }}>
                  <div className="text-[11px] font-semibold" style={{ color: theme.inkMuted }}>
                    Best
                  </div>
                  <div className="font-display text-xl font-extrabold tabular-nums">
                    {finalStats.best.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex w-full gap-2.5">
                <button
                  type="button"
                  data-start="true"
                  onClick={startGame}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold"
                  style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
                >
                  <RotateCw className="h-4 w-4" />
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="rounded-2xl px-5 py-3.5 text-sm font-semibold"
                  style={{ backgroundColor: theme.bg }}
                >
                  Home
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
