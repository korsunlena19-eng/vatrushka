/* Ватрушка: Зимний спуск — игровая логика */
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var VH = 800;                       // виртуальная высота сцены (логические единицы)
  var BEST_KEY = 'vatrushka_best_v1';
  var WALLET_KEY = 'vatrushka_wallet_v1';
  var OWNED_KEY = 'vatrushka_owned_v1';
  var SKIN_KEY = 'vatrushka_skin_v1';
  var BOOST_TIME = 3.4;               // сколько длится полёт с трамплина, сек
  var BOOST_MULT = 3.2;               // во столько раз быстрее летит горка в полёте
  var FONT = '"Nunito", "Arial Rounded MT Bold", "Segoe UI", system-ui, sans-serif';

  /* ---------- вспомогательные функции ---------- */
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function approach(v, target, step) {
    if (v < target) return Math.min(target, v + step);
    return Math.max(target, v - step);
  }
  function storeGet(key, fallback) {
    try { var v = window.localStorage.getItem(key); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function storeSet(key, val) {
    try { window.localStorage.setItem(key, String(val)); } catch (e) { /* ignore */ }
  }

  /* ---------- элементы страницы ---------- */
  var canvas = $('game');
  var ctx = canvas.getContext('2d');
  var elFlash = $('flash'), elHud = $('hud'), elHearts = $('hearts'), elScore = $('score');
  var elScorePill = elScore ? elScore.parentElement : null;
  var elPowerups = $('powerups'), elToast = $('toast');
  var elHudWalletChip = $('hud-wallet-chip'), elHudWallet = $('hud-wallet'), elHudEffects = $('hud-effects');
  var elMenu = $('menu'), elPause = $('pause'), elOver = $('over'), elSkins = $('skins');
  var elMenuBest = $('menu-best'), elMenuHero = $('menu-hero');
  var elWalletCount = $('wallet-count'), elShopWallet = $('shop-wallet'), elOverWallet = $('over-wallet');
  var elSkinGrid = $('skin-grid');
  var elSoundHud = $('btn-sound'), elSoundPause = $('btn-sound-pause');
  var elRecord = $('record-badge'), elOverScore = $('over-score'), elOverDist = $('over-dist');
  var elOverSnow = $('over-snow'), elOverBest = $('over-best');

  var HEART_PATH = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

  /* ---------- сцена ---------- */
  var view = { W: 800, H: VH, scale: 1, cssW: 0, cssH: 0, bandX: 0, bandW: 420, playerY: VH - 150 };
  var dpr = 1;

  var isTouch = false;
  try {
    isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  } catch (e) { isTouch = false; }

  /* ---------- препятствия ---------- */
  var OBSTACLES = {
    fir: { half: 29, hit: [{ x: 0, y: 0, r: 23 }], weight: 0.22 },
    snowman: { half: 32, hit: [{ x: 0, y: 0, r: 26 }], weight: 0.16 },
    ice: { half: 27, hit: [{ x: 0, y: 0, r: 22 }], weight: 0.18 },
    log: { half: 40, hit: [{ x: -22, y: 0, r: 15 }, { x: 0, y: 0, r: 14 }, { x: 22, y: 0, r: 15 }], weight: 0.16 },
    sled: { half: 33, hit: [{ x: -14, y: 0, r: 14 }, { x: 14, y: 0, r: 14 }], weight: 0.18 },
    drift: { half: 30, hit: [{ x: 0, y: 0, r: 26 }], weight: 0.10, harmless: true }
  };
  var OB_KEYS = Object.keys(OBSTACLES);
  var OB_TOTAL = 0;
  (function () { for (var i = 0; i < OB_KEYS.length; i++) OB_TOTAL += OBSTACLES[OB_KEYS[i]].weight; })();

  /* ---------- скины (покупаются за снежинки) ---------- */
  var SKIN_BASE = {
    light: '#FFC474', mid: '#FF8240', deep: '#D23C20', side: '#B22E19', rim: 'rgba(160,45,22,0.75)',
    band: 'rgba(255,231,194,0.92)', seam: 'rgba(170,50,25,0.28)',
    scarf: '#2AA7BA', scarfDark: '#1E8A9E', scarfLight: 'rgba(150,235,245,0.75)',
    hole1: '#5E8CC9', hole2: '#1C3763', holeShadow: 'rgba(120,30,15,0.55)', holeRim: '#FFE1B5',
    valve: '#FFE3B5', valveRim: 'rgba(150,45,22,0.8)',
    face: '#3B1A0E', glint: '#FFFFFF'
  };

  function makeSkin(id, name, price, desc, overrides) {
    var c = {}, k;
    for (k in SKIN_BASE) {
      if (Object.prototype.hasOwnProperty.call(SKIN_BASE, k)) c[k] = SKIN_BASE[k];
    }
    if (overrides) {
      for (k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) c[k] = overrides[k];
      }
    }
    return { id: id, name: name, price: price, desc: desc, colors: c };
  }

  var SKINS = [
    makeSkin('classic', 'Классика', 0, 'Тёплая оранжевая с бирюзовым шарфом', null),
    makeSkin('mint', 'Мятная', 50, 'Свежая, как морозное утро', {
      light: '#D8FFF0', mid: '#7FE3C4', deep: '#2FAE93', side: '#1E8574', rim: 'rgba(25,110,95,0.7)',
      band: 'rgba(255,255,255,0.95)', seam: 'rgba(30,130,110,0.25)',
      scarf: '#FF8FB1', scarfDark: '#E0628C', scarfLight: 'rgba(255,205,220,0.8)',
      hole1: '#7A9FE0', hole2: '#2A4785', holeShadow: 'rgba(20,60,60,0.5)', holeRim: '#FFF1D6',
      valve: '#FFF6E6', valveRim: 'rgba(30,110,95,0.7)'
    }),
    makeSkin('berry', 'Ягодка', 90, 'Малиновая, с сиреневым шарфом', {
      light: '#FFB3C7', mid: '#F0587F', deep: '#B0224B', side: '#8E1B3C', rim: 'rgba(120,25,55,0.75)',
      band: 'rgba(255,235,240,0.95)', seam: 'rgba(130,30,60,0.3)',
      scarf: '#7C5CFF', scarfDark: '#5B3ED6', scarfLight: 'rgba(205,190,255,0.8)',
      hole1: '#8A7BE0', hole2: '#3A2B75', holeShadow: 'rgba(70,15,40,0.55)', holeRim: '#FFE1EC',
      valve: '#FFE9F0', valveRim: 'rgba(120,25,55,0.75)'
    }),
    makeSkin('lemon', 'Лимонная', 140, 'Солнечная, с зелёным шарфом', {
      light: '#FFF2A8', mid: '#FFD54A', deep: '#E8A31C', side: '#C28212', rim: 'rgba(150,100,10,0.7)',
      band: 'rgba(255,255,255,0.95)', seam: 'rgba(170,115,15,0.25)',
      scarf: '#5BCB7A', scarfDark: '#359E58', scarfLight: 'rgba(200,245,210,0.8)',
      hole1: '#7AB5E8', hole2: '#2A5A9E', holeShadow: 'rgba(110,70,5,0.5)', holeRim: '#FFF7DC',
      valve: '#FFFBE6', valveRim: 'rgba(150,100,10,0.7)'
    }),
    makeSkin('night', 'Ночная', 200, 'Звёздное небо на боку', {
      light: '#8FA2FF', mid: '#4A58C9', deep: '#242B7A', side: '#1A1F5C', rim: 'rgba(18,22,80,0.8)',
      band: 'rgba(255,214,110,0.95)', seam: 'rgba(255,255,255,0.12)',
      scarf: '#FFD25A', scarfDark: '#D99E2B', scarfLight: 'rgba(255,240,180,0.85)',
      hole1: '#8FA5E8', hole2: '#2A3A7A', holeShadow: 'rgba(5,10,40,0.65)', holeRim: '#FFE9B0',
      valve: '#FFE3B5', valveRim: 'rgba(30,30,80,0.8)',
      face: '#FFF1CF', glint: '#FFD75E', stars: true, starColor: '#FFF4CF'
    }),
    makeSkin('rainbow', 'Радужная', 280, 'Все цвета зимы сразу', {
      light: '#FFFFFF', mid: '#FFE9F2', deep: '#E8C6D8', side: '#C99BB8', rim: 'rgba(150,90,130,0.6)',
      band: 'rgba(255,255,255,0.9)', seam: 'rgba(255,255,255,0.35)',
      scarf: '#FFE066', scarfDark: '#E0A021', scarfLight: 'rgba(255,250,210,0.85)',
      hole1: '#7AA7E8', hole2: '#2A4785', holeShadow: 'rgba(80,40,70,0.45)', holeRim: '#FFFFFF',
      valve: '#FFFFFF', valveRim: 'rgba(150,90,130,0.6)',
      face: '#2A1A0E', glint: '#FFFFFF', rainbow: true, facePlate: 'rgba(255,255,255,0.55)'
    }),
    makeSkin('frost', 'Снежная королева', 380, 'Ледяная красавица с короной', {
      light: '#FFFFFF', mid: '#BFE9FF', deep: '#6DB9EC', side: '#3E8AC2', rim: 'rgba(40,110,170,0.7)',
      band: 'rgba(255,255,255,0.95)', seam: 'rgba(70,145,205,0.25)',
      scarf: '#B48CFF', scarfDark: '#8A61E0', scarfLight: 'rgba(230,215,255,0.85)',
      hole1: '#9FD4FF', hole2: '#3468A8', holeShadow: 'rgba(30,80,130,0.5)', holeRim: '#FFFFFF',
      valve: '#FFFFFF', valveRim: 'rgba(40,110,170,0.7)',
      face: '#2A3350', glint: '#FFFFFF', crown: true
    })
  ];
  var SKIN_MAP = {};
  (function () {
    for (var i = 0; i < SKINS.length; i++) SKIN_MAP[SKINS[i].id] = SKINS[i];
  })();
  function getSkin(id) { return SKIN_MAP[id] || SKINS[0]; }

  /* ---------- состояние игры ---------- */
  var S = {
    mode: 'menu',                 // menu | play | paused | over
    animT: 0,                     // время анимаций
    gameT: 0,                     // время текущего заезда
    entities: [],
    particles: [],
    ambient: [],
    decor: { side: [], path: [] },
    renderList: [],
    player: {
      x: 0, y: 0, r: 30, vx: 0, roll: 0, mood: 'normal', moodT: 0,
      invuln: 0, slow: 0, shield: false, magnet: 0, hitR: 22,
      lift: 0, boostT: 0, boostDur: 0, boostStartDist: 0, skin: null
    },
    hearts: 3, heartEls: [],
    score: 0, meters: 0, snow: 0, distance: 0, speed: 320, prog: 0,
    wallet: 0, owned: ['classic'], skinId: 'classic', shopOpen: false,
    flights: 0, lastFlightMeters: 0,
    rowTimer: 0.9, rowInterval: 0.92, lastGap: 0,
    powerCooldown: 7, trampCooldown: 8, sinceHare: 0,
    shake: 0, flash: 0,
    best: Math.max(0, parseInt(storeGet(BEST_KEY, '0'), 10) || 0),
    newRecord: false, hits: 0, overT: 0, overTimer: 0,
    keys: { left: false, right: false },
    pointer: { active: false, id: null, startX: 0, startPlayerX: 0, targetX: 0 },
    scroll: 0, combo: 0, comboT: 0, emitter: 0, tutorial: 0,
    frozen: false,
    eventLog: []
  };

  function logEvent(ev) {
    if (S.eventLog.length < 300) S.eventLog.push(ev);
  }

  /* ============================ РАЗМЕРЫ И ДЕКОР ============================ */

  function resize() {
    var cssW = window.innerWidth, cssH = window.innerHeight;
    if (!cssW || !cssH) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.H = VH;
    view.scale = cssH / VH;
    view.W = cssW / view.scale;
    view.bandW = Math.min(view.W * 0.86, 500, VH * 0.62);
    view.bandX = (view.W - view.bandW) / 2;
    view.playerY = VH - 150;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));

    var p = S.player;
    if (S.mode === 'menu') {
      p.r = 38;
      p.x = view.W / 2;
      p.y = VH * 0.55;
    } else {
      p.r = 30;
      p.y = view.playerY;
      p.x = clamp(p.x, view.bandX + 15, view.bandX + view.bandW - 15);
    }
    buildDecor();
    buildAmbient();
  }

  function makeDecor(type, x, y, extra) {
    var d = { type: type, x: x, y: y, seed: Math.random() * 100, size: 10, rot: 0, variant: 'a' };
    if (extra) { for (var k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) d[k] = extra[k]; } }
    return d;
  }

  function buildDecor() {
    var B = view.bandW, bx = view.bandX, W = view.W;
    var span = VH + 160;
    var side = [], path = [];

    function fillSide(x0, w) {
      if (w < 10) return;
      // ёлки
      if (w > 78) {
        var n = Math.max(1, Math.round((span / 290) * Math.min(2.4, w / 90)));
        for (var i = 0; i < n; i++) {
          var r = rand(26, Math.min(60, w * 0.4));
          var lo = x0 + r * 0.72 + 4;
          var hi = x0 + w - Math.max(5, r * 0.22);
          if (hi < lo) continue;
          side.push(makeDecor('fir', rand(lo, hi), rand(0, span), { size: r }));
        }
      }
      // кусты
      var nb = Math.max(1, Math.round(span / 230));
      for (var b = 0; b < nb; b++) {
        var bs = rand(12, Math.min(23, w * 0.24 + 7));
        side.push(makeDecor('bush', rand(x0 + bs * 0.55 + 3, x0 + w - bs * 0.55 - 1), rand(0, span), { size: bs }));
      }
      // сугробы
      var nd = Math.max(2, Math.round(span / 145));
      for (var d = 0; d < nd; d++) {
        var ds = rand(11, Math.min(26, w * 0.26 + 5));
        side.push(makeDecor('drift', rand(x0 + ds * 0.6 + 2, x0 + w - ds * 0.6), rand(0, span), { size: ds }));
      }
      // льдинки и блёстки
      var ns = Math.max(1, Math.round(span / 190));
      for (var s = 0; s < ns; s++) {
        var shard = Math.random() < 0.4;
        if (shard) {
          side.push(makeDecor('shard', rand(x0 + 14, x0 + w - 14), rand(0, span), { size: rand(7, Math.min(14, w * 0.2 + 4)) }));
        } else {
          side.push(makeDecor('sparkle', rand(x0 + 14, x0 + w - 14), rand(0, span), { size: rand(2.6, 4.8) }));
        }
      }
    }
    fillSide(0, bx);
    fillSide(bx + B, W - bx - B);

    // флажки-маркеры вдоль краёв трассы
    var mstep = 190;
    for (var y = rand(0, mstep); y < span; y += mstep) {
      var va = Math.random() < 0.5 ? 'a' : 'b';
      side.push(makeDecor('marker', bx + rand(3, 8), y, { size: 11, variant: va }));
      side.push(makeDecor('marker', bx + B - rand(3, 8), y + mstep / 2, { size: 11, variant: va === 'a' ? 'b' : 'a' }));
    }
    // мелочи на трассе
    var nt = Math.max(5, Math.round(span / 130));
    for (var t = 0; t < nt; t++) {
      path.push(makeDecor('track', rand(bx + 32, bx + B - 32), rand(0, span), { size: rand(26, 62), rot: rand(-0.06, 0.06) }));
    }
    var nc = Math.max(8, Math.round(span / 62));
    for (var c = 0; c < nc; c++) {
      path.push(makeDecor('clump', rand(bx + 14, bx + B - 14), rand(0, span), { size: rand(3, 7.5), rot: rand(0, 3.14) }));
    }
    var ng = Math.max(6, Math.round(span / 95));
    for (var g = 0; g < ng; g++) {
      path.push(makeDecor('glint', rand(bx + 16, bx + B - 16), rand(0, span), { size: rand(2.4, 4.4) }));
    }

    side.sort(function (a, b) { return a.y - b.y; });
    S.decor.side = side;
    S.decor.path = path;
  }

  function buildAmbient() {
    var n = Math.round(clamp(view.W * VH / 12000, 26, 80));
    S.ambient = [];
    for (var i = 0; i < n; i++) {
      S.ambient.push({
        x: Math.random() * view.W, y: Math.random() * VH,
        r: rand(1.2, 3.2), vy: rand(35, 85), phase: rand(0, TAU),
        sway: rand(8, 22), alpha: rand(0.35, 0.8)
      });
    }
  }

  function updateDecor(dt, speed) {
    var dy = speed * dt;
    var span = VH + 160;
    var i, arr;
    arr = S.decor.side;
    for (i = 0; i < arr.length; i++) {
      var d = arr[i];
      d.y += dy;
      if (d.y > VH + 90) d.y -= span;
    }
    arr = S.decor.path;
    for (i = 0; i < arr.length; i++) {
      var q = arr[i];
      q.y += dy;
      if (q.y > VH + 90) q.y -= span;
    }
  }

  function updateAmbient(dt, speed) {
    var f, i;
    for (i = 0; i < S.ambient.length; i++) {
      f = S.ambient[i];
      f.y += (f.vy + speed * 0.12) * dt;
      f.x += Math.sin(S.animT * 1.6 + f.phase) * f.sway * dt;
      if (f.y > VH + 14) { f.y = -14; f.x = Math.random() * view.W; }
      if (f.x < -12) f.x += view.W + 24;
      else if (f.x > view.W + 12) f.x -= view.W + 24;
    }
  }

  function drawAmbient() {
    for (var i = 0; i < S.ambient.length; i++) {
      var f = S.ambient[i];
      ctx.fillStyle = 'rgba(255,255,255,' + f.alpha.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, TAU);
      ctx.fill();
    }
  }

  /* ============================ ЧАСТИЦЫ ============================ */

  function addParticle(p) {
    if (S.particles.length >= 260) return;
    p.max = p.life;
    if (p.alpha == null) p.alpha = 1;
    if (p.g == null) p.g = 0;
    S.particles.push(p);
  }

  function updateParticles(dt) {
    for (var i = S.particles.length - 1; i >= 0; i--) {
      var p = S.particles[i];
      p.life -= dt;
      if (p.life <= 0) { S.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.g) p.vy += p.g * dt;
      if (p.vr) p.rot = (p.rot || 0) + p.vr * dt;
    }
  }

  function drawParticles() {
    for (var i = 0; i < S.particles.length; i++) {
      var p = S.particles[i];
      var a = clamp(p.life / p.max / 0.45, 0, 1) * p.alpha;
      if (p.shape === 'text') {
        ctx.globalAlpha = a;
        ctx.font = '900 ' + p.size + 'px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(3, p.size * 0.3);
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
      } else if (p.shape === 'spark') {
        ctx.globalAlpha = a;
        Art.sparkle(ctx, p.x, p.y, p.size, p.color, p.life * 5);
        ctx.globalAlpha = 1;
      } else if (p.shape === 'shard') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function floatText(x, y, text, color, size) {
    addParticle({ x: x, y: y, vx: 0, vy: -52, g: 0, life: 0.85, size: size || 18, color: color || '#1E7FBF', shape: 'text', text: text });
  }

  function snowBurst(x, y) {
    for (var i = 0; i < 9; i++) {
      var a = Math.random() * TAU, sp = rand(40, 150);
      addParticle({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, g: 160,
        life: rand(0.3, 0.6), size: rand(1.4, 3.2), shape: 'circle',
        color: i % 3 === 0 ? '#FFFFFF' : (i % 3 === 1 ? '#9BDBFF' : '#58B7EE')
      });
    }
    for (var j = 0; j < 3; j++) {
      var a2 = Math.random() * TAU, sp2 = rand(20, 80);
      addParticle({
        x: x, y: y, vx: Math.cos(a2) * sp2, vy: Math.sin(a2) * sp2 - 50, g: 0,
        life: rand(0.35, 0.55), size: rand(3, 5), color: '#FFFFFF', shape: 'spark'
      });
    }
  }

  function powerBurst(x, y, color) {
    for (var i = 0; i < 14; i++) {
      var a = i * TAU / 14 + Math.random() * 0.3, sp = rand(70, 190);
      addParticle({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 60,
        life: rand(0.35, 0.6), size: rand(2, 4), color: i % 2 ? color : '#FFFFFF', shape: 'circle', alpha: 0.95
      });
    }
    for (var j = 0; j < 4; j++) {
      addParticle({
        x: x, y: y, vx: rand(-60, 60), vy: rand(-90, -20), g: 0,
        life: rand(0.4, 0.6), size: rand(4, 6.5), color: '#FFFFFF', shape: 'spark'
      });
    }
  }

  function crumbBurst(x, y, n) {
    var cols = ['#FF8240', '#FFC474', '#FFFFFF', '#D23C20', '#2AA7BA'];
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = rand(80, 300);
      addParticle({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, g: 420,
        life: rand(0.45, 0.85), size: rand(1.8, 4.6), color: cols[i % cols.length], shape: 'circle'
      });
    }
    for (var j = 0; j < 8; j++) {
      var a2 = Math.random() * TAU, sp2 = rand(40, 160);
      addParticle({
        x: x, y: y, vx: Math.cos(a2) * sp2, vy: Math.sin(a2) * sp2 - 40, g: 0,
        life: rand(0.4, 0.7), size: rand(2, 3.6), color: '#FFFFFF', shape: 'circle', alpha: 0.9
      });
    }
  }

  function shieldBurst(x, y) {
    for (var i = 0; i < 12; i++) {
      var a = i * TAU / 12 + Math.random() * 0.4, sp = rand(90, 240);
      addParticle({
        x: x + Math.cos(a) * 26, y: y + Math.sin(a) * 26,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 320,
        life: rand(0.45, 0.8), size: rand(3, 5.5), shape: 'shard',
        color: i % 2 ? '#BFE9FF' : '#FFFFFF', rot: Math.random() * TAU, vr: rand(-8, 8)
      });
    }
  }

  function driftBurst(x, y) {
    for (var i = 0; i < 10; i++) {
      var a = Math.random() * TAU, sp = rand(30, 110);
      addParticle({
        x: x + rand(-10, 10), y: y + rand(-8, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, g: 80,
        life: rand(0.35, 0.65), size: rand(3, 7), color: i % 2 ? '#FFFFFF' : '#D6ECFB', shape: 'circle', alpha: 0.9
      });
    }
  }

  /* ============================ ИНТЕРФЕЙС ============================ */

  var toastTimer = 0;
  function showToast(text) {
    if (!elToast) return;
    elToast.textContent = text;
    elToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { elToast.classList.remove('show'); }, 1400);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    if (elToast) elToast.classList.remove('show');
  }

  function flash(color, opacity) {
    if (!elFlash) return;
    elFlash.style.background = color;
    elFlash.style.opacity = String(opacity);
    S.flash = opacity;
  }
  function updateFlash(dt) {
    if (S.flash > 0) {
      S.flash = Math.max(0, S.flash - dt * 1.9);
      if (elFlash) elFlash.style.opacity = String(S.flash);
    }
  }

  function buildHearts() {
    elHearts.innerHTML = '';
    S.heartEls = [];
    for (var i = 0; i < 3; i++) {
      var span = document.createElement('span');
      span.className = 'heart';
      span.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + HEART_PATH + '"/></svg>';
      elHearts.appendChild(span);
      S.heartEls.push(span);
    }
  }

  function syncHearts(lostIndex) {
    for (var i = 0; i < S.heartEls.length; i++) {
      var el = S.heartEls[i];
      if (i >= S.hearts) el.classList.add('lost'); else el.classList.remove('lost');
      if (lostIndex == null) el.classList.remove('pop');
    }
    if (lostIndex != null && S.heartEls[lostIndex]) {
      var pop = S.heartEls[lostIndex];
      pop.classList.remove('pop');
      void pop.offsetWidth;
      pop.classList.add('pop');
    }
    elHearts.setAttribute('aria-label', 'Жизни: ' + S.hearts + ' из 3');
  }

  var lastChips = null;
  var lastWalletChipHidden = null;
  function syncHud() {
    var sc = S.meters + S.snow * 10;
    S.score = sc;
    var str = String(sc);
    if (elScore && elScore.textContent !== str) elScore.textContent = str;

    var active = S.mode === 'play' || S.mode === 'paused';
    var chips = '';
    if (active) {
      var p = S.player;
      if (p.boostT > 0) chips += '<span class="chip chip-boost">🚀 Полёт <b>' + Math.ceil(p.boostT) + 'с</b></span>';
      if (p.shield) chips += '<span class="chip chip-shield">🧊 Ледяной щит</span>';
      if (p.magnet > 0) chips += '<span class="chip chip-magnet">🧲 Магнит <b>' + Math.ceil(p.magnet) + 'с</b></span>';
      if (p.slow > 0 && p.boostT <= 0) chips += '<span class="chip chip-slow">❄ Сугроб: медленнее</span>';
    }
    if (chips !== lastChips) {
      if (elHudEffects) elHudEffects.innerHTML = chips;
      lastChips = chips;
    }
    if (elHudWalletChip && lastWalletChipHidden !== !active) {
      lastWalletChipHidden = !active;
      elHudWalletChip.classList.toggle('hidden', lastWalletChipHidden);
    }
    if (elHudWallet && elHudWallet.textContent !== String(S.wallet)) elHudWallet.textContent = String(S.wallet);
  }

  function bumpScore() {
    if (!elScorePill) return;
    elScorePill.classList.remove('bump');
    void elScorePill.offsetWidth;
    elScorePill.classList.add('bump');
  }

  function syncSoundButtons() {
    var on = window.Sfx ? window.Sfx.enabled : true;
    if (elSoundHud) {
      elSoundHud.textContent = on ? '🔊' : '🔇';
      elSoundHud.classList.toggle('off', !on);
      elSoundHud.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук');
      elSoundHud.title = on ? 'Звук включён (M)' : 'Звук выключен (M)';
    }
    if (elSoundPause) elSoundPause.textContent = on ? 'Звук: включён' : 'Звук: выключен';
  }

  function toggleSound() {
    if (!window.Sfx) return;
    var on = window.Sfx.toggle();
    syncSoundButtons();
    if (on) window.Sfx.click();
  }

  /* ============================ КОПИЛКА И СКИНЫ ============================ */

  function syncWalletUI() {
    var w = String(S.wallet);
    if (elWalletCount) elWalletCount.textContent = w;
    if (elShopWallet) elShopWallet.textContent = w;
    if (elOverWallet) elOverWallet.textContent = w;
    if (elHudWallet) elHudWallet.textContent = w;
  }

  function applySkin() {
    S.player.skin = getSkin(S.skinId).colors;
  }

  function loadProgress() {
    S.wallet = Math.max(0, parseInt(storeGet(WALLET_KEY, '0'), 10) || 0);
    S.owned = ['classic'];
    try {
      var raw = JSON.parse(storeGet(OWNED_KEY, '[]'));
      if (raw && raw.length) {
        for (var i = 0; i < raw.length; i++) {
          if (SKIN_MAP[raw[i]] && S.owned.indexOf(raw[i]) < 0) S.owned.push(raw[i]);
        }
      }
    } catch (e) { /* повреждённое сохранение — начинаем с классики */ }
    var saved = storeGet(SKIN_KEY, 'classic');
    S.skinId = S.owned.indexOf(saved) >= 0 ? saved : 'classic';
    applySkin();
    syncWalletUI();
  }

  function saveProgress() {
    storeSet(WALLET_KEY, S.wallet);
    storeSet(OWNED_KEY, JSON.stringify(S.owned));
    storeSet(SKIN_KEY, S.skinId);
  }

  /** Рисует ватрушку в небольшом canvas (превью скина или герой меню). */
  function drawTube(cv, colors, opts) {
    if (!cv || !cv.getContext) return;
    var c = cv.getContext('2d');
    if (!c) return;
    opts = opts || {};
    var size = cv.width || 160;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    var k = size / 160;
    c.setTransform(k, 0, 0, k, 0, 0);
    Art.player(c, {
      x: 80, y: opts.y == null ? 86 : opts.y, r: opts.r || 50, vx: 0, roll: opts.roll || 0.55,
      mood: opts.mood || 'normal', invuln: 0, shield: false, magnet: 0, lift: 0, skin: colors
    }, S.animT);
  }

  function drawHero() {
    var skin = getSkin(S.skinId).colors;
    var happy = Math.sin(S.animT * 0.9) > 0.55;
    drawTube(elMenuHero, skin, {
      y: 84 + Math.sin(S.animT * 1.7) * 2.5, r: 60, roll: S.animT * 0.7,
      mood: happy ? 'happy' : 'normal'
    });
  }

  function renderSkins() {
    if (!elSkinGrid) return;
    var html = '';
    for (var i = 0; i < SKINS.length; i++) {
      var sk = SKINS[i];
      var owned = S.owned.indexOf(sk.id) >= 0;
      var selected = S.skinId === sk.id;
      var label, cls;
      if (selected) { label = '✓ Выбран'; cls = 'selected'; }
      else if (owned) { label = 'Выбрать'; cls = 'owned'; }
      else { label = '❄ ' + sk.price; cls = 'buy'; }
      html += '<div class="skin-card' + (selected ? ' selected' : '') + '" data-skin="' + sk.id + '">'
        + '<canvas class="skin-preview" width="180" height="180" aria-hidden="true"></canvas>'
        + '<div class="skin-name">' + sk.name + '</div>'
        + '<div class="skin-desc">' + sk.desc + '</div>'
        + '<button class="btn skin-btn ' + cls + '" type="button" data-skin="' + sk.id + '"'
        + (selected ? ' aria-current="true"' : '')
        + ' aria-label="' + (selected ? 'Скин ' + sk.name + ' выбран' : owned ? 'Выбрать скин ' + sk.name : 'Купить скин ' + sk.name + ' за ' + sk.price + ' снежинок') + '">'
        + label + '</button>'
        + '</div>';
    }
    elSkinGrid.innerHTML = html;
    var cards = elSkinGrid.querySelectorAll('.skin-card');
    for (var j = 0; j < cards.length; j++) {
      var cv = cards[j].querySelector('canvas.skin-preview');
      var sk2 = SKIN_MAP[cards[j].getAttribute('data-skin')];
      if (cv && sk2) drawTube(cv, sk2.colors, { r: 50, y: 86, roll: 0.55 });
    }
  }

  function openShop() {
    if (S.mode !== 'menu') return;
    S.shopOpen = true;
    hideToast();
    renderSkins();
    syncWalletUI();
    if (elSkins) elSkins.classList.remove('hidden');
  }

  function closeShop() {
    S.shopOpen = false;
    if (elSkins) elSkins.classList.add('hidden');
    hideToast();
    syncWalletUI();
    drawHero();
  }

  function purchaseSkin(id) {
    var sk = SKIN_MAP[id];
    if (!sk) return { ok: false, reason: 'unknown' };
    if (S.owned.indexOf(id) >= 0) return chooseSkin(id);
    if (S.wallet < sk.price) {
      if (window.Sfx) window.Sfx.deny();
      showToast('Не хватает ' + (sk.price - S.wallet) + ' снежинок ❄');
      if (elSkinGrid) {
        var card = elSkinGrid.querySelector('.skin-card[data-skin="' + id + '"]');
        if (card) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
      }
      return { ok: false, reason: 'not_enough', need: sk.price - S.wallet };
    }
    S.wallet -= sk.price;
    S.owned.push(id);
    S.skinId = id;
    applySkin();
    saveProgress();
    if (window.Sfx) window.Sfx.power();
    showToast('Куплено: ' + sk.name + '! 🎉');
    renderSkins();
    syncWalletUI();
    return { ok: true, bought: true };
  }

  function chooseSkin(id) {
    if (S.owned.indexOf(id) < 0) return { ok: false, reason: 'not_owned' };
    if (S.skinId === id) return { ok: true, bought: false, same: true };
    S.skinId = id;
    applySkin();
    saveProgress();
    if (window.Sfx) window.Sfx.click();
    renderSkins();
    syncWalletUI();
    return { ok: true, bought: false };
  }

  /* ============================ РЕЖИМЫ ИГРЫ ============================ */

  function resetRun() {
    clearTimeout(S.overTimer);
    var p = S.player;
    S.entities.length = 0;
    S.particles.length = 0;
    p.x = view.bandX + view.bandW / 2;
    p.y = view.playerY;
    p.r = 30;
    p.vx = 0; p.roll = 0; p.mood = 'normal'; p.moodT = 0;
    p.invuln = 0; p.slow = 0; p.shield = false; p.magnet = 0;
    p.lift = 0; p.boostT = 0; p.boostDur = 0; p.boostStartDist = 0;
    S.hearts = 3;
    S.distance = 0; S.meters = 0; S.snow = 0; S.score = 0; S.speed = 320; S.prog = 0;
    S.rowTimer = 0.95; S.rowInterval = 0.92;
    S.lastGap = view.bandX + view.bandW / 2;
    S.powerCooldown = 7; S.trampCooldown = 8; S.sinceHare = 0;
    S.flights = 0; S.lastFlightMeters = 0;
    S.shake = 0; S.flash = 0; S.combo = 0; S.comboT = 0; S.emitter = 0;
    S.hits = 0; S.overT = 0; S.gameT = 0; S.newRecord = false;
    S.frozen = false;
    S.eventLog.length = 0;
    S.tutorial = isTouch ? 1.7 : 0;
    S.keys.left = false; S.keys.right = false;
    S.pointer.active = false; S.pointer.id = null; S.pointer.targetX = 0;
    try { canvas.classList.remove('dragging'); } catch (e) { /* ignore */ }
    if (elFlash) elFlash.style.opacity = '0';
    if (elScorePill) elScorePill.classList.remove('bump');
    S.shopOpen = false;
    elMenu.classList.add('hidden');
    elSkins.classList.add('hidden');
    elPause.classList.add('hidden');
    elOver.classList.add('hidden');
    elHud.classList.remove('hidden');
    hideToast();
    syncHearts();
    syncHud();
  }

  function startGame() {
    if (window.Sfx) window.Sfx.unlock();
    resetRun();
    S.mode = 'play';
    showToast('Поехали с горки! ❄️');
    if (window.Sfx) window.Sfx.start();
    if (document.activeElement && document.activeElement.blur) {
      try { document.activeElement.blur(); } catch (e) { /* ignore */ }
    }
  }

  function pauseGame() {
    if (S.mode !== 'play') return;
    S.mode = 'paused';
    S.keys.left = false; S.keys.right = false;
    S.pointer.active = false; S.pointer.id = null; S.pointer.targetX = 0;
    try { canvas.classList.remove('dragging'); } catch (e) { /* ignore */ }
    elPause.classList.remove('hidden');
    syncSoundButtons();
  }

  function resumeGame() {
    if (S.mode !== 'paused') return;
    S.mode = 'play';
    S.keys.left = false; S.keys.right = false;
    elPause.classList.add('hidden');
    lastTs = 0;
  }

  function goMenu() {
    clearTimeout(S.overTimer);
    S.mode = 'menu';
    S.frozen = false;
    S.entities.length = 0;
    S.particles.length = 0;
    var p = S.player;
    p.x = view.W / 2;
    p.y = VH * 0.55;
    p.r = 38;
    p.vx = 0; p.roll = 0; p.mood = 'normal'; p.moodT = 0;
    p.invuln = 0; p.slow = 0; p.shield = false; p.magnet = 0;
    p.lift = 0; p.boostT = 0; p.boostDur = 0; p.boostStartDist = 0;
    S.keys.left = false; S.keys.right = false;
    S.pointer.active = false; S.pointer.id = null; S.pointer.targetX = 0;
    S.shake = 0; S.flash = 0;
    S.shopOpen = false;
    try { canvas.classList.remove('dragging'); } catch (e) { /* ignore */ }
    if (elFlash) elFlash.style.opacity = '0';
    elHud.classList.add('hidden');
    elSkins.classList.add('hidden');
    elPause.classList.add('hidden');
    elOver.classList.add('hidden');
    elMenu.classList.remove('hidden');
    hideToast();
    if (elMenuBest) elMenuBest.textContent = String(S.best);
    syncWalletUI();
    syncHud();
    drawHero();
  }

  function gameOver() {
    S.hearts = 0;
    syncHearts();
    S.mode = 'over';
    S.overT = 0;
    S.player.mood = 'dizzy';
    S.player.moodT = 0;
    S.player.invuln = 0;
    S.player.vx = 0;
    S.player.lift = 0; S.player.boostT = 0; S.player.boostDur = 0;
    S.score = S.meters + S.snow * 10;
    S.newRecord = S.score > S.best;
    if (S.newRecord) {
      S.best = S.score;
      storeSet(BEST_KEY, S.best);
    }
    crumbBurst(S.player.x, S.player.y, 26);
    if (window.Sfx) window.Sfx.over();
    syncHud();
    clearTimeout(S.overTimer);
    S.overTimer = setTimeout(function () {
      if (S.mode === 'over') showOver();
    }, 650);
  }

  function showOver() {
    elHud.classList.add('hidden');
    elOverScore.textContent = String(S.meters + S.snow * 10);
    elOverDist.textContent = S.meters + ' м';
    elOverSnow.textContent = String(S.snow);
    elOverBest.textContent = String(S.best);
    if (elOverWallet) elOverWallet.textContent = String(S.wallet);
    if (elRecord) elRecord.classList.toggle('hidden', !S.newRecord);
    elOver.classList.remove('hidden');
  }

  /* ============================ СПАВН ============================ */

  function makeObstacle(type, x, y) {
    var def = OBSTACLES[type];
    var hit = [];
    for (var i = 0; i < def.hit.length; i++) hit.push({ x: def.hit[i].x, y: def.hit[i].y, r: def.hit[i].r });
    return {
      kind: 'obstacle', type: type, x: x, y: y, half: def.half, hit: hit,
      harmless: !!def.harmless, seed: rand(1, 99), rowGap: 0, touched: false, vx: 0, dir: 1
    };
  }

  function pickObstacleType() {
    var r = Math.random() * OB_TOTAL;
    for (var i = 0; i < OB_KEYS.length; i++) {
      r -= OBSTACLES[OB_KEYS[i]].weight;
      if (r <= 0) return OB_KEYS[i];
    }
    return OB_KEYS[0];
  }

  function tryPlaceObstacle(placed, gap, gapHalf, y) {
    var bx = view.bandX, B = view.bandW;
    var gapL = gap - gapHalf, gapR = gap + gapHalf;
    for (var attempt = 0; attempt < 16; attempt++) {
      var type = pickObstacleType();
      var half = OBSTACLES[type].half;
      var leftLo = bx + 6 + half, leftHi = gapL - 5 - half;
      var rightLo = gapR + 5 + half, rightHi = bx + B - 6 - half;
      var opts = [];
      if (leftHi >= leftLo) opts.push([leftLo, leftHi]);
      if (rightHi >= rightLo) opts.push([rightLo, rightHi]);
      if (!opts.length) return null;
      var rng = opts[Math.floor(Math.random() * opts.length)];
      var x = rand(rng[0], rng[1]);
      var ok = true;
      for (var j = 0; j < placed.length; j++) {
        if (Math.abs(x - placed[j].x) < half + placed[j].half + 10) { ok = false; break; }
      }
      if (!ok) continue;
      var ob = makeObstacle(type, x, y);
      ob.rowGap = gap;
      S.entities.push(ob);
      return ob;
    }
    return null;
  }

  function addSnowflake(x, y) {
    S.entities.push({ kind: 'snowflake', x: x, y: y, r: 13, seed: rand(1, 99) });
  }

  function addPowerup(type, x, y, r) {
    S.entities.push({ kind: 'power', type: type, x: x, y: y, r: r || (type === 'trampoline' ? 24 : 20), seed: rand(1, 99) });
  }

  function spawnHare(diff) {
    var bx = view.bandX, B = view.bandW;
    var dir = Math.random() < 0.5 ? 1 : -1;
    var hare = makeObstacle('fir', dir > 0 ? bx - 46 : bx + B + 46, -70);
    hare.type = 'hare';
    hare.half = 30;
    hare.harmless = false;
    hare.hit = [{ x: 0, y: 0, r: 21 }];
    hare.dir = dir;
    hare.vx = dir * (78 + 62 * diff);
    hare.y = -70;
    S.entities.push(hare);
    S.sinceHare = 0;
  }

  /** Создаёт новый ряд препятствий; возвращает дополнительную паузу до следующего ряда. */
  function spawnRow() {
    var bx = view.bandX, B = view.bandW, diff = S.prog;
    var ySpawn = -70;

    // Заяц, перебегающий склон
    if (S.gameT > 9 && S.sinceHare > 7 && Math.random() < 0.17) {
      spawnHare(diff);
      return 0.32;
    }

    var gapHalf = 54 - 10 * diff;
    var maxShift = 420 * S.rowInterval * (0.5 + 0.2 * diff);
    var gap = S.lastGap + rand(-maxShift, maxShift);
    gap = clamp(gap, bx + gapHalf + 12, bx + B - gapHalf - 12);
    S.lastGap = gap;

    var count = 1
      + (Math.random() < 0.36 + 0.34 * diff ? 1 : 0)
      + (Math.random() < 0.05 + 0.24 * diff ? 1 : 0);
    var placed = [];
    for (var i = 0; i < count; i++) {
      var ob = tryPlaceObstacle(placed, gap, gapHalf, ySpawn);
      if (ob) placed.push(ob);
    }

    // Трамплин (раз в ~20–30 с) или бонус (раз в ~17–26 с) — в безопасном коридоре ряда
    S.trampCooldown -= S.rowInterval;
    S.powerCooldown -= S.rowInterval;
    var special = null;
    if (S.trampCooldown <= 0 && S.gameT > 8) {
      special = 'trampoline';
      S.trampCooldown = 20 + Math.random() * 10;
    } else if (S.powerCooldown <= 0) {
      S.powerCooldown = 17 + Math.random() * 9;
      special = Math.random() < 0.5 ? 'shield' : 'magnet';
      if (special === 'magnet' && S.player.magnet > 3) special = 'shield';
      if (special === 'shield' && S.player.shield) special = 'magnet';
    }

    // Снежинки и особый объект — в безопасном коридоре ряда
    var trail = Math.random() < 0.85 ? (2 + (Math.random() < 0.5 ? 1 : 0)) : 0;
    var xs = function (off) { return clamp(gap + off, bx + 20, bx + B - 20); };
    if (special) {
      addPowerup(special, gap, ySpawn, special === 'trampoline' ? 24 : 20);
      if (trail >= 2) { addSnowflake(xs(-60), ySpawn); addSnowflake(xs(60), ySpawn); }
      else if (trail === 1) { addSnowflake(xs(-60), ySpawn); }
    } else if (trail === 3) {
      addSnowflake(xs(-50), ySpawn - 14);
      addSnowflake(xs(4), ySpawn + 8);
      addSnowflake(xs(50), ySpawn + 30);
    } else if (trail === 2) {
      addSnowflake(xs(-4), ySpawn - 8);
      addSnowflake(xs(6), ySpawn + 44);
    } else if (trail === 1) {
      addSnowflake(xs(0), ySpawn + 6);
    }
    return 0;
  }

  /* ============================ УПРАВЛЕНИЕ ============================ */

  function updatePlayerControl(dt) {
    var p = S.player, bx = view.bandX, B = view.bandW;
    var minX = bx + 15, maxX = bx + B - 15;
    var eff = 420 * (p.slow > 0 ? 0.5 : 1);
    var dir = (S.keys.right ? 1 : 0) - (S.keys.left ? 1 : 0);

    if (dir !== 0) {
      p.vx = approach(p.vx, dir * eff, 3400 * dt);
      p.x += p.vx * dt;
    } else if (S.pointer.active) {
      var tx = clamp(S.pointer.targetX, minX, maxX);
      var step = eff * dt;
      var dx = clamp(tx - p.x, -step, step);
      p.x += dx;
      p.vx = dt > 0 ? dx / dt : 0;
    } else {
      p.vx = approach(p.vx, 0, 3800 * dt);
      if (Math.abs(p.vx) > 1) p.x += p.vx * dt;
    }

    if (p.x < minX) { p.x = minX; if (p.vx < 0) p.vx = 0; }
    if (p.x > maxX) { p.x = maxX; if (p.vx > 0) p.vx = 0; }
    p.vx = clamp(p.vx, -eff * 1.25, eff * 1.25);
  }

  function pointerDown(e) {
    if (S.mode !== 'play' || S.pointer.active) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (window.Sfx) window.Sfx.unlock();
    S.pointer.active = true;
    S.pointer.id = e.pointerId;
    S.pointer.startX = e.clientX;
    S.pointer.startPlayerX = S.player.x;
    S.pointer.targetX = S.player.x;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    try { canvas.classList.add('dragging'); } catch (err) { /* ignore */ }
    if (e.cancelable) e.preventDefault();
  }

  function pointerMove(e) {
    if (!S.pointer.active || e.pointerId !== S.pointer.id || S.mode !== 'play') return;
    var dxLogical = (e.clientX - S.pointer.startX) / view.scale;
    S.pointer.targetX = S.pointer.startPlayerX + dxLogical * 1.45;
    if (e.cancelable) e.preventDefault();
  }

  function pointerUp(e) {
    if (!S.pointer.active || e.pointerId !== S.pointer.id) return;
    S.pointer.active = false;
    S.pointer.id = null;
    try { canvas.classList.remove('dragging'); } catch (err) { /* ignore */ }
    try {
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    } catch (err) { /* ignore */ }
  }

  function isLeftKey(e) { return e.code === 'ArrowLeft' || e.code === 'KeyA' || e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф'; }
  function isRightKey(e) { return e.code === 'ArrowRight' || e.code === 'KeyD' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В'; }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var code = e.code || '';
    if (S.shopOpen) {
      // в магазине клавиши не должны запускать игру из-под него
      if (code === 'Escape' || e.key === 'Escape') {
        closeShop();
        e.preventDefault();
      } else if (code === 'KeyM' || e.key === 'm' || e.key === 'M' || e.key === 'ь' || e.key === 'Ь') {
        if (!e.repeat) toggleSound();
      }
      return;
    }
    if (isLeftKey(e)) {
      if (S.mode === 'play') { S.keys.left = true; S.pointer.active = false; }
      e.preventDefault();
      return;
    }
    if (isRightKey(e)) {
      if (S.mode === 'play') { S.keys.right = true; S.pointer.active = false; }
      e.preventDefault();
      return;
    }
    if (code === 'Space' || code === 'Enter' || e.key === ' ' || e.key === 'Enter') {
      if (S.mode === 'menu' || S.mode === 'over') {
        if (!e.repeat) startGame();
      } else if (S.mode === 'paused' && code === 'Enter' && !e.repeat) {
        resumeGame();
      }
      if (S.mode === 'play' || S.mode === 'menu' || S.mode === 'over') e.preventDefault();
      return;
    }
    if (code === 'KeyP' || code === 'Escape' || e.key === 'p' || e.key === 'P' || e.key === 'Escape' || e.key === 'з' || e.key === 'З') {
      if (e.repeat) return;
      if (S.mode === 'play') pauseGame();
      else if (S.mode === 'paused') resumeGame();
      e.preventDefault();
      return;
    }
    if (code === 'KeyM' || e.key === 'm' || e.key === 'M' || e.key === 'ь' || e.key === 'Ь') {
      if (!e.repeat) toggleSound();
    }
  }

  function onKeyUp(e) {
    if (isLeftKey(e)) S.keys.left = false;
    if (isRightKey(e)) S.keys.right = false;
  }

  /* ============================ ГЛАВНЫЙ ЦИКЛ ============================ */

  function updatePlay(dt) {
    var p = S.player;
    S.gameT += dt;
    S.prog = clamp((S.distance - 1200) / 26000, 0, 1);
    S.speed = 320 + 280 * S.prog;
    S.rowInterval = 0.92 - 0.26 * S.prog;
    // в полёте с трамплина горка летит в BOOST_MULT раз быстрее
    var flow = S.speed * (p.boostT > 0 ? BOOST_MULT : 1);
    S.distance += flow * dt;
    S.meters = Math.floor(S.distance / 40);
    S.scroll += flow * dt;
    updateDecor(dt, flow);
    updateAmbient(dt, flow);

    // таймеры
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.slow > 0) p.slow = Math.max(0, p.slow - dt);
    if (p.magnet > 0) p.magnet = Math.max(0, p.magnet - dt);
    if (p.moodT > 0) {
      p.moodT -= dt;
      if (p.moodT <= 0 && p.mood !== 'dizzy') p.mood = 'normal';
    }
    if (S.comboT > 0) {
      S.comboT -= dt;
      if (S.comboT <= 0) S.combo = 0;
    }
    S.sinceHare += dt;
    if (S.tutorial > 0) {
      S.tutorial -= dt;
      if (S.tutorial <= 0 && S.mode === 'play' && isTouch) showToast('Веди пальцем влево-вправо 👆');
    }

    updatePlayerControl(dt);

    // новые ряды
    S.rowTimer -= dt;
    if (S.rowTimer <= 0) {
      var extra = spawnRow();
      S.rowTimer = S.rowInterval + (extra || 0);
    }

    // сущности
    for (var i = S.entities.length - 1; i >= 0; i--) {
      var e = S.entities[i];
      e.y += flow * dt;
      if (e.kind === 'obstacle' && e.vx) e.x += e.vx * dt;

      // магнит притягивает снежинки
      if (e.kind === 'snowflake' && p.magnet > 0) {
        var mdx = p.x - e.x, mdy = p.y - e.y;
        var md = Math.sqrt(mdx * mdx + mdy * mdy) || 1;
        if (md < 220) {
          var pull = 760 * dt * (md < 90 ? 1 : 0.85);
          e.x += mdx / md * pull;
          e.y += mdy / md * pull;
        }
      }

      var gone = false;
      if (e.kind === 'snowflake') {
        var sdx = p.x - e.x, sdy = p.y - e.y;
        if (sdx * sdx + sdy * sdy < (p.hitR + e.r) * (p.hitR + e.r)) {
          collectSnowflake(e);
          gone = true;
        }
      } else if (e.kind === 'power') {
        var pdx = p.x - e.x, pdy = p.y - e.y;
        if (pdx * pdx + pdy * pdy < (p.hitR + e.r) * (p.hitR + e.r)) {
          collectPower(e);
          gone = true;
        }
      } else if (e.kind === 'obstacle') {
        // в полёте ватрушка летит над препятствиями — они не страшны
        if (p.boostT <= 0 && hitsObstacle(p, e, p.hitR)) {
          if (e.harmless) {
            if (!e.touched) {
              e.touched = true;
              hitDrift(e);
              gone = true;
            }
          } else if (p.invuln <= 0) {
            hitByObstacle(e);
            if (S.mode !== 'play') break;
          }
        }
      }

      if (gone || e.y > VH + 90) {
        S.entities.splice(i, 1);
        continue;
      }
      if (e.kind === 'obstacle' && e.type === 'hare') {
        if ((e.dir > 0 && e.x - view.bandX > view.bandW + 70) || (e.dir < 0 && view.bandX - e.x > 70)) {
          S.entities.splice(i, 1);
        }
      }
    }

    if (S.mode !== 'play') {
      updateParticles(dt);
      syncHud();
      return;
    }

    // полёт с трамплина: таймер, высота и мягкое приземление
    if (p.boostT > 0) {
      p.boostT -= dt;
      if (p.boostT <= 0) {
        p.boostT = 0;
        p.boostDur = 0;
        p.lift = 0;
        var gain = Math.max(0, Math.round((S.distance - p.boostStartDist) / 40));
        S.lastFlightMeters = gain;
        p.invuln = Math.max(p.invuln, 1.0);
        p.mood = 'happy';
        p.moodT = 0.5;
        snowBurst(p.x, p.y + p.r * 0.5);
        driftBurst(p.x, p.y + p.r * 0.3);
        floatText(p.x, p.y - 64, '+' + gain + ' м', '#1E7FBF', 26);
        if (window.Sfx) window.Sfx.land();
        S.shake = Math.max(S.shake, 5);
        flash('rgba(220,240,255,0.6)', 0.25);
      } else {
        var u = 1 - p.boostT / p.boostDur;
        var e2 = clamp(Math.min(u, 1 - u) / 0.16, 0, 1);
        p.lift = e2 * e2 * (3 - 2 * e2);
      }
    }

    // снежная пыль из-под ватрушки
    S.emitter -= dt;
    if (S.emitter <= 0) {
      S.emitter = 0.045;
      if (p.boostT > 0) {
        addParticle({
          x: p.x + rand(-p.r * 0.7, p.r * 0.7), y: p.y + p.r * 0.5 + rand(-6, 10),
          vx: rand(-40, 40) - p.vx * 0.1, vy: flow * 0.5 + rand(0, 90), g: 0,
          life: rand(0.24, 0.45), size: rand(1.8, 4.6), shape: 'circle', alpha: 0.9,
          color: Math.random() < 0.55 ? '#FFFFFF' : '#BFE9FF'
        });
        if (Math.random() < 0.4) {
          addParticle({
            x: p.x + rand(-p.r * 0.8, p.r * 0.8), y: p.y + p.r * 0.25,
            vx: rand(-30, 30), vy: flow * 0.5 + rand(20, 80), g: 0,
            life: rand(0.3, 0.5), size: rand(3.5, 6), shape: 'spark', color: '#FFFFFF'
          });
        }
      } else {
        addParticle({
          x: p.x + rand(-p.r * 0.6, p.r * 0.6), y: p.y + p.r * 0.82,
          vx: rand(-34, 34) - p.vx * 0.12, vy: flow * 0.52 + rand(0, 60), g: 0,
          life: rand(0.28, 0.5), size: rand(1.6, 4.2), shape: 'circle', alpha: 0.85,
          color: Math.random() < 0.5 ? '#FFFFFF' : '#C6E4FA'
        });
      }
    }
    p.roll += (flow * dt / p.r) * 0.35 + p.vx * dt * 0.02;

    updateParticles(dt);
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 26);
    syncHud();
  }

  function update(dt) {
    S.animT += dt;
    if (S.mode === 'play') {
      updatePlay(dt);
    } else if (S.mode === 'menu') {
      S.scroll += 120 * dt;
      updateDecor(dt, 120);
      updateAmbient(dt, 120);
      updateParticles(dt);
      var p = S.player;
      p.y = VH * 0.55 + Math.sin(S.animT * 1.3) * 8;
      p.x = view.W / 2;
      p.roll += dt * 0.8;
      p.vx = Math.cos(S.animT * 1.1) * 60;
      drawHero();
    } else if (S.mode === 'over') {
      S.overT += dt;
      updateParticles(dt);
      updateAmbient(dt, 40);
    }
    updateFlash(dt);
  }

  function render() {
    var scale = view.scale;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);

    Art.snow(ctx, view);
    ctx.save();
    if (S.shake > 0.05 && S.mode === 'play') {
      ctx.translate(rand(-S.shake, S.shake) * 0.55, rand(-S.shake, S.shake) * 0.55);
    }

    Art.track(ctx, view, S.scroll);

    var i;
    var pathDecor = S.decor.path;
    for (i = 0; i < pathDecor.length; i++) Art.decor(ctx, pathDecor[i], S.animT);
    var sideDecor = S.decor.side;
    for (i = 0; i < sideDecor.length; i++) Art.decor(ctx, sideDecor[i], S.animT);

    var list = S.renderList;
    list.length = 0;
    for (i = 0; i < S.entities.length; i++) list.push(S.entities[i]);
    var airborne = S.player.lift > 0.01 && S.mode === 'play';
    if (!airborne) list.push(S.player);
    list.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) {
      var it = list[i];
      if (it === S.player) Art.player(ctx, S.player, S.animT);
      else if (it.kind === 'obstacle') Art.obstacle(ctx, it, S.animT);
      else if (it.kind === 'snowflake') Art.snowflake(ctx, it, S.animT);
      else if (it.kind === 'power') Art.power(ctx, it, S.animT);
    }
    // в полёте ватрушка видна поверх всех препятствий
    if (airborne) Art.player(ctx, S.player, S.animT);

    drawParticles();
    drawAmbient();
    ctx.restore();
  }

  var lastTs = 0;
  function frame(ts) {
    window.requestAnimationFrame(frame);
    if (!lastTs) lastTs = ts;
    var dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    if (!S.frozen) update(dt);
    render();
  }

  /* ============================ СТОЛКНОВЕНИЯ И ПРИЗЫ ============================ */

  function hitsObstacle(p, e, pr) {
    for (var i = 0; i < e.hit.length; i++) {
      var h = e.hit[i];
      var dx = p.x - (e.x + h.x);
      var dy = p.y - (e.y + h.y);
      var rr = pr + h.r;
      if (dx * dx + dy * dy < rr * rr) return true;
    }
    return false;
  }

  function collectSnowflake(e) {
    S.snow += 1;
    S.wallet += 1;
    storeSet(WALLET_KEY, S.wallet);
    syncWalletUI();
    S.combo = Math.min(12, S.combo + 1);
    S.comboT = 1.3;
    if (window.Sfx) window.Sfx.pickup(S.combo - 1);
    snowBurst(e.x, e.y);
    floatText(e.x, e.y - 16, '+10', '#1E7FBF', 18);
    var p = S.player;
    if (p.invuln <= 0 && p.mood !== 'dizzy') { p.mood = 'happy'; p.moodT = 0.3; }
    bumpScore();
    syncHud();
  }

  function collectPower(e) {
    var p = S.player;
    if (e.type === 'trampoline') {
      launchFlight(e);
      return;
    }
    if (window.Sfx) window.Sfx.power();
    if (e.type === 'shield') {
      p.shield = true;
      showToast('Ледяной щит! 🧊');
      floatText(p.x, p.y - 44, 'Щит!', '#1F6FA8', 22);
      powerBurst(e.x, e.y, '#BFE9FF');
    } else {
      p.magnet = Math.max(p.magnet, 7);
      showToast('Магнит за снежинками! 🧲');
      floatText(p.x, p.y - 44, 'Магнит!', '#A2630A', 22);
      powerBurst(e.x, e.y, '#FFD76A');
    }
    if (p.invuln <= 0) { p.mood = 'happy'; p.moodT = 0.45; }
    syncHud();
  }

  /** Трамплин: ватрушка подлетает и несётся вперёд, перепрыгивая препятствия. */
  function launchFlight(e) {
    var p = S.player;
    S.flights += 1;
    if (p.boostT > 0) {
      // второй трамплин в полёте продлевает прыжок
      p.boostT += BOOST_TIME;
      p.boostDur += BOOST_TIME;
    } else {
      p.boostT = BOOST_TIME;
      p.boostDur = BOOST_TIME;
      p.boostStartDist = S.distance;
      p.slow = 0;
      p.invuln = 0;
      p.lift = 0;
    }
    p.mood = 'happy';
    p.moodT = 0.7;
    if (window.Sfx) window.Sfx.trampoline();
    showToast('Трамплин! Полетели! 🚀');
    floatText(p.x, p.y - 60, 'Ух ты!', '#1F6FA8', 24);
    powerBurst(e.x, e.y, '#FFE07A');
    snowBurst(e.x, e.y);
    S.shake = Math.max(S.shake, 7);
    flash('rgba(190,235,255,0.85)', 0.45);
    syncHud();
  }

  function hitDrift(e) {
    var p = S.player;
    p.slow = 1.5;
    if (window.Sfx) window.Sfx.drift();
    flash('rgba(150,210,250,0.75)', 0.5);
    driftBurst(e.x, e.y);
    showToast('Сугроб! Ватрушка замедлилась');
    if (p.invuln <= 0) { p.mood = 'hurt'; p.moodT = 1.2; }
    syncHud();
  }

  function hitByObstacle(e) {
    var p = S.player;
    S.hits += 1;
    logEvent({
      t: Math.round(S.gameT * 100) / 100, type: e.type || '?', kind: e.kind,
      ox: Math.round(e.x), oy: Math.round(e.y), ovx: Math.round(e.vx || 0), gap: Math.round(e.rowGap || 0),
      px: Math.round(p.x), py: Math.round(p.y), speed: Math.round(S.speed), prog: Math.round(S.prog * 100) / 100,
      slow: p.slow > 0, shield: p.shield, rowInterval: Math.round(S.rowInterval * 100) / 100,
      bandX: Math.round(view.bandX), bandW: Math.round(view.bandW)
    });
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.0;
      p.mood = 'hurt';
      p.moodT = 1.0;
      S.shake = Math.max(S.shake, 7);
      flash('rgba(160,220,255,0.75)', 0.55);
      if (window.Sfx) window.Sfx.shieldBreak();
      shieldBurst(p.x, p.y);
      showToast('Ледяной щит разбился!');
      syncHud();
      return;
    }
    S.hearts -= 1;
    S.combo = 0;
    S.comboT = 0;
    p.invuln = 1.7;
    p.mood = 'hurt';
    p.moodT = 1.1;
    S.shake = Math.max(S.shake, 11);
    flash('rgba(255,90,90,0.7)', 0.7);
    if (window.Sfx) window.Sfx.hit();
    crumbBurst(p.x, p.y, 16);
    floatText(p.x, p.y - 44, 'Ой!', '#C0392B', 22);
    (void e);
    syncHearts(S.hearts);
    if (S.hearts <= 0) gameOver();
    syncHud();
  }

  /* ============================ АВТОПИЛОТ ДЛЯ ТЕСТОВ ============================ */

  function botSteer(dt) {
    var p = S.player, bx = view.bandX, B = view.bandW;
    var target = p.x;
    var bestDy = Infinity, targetE = null;
    for (var i = 0; i < S.entities.length; i++) {
      var e = S.entities[i];
      if (e.kind !== 'obstacle') continue;
      var dy = p.y - e.y;
      // держимся за текущий ряд, пока он не уйдёт достаточно далеко вниз:
      // иначе можно срезать и зацепить его боком
      if (dy < -85) continue;
      if (dy < 640 && dy < bestDy) { bestDy = dy; targetE = e; }
    }
    if (targetE) {
      if (targetE.type === 'hare') {
        // прогнозируем, где заяц пересечёт уровень игрока к моменту встречи
        var tta = Math.max(0, (p.y - targetE.y) / S.speed);
        var predX = targetE.x + (targetE.vx || 0) * tta;
        var margin = 115;
        var left = predX - margin, right = predX + margin;
        var okL = left >= bx + 15, okR = right <= bx + B - 15;
        if (okL && okR) target = Math.abs(p.x - left) <= Math.abs(p.x - right) ? left : right;
        else if (okL) target = left;
        else if (okR) target = right;
        else target = predX < bx + B / 2 ? bx + B - 15 : bx + 15;
      } else {
        target = targetE.rowGap;
      }
    }
    target = clamp(target, bx + 15, bx + B - 15);
    var eff = 420 * (p.slow > 0 ? 0.5 : 1);
    var step = eff * dt;
    var dx = clamp(target - p.x, -step, step);
    p.x += dx;
    p.vx = dt > 0 ? dx / dt : 0;
  }

  /* ============================ СОБЫТИЯ ============================ */

  function on(id, fn) {
    var el = $(id);
    if (!el) return;
    el.addEventListener('click', function (ev) {
      if (window.Sfx) window.Sfx.unlock();
      fn(ev);
    });
  }

  function initEvents() {
    on('btn-play', function () { startGame(); });
    on('btn-pause', function () {
      if (S.mode !== 'play') return;
      if (window.Sfx) window.Sfx.click();
      pauseGame();
    });
    on('btn-sound', function () { toggleSound(); });
    on('btn-sound-pause', function () { toggleSound(); });
    on('btn-resume', function () {
      if (S.mode !== 'paused') return;
      if (window.Sfx) window.Sfx.click();
      resumeGame();
    });
    on('btn-restart-pause', function () {
      if (window.Sfx) window.Sfx.click();
      startGame();
    });
    on('btn-menu-pause', function () {
      if (window.Sfx) window.Sfx.click();
      goMenu();
    });
    on('btn-again', function () {
      if (S.mode !== 'over') return;
      if (window.Sfx) window.Sfx.click();
      startGame();
    });
    on('btn-menu-over', function () {
      if (window.Sfx) window.Sfx.click();
      goMenu();
    });
    on('btn-skins', function () {
      if (S.mode !== 'menu' || S.shopOpen) return;
      if (window.Sfx) window.Sfx.click();
      openShop();
    });
    on('btn-skins-close', function () {
      if (!S.shopOpen) return;
      if (window.Sfx) window.Sfx.click();
      closeShop();
    });
    if (elSkinGrid) {
      elSkinGrid.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('.skin-btn') : null;
        if (!btn) return;
        var id = btn.getAttribute('data-skin');
        if (!id) return;
        if (S.owned.indexOf(id) >= 0) chooseSkin(id);
        else purchaseSkin(id);
      });
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', function () {
      S.keys.left = false; S.keys.right = false;
      if (S.mode === 'play') pauseGame();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        S.keys.left = false; S.keys.right = false;
        if (S.mode === 'play') pauseGame();
      }
    });
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerUp);
    canvas.addEventListener('lostpointercapture', pointerUp);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  /* ============================ ОТЛАДКА / АВТОТЕСТЫ ============================ */

  function snapshot() {
    var ents = [];
    for (var i = 0; i < S.entities.length; i++) {
      var e = S.entities[i];
      ents.push({
        kind: e.kind, type: e.type || null, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10,
        dir: e.dir || 0, vx: Math.round((e.vx || 0) * 10) / 10, r: e.r || 0, rowGap: Math.round((e.rowGap || 0) * 10) / 10
      });
    }
    return {
      mode: S.mode, score: S.meters + S.snow * 10, meters: S.meters, snow: S.snow, hearts: S.hearts,
      speed: Math.round(S.speed * 10) / 10, prog: Math.round(S.prog * 1000) / 1000, distance: Math.round(S.distance),
      gameT: Math.round(S.gameT * 100) / 100, best: S.best, newRecord: S.newRecord, hits: S.hits,
      rowInterval: Math.round(S.rowInterval * 1000) / 1000, lastGap: Math.round(S.lastGap * 10) / 10,
      wallet: S.wallet, skinId: S.skinId, owned: S.owned.slice(), shopOpen: !!S.shopOpen,
      flights: S.flights, lastFlightMeters: S.lastFlightMeters,
      trampCooldown: Math.round(S.trampCooldown * 10) / 10,
      skins: SKINS.map(function (sk) {
        return { id: sk.id, name: sk.name, price: sk.price, owned: S.owned.indexOf(sk.id) >= 0, selected: S.skinId === sk.id };
      }),
      player: {
        x: Math.round(S.player.x * 10) / 10, y: S.player.y, r: S.player.r, vx: Math.round(S.player.vx),
        mood: S.player.mood, invuln: Math.round(S.player.invuln * 100) / 100,
        shield: S.player.shield, magnet: Math.round(S.player.magnet * 100) / 100, slow: Math.round(S.player.slow * 100) / 100,
        boostT: Math.round(S.player.boostT * 100) / 100, lift: Math.round((S.player.lift || 0) * 100) / 100
      },
      view: { W: Math.round(view.W * 10) / 10, H: VH, bandX: Math.round(view.bandX * 10) / 10, bandW: Math.round(view.bandW * 10) / 10, playerY: view.playerY, scale: Math.round(view.scale * 1000) / 1000, cssW: view.cssW, cssH: view.cssH },
      entities: ents, particles: S.particles.length
    };
  }

  window.VatrushkaDebug = {
    state: snapshot,
    start: function () { startGame(); },
    menu: function () { goMenu(); },
    pause: function () { pauseGame(); },
    resume: function () { resumeGame(); },
    /** Прокрутить игру вручную (без отрисовки): секунды, автопилот. */
    simulate: function (seconds, autopilot) {
      if (autopilot == null) autopilot = true;
      var n = Math.max(0, Math.round(seconds * 60));
      var hits0 = S.hits, snow0 = S.snow;
      for (var i = 0; i < n && S.mode === 'play'; i++) {
        if (autopilot) botSteer(1 / 60);
        update(1 / 60);
      }
      var st = snapshot();
      st.simHits = S.hits - hits0;
      st.simSnow = S.snow - snow0;
      st.stillPlaying = S.mode === 'play';
      return st;
    },
    stepFrames: function (frames, autopilot) {
      for (var i = 0; i < frames && S.mode === 'play'; i++) {
        if (autopilot) botSteer(1 / 60);
        update(1 / 60);
      }
      render();
      return snapshot();
    },
    setPlayerX: function (x) { S.player.x = clamp(x, view.bandX + 15, view.bandX + view.bandW - 15); S.player.vx = 0; },
    setHearts: function (n) { S.hearts = clamp(n, 0, 3); syncHearts(); return S.hearts; },
    setInvuln: function (n) { S.player.invuln = n; },
    setMagnet: function (n) { S.player.magnet = n; },
    setShield: function (v) { S.player.shield = !!v; },
    spawn: function (type, xFrac, y) {
      if (!OBSTACLES[type]) return false;
      var e = makeObstacle(type, view.bandX + (xFrac == null ? 0.5 : xFrac) * view.bandW, y == null ? view.playerY - 120 : y);
      S.entities.push(e);
      return true;
    },
    spawnHare: function (dir, y) {
      var d = dir == null ? 1 : (dir < 0 ? -1 : 1);
      var hare = makeObstacle('fir', d > 0 ? view.bandX - 46 : view.bandX + view.bandW + 46, y == null ? view.playerY - 120 : y);
      hare.type = 'hare'; hare.half = 30; hare.hit = [{ x: 0, y: 0, r: 21 }];
      hare.dir = d; hare.vx = d * 100;
      S.entities.push(hare);
      return true;
    },
    spawnSnowflake: function (xFrac, y) {
      addSnowflake(view.bandX + (xFrac == null ? 0.5 : xFrac) * view.bandW, y == null ? view.playerY - 140 : y);
      return true;
    },
    spawnPower: function (type, xFrac, y) {
      var t = type === 'magnet' ? 'magnet' : (type === 'trampoline' ? 'trampoline' : 'shield');
      addPowerup(t, view.bandX + (xFrac == null ? 0.5 : xFrac) * view.bandW, y == null ? view.playerY - 120 : y, t === 'trampoline' ? 24 : 20);
      return true;
    },
    spawnTrampoline: function (xFrac, y) {
      addPowerup('trampoline', view.bandX + (xFrac == null ? 0.5 : xFrac) * view.bandW, y == null ? view.playerY - 120 : y, 24);
      return true;
    },
    setWallet: function (n) {
      S.wallet = Math.max(0, Math.floor(Number(n) || 0));
      storeSet(WALLET_KEY, S.wallet);
      syncWalletUI();
      if (S.shopOpen) renderSkins();
      return S.wallet;
    },
    addWallet: function (n) {
      S.wallet = Math.max(0, S.wallet + Math.floor(Number(n) || 0));
      storeSet(WALLET_KEY, S.wallet);
      syncWalletUI();
      if (S.shopOpen) renderSkins();
      return S.wallet;
    },
    buySkin: function (id) { return purchaseSkin(id); },
    selectSkin: function (id) { return chooseSkin(id); },
    openShop: function () { openShop(); return S.shopOpen; },
    closeShop: function () { closeShop(); return S.shopOpen; },
    resetProgress: function () {
      S.wallet = 0;
      S.owned = ['classic'];
      S.skinId = 'classic';
      applySkin();
      saveProgress();
      syncWalletUI();
      if (S.shopOpen) renderSkins();
      return snapshot();
    },
    setBoost: function (sec) {
      var p = S.player, t = Math.max(0, Number(sec) || 0);
      if (t > 0) {
        p.boostT = t;
        p.boostDur = t;
        p.boostStartDist = S.distance;
      } else {
        p.boostT = 0;
        p.boostDur = 0;
        p.lift = 0;
      }
      return p.boostT;
    },
    addSnow: function (n) { S.snow += n; syncHud(); return S.snow; },
    clearEntities: function () { S.entities.length = 0; },
    log: function () { return S.eventLog.slice(); },
    clearLog: function () { S.eventLog.length = 0; },
    gameOver: function () { if (S.mode === 'play') gameOver(); },
    press: function (key, down) {
      var map = { left: 'left', right: 'right' };
      if (map[key]) S.keys[map[key]] = !!down;
    },
    showOverNow: function () { if (S.mode === 'over') showOver(); },
    /** Заморозить обновление игры (для скриншотов), отрисовка продолжается. */
    freeze: function (v) { S.frozen = !!v; return S.frozen; },
    render: function () { render(); }
  };

  /* ============================ СТАРТ ============================ */

  function init() {
    buildHearts();
    syncSoundButtons();
    loadProgress();
    initEvents();
    resize();
    S.mode = 'menu';
    goMenu();
    syncHud();
    drawHero();
    window.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
