import type { AsterArchive, EshopItem } from '../types/os';
import { createAsterArchive } from '../utils/asterFormat';
import { IMAGE_ASSETS } from './defaults';

function buildTangySnakeHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Tangy Snake</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #121417; color: #f6f7f2; font-family: system-ui, -apple-system, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; overflow: hidden; }
  .bar { display: flex; gap: 18px; align-items: center; font-weight: 700; font-variant-numeric: tabular-nums; }
  .score { color: #f4d03f; font-size: 20px; }
  canvas { border-radius: 18px; background: #1b1f25; border: 2px solid #ff6b1a; box-shadow: 0 20px 50px rgba(0,0,0,0.45); }
  button { background: #ff6b1a; color: #111315; border: 0; border-radius: 12px; padding: 8px 18px; font-weight: 800; cursor: pointer; }
  small { color: #9ea6b2; }
</style>
</head>
<body>
  <div class="bar">
    <span>Tangy Snake</span>
    <span class="score" id="score">Score: 0</span>
    <button id="restart">Restart</button>
  </div>
  <canvas id="c" width="380" height="380"></canvas>
  <small>Use Arrow keys or WASD to glide and collect mosambi slices.</small>
<script>
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const scoreEl = document.getElementById('score');
const size = 20, cells = 19;
let snake, dir, nextDir, food, score, alive, timer;
function reset() {
  snake = [{x: 9, y: 9}, {x: 8, y: 9}, {x: 7, y: 9}];
  dir = {x: 1, y: 0}; nextDir = {x: 1, y: 0};
  score = 0; alive = true;
  placeFood();
  scoreEl.textContent = 'Score: 0';
  clearInterval(timer);
  timer = setInterval(tick, 115);
  draw();
}
function placeFood() {
  food = { x: Math.floor(Math.random() * cells), y: Math.floor(Math.random() * cells) };
  if (snake.some(s => s.x === food.x && s.y === food.y)) placeFood();
}
function tick() {
  if (!alive) return;
  dir = nextDir;
  const head = { x: (snake[0].x + dir.x + cells) % cells, y: (snake[0].y + dir.y + cells) % cells };
  if (snake.some(s => s.x === head.x && s.y === head.y)) { alive = false; draw(); return; }
  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) {
    score += 10;
    scoreEl.textContent = 'Score: ' + score;
    placeFood();
  } else snake.pop();
  draw();
}
function draw() {
  ctx.fillStyle = '#1b1f25'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#232830';
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) if ((x + y) % 2 === 0) ctx.fillRect(x * size, y * size, size, size);
  ctx.fillStyle = '#9fd33c';
  ctx.beginPath(); ctx.arc(food.x * size + 10, food.y * size + 10, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4d03f';
  ctx.beginPath(); ctx.arc(food.x * size + 10, food.y * size + 10, 4, 0, Math.PI * 2); ctx.fill();
  snake.forEach((seg, i) => {
    ctx.fillStyle = i === 0 ? '#ff6b1a' : (i % 2 === 0 ? '#f4d03f' : '#ff944d');
    ctx.beginPath(); ctx.roundRect(seg.x * size + 1.5, seg.y * size + 1.5, size - 3, size - 3, 6); ctx.fill();
  });
  if (!alive) {
    ctx.fillStyle = 'rgba(18,20,23,0.78)'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#f6f7f2'; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Run Complete!', 190, 180);
    ctx.fillStyle = '#f4d03f'; ctx.font = 'bold 18px system-ui';
    ctx.fillText('Final Score: ' + score, 190, 212);
  }
}
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ((k === 'arrowup' || k === 'w') && dir.y === 0) nextDir = {x: 0, y: -1};
  if ((k === 'arrowdown' || k === 's') && dir.y === 0) nextDir = {x: 0, y: 1};
  if ((k === 'arrowleft' || k === 'a') && dir.x === 0) nextDir = {x: -1, y: 0};
  if ((k === 'arrowright' || k === 'd') && dir.x === 0) nextDir = {x: 1, y: 0};
});
document.getElementById('restart').onclick = reset;
reset();
</script>
</body>
</html>`;
}

function buildPomodoroHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Pomodoro Press</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #fbf7df; color: #141619; font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; }
  .card { width: 340px; background: #fff; border-radius: 28px; padding: 28px; border: 2px solid #141619; text-align: center; box-shadow: 0 24px 60px rgba(20,22,25,0.12); }
  .tabs { display: flex; gap: 6px; background: #f3f0dd; padding: 4px; border-radius: 14px; margin-bottom: 20px; }
  .tabs button { flex: 1; border: 0; padding: 8px; border-radius: 10px; font-weight: 700; background: transparent; cursor: pointer; color: #555; }
  .tabs button.active { background: #141619; color: #f4d03f; }
  .time { font-size: 64px; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: -0.04em; margin: 10px 0 20px; }
  .actions { display: flex; gap: 10px; justify-content: center; }
  .btn { padding: 12px 22px; border-radius: 14px; border: 0; font-weight: 800; cursor: pointer; font-size: 14px; }
  .primary { background: #ff6b1a; color: #fff; }
  .ghost { background: #eef6e4; color: #141619; }
</style>
</head>
<body>
  <div class="card">
    <div style="font-weight:800; font-size:18px; margin-bottom:14px;">Pomodoro Press</div>
    <div class="tabs">
      <button class="active" data-min="25">Focus 25</button>
      <button data-min="5">Break 5</button>
      <button data-min="15">Reset 15</button>
    </div>
    <div class="time" id="display">25:00</div>
    <div class="actions">
      <button class="btn primary" id="toggle">Start</button>
      <button class="btn ghost" id="reset">Reset</button>
    </div>
  </div>
<script>
let base = 25 * 60, left = base, running = false, iv = null;
const disp = document.getElementById('display');
const tog = document.getElementById('toggle');
function render() {
  const m = String(Math.floor(left / 60)).padStart(2, '0');
  const s = String(left % 60).padStart(2, '0');
  disp.textContent = m + ':' + s;
}
function stop() { running = false; clearInterval(iv); iv = null; tog.textContent = 'Start'; }
tog.onclick = () => {
  if (running) { stop(); return; }
  running = true; tog.textContent = 'Pause';
  iv = setInterval(() => {
    if (left > 0) { left--; render(); }
    else { stop(); disp.style.color = '#6da416'; }
  }, 1000);
};
document.getElementById('reset').onclick = () => { stop(); left = base; disp.style.color = '#141619'; render(); };
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  stop(); base = Number(b.dataset.min) * 60; left = base; disp.style.color = '#141619'; render();
});
render();
</script>
</body>
</html>`;
}

function buildMosambiSynthHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Mosambi Synth Pad</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #eef6e4; color: #162013; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
  h2 { margin: 0; font-size: 22px; }
  .grid { display: grid; grid-template-columns: repeat(4, 88px); gap: 12px; }
  .pad { height: 88px; border-radius: 20px; border: 2px solid #162013; font-weight: 800; font-size: 16px; cursor: pointer; transition: transform 80ms ease; }
  .pad:active, .pad.hit { transform: scale(0.92); filter: brightness(1.1); }
</style>
</head>
<body>
  <h2>Mosambi Synth Pad</h2>
  <div class="grid" id="grid"></div>
  <div style="font-size:13px; color:#4e6048;">Tap any citrus pad to play warm chord tones.</div>
<script>
const notes = [
  ['C4', 261.63, '#ff6b1a', '#fff'], ['D4', 293.66, '#f4d03f', '#141619'],
  ['E4', 329.63, '#9fd33c', '#141619'], ['G4', 392.00, '#141619', '#f4d03f'],
  ['A4', 440.00, '#ff8f4a', '#141619'], ['C5', 523.25, '#c7e85a', '#141619'],
  ['D5', 587.33, '#f9df6d', '#141619'], ['E5', 659.25, '#1e2226', '#9fd33c'],
];
let ctx;
function play(freq) {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = 'triangle'; osc.frequency.value = freq;
  g.gain.setValueAtTime(0.001, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + 0.56);
}
const grid = document.getElementById('grid');
notes.forEach(([label, freq, bg, fg]) => {
  const b = document.createElement('button');
  b.className = 'pad'; b.textContent = label;
  b.style.background = bg; b.style.color = fg;
  b.onclick = () => { play(freq); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 120); };
  grid.appendChild(b);
});
</script>
</body>
</html>`;
}

function buildContrastLabHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Contrast Lab</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #f4f6ee; color: #141619; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; }
  .wrap { width: 420px; background: #fff; border: 2px solid #141619; border-radius: 26px; padding: 24px; display: flex; flex-direction: column; gap: 16px; }
  .preview { border-radius: 18px; padding: 26px; text-align: center; font-weight: 800; font-size: 22px; border: 1px solid rgba(0,0,0,0.08); }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  label { font-size: 12px; font-weight: 700; display: flex; flex-direction: column; gap: 6px; }
  input[type=color] { width: 100%; height: 42px; border: 1px solid #ccc; border-radius: 10px; background: transparent; cursor: pointer; }
  .ratio { font-size: 28px; font-weight: 800; font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
  <div class="wrap">
    <div style="font-weight:800; font-size:18px;">Citrus Contrast Lab</div>
    <div class="preview" id="preview">Asterisk 2: Readability Check</div>
    <div class="row">
      <label>Foreground<input type="color" id="fg" value="#141619" /></label>
      <label>Background<input type="color" id="bg" value="#F4D03F" /></label>
    </div>
    <div style="display:flex; justify-content:space-between; align-items:center;">
      <span class="ratio" id="ratio">12.4:1</span>
      <span id="grade" style="font-weight:800;">AAA Pass</span>
    </div>
  </div>
<script>
const fg = document.getElementById('fg'), bg = document.getElementById('bg');
const prev = document.getElementById('preview'), ratioEl = document.getElementById('ratio'), gradeEl = document.getElementById('grade');
function lum(hex) {
  const c = [1,3,5].map(i => parseInt(hex.slice(i, i+2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function update() {
  prev.style.color = fg.value; prev.style.background = bg.value;
  const l1 = lum(fg.value), l2 = lum(bg.value);
  const r = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  ratioEl.textContent = r.toFixed(2) + ':1';
  gradeEl.textContent = r >= 7 ? 'AAA Pass' : (r >= 4.5 ? 'AA Pass' : 'Low Contrast');
}
fg.oninput = update; bg.oninput = update; update();
</script>
</body>
</html>`;
}

function buildOrbitDodgeHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Orbit Dodge</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #0e1013; color: #f6f7f2; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
  canvas { background: #171a1f; border-radius: 20px; border: 2px solid #9fd33c; }
  button { background: #9fd33c; color: #141619; border: 0; border-radius: 10px; padding: 8px 16px; font-weight: 800; cursor: pointer; }
</style>
</head>
<body>
  <div style="display:flex; gap:16px; align-items:center; font-weight:700; font-variant-numeric:tabular-nums;">
    <span>Orbit Dodge</span>
    <span id="sc" style="color:#f4d03f;">0s</span>
    <button id="go">Restart</button>
  </div>
  <canvas id="c" width="380" height="380"></canvas>
  <small style="color:#a1a9b3;">Click or press Space to reverse orbit direction.</small>
<script>
const c = document.getElementById('c'), ctx = c.getContext('2d'), sc = document.getElementById('sc');
let angle = 0, dir = 1, orbs = [], t = 0, alive = true, last = performance.now(), spawn = 0;
function reset() { angle = 0; dir = 1; orbs = []; t = 0; alive = true; spawn = 0; last = performance.now(); }
function flip() { dir *= -1; }
c.onclick = flip;
window.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); if (alive) flip(); else reset(); } });
document.getElementById('go').onclick = reset;
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  if (alive) {
    t += dt; angle += dir * 2.7 * dt; spawn -= dt;
    if (spawn <= 0) {
      spawn = Math.max(0.45, 1.05 - t * 0.015);
      const a = Math.random() * Math.PI * 2;
      orbs.push({ x: 190, y: 190, vx: Math.cos(a) * 145, vy: Math.sin(a) * 145 });
    }
    const px = 190 + Math.cos(angle) * 118, py = 190 + Math.sin(angle) * 118;
    orbs.forEach(o => {
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (Math.hypot(o.x - px, o.y - py) < 20) alive = false;
    });
    orbs = orbs.filter(o => o.x > -20 && o.x < 400 && o.y > -20 && o.y < 400);
    sc.textContent = t.toFixed(1) + 's';
  }
  ctx.fillStyle = '#171a1f'; ctx.fillRect(0,0,380,380);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(190,190,118,0,Math.PI*2); ctx.stroke();
  ctx.fillStyle = '#f4d03f'; ctx.beginPath(); ctx.arc(190,190,22,0,Math.PI*2); ctx.fill();
  orbs.forEach(o => { ctx.fillStyle = '#ff6b1a'; ctx.beginPath(); ctx.arc(o.x,o.y,9,0,Math.PI*2); ctx.fill(); });
  const px = 190 + Math.cos(angle) * 118, py = 190 + Math.sin(angle) * 118;
  ctx.fillStyle = '#9fd33c'; ctx.beginPath(); ctx.roundRect(px-13, py-13, 26, 26, 8); ctx.fill();
  if (!alive) {
    ctx.fillStyle = 'rgba(14,16,19,0.78)'; ctx.fillRect(0,0,380,380);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 24px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Survived ' + t.toFixed(1) + 's', 190, 195);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;
}

function buildUnitConverterHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Citrus Converter</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #f4f6ee; color: #141619; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; }
  .card { width: 390px; background: #fff; border: 2px solid #141619; border-radius: 26px; padding: 24px; display: flex; flex-direction: column; gap: 14px; }
  select, input { width: 100%; padding: 10px 12px; border-radius: 12px; border: 1.5px solid #d5d9d0; font-size: 16px; font-weight: 700; }
  .out { background: #141619; color: #f4d03f; border-radius: 16px; padding: 18px; font-size: 26px; font-weight: 800; font-variant-numeric: tabular-nums; text-align: center; }
</style>
</head>
<body>
  <div class="card">
    <div style="font-weight:800; font-size:18px;">Citrus Unit Converter</div>
    <select id="mode">
      <option value="c2f">Celsius to Fahrenheit</option>
      <option value="km2mi">Kilometers to Miles</option>
      <option value="kg2lb">Kilograms to Pounds</option>
      <option value="px2rem">Pixels to REM (16px base)</option>
    </select>
    <input id="val" type="number" value="24" />
    <div class="out" id="out">75.2 °F</div>
  </div>
<script>
const mode = document.getElementById('mode'), val = document.getElementById('val'), out = document.getElementById('out');
function calc() {
  const n = Number(val.value || 0);
  if (mode.value === 'c2f') out.textContent = (n * 9/5 + 32).toFixed(1) + ' °F';
  if (mode.value === 'km2mi') out.textContent = (n * 0.621371).toFixed(2) + ' mi';
  if (mode.value === 'kg2lb') out.textContent = (n * 2.20462).toFixed(2) + ' lb';
  if (mode.value === 'px2rem') out.textContent = (n / 16).toFixed(3) + ' rem';
}
mode.onchange = calc; val.oninput = calc; calc();
</script>
</body>
</html>`;
}

function buildHabitGroveHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Habit Grove</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #fff9ec; color: #141619; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; }
  .card { width: 380px; background: #fff; border: 2px solid #141619; border-radius: 26px; padding: 24px; display: flex; flex-direction: column; gap: 12px; }
  .item { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; border-radius: 14px; background: #f4f6ee; font-weight: 700; cursor: pointer; }
  .item.done { background: #9fd33c; color: #141619; text-decoration: line-through; }
  .row { display: flex; gap: 8px; }
  input { flex: 1; padding: 10px 12px; border-radius: 12px; border: 1.5px solid #d0d3ca; font-size: 14px; }
  button { background: #ff6b1a; color: #fff; border: 0; border-radius: 12px; padding: 0 16px; font-weight: 800; cursor: pointer; }
</style>
</head>
<body>
  <div class="card">
    <div style="display:flex; justify-content:space-between; align-items:center;">
      <strong style="font-size:18px;">Habit Grove</strong>
      <span id="count" style="font-weight:800; font-variant-numeric:tabular-nums;">1/3 Done</span>
    </div>
    <div id="list" style="display:flex; flex-direction:column; gap:8px;"></div>
    <div class="row">
      <input id="inp" placeholder="Add daily citrus habit..." />
      <button id="add">Add</button>
    </div>
  </div>
<script>
const habits = [
  { label: 'Drink a glass of fresh water', done: true },
  { label: '20 min creative sketch session', done: false },
  { label: 'Take a short sunset walk', done: false },
];
const list = document.getElementById('list'), count = document.getElementById('count');
function render() {
  list.innerHTML = '';
  habits.forEach((h, i) => {
    const d = document.createElement('button');
    d.className = 'item' + (h.done ? ' done' : '');
    d.style.border = '0'; d.style.textAlign = 'left';
    d.textContent = (h.done ? '✓ ' : '○ ') + h.label;
    d.onclick = () => { habits[i].done = !habits[i].done; render(); };
    list.appendChild(d);
  });
  count.textContent = habits.filter(h => h.done).length + '/' + habits.length + ' Done';
}
document.getElementById('add').onclick = () => {
  const v = document.getElementById('inp').value.trim();
  if (!v) return;
  habits.push({ label: v, done: false });
  document.getElementById('inp').value = '';
  render();
};
render();
</script>
</body>
</html>`;
}

function buildAstyPhotoBoothHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Asty Photo Booth</title>
<style>
  * { box-sizing: border-box; }
  :root {
    --aster-bg: #f4f6ee;
    --aster-surface: #ffffff;
    --aster-ink: #121417;
    --aster-muted: #58606a;
    --aster-accent: #ff6b1a;
  }
  html, body { margin: 0; min-height: 100%; background: var(--aster-bg); color: var(--aster-ink); font-family: system-ui, -apple-system, sans-serif; }
  .wrap { max-width: 960px; margin: 0 auto; padding: 20px; display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr); gap: 18px; }
  @media (max-width: 780px) { .wrap { grid-template-columns: 1fr; } }
  .panel { background: var(--aster-surface); border: 1px solid rgba(128,128,128,0.18); border-radius: 24px; padding: 18px; box-shadow: 0 12px 32px rgba(0,0,0,0.08); }
  .stage { position: relative; border-radius: 18px; overflow: hidden; }
  canvas { display: block; width: 100%; height: auto; border-radius: 16px; }
  .flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; transition: opacity 180ms ease; }
  .flash.on { opacity: 0.92; }
  .countdown { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.35); color: #fff; font-size: 68px; font-weight: 900; }
  .countdown.show { display: flex; }
  .controls { display: flex; flex-direction: column; gap: 14px; }
  .lbl { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--aster-muted); margin-bottom: 6px; }
  .row { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { border: 1px solid rgba(128,128,128,0.22); background: var(--aster-bg); color: var(--aster-ink); border-radius: 12px; padding: 7px 11px; font-size: 12px; font-weight: 700; cursor: pointer; }
  .chip.active { background: var(--aster-accent); color: #fff; border-color: var(--aster-accent); }
  input[type=text] { width: 100%; border-radius: 12px; border: 1px solid rgba(128,128,128,0.25); background: var(--aster-bg); color: var(--aster-ink); padding: 9px 12px; font-size: 13px; font-weight: 600; outline: none; }
  .actions { display: flex; gap: 8px; margin-top: 12px; }
  .btn { border: 0; border-radius: 14px; padding: 11px 16px; font-size: 13px; font-weight: 800; cursor: pointer; }
  .btn.primary { flex: 1; background: var(--aster-accent); color: #fff; }
  .btn.dark { background: #141619; color: #f4d03f; }
  .btn.ghost { background: var(--aster-bg); color: var(--aster-ink); border: 1px solid rgba(128,128,128,0.22); }
  .roll { max-width: 960px; margin: 0 auto 20px; padding: 0 20px; }
  .roll-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: 12px; margin-top: 10px; }
  .shot { background: var(--aster-surface); border: 1px solid rgba(128,128,128,0.18); border-radius: 16px; padding: 8px; }
  .shot img { width: 100%; border-radius: 10px; display: block; }
  .shot-bar { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-top: 6px; font-size: 11px; color: var(--aster-muted); }
  .shot-cap { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
  .shot-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .shot-bar button { border: 0; background: transparent; color: var(--aster-accent); font-weight: 800; cursor: pointer; font-size: 11px; padding: 2px 4px; }
  .shot-bar button.rm { color: var(--aster-muted); }
  .btn:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="panel">
      <div class="stage">
        <canvas id="cv" width="760" height="540"></canvas>
        <div class="flash" id="flash"></div>
        <div class="countdown" id="cd">3</div>
      </div>
      <div class="actions">
        <button class="btn primary" id="snap">Snap Photo</button>
        <button class="btn dark" id="timer">3s Timer</button>
        <button class="btn ghost" id="dl">PNG</button>
      </div>
    </div>
    <div class="panel controls">
      <div>
        <div class="lbl">Backdrop Scene</div>
        <div class="row" id="bgs"></div>
      </div>
      <div>
        <div class="lbl">Asty Pose</div>
        <div class="row" id="poses"></div>
      </div>
      <div>
        <div class="lbl">Photo Frame</div>
        <div class="row" id="frames"></div>
      </div>
      <div>
        <div class="lbl">Stickers</div>
        <div class="row" id="stickers"></div>
      </div>
      <div>
        <div class="lbl">Caption</div>
        <input id="cap" type="text" maxlength="38" value="Asty · Star OS" />
      </div>
    </div>
  </div>
  <div class="roll">
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong id="rollTitle">Photo Roll (0)</strong>
          <div style="font-size:12px;color:var(--aster-muted);margin-top:2px;">Snap a photo or use the 3s Timer, then download your roll.</div>
        </div>
        <button class="btn primary" id="dlRoll" disabled style="flex:0 0 auto;padding:9px 14px;font-size:12px;">Download Photo Roll</button>
      </div>
      <div class="roll-grid" id="rollGrid"></div>
    </div>
  </div>
<script>
const BGS = [
  ['citrus', 'Citrus Burst'],
  ['star', 'Star Plaza'],
  ['meadow', 'Mosambi Meadow'],
  ['carbon', 'Carbon Studio'],
  ['cream', 'Cream Polka'],
];
const POSES = [
  ['classic', 'Classic'],
  ['cheer', 'Big Cheer'],
  ['tilt', 'Cool Tilt'],
  ['wink', 'Starry Wink'],
];
const FRAMES = [
  ['polaroid', 'Polaroid'],
  ['star-card', 'Star Card'],
  ['full', 'Full Frame'],
];
const STICKERS = [
  ['stars', '4-Point Stars'],
  ['badge2', 'Badge 2'],
  ['slices', 'Citrus Slices'],
  ['hearts', 'Blush Hearts'],
];
let state = { bg: 'citrus', pose: 'classic', frame: 'polaroid', stickers: new Set(['stars', 'badge2']), cap: 'Asty · Star OS' };
let asty = (window.AsterSDK && AsterSDK.asty.get()) || null;
let astyImg = null;
let shots = [];

function refreshAstyImg() {
  if (!window.AsterSDK) { draw(); return; }
  const a = Object.assign({}, asty || AsterSDK.asty.get() || {});
  if (state.pose === 'wink') a.eyeStyle = 'wink';
  if (state.pose === 'cheer') { a.eyeStyle = 'playful'; a.smirkTilt = 1.3; }
  const svg = AsterSDK.asty.renderSvg(a, 320, { showBackground: false });
  const img = new Image();
  img.onload = () => { astyImg = img; draw(); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function drawFourStar(ctx, x, y, r, color) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.28;
    const ang = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(ang)*rad, Math.sin(ang)*rad);
    else ctx.lineTo(Math.cos(ang)*rad, Math.sin(ang)*rad);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

function draw() {
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  const pad = state.frame === 'full' ? 0 : 28;
  const bot = state.frame === 'polaroid' ? 86 : state.frame === 'star-card' ? 68 : 0;
  if (state.frame !== 'full') {
    ctx.fillStyle = state.frame === 'star-card' ? '#141619' : '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
  }
  const ix = pad, iy = pad, iw = W - pad * 2, ih = H - pad - bot;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(ix, iy, iw, ih, state.frame === 'full' ? 0 : 18);
  ctx.clip();

  if (state.bg === 'star') {
    const g = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
    g.addColorStop(0, '#141726'); g.addColorStop(1, '#262C47');
    ctx.fillStyle = g; ctx.fillRect(ix, iy, iw, ih);
  } else if (state.bg === 'meadow') {
    const g = ctx.createLinearGradient(ix, iy, ix, iy + ih);
    g.addColorStop(0, '#E9F7D4'); g.addColorStop(1, '#9FD33C');
    ctx.fillStyle = g; ctx.fillRect(ix, iy, iw, ih);
  } else if (state.bg === 'carbon') {
    const g = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
    g.addColorStop(0, '#111317'); g.addColorStop(1, '#232832');
    ctx.fillStyle = g; ctx.fillRect(ix, iy, iw, ih);
  } else if (state.bg === 'cream') {
    ctx.fillStyle = '#FFF7E2'; ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = 'rgba(255,107,26,0.16)';
    for (let px = ix + 34; px < ix + iw; px += 64) {
      for (let py = iy + 34; py < iy + ih; py += 64) {
        ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else {
    const g = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
    g.addColorStop(0, '#FFE3B3'); g.addColorStop(0.5, '#F4D03F'); g.addColorStop(1, '#FF6B1A');
    ctx.fillStyle = g; ctx.fillRect(ix, iy, iw, ih);
  }

  ctx.save();
  ctx.translate(ix + iw / 2, iy + ih / 2 + (state.pose === 'cheer' ? -8 : 8));
  if (state.pose === 'tilt') ctx.rotate(-0.12);
  if (state.pose === 'cheer') { ctx.scale(1.1, 1.1); ctx.rotate(0.05); }
  if (astyImg) ctx.drawImage(astyImg, -150, -150, 300, 300);
  ctx.restore();

  if (state.stickers.has('stars')) {
    drawFourStar(ctx, ix + 64, iy + 68, 22, '#F4D03F');
    drawFourStar(ctx, ix + iw - 68, iy + 78, 17, '#FFFFFF');
  }
  if (state.stickers.has('slices')) {
    ctx.fillStyle = '#FF6B1A'; ctx.beginPath(); ctx.arc(ix + 70, iy + ih - 56, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9FD33C'; ctx.beginPath(); ctx.arc(ix + iw - 70, iy + 58, 18, 0, Math.PI * 2); ctx.fill();
  }
  if (state.stickers.has('badge2')) {
    ctx.fillStyle = '#FF6B1A'; ctx.beginPath(); ctx.roundRect(ix + iw - 74, iy + ih - 72, 46, 46, 12); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = '800 24px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('2', ix + iw - 51, iy + ih - 48);
  }
  if (state.stickers.has('hearts')) {
    ctx.fillStyle = '#FF4B6E'; ctx.font = '800 32px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('♥', ix + iw - 122, iy + 72);
    ctx.fillText('♥', ix + 114, iy + ih - 52);
  }
  ctx.restore();

  if (state.frame !== 'full') {
    ctx.fillStyle = state.frame === 'star-card' ? '#FFFFFF' : '#121417';
    ctx.font = '800 22px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(state.cap || 'Asty · Star OS', ix + 6, H - bot / 2 + 12);
    ctx.fillStyle = state.frame === 'star-card' ? '#F4D03F' : '#58606A';
    ctx.font = '700 13px system-ui'; ctx.textAlign = 'right';
    ctx.fillText('ASTERISK 2 · STAR', ix + iw - 6, H - bot / 2 + 12);
  }
}

function renderButtons() {
  const mk = (id, list, cur, onPick) => {
    const el = document.getElementById(id); el.innerHTML = '';
    list.forEach(([k, label]) => {
      const b = document.createElement('button');
      b.className = 'chip' + (cur === k || (cur && cur.has && cur.has(k)) ? ' active' : '');
      b.textContent = label;
      b.onclick = () => onPick(k);
      el.appendChild(b);
    });
  };
  mk('bgs', BGS, state.bg, (k) => { state.bg = k; renderButtons(); draw(); });
  mk('poses', POSES, state.pose, (k) => { state.pose = k; renderButtons(); refreshAstyImg(); });
  mk('frames', FRAMES, state.frame, (k) => { state.frame = k; renderButtons(); draw(); });
  mk('stickers', STICKERS, state.stickers, (k) => {
    if (state.stickers.has(k)) state.stickers.delete(k); else state.stickers.add(k);
    renderButtons(); draw();
  });
}

function triggerDownload(dataUrl, filename) {
  if (window.AsterSDK && AsterSDK.app && AsterSDK.app.downloadDataUrl) {
    AsterSDK.app.downloadDataUrl(dataUrl, filename);
    return;
  }
  const a = document.createElement('a');
  a.download = filename;
  a.href = dataUrl;
  a.click();
}

function downloadPhotoRoll() {
  if (shots.length === 0) return;
  const cols = shots.length <= 1 ? 1 : 2;
  const rows = Math.ceil(shots.length / cols);
  const pad = 28;
  const gap = 20;
  const tileW = 420;
  const tileH = Math.round((540 / 760) * tileW);
  const capH = 34;
  const headH = 74;
  const footH = 40;
  const sheet = document.createElement('canvas');
  sheet.width = pad * 2 + cols * tileW + (cols - 1) * gap;
  sheet.height = headH + pad + rows * (tileH + capH) + (rows - 1) * gap + footH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFF9EC';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.fillStyle = '#141619';
  ctx.font = '800 22px system-ui';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ASTERISK 2 · ASTY PHOTO ROLL', pad, 38);
  ctx.fillStyle = '#FF6B1A';
  ctx.font = '800 14px system-ui';
  ctx.textAlign = 'right';
  ctx.fillText(shots.length + (shots.length === 1 ? ' SHOT' : ' SHOTS'), sheet.width - pad, 38);

  let loaded = 0;
  shots.forEach((shot, idx) => {
    const img = new Image();
    img.onload = img.onerror = () => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = pad + col * (tileW + gap);
      const y = headH + row * (tileH + capH + gap);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(x - 6, y - 6, tileW + 12, tileH + capH + 8, 16);
      ctx.fill();
      if (img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, tileW, tileH, 12);
        ctx.clip();
        ctx.drawImage(img, x, y, tileW, tileH);
        ctx.restore();
      }
      ctx.fillStyle = '#141619';
      ctx.font = '700 14px system-ui';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(shot.cap || ('Snap #' + (idx + 1))).slice(0, 32), x + 4, y + tileH + 17);
      loaded++;
      if (loaded === shots.length) {
        ctx.fillStyle = '#58606A';
        ctx.font = '700 12px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('ASTERISK 2: STAR · ASTY PHOTO BOOTH', sheet.width / 2, sheet.height - 20);
        triggerDownload(sheet.toDataURL('image/png'), 'asty-photo-roll.png');
        if (window.AsterSDK && AsterSDK.app) AsterSDK.app.notify('Downloaded Photo Roll!');
      }
    };
    img.src = shot.url;
  });
}

function renderRoll() {
  document.getElementById('rollTitle').textContent = 'Photo Roll (' + shots.length + ')';
  const dlRollBtn = document.getElementById('dlRoll');
  if (dlRollBtn) dlRollBtn.disabled = shots.length === 0;
  const grid = document.getElementById('rollGrid'); grid.innerHTML = '';
  shots.forEach((s, idx) => {
    const card = document.createElement('div'); card.className = 'shot';
    const img = document.createElement('img'); img.src = s.url; img.alt = s.cap;
    const bar = document.createElement('div'); bar.className = 'shot-bar';
    const cap = document.createElement('span'); cap.className = 'shot-cap'; cap.textContent = s.cap;
    const actions = document.createElement('div'); actions.className = 'shot-actions';
    const dlShot = document.createElement('button'); dlShot.textContent = 'Download';
    dlShot.setAttribute('aria-label', 'Download ' + (s.cap || ('photo ' + (idx + 1))));
    dlShot.onclick = () => {
      triggerDownload(s.url, (s.cap || 'asty-snap-' + (idx + 1)) + '.png');
      if (window.AsterSDK && AsterSDK.app) AsterSDK.app.notify('Downloaded photo!');
    };
    const del = document.createElement('button'); del.className = 'rm'; del.textContent = 'Remove';
    del.onclick = () => {
      shots.splice(idx, 1);
      if (window.AsterSDK) AsterSDK.memory.set('photos', shots);
      renderRoll();
    };
    actions.append(dlShot, del);
    bar.append(cap, actions); card.append(img, bar); grid.appendChild(card);
  });
}

function snapNow() {
  const fl = document.getElementById('flash'); fl.classList.add('on');
  setTimeout(() => fl.classList.remove('on'), 180);
  if (window.AsterSDK && AsterSDK.audio) AsterSDK.audio.playTone(880, 0.08, 'triangle');
  if (window.AsterSDK && AsterSDK.app) AsterSDK.app.notify('Photo saved to Roll & File Manager!');
  const url = document.getElementById('cv').toDataURL('image/png');
  const capLabel = state.cap || 'Asty · Star OS';
  shots.unshift({ url, cap: capLabel });
  shots = shots.slice(0, 8);
  if (window.AsterSDK && AsterSDK.memory) AsterSDK.memory.set('photos', shots);
  if (window.AsterSDK && AsterSDK.app && AsterSDK.app.savePhoto) {
    AsterSDK.app.savePhoto(url, capLabel + '.png');
  }
  renderRoll();
}

let timerActive = false;
document.getElementById('snap').onclick = snapNow;
document.getElementById('timer').onclick = () => {
  if (timerActive) return;
  timerActive = true;
  document.getElementById('timer').disabled = true;
  document.getElementById('snap').disabled = true;
  const cd = document.getElementById('cd'); let n = 3; cd.textContent = '3'; cd.classList.add('show');
  const iv = setInterval(() => {
    n--;
    if (n > 0) { cd.textContent = String(n); }
    else {
      clearInterval(iv);
      cd.classList.remove('show');
      timerActive = false;
      document.getElementById('timer').disabled = false;
      document.getElementById('snap').disabled = false;
      snapNow();
    }
  }, 850);
};
document.getElementById('dl').onclick = () => {
  triggerDownload(document.getElementById('cv').toDataURL('image/png'), (state.cap || 'asty-photo-booth') + '.png');
};
document.getElementById('dlRoll').onclick = downloadPhotoRoll;
document.getElementById('cap').oninput = (e) => { state.cap = e.target.value; draw(); };

renderButtons();
refreshAstyImg();
renderRoll();
if (window.AsterSDK) {
  if (AsterSDK.asty && AsterSDK.asty.onUpdate) {
    AsterSDK.asty.onUpdate((next) => { asty = next; refreshAstyImg(); });
  }
  if (AsterSDK.memory && AsterSDK.memory.onSync) {
    AsterSDK.memory.onSync((entries) => { if (Array.isArray(entries.photos)) { shots = entries.photos; renderRoll(); } });
  }
}
</script>
</body>
</html>`;
}

function makeArchive(
  id: string,
  title: string,
  category: 'game' | 'app' | 'utility',
  accent: string,
  icon: string,
  author: string,
  version: string,
  price: number,
  description: string,
  html: string,
  modules?: string[],
): AsterArchive {
  return createAsterArchive({
    metadata: {
      id,
      title,
      version,
      author,
      category,
      accent,
      icon,
      permissions: ['sandbox-scripts'],
      ...(modules?.length ? { modules } : {}),
      description,
      price,
    },
    html,
    source: 'eshop',
  });
}

export const ESHOP_CATALOG: EshopItem[] = [
  {
    id: 'tangy-snake',
    title: 'Tangy Snake',
    subtitle: 'Arcade mosambi chaser',
    category: 'game',
    price: 200,
    accent: '#FF6B1A',
    accentSecondary: '#9FD33C',
    author: 'Citrus Play Lab',
    version: '1.4.0',
    rating: '4.9',
    sizeLabel: '18 KB .ast',
    description:
      'Glide smoothly through a matte-carbon arena harvesting bright mosambi slices. Runs completely inside Asterisk 2 sandbox mode.',
    highlights: ['Smooth rounded visuals', 'Wrap-around arena', 'Instant restart'],
    iconName: 'gamepad',
    artworkUrl: IMAGE_ASSETS.gameBackdrop,
    buildArchive: () =>
      makeArchive(
        'tangy-snake',
        'Tangy Snake',
        'game',
        '#FF6B1A',
        'gamepad',
        'Citrus Play Lab',
        '1.4.0',
        200,
        'Glide smoothly through a matte-carbon arena harvesting bright mosambi slices.',
        buildTangySnakeHtml(),
      ),
  },
  {
    id: 'orbit-dodge',
    title: 'Orbit Dodge',
    subtitle: 'One-button reflex game',
    category: 'game',
    price: 250,
    accent: '#9FD33C',
    accentSecondary: '#141619',
    author: 'Zest Arcade',
    version: '1.2.0',
    rating: '4.8',
    sizeLabel: '14 KB .ast',
    description:
      'Flip your orbital direction with a tap or Spacebar to weave past glowing tangerine flares radiating from the lemon core.',
    highlights: ['Space or click controls', 'Progressive speed', 'Zero clutter HUD'],
    iconName: 'compass',
    buildArchive: () =>
      makeArchive(
        'orbit-dodge',
        'Orbit Dodge',
        'game',
        '#9FD33C',
        'compass',
        'Zest Arcade',
        '1.2.0',
        250,
        'Flip your orbital direction with a tap or Spacebar to weave past glowing tangerine flares.',
        buildOrbitDodgeHtml(),
      ),
  },
  {
    id: 'mosambi-synth',
    title: 'Mosambi Synth Pad',
    subtitle: '8-pad chord instrument',
    category: 'app',
    price: 300,
    accent: '#9FD33C',
    accentSecondary: '#F4D03F',
    author: 'Citrus Audio Co.',
    version: '2.0.1',
    rating: '5.0',
    sizeLabel: '16 KB .ast',
    description:
      'A tactile 8-pad triangle synthesizer tuned to a bright C-major pentatonic scale for instant melodies.',
    highlights: ['Zero-latency Web Audio', 'Citrus color-coded keys', 'Downloadable .ast'],
    iconName: 'music',
    artworkUrl: IMAGE_ASSETS.musicArt,
    buildArchive: () =>
      makeArchive(
        'mosambi-synth',
        'Mosambi Synth Pad',
        'app',
        '#9FD33C',
        'music',
        'Citrus Audio Co.',
        '2.0.1',
        300,
        'A tactile 8-pad triangle synthesizer tuned to a bright C-major pentatonic scale.',
        buildMosambiSynthHtml(),
      ),
  },
  {
    id: 'pomodoro-press',
    title: 'Pomodoro Press',
    subtitle: 'Crisp focus timer app',
    category: 'app',
    price: 150,
    accent: '#F4D03F',
    accentSecondary: '#FF6B1A',
    author: 'Squeeze Tools',
    version: '1.1.0',
    rating: '4.9',
    sizeLabel: '12 KB .ast',
    description:
      'Stay locked in with 25-minute Focus sessions, 5-minute Breaks, and 15-minute Resets styled in Lemon Zest.',
    highlights: ['Tabular countdown digits', 'Three focus modes', 'Sandbox safe'],
    iconName: 'clock',
    buildArchive: () =>
      makeArchive(
        'pomodoro-press',
        'Pomodoro Press',
        'app',
        '#F4D03F',
        'clock',
        'Squeeze Tools',
        '1.1.0',
        150,
        'Stay locked in with 25-minute Focus sessions, 5-minute Breaks, and 15-minute Resets.',
        buildPomodoroHtml(),
      ),
  },
  {
    id: 'habit-grove',
    title: 'Habit Grove',
    subtitle: 'Daily checklist tracker',
    category: 'app',
    price: 0,
    accent: '#FF6B1A',
    accentSecondary: '#F4D03F',
    author: 'Asterisk Team',
    version: '1.0.0',
    rating: '4.9',
    sizeLabel: '11 KB .ast',
    description:
      'Free starter Aster app. Add and tick off simple daily habits in a warm, distraction-free card.',
    highlights: ['Free starter app', 'Add custom items', 'Instant download'],
    iconName: 'check',
    buildArchive: () =>
      makeArchive(
        'habit-grove',
        'Habit Grove',
        'app',
        '#FF6B1A',
        'check',
        'Asterisk Team',
        '1.0.0',
        0,
        'Add and tick off simple daily habits in a warm, distraction-free card.',
        buildHabitGroveHtml(),
      ),
  },
  {
    id: 'contrast-lab',
    title: 'Contrast Lab',
    subtitle: 'WCAG color checker',
    category: 'utility',
    price: 120,
    accent: '#141619',
    accentSecondary: '#F4D03F',
    author: 'Citrus Dev Utilities',
    version: '1.3.0',
    rating: '4.9',
    sizeLabel: '10 KB .ast',
    description:
      'Verify foreground and background luminance contrast ratios for AA and AAA legibility in real time.',
    highlights: ['Live ratio readout', 'AA / AAA pass grading', 'Color pickers'],
    iconName: 'sliders',
    artworkUrl: IMAGE_ASSETS.asterArt,
    buildArchive: () =>
      makeArchive(
        'contrast-lab',
        'Contrast Lab',
        'utility',
        '#141619',
        'sliders',
        'Citrus Dev Utilities',
        '1.3.0',
        120,
        'Verify foreground and background luminance contrast ratios for AA and AAA legibility.',
        buildContrastLabHtml(),
      ),
  },
  {
    id: 'unit-converter',
    title: 'Citrus Converter',
    subtitle: 'Quick unit utility',
    category: 'utility',
    price: 0,
    accent: '#141619',
    accentSecondary: '#9FD33C',
    author: 'Asterisk Team',
    version: '1.0.2',
    rating: '4.7',
    sizeLabel: '9 KB .ast',
    description:
      'Free handy converter for Celsius/Fahrenheit, Kilometers/Miles, Kilograms/Pounds, and Pixels/REM.',
    highlights: ['Free utility', 'Instant math', 'Clean tabular readout'],
    iconName: 'calculator',
    buildArchive: () =>
      makeArchive(
        'unit-converter',
        'Citrus Converter',
        'utility',
        '#141619',
        'calculator',
        'Asterisk Team',
        '1.0.2',
        0,
        'Free handy converter for Celsius/Fahrenheit, km/mi, kg/lb, and px/rem.',
        buildUnitConverterHtml(),
      ),
  },
  {
    id: 'asty-photo-booth',
    title: 'Asty Photo Booth',
    subtitle: 'Snaps, frames & stickers',
    category: 'app',
    price: 0,
    accent: '#FF6B1A',
    accentSecondary: '#F4D03F',
    author: 'Asterisk Team',
    version: '1.2.0',
    rating: '5.0',
    sizeLabel: '22 KB .ast',
    description:
      'Pose your active Asty with backdrops, frames, stickers, 3s shutter countdown, Photo Roll download, and automatic File Manager storage.',
    highlights: ['Live Asty SDK sync', 'Auto-saves to File Manager', 'Download full Photo Roll'],
    iconName: 'camera',
    artworkUrl: IMAGE_ASSETS.sketchArt,
    buildArchive: () =>
      makeArchive(
        'asty-photo-booth',
        'Asty Photo Booth',
        'app',
        '#FF6B1A',
        'camera',
        'Asterisk Team',
        '1.2.0',
        0,
        'Pose your active Asty with backdrops, frames, stickers, 3s timer, Photo Roll & File Manager sync.',
        buildAstyPhotoBoothHtml(),
        ['import-asty', 'theme-sync', 'audio-fx', 'app-memory'],
      ),
  },
];

export const SAMPLE_ASTER_TEMPLATE = createAsterArchive({
  metadata: {
    id: 'citrus-greeting-card',
    title: 'Citrus Greeting',
    version: '1.0.0',
    author: 'Your Brand',
    category: 'app',
    accent: '#FF6B1A',
    icon: 'sparkles',
    permissions: ['sandbox-scripts'],
    description: 'Editable sample Aster (.ast) app showing .amd metadata and sandboxed HTML.',
  },
  html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Citrus Greeting</title>
<style>
  html, body { margin: 0; height: 100%; font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; background: #fbf7df; color: #141619; }
  .card { background: #ffffff; border: 2px solid #141619; border-radius: 28px; padding: 32px; max-width: 400px; text-align: center; box-shadow: 0 24px 60px rgba(20,22,25,0.12); }
  h1 { margin: 0 0 8px; font-size: 28px; }
  p { margin: 0 0 18px; color: #58606a; line-height: 1.5; }
  button { background: #ff6b1a; color: #fff; border: 0; border-radius: 14px; padding: 12px 22px; font-weight: 800; font-size: 14px; cursor: pointer; }
</style>
</head>
<body>
  <div class="card">
    <h1>Hello from Citrus!</h1>
    <p>This app is running inside a secure Asterisk 2 sandbox loaded straight from a custom <strong>.ast</strong> archive.</p>
    <button id="btn">Tap counter: 0</button>
  </div>
<script>
  let count = 0;
  document.getElementById('btn').onclick = (e) => {
    count += 1;
    e.target.textContent = 'Tap counter: ' + count;
  };
</script>
</body>
</html>`,
  source: 'studio',
});
