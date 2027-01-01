export type AsterModuleId =
  | 'asty-render'
  | 'audio-synth'
  | 'local-memory'
  | 'canvas-2d'
  | 'motion-fx'
  | 'theme-sync';

export interface AsterModuleDef {
  id: AsterModuleId;
  name: string;
  shortLabel: string;
  description: string;
  permission: string;
  snippet: string;
}

export const ASTER_MODULES: AsterModuleDef[] = [
  {
    id: 'asty-render',
    name: 'Import Asty to Render',
    shortLabel: 'Import Asty',
    description: 'Receives the active user Asty avatar via postMessage and renders it with exact eyes, smile/smirk, colors, and headgear.',
    permission: 'sandbox-scripts',
    snippet: `<!-- Module: Import Asty to Render -->
<div id="asty-slot"></div>
<script>
  window.AsteriskModules.asty.onUpdate(function(asty) {
    window.AsteriskModules.asty.mount('#asty-slot', 140);
  });
</script>`,
  },
  {
    id: 'audio-synth',
    name: 'Citrus Audio Synth',
    shortLabel: 'Audio Synth',
    description: 'Offline Web Audio API tone, pop, chime, and fanfare synthesizer for interactive apps and mini-games.',
    permission: 'audio-synth',
    snippet: `<!-- Module: Audio Synth -->
<button onclick="window.AsteriskModules.audio.playChime()">Play Chime</button>`,
  },
  {
    id: 'local-memory',
    name: 'Safe App Memory',
    shortLabel: 'Local Memory',
    description: 'Per-app key-value memory helper that works inside opaque sandboxed iframes without touching cookies or parent storage.',
    permission: 'local-memory',
    snippet: `<!-- Module: Local Memory -->
<script>
  var count = Number(window.AsteriskModules.memory.get('count', 0)) + 1;
  window.AsteriskModules.memory.set('count', count);
</script>`,
  },
  {
    id: 'canvas-2d',
    name: 'Canvas 2D Starter',
    shortLabel: 'Canvas 2D',
    description: 'Sharp retina DPR-scaled canvas helper plus radial burst utility for crisp 2D games and visualizers.',
    permission: 'sandbox-scripts',
    snippet: `<!-- Module: Canvas 2D -->
<canvas id="stage" width="480" height="300"></canvas>
<script>
  var ctx = window.AsteriskModules.canvas.fit(document.getElementById('stage'));
  window.AsteriskModules.canvas.burst(ctx, 240, 150, '#FF6B1A', 18);
</script>`,
  },
  {
    id: 'motion-fx',
    name: 'Motion FX & Springs',
    shortLabel: 'Motion FX',
    description: 'Lightweight CSS spring pop, bounce, and wiggle utilities for snappy Wii & Switch-style interactions.',
    permission: 'sandbox-scripts',
    snippet: `<!-- Module: Motion FX -->
<button onclick="window.AsteriskModules.motion.pop(this)">Tap to Pop</button>`,
  },
  {
    id: 'theme-sync',
    name: 'OS Theme Sync',
    shortLabel: 'Theme Sync',
    description: 'Automatically syncs --aster-bg, --aster-ink, --aster-accent, and --aster-secondary CSS variables from Citrus OS.',
    permission: 'sandbox-scripts',
    snippet: `<!-- Module: Theme Sync -->
<div style="background:var(--aster-surface);color:var(--aster-ink);border:2px solid var(--aster-accent);padding:16px;border-radius:16px;">Synced with Citrus OS Theme</div>`,
  },
];

export const VALID_MODULE_IDS = new Set<string>(ASTER_MODULES.map((m) => m.id));

/**
 * Self-contained CSP-safe runtime script injected into sandboxed .ast frames
 * to power declared modules (Import Asty to Render, Audio Synth, Memory, Canvas, Motion, Theme Sync).
 */
export function buildModulesRuntimeScript(requestedModules: string[] = []): string {
  const active = new Set<string>(requestedModules.filter((m) => VALID_MODULE_IDS.has(m)));
  // Always keep core asty-render + theme-sync listeners ready so "Send Asty" works seamlessly
  active.add('asty-render');
  active.add('theme-sync');

  return `<script>
(function(){
  if (window.AsterSDK && window.AsteriskModules) return;
  var listeners = [];
  var themeListeners = [];
  var readyListeners = [];
  var memoryListeners = [];
  var currentAsty = null;
  var currentMeta = null;
  var currentTheme = {
    bg: '#f4f6ee',
    surfaceElevated: '#ffffff',
    ink: '#121417',
    inkMuted: '#58606a',
    accent: '#ff6b1a',
    secondary: '#f4d03f'
  };
  var memStore = Object.create(null);

  function clamp(n, min, max, fb){
    var v = Number(n);
    if (!isFinite(v)) return fb;
    return Math.max(min, Math.min(max, v));
  }

  function esc(s){
    return String(s || '').replace(/[&<>"']/g, function(ch){
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch];
    });
  }

  function safeHex(v, fb){
    var s = String(v || '').trim();
    return /^#[0-9a-fA-F]{3,6}$/.test(s) ? s : fb;
  }

  function mouthGeom(a){
    var smile = clamp(a.smirkTilt, 0.2, 1.4, 0.95);
    var deg = clamp(a.mouthRotation, -25, 25, 0);
    var rad = deg * Math.PI / 180;
    var cos = Math.cos(rad), sin = Math.sin(rad);
    var halfW = 11.5 + 3.5 * smile;
    var localEndY = -3.5 * smile;
    var localCtrlY = 2 + 13 * smile;
    var xS = -halfW * cos - localEndY * sin;
    var xE = halfW * cos - localEndY * sin;
    var reqX = clamp(a.mouthOffsetX, -10, 10, 0);
    var px = Math.max(32 - Math.min(xS, xE), Math.min(88 - Math.max(xS, xE), 60 + reqX));
    var eyeB = a.eyeStyle === 'tall' ? 65 : a.eyeStyle === 'playful' ? 63 : a.eyeStyle === 'chill' ? 58.5 : 62;
    var yS = -halfW * sin + localEndY * cos;
    var yE = halfW * sin + localEndY * cos;
    var yC = localCtrlY * cos;
    var py = Math.max(72, (eyeB + 4.5) - Math.min(yS, yE));
    return {
      sx: px + xS, sy: py + yS,
      cx: px - localCtrlY * sin, cy: py + yC,
      ex: px + xE, ey: py + yE
    };
  }

  function star(cx, cy, r, col, sw){
    return '<g stroke="'+col+'" stroke-width="'+sw+'" stroke-linecap="round">' +
      '<line x1="'+cx+'" y1="'+(cy-r)+'" x2="'+cx+'" y2="'+(cy+r)+'"/>' +
      '<line x1="'+(cx-r*0.87)+'" y1="'+(cy-r*0.5)+'" x2="'+(cx+r*0.87)+'" y2="'+(cy+r*0.5)+'"/>' +
      '<line x1="'+(cx-r*0.87)+'" y1="'+(cy+r*0.5)+'" x2="'+(cx+r*0.87)+'" y2="'+(cy-r*0.5)+'"/>' +
    '</g>';
  }

  function renderAstySvg(a, size, opts){
    a = a || currentAsty || {
      name:'Asty', bodyColor:'#FF6B1A', bgColor:'#FFF4D8', faceColor:'#141619',
      outlineColor:'#141619', accessory:'asterisk', accessoryColor:'#141619',
      secondaryAccessoryColor:'#F4D03F', eyeStyle:'classic', eyeSpacing:1,
      smirkTilt:0.95, mouthOffsetX:0, mouthRotation:0, cornerRadius:26, blush:true, showAsteriskPin:true
    };
    var sz = clamp(size, 24, 512, 120);
    var showBg = !opts || opts.showBackground !== false;
    var rx = clamp(a.cornerRadius, 12, 34, 26);
    var sp = 14 * clamp(a.eyeSpacing, 0.7, 1.3, 1);
    var body = safeHex(a.bodyColor, '#FF6B1A');
    var bg = safeHex(a.bgColor, '#FFF4D8');
    var face = safeHex(a.faceColor, '#141619');
    var out = safeHex(a.outlineColor, '#141619');
    var acc1 = safeHex(a.accessoryColor, '#141619');
    var acc2 = safeHex(a.secondaryAccessoryColor, '#F4D03F');
    var m = mouthGeom(a);
    var lx = 60 - sp, rxE = 60 + sp, eh = a.eyeStyle === 'tall' ? 11 : a.eyeStyle === 'chill' ? 4.5 : 8;
    var eyes = a.eyeStyle === 'playful'
      ? '<line x1="'+lx+'" y1="45" x2="'+lx+'" y2="63"/><line x1="'+rxE+'" y1="48" x2="'+rxE+'" y2="61"/>'
      : a.eyeStyle === 'wink'
        ? '<line x1="'+lx+'" y1="46" x2="'+lx+'" y2="62"/><path d="M '+(rxE-5)+' 54 Q '+rxE+' 48 '+(rxE+5)+' 54"/>'
        : '<line x1="'+lx+'" y1="'+(54-eh)+'" x2="'+lx+'" y2="'+(54+eh)+'"/><line x1="'+rxE+'" y1="'+(54-eh)+'" x2="'+rxE+'" y2="'+(54+eh)+'"/>';
    var acc = '';
    if (a.accessory === 'headphones') {
      acc = '<path d="M 21 62 C 21 20, 99 20, 99 62" fill="none" stroke="'+acc1+'" stroke-width="8" stroke-linecap="round"/>' +
        '<rect x="14" y="50" width="14" height="28" rx="7" fill="'+acc1+'" stroke="'+out+'" stroke-width="2.5"/>' +
        '<rect x="92" y="50" width="14" height="28" rx="7" fill="'+acc1+'" stroke="'+out+'" stroke-width="2.5"/>';
    }
    var hat = '';
    if (a.accessory === 'asterisk') hat = '<circle cx="60" cy="24" r="14" fill="'+acc2+'" stroke="'+out+'" stroke-width="3.2"/>' + star(60, 24, 7.2, acc1, 3.2);
    else if (a.accessory === 'hat') hat = '<ellipse cx="60" cy="31" rx="42" ry="7.5" fill="'+acc1+'" stroke="'+out+'" stroke-width="3.2"/><path d="M 33 30 C 33 12, 87 12, 87 30 Z" fill="'+acc1+'" stroke="'+out+'" stroke-width="3.2"/><rect x="34" y="24" width="52" height="5" rx="2" fill="'+acc2+'"/>';
    else if (a.accessory === 'turban') hat = '<path d="M 22 38 C 20 14, 48 9, 60 12 C 74 9, 100 14, 98 38 C 86 43, 34 43, 22 38 Z" fill="'+acc1+'" stroke="'+out+'" stroke-width="3.4"/><path d="M 32 20 Q 60 32 88 20" fill="none" stroke="'+acc2+'" stroke-width="3.2" stroke-linecap="round"/><circle cx="60" cy="24" r="5" fill="'+acc2+'" stroke="'+out+'" stroke-width="2"/>';
    else if (a.accessory === 'topi') hat = '<path d="M 31 32 L 36 16 C 37 12, 83 12, 84 16 L 89 32 Z" fill="'+acc1+'" stroke="'+out+'" stroke-width="3.2"/><rect x="32" y="26" width="56" height="6" rx="2" fill="'+acc2+'" stroke="'+out+'" stroke-width="1.8"/>';
    else if (a.accessory === 'crown') hat = '<path d="M 34 32 L 38 14 L 50 24 L 60 10 L 70 24 L 82 14 L 86 32 Z" fill="'+acc2+'" stroke="'+out+'" stroke-width="3.2"/>';
    else if (a.accessory === 'beanie') hat = '<path d="M 27 34 C 27 12, 93 12, 93 34 Z" fill="'+acc1+'" stroke="'+out+'" stroke-width="3.2"/><rect x="24" y="28" width="72" height="10" rx="5" fill="'+acc2+'" stroke="'+out+'" stroke-width="3"/><circle cx="60" cy="12" r="6" fill="'+acc2+'" stroke="'+out+'" stroke-width="2.6"/>';
    else if (a.accessory === 'shades') hat = '<rect x="33" y="45" width="24" height="17" rx="6" fill="'+acc1+'" stroke="'+out+'" stroke-width="2.5"/><rect x="63" y="45" width="24" height="17" rx="6" fill="'+acc1+'" stroke="'+out+'" stroke-width="2.5"/><line x1="57" y1="52" x2="63" y2="52" stroke="'+acc1+'" stroke-width="3.5"/>';
    else if (a.accessory === 'sprout') hat = '<path d="M 60 30 Q 60 16 66 13" fill="none" stroke="#3C6E18" stroke-width="4" stroke-linecap="round"/><path d="M 60 22 C 46 18, 42 7, 54 9 C 58 10, 60 16, 60 22 Z" fill="#9FD33C" stroke="'+out+'" stroke-width="2.5"/><path d="M 62 19 C 75 18, 82 9, 71 7 C 66 6, 62 13, 62 19 Z" fill="#C7E85A" stroke="'+out+'" stroke-width="2.5"/>';

    var pin = (a.showAsteriskPin && a.accessory !== 'asterisk')
      ? '<circle cx="88" cy="88" r="10" fill="'+acc2+'" stroke="'+out+'" stroke-width="2.4"/>' + star(88, 88, 4.8, out, 2.2) : '';
    var blush = a.blush ? '<g opacity="0.34"><ellipse cx="40" cy="69" rx="6" ry="3.4" fill="#FF4B6E"/><ellipse cx="80" cy="70" rx="6" ry="3.4" fill="#FF4B6E"/></g>' : '';

    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+sz+'" height="'+sz+'" viewBox="0 0 120 120" role="img" aria-label="'+esc(a.name || 'Asty')+'">' +
      (showBg ? '<rect x="2" y="2" width="116" height="116" rx="30" fill="'+bg+'"/>' : '') +
      '<ellipse cx="60" cy="103" rx="28" ry="5" fill="rgba(0,0,0,0.12)"/>' + acc +
      '<rect x="24" y="30" width="72" height="70" rx="'+rx+'" ry="'+rx+'" fill="'+body+'" stroke="'+out+'" stroke-width="4"/>' +
      '<path d="M 34 42 Q 46 36 68 37" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="4" stroke-linecap="round"/>' +
      blush + '<g stroke="'+face+'" stroke-width="4.6" stroke-linecap="round" fill="none">' + eyes + '</g>' +
      '<path d="M '+m.sx.toFixed(1)+' '+m.sy.toFixed(1)+' Q '+m.cx.toFixed(1)+' '+m.cy.toFixed(1)+' '+m.ex.toFixed(1)+' '+m.ey.toFixed(1)+'" fill="none" stroke="'+face+'" stroke-width="4.4" stroke-linecap="round"/>' +
      hat + pin + '</svg>';
  }

  var audioCtx = null;
  function getCtx(){
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playTone(freq, dur, type){
    try {
      var c = getCtx(); if (!c) return;
      var o = c.createOscillator();
      var g = c.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq || 520;
      g.gain.setValueAtTime(0.08, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + (dur || 0.14));
      o.connect(g); g.connect(c.destination);
      o.start(); o.stop(c.currentTime + (dur || 0.14));
    } catch (e) {}
  }

  function postParent(payload){
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage(payload, '*'); } catch (e) {}
    }
  }

  window.addEventListener('message', function(ev){
    var d = ev && ev.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'ASTERISK_APP_META' && d.metadata) {
      currentMeta = d.metadata;
      readyListeners.forEach(function(fn){ try { fn(currentMeta); } catch(e){} });
    }
    if (d.type === 'ASTERISK_MEMORY_INIT' && d.entries && typeof d.entries === 'object') {
      Object.keys(d.entries).forEach(function(k){ memStore[k] = d.entries[k]; });
      memoryListeners.forEach(function(fn){ try { fn(Object.assign({}, memStore)); } catch(e){} });
    }
    if (d.type === 'ASTERISK_ASTY_IMPORT' && d.asty) {
      currentAsty = d.asty;
      listeners.forEach(function(fn){ try { fn(currentAsty); } catch(e){} });
    }
    if (d.type === 'ASTERISK_THEME_SYNC' && d.theme) {
      currentTheme = Object.assign({}, currentTheme, d.theme);
      var r = document.documentElement.style;
      r.setProperty('--aster-bg', d.theme.bg || '#f4f6ee');
      r.setProperty('--aster-surface', d.theme.surfaceElevated || '#ffffff');
      r.setProperty('--aster-ink', d.theme.ink || '#121417');
      r.setProperty('--aster-muted', d.theme.inkMuted || '#58606a');
      r.setProperty('--aster-accent', d.theme.accent || '#ff6b1a');
      r.setProperty('--aster-secondary', d.theme.secondary || '#f4d03f');
      themeListeners.forEach(function(fn){ try { fn(currentTheme); } catch(e){} });
    }
    if (d.type === 'ASTERISK_CURSOR_CONFIG') {
      var isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      var styleEl = document.getElementById('asterisk-cursor-style');
      if (d.enabled && !isTouch) {
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'asterisk-cursor-style';
          (document.head || document.documentElement).appendChild(styleEl);
        }
        styleEl.textContent = '*, *::before, *::after { cursor: none !important; }';
      } else if (styleEl) {
        styleEl.textContent = '';
      }
    }
  });

  if (window.parent && window.parent !== window) {
    var hasPointer = typeof window.PointerEvent === 'function';
    var postCursor = function(payload){
      try { window.parent.postMessage(payload, '*'); } catch (e) {}
    };
    var isInteractive = function(t){
      return Boolean(t && typeof t.closest === 'function' && t.closest('button, a, input, select, textarea, [role="button"], [data-hoverable]'));
    };
    var onMove = function(e){
      postCursor({
        type: 'ASTERISK_CURSOR_MOVE',
        x: e.clientX,
        y: e.clientY,
        interactive: isInteractive(e.target)
      });
    };
    var onDown = function(e){
      postCursor({
        type: 'ASTERISK_CURSOR_DOWN',
        x: e.clientX,
        y: e.clientY
      });
    };
    var onUp = function(){
      postCursor({ type: 'ASTERISK_CURSOR_UP' });
    };
    var onLeave = function(){
      postCursor({ type: 'ASTERISK_CURSOR_LEAVE' });
    };
    window.addEventListener(hasPointer ? 'pointermove' : 'mousemove', onMove, { passive: true, capture: true });
    window.addEventListener(hasPointer ? 'pointerdown' : 'mousedown', onDown, { passive: true, capture: true });
    window.addEventListener(hasPointer ? 'pointerup' : 'mouseup', onUp, { passive: true, capture: true });
    document.addEventListener(hasPointer ? 'pointerleave' : 'mouseleave', onLeave, { passive: true });
  }

  var enabledList = ${JSON.stringify(Array.from(active))};

  var sdk = {
    version: '1.0.0',
    codename: 'Star',
    enabled: enabledList,
    modules: enabledList,
    app: {
      getMetadata: function(){ return currentMeta; },
      onReady: function(fn){
        if (typeof fn === 'function') {
          readyListeners.push(fn);
          if (currentMeta) fn(currentMeta);
        }
      },
      notify: function(message){
        postParent({ type: 'ASTERISK_APP_NOTIFY', message: String(message || '').slice(0, 140) });
      },
      downloadDataUrl: function(dataUrl, filename){
        var url = String(dataUrl || '');
        var name = String(filename || 'download.png');
        if (window.parent && window.parent !== window) {
          postParent({ type: 'ASTERISK_APP_DOWNLOAD', dataUrl: url, filename: name });
        } else {
          var a = document.createElement('a');
          a.href = url;
          a.download = name;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
      },
      savePhoto: function(dataUrl, filename){
        var url = String(dataUrl || '');
        var name = String(filename || 'aster-photo.png');
        postParent({ type: 'ASTERISK_SAVE_FILE', dataUrl: url, filename: name });
      }
    },
    asty: {
      get: function(){ return currentAsty; },
      onUpdate: function(fn){
        if (typeof fn === 'function') {
          listeners.push(fn);
          if (currentAsty) fn(currentAsty);
        }
      },
      renderSvg: renderAstySvg,
      mount: function(target, size, opts){
        var el = typeof target === 'string' ? document.querySelector(target) : target;
        if (!el) return null;
        el.innerHTML = renderAstySvg(currentAsty, size || 120, opts);
        return el;
      }
    },
    audio: {
      playTone: playTone,
      playPop: function(){ playTone(640, 0.08, 'triangle'); },
      playChime: function(){
        playTone(523.25, 0.14, 'sine');
        setTimeout(function(){ playTone(659.25, 0.16, 'sine'); }, 75);
        setTimeout(function(){ playTone(783.99, 0.24, 'sine'); }, 150);
      },
      playWin: function(){
        [523.25,659.25,783.99,1046.5].forEach(function(f,i){
          setTimeout(function(){ playTone(f, 0.18, 'triangle'); }, i * 85);
        });
      }
    },
    memory: {
      get: function(k, fb){ return Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : fb; },
      set: function(k, v){
        memStore[k] = v;
        postParent({ type: 'ASTERISK_MEMORY_SET', key: String(k), value: v });
        return v;
      },
      remove: function(k){
        delete memStore[k];
        postParent({ type: 'ASTERISK_MEMORY_REMOVE', key: String(k) });
      },
      clear: function(){
        memStore = Object.create(null);
        postParent({ type: 'ASTERISK_MEMORY_CLEAR' });
      },
      all: function(){ return Object.assign({}, memStore); },
      onSync: function(fn){
        if (typeof fn === 'function') {
          memoryListeners.push(fn);
          if (Object.keys(memStore).length > 0) fn(Object.assign({}, memStore));
        }
      }
    },
    canvas: {
      fit: function(canvas){
        if (!canvas) return null;
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        var w = canvas.clientWidth || canvas.width || 480;
        var h = canvas.clientHeight || canvas.height || 300;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        var ctx = canvas.getContext('2d');
        if (ctx) ctx.scale(dpr, dpr);
        return ctx;
      },
      clear: function(ctx, color){
        if (!ctx || !ctx.canvas) return;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        } else {
          ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        }
        ctx.restore();
      },
      burst: function(ctx, x, y, color, count){
        if (!ctx) return;
        var n = count || 16;
        for (var i = 0; i < n; i++){
          var ang = (Math.PI * 2 * i) / n;
          var r = 18 + (i % 3) * 14;
          ctx.fillStyle = color || '#FF6B1A';
          ctx.beginPath();
          ctx.arc(x + Math.cos(ang)*r, y + Math.sin(ang)*r, 4 + (i % 2) * 2, 0, Math.PI*2);
          ctx.fill();
        }
      }
    },
    motion: {
      pop: function(el){
        if (!el || !el.animate) return;
        el.animate([
          { transform: 'scale(0.92)' },
          { transform: 'scale(1.06)' },
          { transform: 'scale(1)' }
        ], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      },
      bounce: function(el){
        if (!el || !el.animate) return;
        el.animate([
          { transform: 'translateY(0px)' },
          { transform: 'translateY(-10px)' },
          { transform: 'translateY(0px)' }
        ], { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      },
      wiggle: function(el){
        if (!el || !el.animate) return;
        el.animate([
          { transform: 'rotate(0deg)' },
          { transform: 'rotate(-4deg)' },
          { transform: 'rotate(4deg)' },
          { transform: 'rotate(0deg)' }
        ], { duration: 260, easing: 'ease-in-out' });
      }
    },
    theme: {
      get: function(){ return currentTheme; },
      onSync: function(fn){
        if (typeof fn === 'function') {
          themeListeners.push(fn);
          fn(currentTheme);
        }
      }
    }
  };

  window.AsterSDK = sdk;
  window.AsteriskModules = sdk;
})();
</script>`;
}

export interface AsterSdkApiSection {
  namespace: string;
  title: string;
  summary: string;
  methods: string[];
  example: string;
}

export const ASTER_SDK_DOCS: AsterSdkApiSection[] = [
  {
    namespace: 'AsterSDK.app',
    title: 'App Lifecycle & OS Notifications',
    summary: 'Inspect your .amd metadata at runtime and trigger safe OS toast notifications from inside the sandbox.',
    methods: [
      'AsterSDK.app.getMetadata()',
      'AsterSDK.app.onReady((meta) => void)',
      'AsterSDK.app.notify(message: string)',
      'AsterSDK.app.downloadDataUrl(dataUrl: string, filename: string)',
      'AsterSDK.app.savePhoto(dataUrl: string, filename: string)',
    ],
    example: `AsterSDK.app.onReady((meta) => {
  document.getElementById('title').textContent = meta.title;
  AsterSDK.app.notify(meta.title + ' ready!');
});`,
  },
  {
    namespace: 'AsterSDK.asty',
    title: 'Import Asty Avatar Renderer',
    summary: 'Receive the player’s live Asty avatar (custom smile/smirk geometry, colors, and hats) and mount crisp SVG.',
    methods: [
      'AsterSDK.asty.get()',
      'AsterSDK.asty.onUpdate((asty) => void)',
      'AsterSDK.asty.renderSvg(asty, size, opts)',
      'AsterSDK.asty.mount(selectorOrEl, size, opts)',
    ],
    example: `AsterSDK.asty.onUpdate(() => {
  AsterSDK.asty.mount('#asty-slot', 140);
});`,
  },
  {
    namespace: 'AsterSDK.memory',
    title: 'Persistent Sandbox Memory',
    summary: 'Per-app key-value persistence backed safely via the OS host (works inside opaque allow-scripts frames).',
    methods: [
      'AsterSDK.memory.get(key, fallback)',
      'AsterSDK.memory.set(key, value)',
      'AsterSDK.memory.remove(key)',
      'AsterSDK.memory.clear()',
      'AsterSDK.memory.onSync((entries) => void)',
    ],
    example: `AsterSDK.memory.onSync(() => {
  const best = AsterSDK.memory.get('score', 0);
  document.getElementById('best').textContent = best;
});`,
  },
  {
    namespace: 'AsterSDK.audio',
    title: 'Citrus Audio Synth',
    summary: 'Zero-asset Web Audio synthesizer for UI pops, chimes, win fanfares, and custom frequencies.',
    methods: [
      'AsterSDK.audio.playPop()',
      'AsterSDK.audio.playChime()',
      'AsterSDK.audio.playWin()',
      'AsterSDK.audio.playTone(freq, dur, type)',
    ],
    example: `AsterSDK.audio.playChime();
AsterSDK.audio.playTone(587.33, 0.2, 'triangle');`,
  },
  {
    namespace: 'AsterSDK.canvas & motion',
    title: 'Canvas 2D & Spring Motion FX',
    summary: 'Retina DPR-scaled Canvas 2D setup, burst particles, and hardware-accelerated Web Animations.',
    methods: [
      'AsterSDK.canvas.fit(canvas)',
      'AsterSDK.canvas.clear(ctx, color)',
      'AsterSDK.canvas.burst(ctx, x, y, color, count)',
      'AsterSDK.motion.pop(el) / bounce(el) / wiggle(el)',
    ],
    example: `const ctx = AsterSDK.canvas.fit(document.getElementById('stage'));
AsterSDK.canvas.burst(ctx, 220, 140, '#FF6B1A', 18);
AsterSDK.motion.bounce(document.getElementById('hero'));`,
  },
  {
    namespace: 'AsterSDK.theme',
    title: 'OS Theme Sync & CSS Variables',
    summary: 'Read the active Asterisk 2 theme palette or style directly with synced --aster-* CSS custom properties.',
    methods: [
      'AsterSDK.theme.get()',
      'AsterSDK.theme.onSync((theme) => void)',
      'CSS Vars: --aster-bg, --aster-surface, --aster-ink, --aster-accent, --aster-secondary',
    ],
    example: `AsterSDK.theme.onSync((t) => {
  document.body.style.background = t.bg;
  document.body.style.color = t.ink;
});`,
  },
];

export const ASTER_SDK_DTS = `// Aster App SDK v1.0.0 — Codename: Star
// Automatically injected into every sandboxed .ast app on Asterisk 2.

export interface AsterSdkMetadata {
  id: string;
  title: string;
  version: string;
  author: string;
  category: 'game' | 'app' | 'utility';
  accent: string;
  description: string;
  modules?: string[];
}

export interface AsterSdkTheme {
  bg: string;
  surfaceElevated: string;
  ink: string;
  inkMuted: string;
  accent: string;
  secondary: string;
}

export interface AsterAppSDK {
  readonly version: string;
  readonly codename: string;
  readonly enabled: string[];
  readonly modules: string[];
  app: {
    getMetadata(): AsterSdkMetadata | null;
    onReady(callback: (meta: AsterSdkMetadata) => void): void;
    notify(message: string): void;
    downloadDataUrl(dataUrl: string, filename: string): void;
    savePhoto(dataUrl: string, filename: string): void;
  };
  asty: {
    get(): Record<string, unknown> | null;
    onUpdate(callback: (asty: Record<string, unknown>) => void): void;
    renderSvg(asty?: Record<string, unknown> | null, size?: number, opts?: { showBackground?: boolean }): string;
    mount(target: string | HTMLElement, size?: number, opts?: { showBackground?: boolean }): HTMLElement | null;
  };
  audio: {
    playTone(freq?: number, dur?: number, type?: OscillatorType): void;
    playPop(): void;
    playChime(): void;
    playWin(): void;
  };
  memory: {
    get<T = unknown>(key: string, fallback?: T): T;
    set<T = unknown>(key: string, value: T): T;
    remove(key: string): void;
    clear(): void;
    all(): Record<string, unknown>;
    onSync(callback: (entries: Record<string, unknown>) => void): void;
  };
  canvas: {
    fit(canvas: HTMLCanvasElement | null): CanvasRenderingContext2D | null;
    clear(ctx: CanvasRenderingContext2D | null, color?: string): void;
    burst(ctx: CanvasRenderingContext2D | null, x: number, y: number, color?: string, count?: number): void;
  };
  motion: {
    pop(el: HTMLElement | null): void;
    bounce(el: HTMLElement | null): void;
    wiggle(el: HTMLElement | null): void;
  };
  theme: {
    get(): AsterSdkTheme;
    onSync(callback: (theme: AsterSdkTheme) => void): void;
  };
}

declare global {
  interface Window {
    AsterSDK: AsterAppSDK;
    AsteriskModules: AsterAppSDK;
  }
}
`;

export function buildSdkStarterHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body {
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 24px; background: var(--aster-bg, #f4f6ee); color: var(--aster-ink, #121417);
    }
    .card {
      width: 100%; max-width: 440px; border-radius: 26px; padding: 26px; text-align: center;
      background: var(--aster-surface, #ffffff); box-shadow: 0 18px 44px rgba(0,0,0,0.1);
    }
    .badge { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--aster-accent, #ff6b1a); }
    h1 { margin: 8px 0 4px; font-size: 22px; }
    p { margin: 0 0 16px; font-size: 13px; opacity: 0.72; }
    .row { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-top: 14px; }
    button {
      border: 0; border-radius: 14px; padding: 10px 16px; font-weight: 700; cursor: pointer;
      background: var(--aster-accent, #ff6b1a); color: #fff;
    }
    button.sec { background: var(--aster-secondary, #f4d03f); color: #141619; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge" id="sdk-ver">AsterSDK · Star</div>
    <div id="asty-slot" style="margin:12px auto;"></div>
    <h1 id="app-title">Aster SDK Starter</h1>
    <p>Persisted Visits: <strong id="count">0</strong></p>
    <div class="row">
      <button id="bump">+1 Save Score</button>
      <button class="sec" id="ping">Send OS Notification</button>
    </div>
  </div>
  <script>
    AsterSDK.app.onReady(function(meta) {
      document.getElementById('app-title').textContent = meta.title;
      document.getElementById('sdk-ver').textContent = 'AsterSDK v' + AsterSDK.version + ' · ' + AsterSDK.codename;
    });
    AsterSDK.asty.mount('#asty-slot', 120);
    AsterSDK.asty.onUpdate(function() {
      AsterSDK.asty.mount('#asty-slot', 120);
    });
    function renderCount() {
      document.getElementById('count').textContent = String(AsterSDK.memory.get('visits', 0));
    }
    AsterSDK.memory.onSync(renderCount);
    document.getElementById('bump').onclick = function() {
      var next = Number(AsterSDK.memory.get('visits', 0)) + 1;
      AsterSDK.memory.set('visits', next);
      renderCount();
      AsterSDK.motion.pop(document.getElementById('asty-slot'));
      AsterSDK.audio.playChime();
    };
    document.getElementById('ping').onclick = function() {
      AsterSDK.audio.playPop();
      AsterSDK.app.notify('Hello from AsterSDK (' + AsterSDK.memory.get('visits', 0) + ' saves)!');
    };
  </script>
</body>
</html>`;
}

