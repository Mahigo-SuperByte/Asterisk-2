import type { AsterArchive, AsterCategory } from '../types/os';
import { createAsterArchive } from '../utils/asterFormat';
import type { AsterModuleId } from '../utils/asterModules';

export type TemplateFamily = 'asty' | 'games' | 'utilities' | 'creative' | 'brand';

export interface AsterTemplate {
  id: string;
  title: string;
  family: TemplateFamily;
  category: AsterCategory;
  accent: string;
  accentSecondary: string;
  bgTint: string;
  icon: string;
  modules: AsterModuleId[];
  description: string;
  tags: string[];
  buildArchive: () => AsterArchive;
}

const PALETTES = [
  { name: 'Citrus Pop', accent: '#FF6B1A', sec: '#F4D03F', bg: '#FFF7E8', ink: '#141619' },
  { name: 'Mosambi Fresh', accent: '#79B621', sec: '#C7E85A', bg: '#F2F9E4', ink: '#182410' },
  { name: 'Lemon Fizz', accent: '#E0B400', sec: '#FFF0A5', bg: '#FFFBE6', ink: '#241F08' },
  { name: 'Blood Orange', accent: '#E84A1B', sec: '#FFAD85', bg: '#FFF1EC', ink: '#22120E' },
  { name: 'Midnight Carbon', accent: '#FF6B1A', sec: '#F4D03F', bg: '#15181D', ink: '#F6F7F2' },
  { name: 'Sky Fizz', accent: '#258CE0', sec: '#9FD6FF', bg: '#EEF7FF', ink: '#0E2030' },
  { name: 'Berry Peel', accent: '#D13B82', sec: '#FFB3D6', bg: '#FFF0F7', ink: '#28101C' },
  { name: 'Mint Leaf', accent: '#1F9E75', sec: '#9BEAD0', bg: '#ECFAF4', ink: '#0D261D' },
  { name: 'Espresso Gold', accent: '#C98A1A', sec: '#FFE1A3', bg: '#211B16', ink: '#FAF3E7' },
  { name: 'Tangerine Glass', accent: '#FF7D2E', sec: '#9FD33C', bg: '#F6F7F2', ink: '#121417' },
] as const;

const ASTY_ARCHETYPES = [
  { slug: 'greeting', label: 'Greeting Card', desc: 'Interactive Asty greeting card with confetti tap counter and live avatar render.' },
  { slug: 'business-card', label: 'Creator Card', desc: 'Personal branding card displaying your live Asty avatar and quick copy tagline.' },
  { slug: 'mood-board', label: 'Mood Check-In', desc: 'Playful daily mood selector paired with your Asty face and sound chimes.' },
  { slug: 'dance-stage', label: 'Bounce Stage', desc: 'Interactive stage where tapping makes your Asty bounce with spring physics.' },
  { slug: 'badge-maker', label: 'Badge Frame', desc: 'Framed collector badge showcasing your imported Asty and custom role.' },
  { slug: 'cheer-counter', label: 'Cheer Meter', desc: 'Tap to cheer your Asty up and trigger chime celebrations every 10 taps.' },
  { slug: 'sticker-wall', label: 'Sticker Stamp', desc: 'Stamp copies of your live Asty across an interactive digital wall.' },
  { slug: 'story-cover', label: 'Story Cover', desc: 'Shareable social card template starring your active Asty avatar.' },
  { slug: 'spin-wheel', label: 'Idea Spinner', desc: 'Decision wheel framed beside your Asty to pick creative ideas.' },
  { slug: 'welcome-kiosk', label: 'Welcome Banner', desc: 'Live kiosk greeting screen personalized with your synced Asty.' },
] as const;

const GAME_ARCHETYPES = [
  { slug: 'tap-blitz', label: 'Tap Blitz', desc: 'Race the clock to score as many citrus taps as possible with audio pops.' },
  { slug: 'reaction-test', label: 'Reflex Check', desc: 'Wait for the citrus flash and tap instantly to record your reaction time in ms.' },
  { slug: 'dice-duel', label: 'Dice Roller', desc: 'Roll animated citrus dice with instant total history and synth chimes.' },
  { slug: 'high-low', label: 'High-Low Guess', desc: 'Guess whether the next lucky number is higher or lower to build a streak.' },
  { slug: 'color-match', label: 'Hue Rush', desc: 'Tap the matching color swatch before your combo streak resets.' },
  { slug: 'target-pop', label: 'Target Pop', desc: 'Catch moving citrus orbs across a crisp arena and beat your best score.' },
  { slug: 'coin-flip', label: 'Citrus Flip', desc: 'Fast heads-or-tails coin toss with streak counter and chime feedback.' },
  { slug: 'number-pad', label: 'Lucky Guess', desc: 'Find the hidden number between 1 and 50 with warmer/colder hints.' },
  { slug: 'rhythm-tap', label: 'Beat Tapper', desc: 'Tap along with pulsing notes to keep your tempo locked in.' },
  { slug: 'memory-spark', label: 'Sequence Pop', desc: 'Repeat the flashing citrus pad sequence as it grows longer each round.' },
] as const;

const UTILITY_ARCHETYPES = [
  { slug: 'focus-timer', label: 'Focus Timer', desc: 'Clean Pomodoro-style focus timer with start, pause, reset, and completion chime.' },
  { slug: 'tip-splitter', label: 'Tip Splitter', desc: 'Calculate bill total, tip percentage, and per-person split instantaneously.' },
  { slug: 'unit-swap', label: 'Unit Converter', desc: 'Fast conversion between km/mi, kg/lb, and °C/°F inside a tidy card.' },
  { slug: 'word-count', label: 'Text Counter', desc: 'Live character, word, sentence, and reading-time estimator for drafts.' },
  { slug: 'habit-ring', label: 'Habit Tracker', desc: 'Check off daily goals and watch your completion counter climb smoothly.' },
  { slug: 'breath-pace', label: 'Breath Pacer', desc: 'Calm inhale/hold/exhale visual guide with gentle animated scaling.' },
  { slug: 'percent-calc', label: 'Percent Helper', desc: 'Instant percentage-of and discount math calculator.' },
  { slug: 'random-pick', label: 'Choice Picker', desc: 'Paste options separated by commas and let Citrus OS pick one fairly.' },
  { slug: 'tally-pad', label: 'Multi Counter', desc: 'Increment, decrement, and reset a clean high-contrast tally counter.' },
  { slug: 'quick-list', label: 'Checklist Pad', desc: 'Add, toggle, and clear crisp action items right inside the sandbox.' },
] as const;

const CREATIVE_ARCHETYPES = [
  { slug: 'synth-keys', label: 'Synth Pad', desc: 'Playable 8-key citrus Web Audio synthesizer with clean tactile buttons.' },
  { slug: 'drum-pads', label: 'Beat Pads', desc: 'Tap 6 punchy synth drum pads to jam quick loops offline.' },
  { slug: 'gradient-lab', label: 'Gradient Lab', desc: 'Preview and randomize vibrant CSS gradients with live hex code copy.' },
  { slug: 'pixel-grid', label: 'Pixel Board', desc: 'Interactive 8×8 pixel art grid with selectable citrus swatches.' },
  { slug: 'burst-canvas', label: 'Burst Canvas', desc: 'Tap anywhere on a retina Canvas 2D surface to launch particle bursts.' },
  { slug: 'type-tester', label: 'Type Preview', desc: 'Live headline size, weight, and tracking tester for branding work.' },
  { slug: 'swatch-mix', label: 'Palette Studio', desc: 'Generate harmonious color triads with one click and view hex values.' },
  { slug: 'chord-grid', label: 'Chord Player', desc: 'Trigger warm major, minor, and citrus seventh chords via Web Audio.' },
  { slug: 'pattern-tile', label: 'Pattern Grid', desc: 'Toggle geometric dot and diamond motifs inside an art canvas.' },
  { slug: 'bell-chimes', label: 'Zen Chimes', desc: 'Tap soothing pentatonic chime pads tuned to a bright citrus scale.' },
] as const;

const BRAND_ARCHETYPES = [
  { slug: 'link-hub', label: 'Link Hub', desc: 'Clean personal links page styled with Citrus OS theme variables.' },
  { slug: 'bio-card', label: 'Bio Card', desc: 'Compact creator bio showcasing your imported Asty and signature tagline.' },
  { slug: 'launch-note', label: 'Launch Banner', desc: 'Product launch announcement card with interactive RSVP counter.' },
  { slug: 'changelog', label: 'Release Log', desc: 'Minimal version release feed with expandable feature highlights.' },
  { slug: 'event-invite', label: 'Event Invite', desc: 'Crisp invite card with live interested counter and confetti pop.' },
  { slug: 'quote-card', label: 'Quote Poster', desc: 'Tap to cycle inspiring maker quotes inside a polished poster frame.' },
  { slug: 'pricing-card', label: 'Plan Card', desc: 'Interactive monthly/yearly toggle for a clean creator pricing card.' },
  { slug: 'status-tile', label: 'Project Pulse', desc: 'Track active milestone progress with tactile bump buttons.' },
  { slug: 'faq-stack', label: 'FAQ Card', desc: 'Smooth accordion Q&A card for product or portfolio visitors.' },
  { slug: 'newsletter', label: 'Digest Preview', desc: 'Warm reader card with interactive bookmark/like counter.' },
] as const;

function baseShell(
  title: string,
  p: (typeof PALETTES)[number],
  bodyHtml: string,
  scriptJs: string,
): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title}</title>
<style>
  :root { --aster-bg: ${p.bg}; --aster-ink: ${p.ink}; --aster-accent: ${p.accent}; --aster-secondary: ${p.sec}; }
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--aster-bg);color:var(--aster-ink);font-family:system-ui,-apple-system,sans-serif}
  .card{width:100%;max-width:440px;border-radius:28px;padding:26px;background:rgba(255,255,255,${p.bg === '#15181D' || p.bg === '#211B16' ? '0.09' : '0.88'});border:1px solid rgba(128,128,128,0.22);box-shadow:0 18px 40px rgba(0,0,0,0.12);text-align:center}
  h1{margin:6px 0 4px;font-size:22px;letter-spacing:-0.02em}
  p{margin:0 0 16px;font-size:13px;opacity:0.78;line-height:1.45}
  .btn{border:0;border-radius:14px;padding:11px 18px;font-weight:700;font-size:13px;cursor:pointer;background:var(--aster-accent);color:#fff;box-shadow:0 3px 0 rgba(0,0,0,0.22);transition:transform 120ms}
  .btn:active{transform:translateY(2px)}
  .btn-sec{background:var(--aster-secondary);color:#141619}
  .row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center}
  .stat{font-size:32px;font-weight:800;margin:8px 0;font-variant-numeric:tabular-nums}
  input,textarea{width:100%;padding:10px 12px;border-radius:12px;border:1px solid rgba(128,128,128,0.3);background:rgba(255,255,255,0.8);color:#141619;font-size:13px;margin-bottom:10px}
</style>
</head>
<body>
<div class="card">
${bodyHtml}
</div>
<script>
${scriptJs}
</script>
</body>
</html>`;
}

function buildAstyHtml(title: string, slug: string, desc: string, p: (typeof PALETTES)[number], variant: number): string {
  if (slug === 'sticker-wall') {
    return baseShell(
      title,
      p,
      `<div style="font-size:11px;font-weight:700;color:${p.accent}">ASTY MODULE · ${p.name}</div>
       <h1>${title}</h1><p>${desc}</p>
       <div id="wall" style="position:relative;height:180px;border-radius:20px;border:1px dashed rgba(128,128,128,0.4);overflow:hidden;margin-bottom:12px;cursor:pointer"></div>
       <div class="row"><button class="btn" id="clear">Clear Wall</button><span id="cnt" style="font-size:12px;font-weight:700">0 stamps</span></div>`,
      `var wall=document.getElementById('wall'),cnt=document.getElementById('cnt'),n=0;
       wall.addEventListener('click',function(e){
         var r=wall.getBoundingClientRect();
         var d=document.createElement('div');
         d.style.cssText='position:absolute;left:'+(e.clientX-r.left-28)+'px;top:'+(e.clientY-r.top-28)+'px;pointer-events:none';
         d.innerHTML=window.AsteriskModules.asty.renderSvg(null,56,{showBackground:false});
         wall.appendChild(d); window.AsteriskModules.motion.pop(d); window.AsteriskModules.audio.playPop();
         cnt.textContent=(++n)+' stamps';
       });
       document.getElementById('clear').onclick=function(){wall.innerHTML='';n=0;cnt.textContent='0 stamps';};`,
    );
  }
  const messages = [
    'Fresh from Citrus OS!',
    'High five from your Asty!',
    'Ready to build something fun.',
    'Play, create, and stay zesty.',
    'Custom .ast module active!',
  ];
  const initialMsg = messages[variant % messages.length];
  return baseShell(
    title,
    p,
    `<div style="font-size:11px;font-weight:700;color:${p.accent}">IMPORT ASTY TO RENDER · ${p.name}</div>
     <div id="asty-slot" style="margin:12px auto;display:flex;justify-content:center;min-height:132px;align-items:center"></div>
     <h1 id="heading">${title}</h1>
     <p id="sub">${initialMsg} ${desc}</p>
     <div class="row">
       <button class="btn" id="tap">Cheer Asty (0)</button>
       <button class="btn btn-sec" id="chime">Play Chime</button>
     </div>`,
    `var slot=document.getElementById('asty-slot'),tap=document.getElementById('tap'),n=0;
     function paint(){window.AsteriskModules.asty.mount(slot,132);}
     paint();
     window.AsteriskModules.asty.onUpdate(function(a){
       paint();
       if(a&&a.name) document.getElementById('heading').textContent=a.name+' · ${title.replace(/'/g, '')}';
     });
     tap.onclick=function(){
       n++; tap.textContent='Cheer Asty ('+n+')';
       window.AsteriskModules.motion.pop(slot);
       window.AsteriskModules.audio.playPop();
       if(n%10===0) window.AsteriskModules.audio.playWin();
     };
     document.getElementById('chime').onclick=function(){window.AsteriskModules.audio.playChime();};`,
  );
}

function buildGameHtml(title: string, slug: string, desc: string, p: (typeof PALETTES)[number], variant: number): string {
  if (slug === 'dice-duel') {
    return baseShell(
      title,
      p,
      `<div style="font-size:11px;font-weight:700;color:${p.accent}">MINI-GAME · ${p.name}</div>
       <h1>${title}</h1><p>${desc}</p>
       <div class="stat" id="val">6 · 6</div>
       <button class="btn" id="roll">Roll Citrus Dice</button>
       <div id="hist" style="margin-top:12px;font-size:12px;opacity:0.75">Total: 12</div>`,
      `var val=document.getElementById('val'),hist=document.getElementById('hist'),rolls=0;
       document.getElementById('roll').onclick=function(){
         var a=1+Math.floor(Math.random()*6),b=1+Math.floor(Math.random()*6);
         val.textContent=a+' · '+b; rolls++;
         hist.textContent='Total: '+(a+b)+' · Roll #'+rolls;
         window.AsteriskModules.motion.pop(val); window.AsteriskModules.audio.playPop();
       };`,
    );
  }
  const target = 10 + (variant % 5) * 5;
  return baseShell(
    title,
    p,
    `<div style="font-size:11px;font-weight:700;color:${p.accent}">MINI-GAME · ${p.name}</div>
     <h1>${title}</h1><p>${desc}</p>
     <div class="stat" id="score">0 / ${target}</div>
     <div class="row">
       <button class="btn" id="play">Tap Citrus!</button>
       <button class="btn btn-sec" id="reset">Reset</button>
     </div>
     <div id="best" style="margin-top:12px;font-size:12px;opacity:0.75">Tap ${target} times to win!</div>`,
    `var s=0,goal=${target},el=document.getElementById('score'),msg=document.getElementById('best');
     document.getElementById('play').onclick=function(){
       if(s>=goal) return;
       s++; el.textContent=s+' / '+goal;
       window.AsteriskModules.memory.set('score',s);
       window.AsteriskModules.motion.pop(el);
       if(s>=goal){msg.textContent='Winner! Citrus goal reached!';window.AsteriskModules.audio.playWin();}
       else{window.AsteriskModules.audio.playPop();}
     };
     document.getElementById('reset').onclick=function(){s=0;el.textContent='0 / '+goal;msg.textContent='Tap '+goal+' times to win!';};`,
  );
}

function buildUtilityHtml(title: string, slug: string, desc: string, p: (typeof PALETTES)[number], variant: number): string {
  if (slug === 'focus-timer') {
    const mins = 5 + (variant % 6) * 5;
    return baseShell(
      title,
      p,
      `<div style="font-size:11px;font-weight:700;color:${p.accent}">UTILITY · ${p.name}</div>
       <h1>${title}</h1><p>${desc}</p>
       <div class="stat" id="clk">${String(mins).padStart(2, '0')}:00</div>
       <div class="row">
         <button class="btn" id="go">Start</button>
         <button class="btn btn-sec" id="rst">Reset</button>
       </div>`,
      `var total=${mins}*60,left=total,t=null,clk=document.getElementById('clk'),go=document.getElementById('go');
       function draw(){var m=Math.floor(left/60),s=left%60;clk.textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');}
       go.onclick=function(){
         if(t){clearInterval(t);t=null;go.textContent='Start';return;}
         go.textContent='Pause';
         t=setInterval(function(){left=Math.max(0,left-1);draw();if(left===0){clearInterval(t);t=null;go.textContent='Start';window.AsteriskModules.audio.playWin();}},1000);
       };
       document.getElementById('rst').onclick=function(){clearInterval(t);t=null;left=total;go.textContent='Start';draw();};`,
    );
  }
  if (slug === 'word-count') {
    return baseShell(
      title,
      p,
      `<div style="font-size:11px;font-weight:700;color:${p.accent}">UTILITY · ${p.name}</div>
       <h1>${title}</h1><p>${desc}</p>
       <textarea id="txt" rows="5" placeholder="Start typing or paste text..."></textarea>
       <div class="stat" id="out" style="font-size:20px">0 words · 0 chars</div>`,
      `var txt=document.getElementById('txt'),out=document.getElementById('out');
       txt.oninput=function(){var v=txt.value.trim();var w=v?v.split(/\\s+/).length:0;out.textContent=w+' words · '+txt.value.length+' chars';};`,
    );
  }
  return baseShell(
    title,
    p,
    `<div style="font-size:11px;font-weight:700;color:${p.accent}">UTILITY · ${p.name}</div>
     <h1>${title}</h1><p>${desc}</p>
     <div class="stat" id="num">0</div>
     <div class="row">
       <button class="btn btn-sec" id="minus">-1</button>
       <button class="btn" id="plus">+1</button>
       <button class="btn btn-sec" id="clr">Clear</button>
     </div>`,
    `var n=0,el=document.getElementById('num');
     function show(){el.textContent=n;window.AsteriskModules.memory.set('tally',n);window.AsteriskModules.motion.pop(el);}
     document.getElementById('plus').onclick=function(){n++;show();window.AsteriskModules.audio.playPop();};
     document.getElementById('minus').onclick=function(){n--;show();window.AsteriskModules.audio.playPop();};
     document.getElementById('clr').onclick=function(){n=0;show();};`,
  );
}

function buildCreativeHtml(title: string, slug: string, desc: string, p: (typeof PALETTES)[number]): string {
  if (slug === 'burst-canvas') {
    return baseShell(
      title,
      p,
      `<div style="font-size:11px;font-weight:700;color:${p.accent}">CREATIVE · ${p.name}</div>
       <h1>${title}</h1><p>${desc}</p>
       <canvas id="c" width="380" height="220" style="width:100%;height:220px;border-radius:20px;border:1px solid rgba(128,128,128,0.3);cursor:pointer;display:block"></canvas>`,
      `var c=document.getElementById('c'),ctx=window.AsteriskModules.canvas.fit(c);
       var cols=['${p.accent}','${p.sec}','#9FD33C','#38A3F1'];
       c.addEventListener('click',function(e){
         var r=c.getBoundingClientRect();
         window.AsteriskModules.canvas.burst(ctx,e.clientX-r.left,e.clientY-r.top,cols[Math.floor(Math.random()*cols.length)],14);
         window.AsteriskModules.audio.playPop();
       });`,
    );
  }
  const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  const labels = ['C', 'D', 'E', 'G', 'A', 'C5', 'D5', 'E5'];
  return baseShell(
    title,
    p,
    `<div style="font-size:11px;font-weight:700;color:${p.accent}">AUDIO SYNTH · ${p.name}</div>
     <h1>${title}</h1><p>${desc}</p>
     <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px">
       ${labels
         .map(
           (l, i) =>
             `<button class="btn ${i % 2 ? 'btn-sec' : ''}" data-f="${notes[i]}" style="padding:18px 0">${l}</button>`,
         )
         .join('')}
     </div>`,
    `document.querySelectorAll('[data-f]').forEach(function(b){
       b.onclick=function(){
         window.AsteriskModules.audio.playTone(Number(b.getAttribute('data-f')),0.24,'triangle');
         window.AsteriskModules.motion.pop(b);
       };
     });`,
  );
}

function buildBrandHtml(title: string, _slug: string, desc: string, p: (typeof PALETTES)[number]): string {
  return baseShell(
    title,
    p,
    `<div style="font-size:11px;font-weight:700;color:${p.accent}">BRAND &amp; THEME SYNC · ${p.name}</div>
     <div id="avatar" style="margin:10px auto;display:flex;justify-content:center"></div>
     <h1>${title}</h1><p>${desc}</p>
     <div class="row">
       <button class="btn" id="like">Appreciate (0)</button>
       <button class="btn btn-sec" id="hi">Say Hi</button>
     </div>`,
    `var av=document.getElementById('avatar'),like=document.getElementById('like'),n=0;
     window.AsteriskModules.asty.mount(av,96);
     window.AsteriskModules.asty.onUpdate(function(){window.AsteriskModules.asty.mount(av,96);});
     like.onclick=function(){n++;like.textContent='Appreciate ('+n+')';window.AsteriskModules.audio.playChime();window.AsteriskModules.motion.pop(like);};
     document.getElementById('hi').onclick=function(){window.AsteriskModules.audio.playPop();window.AsteriskModules.motion.pop(av);};`,
  );
}

function generateAllTemplates(): AsterTemplate[] {
  const templates: AsterTemplate[] = [];

  const families: {
    family: TemplateFamily;
    category: AsterCategory;
    icon: string;
    archetypes: readonly { slug: string; label: string; desc: string }[];
    modules: AsterModuleId[];
    buildHtml: (title: string, slug: string, desc: string, p: (typeof PALETTES)[number], variant: number) => string;
  }[] = [
    {
      family: 'asty',
      category: 'app',
      icon: 'sparkles',
      archetypes: ASTY_ARCHETYPES,
      modules: ['asty-render', 'audio-synth', 'motion-fx'],
      buildHtml: buildAstyHtml,
    },
    {
      family: 'games',
      category: 'game',
      icon: 'gamepad',
      archetypes: GAME_ARCHETYPES,
      modules: ['audio-synth', 'local-memory', 'motion-fx'],
      buildHtml: buildGameHtml,
    },
    {
      family: 'utilities',
      category: 'utility',
      icon: 'sliders',
      archetypes: UTILITY_ARCHETYPES,
      modules: ['local-memory', 'audio-synth', 'theme-sync'],
      buildHtml: buildUtilityHtml,
    },
    {
      family: 'creative',
      category: 'app',
      icon: 'music',
      archetypes: CREATIVE_ARCHETYPES,
      modules: ['audio-synth', 'canvas-2d', 'motion-fx'],
      buildHtml: buildCreativeHtml,
    },
    {
      family: 'brand',
      category: 'app',
      icon: 'package',
      archetypes: BRAND_ARCHETYPES,
      modules: ['asty-render', 'theme-sync', 'motion-fx'],
      buildHtml: buildBrandHtml,
    },
  ];

  for (const fam of families) {
    fam.archetypes.forEach((arch, aIdx) => {
      PALETTES.forEach((palette, pIdx) => {
        const variant = aIdx * PALETTES.length + pIdx + 1;
        const id = `tpl-${fam.family}-${arch.slug}-${String(pIdx + 1).padStart(2, '0')}`;
        const title = `${palette.name} ${arch.label}`;
        templates.push({
          id,
          title,
          family: fam.family,
          category: fam.category,
          accent: palette.accent,
          accentSecondary: palette.sec,
          bgTint: palette.bg,
          icon: fam.icon,
          modules: [...fam.modules],
          description: arch.desc,
          tags: [fam.family, arch.slug, palette.name.toLowerCase()],
          buildArchive: () =>
            createAsterArchive({
              metadata: {
                id,
                title,
                version: '1.0.0',
                author: 'Aster Studio Library',
                category: fam.category,
                accent: palette.accent,
                icon: fam.icon,
                permissions: fam.modules.includes('audio-synth')
                  ? ['sandbox-scripts', 'audio-synth']
                  : ['sandbox-scripts'],
                modules: [...fam.modules],
                description: arch.desc,
              },
              html: fam.buildHtml(title, arch.slug, arch.desc, palette, variant),
              source: 'studio',
            }),
        });
      });
    });
  }

  return templates;
}

export const ASTER_TEMPLATES: AsterTemplate[] = generateAllTemplates();

export const TEMPLATE_FAMILY_META: { id: TemplateFamily | 'all'; label: string }[] = [
  { id: 'all', label: 'All (500)' },
  { id: 'asty', label: 'Asty Apps (100)' },
  { id: 'games', label: 'Games (100)' },
  { id: 'utilities', label: 'Utilities (100)' },
  { id: 'creative', label: 'Creative & Audio (100)' },
  { id: 'brand', label: 'Brand & Cards (100)' },
];
