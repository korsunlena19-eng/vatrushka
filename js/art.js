/* Ватрушка: Зимний спуск — вся графика рисуется на Canvas 2D, без картинок */
(function () {
  'use strict';

  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function rand(seed) {
    var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fillEllipse(ctx, x, y, rx, ry, color, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function starPath(ctx, x, y, outer, inner, points, rot) {
    ctx.beginPath();
    var n = points * 2;
    for (var i = 0; i < n; i++) {
      var a = (rot || 0) + i * Math.PI / points;
      var rad = i % 2 === 0 ? outer : inner;
      var px = x + Math.cos(a) * rad;
      var py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function sparklePath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x + s * 0.18, y - s * 0.18, x + s, y);
    ctx.quadraticCurveTo(x + s * 0.18, y + s * 0.18, x, y + s);
    ctx.quadraticCurveTo(x - s * 0.18, y + s * 0.18, x - s, y);
    ctx.quadraticCurveTo(x - s * 0.18, y - s * 0.18, x, y - s);
    ctx.closePath();
  }

  function drawSparkle(ctx, x, y, s, color, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.fillStyle = color;
    sparklePath(ctx, 0, 0, s);
    ctx.fill();
    ctx.restore();
  }

  function snowflakeShape(ctx, r, rot) {
    for (var i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((rot || 0) + i * TAU / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.52);
      ctx.lineTo(-r * 0.3, -r * 0.78);
      ctx.moveTo(0, -r * 0.52);
      ctx.lineTo(r * 0.3, -r * 0.78);
      ctx.moveTo(0, -r * 0.8);
      ctx.lineTo(-r * 0.2, -r * 0.98);
      ctx.moveTo(0, -r * 0.8);
      ctx.lineTo(r * 0.2, -r * 0.98);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSnowflake(ctx, x, y, r, inner, outer, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = 'round';
    ctx.strokeStyle = outer;
    ctx.lineWidth = Math.max(2.6, r * 0.3);
    snowflakeShape(ctx, r, rot || 0);
    ctx.strokeStyle = inner;
    ctx.lineWidth = Math.max(1.1, r * 0.13);
    snowflakeShape(ctx, r, rot || 0);
    ctx.restore();
  }

  function blobPath(ctx, r, seed, wobble, squash) {
    var n = 10;
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = i * TAU / n;
      var rad = r * (1 + (rand(seed + i * 1.7) - 0.5) * wobble);
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad * squash]);
    }
    ctx.beginPath();
    ctx.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (var j = 0; j < n; j++) {
      var a0 = pts[j];
      var a1 = pts[(j + 1) % n];
      ctx.quadraticCurveTo(a0[0], a0[1], (a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2);
    }
    ctx.closePath();
  }

  // Палитра «Классики» — на случай, если скин не передан
  var FALLBACK_SKIN = {
    light: '#FFC474', mid: '#FF8240', deep: '#D23C20', side: '#B22E19', rim: 'rgba(160,45,22,0.75)',
    band: 'rgba(255,231,194,0.92)', seam: 'rgba(170,50,25,0.28)',
    scarf: '#2AA7BA', scarfDark: '#1E8A9E', scarfLight: 'rgba(150,235,245,0.75)',
    hole1: '#5E8CC9', hole2: '#1C3763', holeShadow: 'rgba(120,30,15,0.55)', holeRim: '#FFE1B5',
    valve: '#FFE3B5', valveRim: 'rgba(150,45,22,0.8)',
    face: '#3B1A0E', glint: '#FFFFFF'
  };

  /* ============================ ФОН ============================ */

  var Art = {};

  Art.snow = function (ctx, view) {
    var g = ctx.createLinearGradient(0, 0, 0, view.H);
    g.addColorStop(0, '#D3EAFC');
    g.addColorStop(0.55, '#C5E2F9');
    g.addColorStop(1, '#B4D8F4');
    ctx.fillStyle = g;
    ctx.fillRect(-80, -80, view.W + 160, view.H + 160);
    var l = ctx.createRadialGradient(view.W * 0.5, view.H * 0.08, 10, view.W * 0.5, view.H * 0.08, view.H * 0.9);
    l.addColorStop(0, 'rgba(255,255,255,0.40)');
    l.addColorStop(0.5, 'rgba(255,255,255,0.10)');
    l.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = l;
    ctx.fillRect(-80, -80, view.W + 160, view.H + 160);
    // дальние мягкие тени на снегу
    ctx.fillStyle = 'rgba(115,165,215,0.14)';
    ctx.beginPath(); ctx.ellipse(view.W * 0.14, view.H * 0.74, view.W * 0.2, view.H * 0.1, 0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(view.W * 0.88, view.H * 0.34, view.W * 0.18, view.H * 0.085, -0.2, 0, TAU); ctx.fill();
  };

  Art.track = function (ctx, view, scroll) {
    var x = view.bandX, w = view.bandW, H = view.H;
    // основа склона
    ctx.fillStyle = '#F6FBFF';
    ctx.fillRect(x, -80, w, H + 160);
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.3, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(100,150,200,0.07)');
    ctx.fillStyle = g;
    ctx.fillRect(x, -80, w, H + 160);
    // пушистые края
    var step = 56;
    var off = scroll % step;
    ctx.fillStyle = '#F6FBFF';
    for (var y = -step + off; y < H + step; y += step) {
      ctx.beginPath(); ctx.arc(x, y, 14, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w, y + step / 2, 14, 0, TAU); ctx.fill();
    }
    // мягкие тени вдоль бортиков
    var sl = ctx.createLinearGradient(x, 0, x + 36, 0);
    sl.addColorStop(0, 'rgba(80,128,180,0.26)');
    sl.addColorStop(1, 'rgba(80,128,180,0)');
    ctx.fillStyle = sl;
    ctx.fillRect(x, -80, 36, H + 160);
    var sr = ctx.createLinearGradient(x + w - 36, 0, x + w, 0);
    sr.addColorStop(0, 'rgba(80,128,180,0)');
    sr.addColorStop(1, 'rgba(80,128,180,0.26)');
    ctx.fillStyle = sr;
    ctx.fillRect(x + w - 36, -80, 36, H + 160);
    // белые снежные гребни по краям
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    var step2 = 84;
    var off2 = scroll % step2;
    for (var yy = -step2 + off2; yy < H + step2; yy += step2) {
      ctx.beginPath(); ctx.ellipse(x - 3, yy, 6.5, 21, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + w + 3, yy + step2 / 2, 6.5, 21, 0, 0, TAU); ctx.fill();
    }
  };

  /* ============================ ВАТРУШКА ============================ */

  Art.player = function (ctx, p, t) {
    var r = p.r;
    var mood = p.mood || 'normal';
    var sk = p.skin || FALLBACK_SKIN;
    var lift = clamp(p.lift || 0, 0, 1);
    ctx.save();
    ctx.translate(p.x, p.y);

    // аура магнита
    if (p.magnet > 0) {
      var pulse = 0.5 + 0.5 * Math.sin(t * 5);
      var mg = ctx.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 2.1);
      mg.addColorStop(0, 'rgba(255,200,80,0)');
      mg.addColorStop(0.55, 'rgba(255,196,70,' + (0.16 + 0.07 * pulse) + ')');
      mg.addColorStop(1, 'rgba(255,190,60,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(0, 0, r * 2.1, 0, TAU); ctx.fill();
      for (var i = 0; i < 5; i++) {
        var a = t * 1.7 + i * TAU / 5;
        drawSparkle(ctx, Math.cos(a) * r * 1.7, Math.sin(a) * r * 0.7 + r * 0.1, r * 0.11,
          'rgba(255,196,70,' + (0.55 + 0.3 * Math.sin(t * 6 + i)) + ')', a);
      }
    }

    // тень на снегу (в полёте — дальше и мягче)
    ctx.fillStyle = 'rgba(30,60,100,' + (0.20 - 0.09 * lift).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(2, r * (0.74 + 0.34 * lift), r * (1.0 + 0.16 * lift), r * (0.36 - 0.06 * lift), 0, 0, TAU); ctx.fill();

    // в полёте ватрушка поднимается и становится ближе к зрителю
    if (lift > 0) {
      ctx.translate(0, -r * 0.62 * lift);
      ctx.scale(1 + 0.3 * lift, 1 + 0.3 * lift);
    }

    var tilt = clamp((p.vx || 0) / 420, -1, 1) * 0.2;
    ctx.rotate(tilt);
    var bounce = mood === 'happy' ? -Math.abs(Math.sin(t * 18)) * r * 0.09 : 0;
    ctx.translate(0, bounce);
    var squash = 1 + Math.sin(t * 8) * 0.012;
    ctx.scale(1 / squash, squash);

    if (p.invuln > 0) ctx.globalAlpha *= 0.5 + 0.42 * Math.abs(Math.sin(t * 21));

    // хвостики шарфа (позади)
    var flap = Math.sin(t * (7 + 6 * lift)) * (0.22 + 0.16 * lift);
    ctx.save();
    ctx.translate(r * 0.16, -r * 0.56);
    ctx.rotate(flap);
    ctx.fillStyle = sk.scarf;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.25, -r * 0.3, r * 0.52, -r * 0.26, r * 0.8, -r * 0.58);
    ctx.bezierCurveTo(r * 0.62, -r * 0.14, r * 0.38, -r * 0.02, 0, 0);
    ctx.fill();
    ctx.fillStyle = sk.scarfDark;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.05);
    ctx.bezierCurveTo(r * 0.3, -r * 0.05, r * 0.55, r * 0.05, r * 0.96, -r * 0.12);
    ctx.bezierCurveTo(r * 0.66, r * 0.12, r * 0.36, r * 0.16, 0, r * 0.12);
    ctx.fill();
    ctx.restore();

    // нижний бортик (толщина)
    ctx.fillStyle = sk.side;
    ctx.beginPath(); ctx.arc(0, r * 0.11, r, 0, TAU); ctx.fill();

    // корпус
    var ring = ctx.createRadialGradient(-r * 0.36, -r * 0.42, r * 0.1, 0, 0, r * 1.08);
    ring.addColorStop(0, sk.light);
    ring.addColorStop(0.42, sk.mid);
    ring.addColorStop(1, sk.deep);
    ctx.fillStyle = ring;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = sk.rim;
    ctx.lineWidth = Math.max(1.4, r * 0.055);
    ctx.stroke();

    // полосатая лента и сегменты (вращаются при движении)
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.97, 0, TAU); ctx.clip();
    var roll = p.roll || 0;
    var s;
    if (sk.rainbow) {
      // радужные сектора
      var rb = ['#FF5E6C', '#FF9A4D', '#FFD24A', '#7ED957', '#4DB8FF', '#7C6BFF', '#E86BFF', '#FF7EB6'];
      for (var wI = 0; wI < 8; wI++) {
        var a0 = roll * 0.55 + wI * TAU / 8;
        var a1 = a0 + TAU / 8;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.985, a0, a1);
        ctx.arc(0, 0, r * 0.5, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = rb[wI];
        ctx.fill();
      }
      ctx.strokeStyle = sk.band;
      ctx.lineWidth = r * 0.075;
      ctx.lineCap = 'round';
      ctx.setLineDash([r * 0.22, r * 0.3]);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.8, roll, roll + TAU); ctx.stroke();
      ctx.setLineDash([]);
    } else if (sk.stars) {
      // звёздная ночь
      ctx.strokeStyle = sk.band;
      ctx.lineWidth = r * 0.07;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, TAU); ctx.stroke();
      var stI, stA, stR;
      for (stI = 0; stI < 9; stI++) {
        stA = roll * 0.8 + stI * TAU / 9 + 0.3;
        stR = r * (stI % 2 ? 0.9 : 0.67);
        drawSparkle(ctx, Math.cos(stA) * stR, Math.sin(stA) * stR, r * (stI % 2 ? 0.075 : 0.06), sk.starColor || '#FFFFFF', stA);
      }
      ctx.save();
      ctx.globalAlpha *= 0.7;
      ctx.fillStyle = sk.starColor || '#FFFFFF';
      for (stI = 0; stI < 10; stI++) {
        stA = -roll * 0.5 + stI * TAU / 10;
        ctx.beginPath(); ctx.arc(Math.cos(stA) * r * 0.44, Math.sin(stA) * r * 0.44, r * 0.022, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.strokeStyle = sk.band;
      ctx.lineWidth = r * 0.13;
      ctx.lineCap = 'round';
      ctx.setLineDash([r * 0.22, r * 0.28]);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.8, roll, roll + TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = sk.seam;
    ctx.lineWidth = Math.max(1, r * 0.035);
    for (s = 0; s < 10; s++) {
      var sa = roll * 0.6 + s * TAU / 10;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * r * 0.56, Math.sin(sa) * r * 0.56);
      ctx.lineTo(Math.cos(sa) * r * 0.96, Math.sin(sa) * r * 0.96);
      ctx.stroke();
    }
    // блики
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = r * 0.11;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, Math.PI * 1.07, Math.PI * 1.35); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = r * 0.05;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9, Math.PI * 0.18, Math.PI * 0.34); ctx.stroke();
    ctx.restore();

    // шарф поперёк спины
    ctx.strokeStyle = sk.scarf;
    ctx.lineWidth = r * 0.19;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.7, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
    ctx.strokeStyle = sk.scarfLight;
    ctx.lineWidth = r * 0.05;
    ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.72, Math.PI * 1.24, Math.PI * 1.76); ctx.stroke();

    // отверстие-сиденье
    var hx = 0, hy = -r * 0.18;
    ctx.fillStyle = sk.holeShadow;
    ctx.beginPath(); ctx.ellipse(hx + r * 0.02, hy + r * 0.07, r * 0.41, r * 0.32, 0, 0, TAU); ctx.fill();
    var hole = ctx.createRadialGradient(hx - r * 0.1, hy - r * 0.1, r * 0.05, hx, hy, r * 0.44);
    hole.addColorStop(0, sk.hole1);
    hole.addColorStop(1, sk.hole2);
    ctx.fillStyle = hole;
    ctx.beginPath(); ctx.ellipse(hx, hy, r * 0.37, r * 0.28, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = sk.holeRim;
    ctx.lineWidth = r * 0.06;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(134,174,226,0.55)';
    ctx.lineWidth = r * 0.04;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(hx, hy + r * 0.03, r * 0.27, r * 0.2, 0, Math.PI * 1.12, Math.PI * 1.42); ctx.stroke();

    // светлая «мордашка» для пёстрых скинов
    if (sk.facePlate) {
      ctx.fillStyle = sk.facePlate;
      ctx.beginPath(); ctx.ellipse(0, r * 0.58, r * 0.56, r * 0.3, 0, 0, TAU); ctx.fill();
    }

    // лицо на переднем бортике
    var ey = r * 0.47, ex = r * 0.27, eyeR = r * 0.118;
    ctx.fillStyle = sk.face;
    ctx.strokeStyle = sk.face;
    ctx.lineCap = 'round';
    if (mood === 'happy') {
      ctx.lineWidth = Math.max(1.7, r * 0.08);
      [-1, 1].forEach(function (sgn) {
        ctx.beginPath();
        ctx.moveTo(sgn * ex - eyeR * 0.95, ey + eyeR * 0.35);
        ctx.quadraticCurveTo(sgn * ex, ey - eyeR * 1.1, sgn * ex + eyeR * 0.95, ey + eyeR * 0.35);
        ctx.stroke();
      });
    } else if (mood === 'hurt' || mood === 'dizzy') {
      ctx.lineWidth = Math.max(1.7, r * 0.08);
      [-1, 1].forEach(function (sgn) {
        ctx.beginPath();
        if (mood === 'dizzy') {
          ctx.moveTo(sgn * ex - eyeR * 0.7, ey - eyeR * 0.7);
          ctx.lineTo(sgn * ex + eyeR * 0.7, ey + eyeR * 0.7);
          ctx.moveTo(sgn * ex + eyeR * 0.7, ey - eyeR * 0.7);
          ctx.lineTo(sgn * ex - eyeR * 0.7, ey + eyeR * 0.7);
        } else {
          ctx.moveTo(sgn * ex + sgn * eyeR * 0.8, ey - eyeR * 0.75);
          ctx.lineTo(sgn * ex - sgn * eyeR * 0.55, ey);
          ctx.lineTo(sgn * ex + sgn * eyeR * 0.8, ey + eyeR * 0.75);
        }
        ctx.stroke();
      });
    } else {
      [-1, 1].forEach(function (sgn) {
        ctx.fillStyle = sk.face;
        ctx.beginPath(); ctx.ellipse(sgn * ex, ey, eyeR, eyeR * 1.2, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = sk.glint;
        ctx.beginPath(); ctx.arc(sgn * ex - eyeR * 0.34, ey - eyeR * 0.42, eyeR * 0.36, 0, TAU); ctx.fill();
      });
    }
    // щёчки
    ctx.fillStyle = 'rgba(255,150,130,0.55)';
    [-1, 1].forEach(function (sgn) {
      ctx.beginPath(); ctx.ellipse(sgn * r * 0.56, r * 0.56, r * 0.12, r * 0.075, 0, 0, TAU); ctx.fill();
    });
    // рот
    var my = r * 0.6;
    if (mood === 'happy') {
      var mw = r * 0.19;
      ctx.fillStyle = sk.face;
      ctx.beginPath(); ctx.arc(0, my, mw, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FF9AA2';
      ctx.beginPath(); ctx.arc(0, my + mw * 0.3, mw * 0.55, 0, Math.PI); ctx.closePath(); ctx.fill();
    } else if (mood === 'hurt' || mood === 'dizzy') {
      ctx.fillStyle = sk.face;
      ctx.beginPath(); ctx.ellipse(0, my + r * 0.02, r * 0.075, r * 0.095, 0, 0, TAU); ctx.fill();
    } else {
      ctx.strokeStyle = sk.face;
      ctx.lineWidth = Math.max(1.7, r * 0.07);
      ctx.beginPath(); ctx.arc(0, my - r * 0.06, r * 0.16, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    }

    // клапан
    ctx.fillStyle = sk.valve;
    ctx.beginPath(); ctx.arc(r * 0.72, r * 0.52, r * 0.11, 0, TAU); ctx.fill();
    ctx.strokeStyle = sk.valveRim;
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.stroke();

    // корона (скин «Снежная королева»)
    if (sk.crown) {
      ctx.save();
      ctx.translate(0, -r * 0.86);
      ctx.rotate(Math.sin(t * 2.2) * 0.06);
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#FFD75E';
      ctx.strokeStyle = '#B7791F';
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, r * 0.14);
      ctx.lineTo(-r * 0.38, -r * 0.14);
      ctx.lineTo(-r * 0.16, 0);
      ctx.lineTo(0, -r * 0.24);
      ctx.lineTo(r * 0.16, 0);
      ctx.lineTo(r * 0.38, -r * 0.14);
      ctx.lineTo(r * 0.3, r * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // самоцветы и шарики на зубцах
      ctx.fillStyle = '#7ED0FF';
      ctx.beginPath(); ctx.arc(0, r * 0.03, r * 0.06, 0, TAU); ctx.fill();
      ctx.fillStyle = '#FF7A9A';
      ctx.beginPath(); ctx.arc(-r * 0.2, r * 0.08, r * 0.045, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.2, r * 0.08, r * 0.045, 0, TAU); ctx.fill();
      ctx.fillStyle = '#FFF0B8';
      ctx.beginPath(); ctx.arc(-r * 0.38, -r * 0.14, r * 0.06, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -r * 0.24, r * 0.065, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.38, -r * 0.14, r * 0.06, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // ледяной щит
    if (p.shield) {
      var sr = r * 1.5;
      var sh = ctx.createRadialGradient(-sr * 0.3, -sr * 0.4, sr * 0.1, 0, 0, sr);
      sh.addColorStop(0, 'rgba(200,238,255,0.04)');
      sh.addColorStop(0.72, 'rgba(145,210,255,0.10)');
      sh.addColorStop(1, 'rgba(100,185,250,0.34)');
      ctx.fillStyle = sh;
      ctx.beginPath(); ctx.arc(0, 0, sr, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(95,180,245,0.9)';
      ctx.lineWidth = Math.max(2, r * 0.075);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1.4, r * 0.055);
      ctx.beginPath(); ctx.arc(0, 0, sr - r * 0.1, Math.PI * 1.08, Math.PI * 1.45); ctx.stroke();
      drawSparkle(ctx, sr * 0.68, -sr * 0.72, r * 0.13,
        'rgba(255,255,255,' + (0.55 + 0.35 * Math.sin(t * 4)) + ')', t);
    }

    ctx.restore();
  };

  /* ============================ ПРЕПЯТСТВИЯ ============================ */

  function drawFirShape(ctx, R, seed) {
    // тень
    fillEllipse(ctx, R * 0.12, R * 0.26, R * 1.0, R * 0.4, 'rgba(25,70,110,0.22)');
    var layers = [
      [0.02, R, R * 0.62, '#2F7049', '#1E5238', 0.0],
      [-0.02, R * 0.76, R * 0.47, '#3E8657', '#28603F', 0.22],
      [-0.05, R * 0.52, R * 0.32, '#529E68', '#397A50', 0.5]
    ];
    for (var L = 0; L < layers.length; L++) {
      var ly = layers[L];
      var g = ctx.createRadialGradient(-R * 0.22, -R * 0.26, R * 0.05, 0, 0, ly[1]);
      g.addColorStop(0, ly[3]);
      g.addColorStop(1, ly[4]);
      ctx.fillStyle = g;
      starPath(ctx, 0, ly[0] * R, ly[1], ly[2], 11, ly[5] + seed);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,60,40,0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // снег на лапах
    var snow = [
      [-0.55, -0.45, 0.26, 0.16], [0.5, -0.5, 0.24, 0.15], [0.1, 0.55, 0.28, 0.14],
      [0.72, 0.2, 0.2, 0.13], [-0.72, 0.18, 0.2, 0.13], [0.06, -0.08, 0.2, 0.12],
      [-0.25, 0.3, 0.18, 0.11]
    ];
    for (var s = 0; s < snow.length; s++) {
      var q = snow[s];
      ctx.fillStyle = 'rgba(245,251,255,0.93)';
      ctx.beginPath();
      ctx.ellipse(q[0] * R, q[1] * R, q[2] * R, q[3] * R, 0.3 * (s - 2.5) + seed, 0, TAU);
      ctx.fill();
    }
    // макушка
    ctx.fillStyle = '#74BC86';
    ctx.beginPath(); ctx.arc(-R * 0.1, -R * 0.16, R * 0.09, 0, TAU); ctx.fill();
  }

  function drawSnowman(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    fillEllipse(ctx, 2, 9, 35, 13, 'rgba(25,70,110,0.2)');
    // палки-руки
    ctx.strokeStyle = '#8A5A32';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-22, 2); ctx.lineTo(-40, -9); ctx.moveTo(-33, -5); ctx.lineTo(-38, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(22, 2); ctx.lineTo(40, -9); ctx.moveTo(33, -5); ctx.lineTo(38, 2); ctx.stroke();
    // тело
    var bg = ctx.createRadialGradient(-9, -11, 3, 0, 0, 31);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.6, '#F2F9FF');
    bg.addColorStop(1, '#C6DDF2');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, 2, 28, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#A9C6E0';
    ctx.lineWidth = 2;
    ctx.stroke();
    // голова
    var hg = ctx.createRadialGradient(-5, -8, 2, 0, -1, 20);
    hg.addColorStop(0, '#FFFFFF');
    hg.addColorStop(1, '#D5E7F7');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(0, -2, 17, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#A9C6E0';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // цилиндр
    ctx.fillStyle = '#27344A';
    ctx.beginPath(); ctx.ellipse(0, -5, 12.5, 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#39485F';
    ctx.beginPath(); ctx.arc(0, -6, 7.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#E2483D';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -6, 8.8, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(-3, -8.5, 2.4, 1.4, -0.4, 0, TAU); ctx.fill();
    // глаза
    ctx.fillStyle = '#27344A';
    ctx.beginPath(); ctx.arc(-6, 3.5, 1.9, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(4.6, 3.5, 1.9, 0, TAU); ctx.fill();
    // морковка
    ctx.fillStyle = '#FF9838';
    ctx.strokeStyle = '#D9721C';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(6, 5); ctx.lineTo(25, 8.5); ctx.lineTo(6.5, 10.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    // улыбка
    ctx.fillStyle = '#3B4A60';
    ctx.beginPath(); ctx.arc(-6, 9, 1.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-1, 11.5, 1.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(4.2, 10.2, 1.2, 0, TAU); ctx.fill();
    // пуговки
    ctx.fillStyle = 'rgba(39,52,74,0.75)';
    ctx.beginPath(); ctx.arc(11, 16, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(7, 23, 2.2, 0, TAU); ctx.fill();
    drawSparkle(ctx, -16, -14, 3.2, 'rgba(255,255,255,0.85)');
    ctx.restore();
  }

  function drawIce(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    fillEllipse(ctx, 2, 8, 31, 12, 'rgba(25,70,110,0.22)');
    var R = 26, n = 7, pts = [];
    for (var i = 0; i < n; i++) {
      var a = i * TAU / n + 0.35;
      var rad = R * (0.84 + rand(e.seed * 5 + i) * 0.3);
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad * 0.9]);
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var j = 1; j < n; j++) ctx.lineTo(pts[j][0], pts[j][1]);
    ctx.closePath();
    var g = ctx.createLinearGradient(-R, -R, R * 0.7, R);
    g.addColorStop(0, '#E8F9FF');
    g.addColorStop(0.45, '#9BD5F5');
    g.addColorStop(1, '#4E97CD');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#3D7FB5';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // грани
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(2, -19); ctx.lineTo(8, -4); ctx.lineTo(-3, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(8, -4); ctx.lineTo(16, 9); ctx.lineTo(2, 15); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(-3, 2); ctx.lineTo(8, -4); ctx.stroke();
    // снежок на боку
    ctx.fillStyle = 'rgba(245,251,255,0.92)';
    ctx.beginPath(); ctx.ellipse(-16, 9, 10, 5, -0.3, 0, TAU); ctx.fill();
    drawSparkle(ctx, -10, -8, 4.2, 'rgba(255,255,255,0.95)', 0.3);
    ctx.restore();
  }

  function drawLog(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    fillEllipse(ctx, 2, 10, 36, 11, 'rgba(25,70,110,0.2)');
    var g = ctx.createLinearGradient(0, -15, 0, 16);
    g.addColorStop(0, '#A9743F');
    g.addColorStop(0.35, '#D6A166');
    g.addColorStop(1, '#9C6A3A');
    rr(ctx, -30, -15, 60, 30, 15);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#74491F';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // кора
    ctx.strokeStyle = 'rgba(95,58,25,0.4)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-20, -6); ctx.bezierCurveTo(-9, -9, 2, 6, 16, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-18, 6); ctx.bezierCurveTo(-4, 4, 6, 11, 20, 8); ctx.stroke();
    // спилы
    for (var side = -1; side <= 1; side += 2) {
      ctx.fillStyle = '#F0CB97';
      ctx.beginPath(); ctx.ellipse(side * 30, 0, 6, 14, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#B5854F';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(side * 30, 0, 3.6, 9, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(side * 30, 0, 1.4, 4, 0, 0, TAU); ctx.stroke();
    }
    // снег поверх
    ctx.fillStyle = 'rgba(245,251,255,0.95)';
    ctx.beginPath(); ctx.ellipse(-8, -10, 17, 5.5, -0.05, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12, -9, 8, 4, 0.08, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(190,220,245,0.6)';
    ctx.beginPath(); ctx.ellipse(-8, -6.5, 15, 2.4, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawSled(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    fillEllipse(ctx, 2, 10, 35, 11, 'rgba(25,70,110,0.2)');
    // полозья
    ctx.strokeStyle = '#4B6684';
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-30, -11); ctx.lineTo(26, -11); ctx.quadraticCurveTo(34, -11, 36, -18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-30, 11); ctx.lineTo(26, 11); ctx.quadraticCurveTo(34, 11, 36, 4);
    ctx.stroke();
    // настил
    var g = ctx.createLinearGradient(0, -10, 0, 11);
    g.addColorStop(0, '#F2BA74');
    g.addColorStop(0.5, '#E09A50');
    g.addColorStop(1, '#BD7A37');
    rr(ctx, -23, -9, 46, 18, 5);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#99602A';
    ctx.lineWidth = 2;
    ctx.stroke();
    // рейки
    ctx.strokeStyle = 'rgba(120,72,30,0.4)';
    ctx.lineWidth = 1.4;
    for (var i = -12; i <= 12; i += 8) {
      ctx.beginPath(); ctx.moveTo(i, -8); ctx.lineTo(i, 8); ctx.stroke();
    }
    // верёвка
    ctx.strokeStyle = '#E2483D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.bezierCurveTo(31, -3 + Math.sin(t * 2 + e.seed) * 1.5, 37, 3, 41, -2);
    ctx.stroke();
    // снежок
    ctx.fillStyle = 'rgba(245,251,255,0.95)';
    ctx.beginPath(); ctx.ellipse(-8, -3, 12, 4.4, -0.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, 5, 6, 2.6, 0.12, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawDrift(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    fillEllipse(ctx, 0, 9, 34, 12, 'rgba(25,70,110,0.16)');
    blobPath(ctx, 31, e.seed * 17, 0.35, 0.82);
    var g = ctx.createRadialGradient(-9, -12, 2, 0, 0, 35);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.55, '#F1F9FF');
    g.addColorStop(1, '#C9E0F4');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#B3D0E9';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // ложбинка
    ctx.strokeStyle = 'rgba(140,185,225,0.55)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(2, 2, 17, Math.PI * 0.15, Math.PI * 0.65); ctx.stroke();
    // завиток
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.ellipse(-10, -10, 13, 6, -0.4, 0, TAU); ctx.fill();
    drawSparkle(ctx, 12, -11, 5, 'rgba(255,255,255,0.95)', 0.3);
    drawSparkle(ctx, -17, 4, 3.2, 'rgba(180,220,250,0.9)', 0.2);
    ctx.restore();
  }

  function drawHare(ctx, e, t) {
    var dir = e.dir || 1;
    var hop = Math.abs(Math.sin(t * 9 + e.seed * 5));
    ctx.save();
    ctx.translate(e.x, e.y);
    fillEllipse(ctx, -2, 15, 28 - hop * 4, 8 - hop * 1.5, 'rgba(25,70,110,0.2)');
    ctx.scale(dir, 1);
    ctx.translate(0, -hop * 8);
    // хвостик
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#A9C6E0';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(-23, -2, 7, 0, TAU); ctx.fill(); ctx.stroke();
    // задние лапы
    ctx.fillStyle = '#EEF6FD';
    ctx.beginPath(); ctx.ellipse(-11, 12, 10, 5.5, 0.15, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(7, 13, 7, 4.6, -0.1, 0, TAU); ctx.fill(); ctx.stroke();
    // тельце
    var bg = ctx.createRadialGradient(-5, -7, 2, 0, 0, 27);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.6, '#F2F9FF');
    bg.addColorStop(1, '#C2DAEF');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(-2, 2, 23, 16, -0.08, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#9FBFDC';
    ctx.lineWidth = 2;
    ctx.stroke();
    // ушки
    ctx.save();
    ctx.translate(4, -13);
    ctx.rotate(0.18);
    ctx.fillStyle = '#F4FAFF';
    ctx.strokeStyle = '#9FBFDC';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(-2, -13, 5, 14, -0.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(7, -11, 5, 13, 0.12, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFB6C4';
    ctx.beginPath(); ctx.ellipse(-2, -13, 2.2, 10, -0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -11, 2.2, 9, 0.12, 0, TAU); ctx.fill();
    ctx.restore();
    // голова
    var hg = ctx.createRadialGradient(6, -6, 2, 10, 0, 17);
    hg.addColorStop(0, '#FFFFFF');
    hg.addColorStop(1, '#D8E9F8');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(11, 0, 14, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#9FBFDC';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // глазки
    ctx.fillStyle = '#2C3E55';
    ctx.beginPath(); ctx.arc(14, -3, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -1, 2.0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(13.3, -3.7, 0.7, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(19.3, -1.7, 0.7, 0, TAU); ctx.fill();
    // щёчка, носик
    ctx.fillStyle = 'rgba(255,150,170,0.55)';
    ctx.beginPath(); ctx.ellipse(11, 4, 4, 2.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#F07A8C';
    ctx.beginPath(); ctx.ellipse(23, 3, 2.2, 1.8, 0, 0, TAU); ctx.fill();
    // передние лапки
    ctx.fillStyle = '#F4FAFF';
    ctx.strokeStyle = '#A9C6E0';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(17, 13, 6.4, 4.2, -0.25, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(7, 13.5, 6, 4, -0.1, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  Art.obstacle = function (ctx, e, t) {
    switch (e.type) {
      case 'fir':
        ctx.save();
        ctx.translate(e.x, e.y);
        drawFirShape(ctx, 32, e.seed);
        ctx.restore();
        break;
      case 'snowman': drawSnowman(ctx, e, t); break;
      case 'ice': drawIce(ctx, e, t); break;
      case 'log': drawLog(ctx, e, t); break;
      case 'sled': drawSled(ctx, e, t); break;
      case 'drift': drawDrift(ctx, e, t); break;
      case 'hare': drawHare(ctx, e, t); break;
      default: break;
    }
  };

  /* ============================ СНЕЖИНКИ И БОНУСЫ ============================ */

  Art.snowflake = function (ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    var pulse = 1 + 0.06 * Math.sin(t * 4 + e.seed * 5);
    var g = ctx.createRadialGradient(0, 0, 2, 0, 0, 27);
    g.addColorStop(0, 'rgba(80,180,242,0.38)');
    g.addColorStop(0.55, 'rgba(120,205,250,0.16)');
    g.addColorStop(1, 'rgba(120,205,250,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, TAU); ctx.fill();
    fillEllipse(ctx, 1, 15, 8, 3, 'rgba(40,90,140,0.14)');
    ctx.rotate(0);
    drawSnowflake(ctx, 0, 0, 13 * pulse, '#EAF9FF', '#2F9FE4', t * 0.8 + e.seed * 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(0, 0, 2.7, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2F9FE4';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 2.7, 0, TAU); ctx.stroke();
    drawSparkle(ctx, 11, -11, 3.6, 'rgba(255,255,255,0.95)', t * 1.3 + e.seed);
    ctx.restore();
  };

  Art.power = function (ctx, e, t) {
    var bob = Math.sin(t * 3.4 + e.seed * 5) * 3;
    ctx.save();
    ctx.translate(e.x, e.y + bob);

    if (e.type === 'shield') {
      var g = ctx.createRadialGradient(0, 0, 6, 0, 0, 40);
      g.addColorStop(0, 'rgba(120,205,255,0.42)');
      g.addColorStop(1, 'rgba(120,205,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.fill();
      var pr = 25 + 2.5 * Math.sin(t * 4 + e.seed);
      ctx.strokeStyle = 'rgba(110,195,250,0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, TAU); ctx.stroke();
      fillEllipse(ctx, 1, 20, 22, 7, 'rgba(25,70,110,0.16)');
      // ледяной пузырь
      var orb = ctx.createRadialGradient(-7, -8, 2, 0, 0, 22);
      orb.addColorStop(0, 'rgba(255,255,255,0.95)');
      orb.addColorStop(0.55, 'rgba(190,232,255,0.9)');
      orb.addColorStop(1, 'rgba(80,165,230,0.9)');
      ctx.fillStyle = orb;
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#4E9BD6';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      drawSnowflake(ctx, 0, 0, 12, '#FFFFFF', '#2F8FD8', t * 0.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 16.5, Math.PI * 1.08, Math.PI * 1.38); ctx.stroke();
      drawSparkle(ctx, 14, -15, 5.4, '#FFFFFF', t * 1.2);
    } else if (e.type === 'trampoline') {
      // трамплин: пухлый борт, пружинки, сетка и стрелочки «прыгай вверх»
      var tg = ctx.createRadialGradient(0, 0, 6, 0, 0, 46);
      tg.addColorStop(0, 'rgba(120,215,255,0.5)');
      tg.addColorStop(0.6, 'rgba(255,220,110,0.22)');
      tg.addColorStop(1, 'rgba(120,215,255,0)');
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill();
      var tpr = 30 + 2.2 * Math.sin(t * 5 + e.seed);
      ctx.strokeStyle = 'rgba(70,175,235,0.8)';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, tpr, 0, TAU); ctx.stroke();
      fillEllipse(ctx, 1, 22, 27, 8, 'rgba(25,70,110,0.18)');
      // пухлый борт
      var tg2 = ctx.createRadialGradient(-9, -10, 2, 0, 0, 27);
      tg2.addColorStop(0, '#7FE0FF');
      tg2.addColorStop(0.55, '#38A9E2');
      tg2.addColorStop(1, '#1B6FA8');
      ctx.fillStyle = tg2;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#155C8E';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // жёлтые сегменты борта
      ctx.strokeStyle = '#FFE07A';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.setLineDash([7, 7]);
      ctx.beginPath(); ctx.arc(0, 0, 22.5, 0.2, TAU + 0.2); ctx.stroke();
      ctx.setLineDash([]);
      // пружинки
      ctx.strokeStyle = 'rgba(18,65,100,0.65)';
      ctx.lineWidth = 1.8;
      for (var si = 0; si < 10; si++) {
        var sAng = si * TAU / 10 + 0.31;
        ctx.beginPath();
        ctx.moveTo(Math.cos(sAng) * 17, Math.sin(sAng) * 17);
        ctx.lineTo(Math.cos(sAng) * 20.5, Math.sin(sAng) * 20.5);
        ctx.stroke();
      }
      // сетка
      var tg3 = ctx.createRadialGradient(-4, -5, 1, 0, 0, 17);
      tg3.addColorStop(0, '#3A567C');
      tg3.addColorStop(1, '#17253C');
      ctx.fillStyle = tg3;
      ctx.beginPath(); ctx.arc(0, 0, 16.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#9FD3F2';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // стрелочки «вверх»
      ctx.lineCap = 'round';
      var chev = [[-6, 0.95], [2, 0.65], [9, 0.4]];
      for (var ci = 0; ci < chev.length; ci++) {
        ctx.strokeStyle = 'rgba(160,228,255,' + chev[ci][1] + ')';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-7, chev[ci][0] + 4);
        ctx.lineTo(0, chev[ci][0] - 4);
        ctx.lineTo(7, chev[ci][0] + 4);
        ctx.stroke();
      }
      drawSparkle(ctx, 16, -17, 5.4, '#FFFFFF', t * 1.3);
    } else {
      // магнит
      var g2 = ctx.createRadialGradient(0, 0, 6, 0, 0, 40);
      g2.addColorStop(0, 'rgba(255,205,90,0.42)');
      g2.addColorStop(1, 'rgba(255,205,90,0)');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.fill();
      var pr2 = 25 + 2.5 * Math.sin(t * 4 + e.seed);
      ctx.strokeStyle = 'rgba(240,170,60,0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, pr2, 0, TAU); ctx.stroke();
      fillEllipse(ctx, 1, 20, 22, 7, 'rgba(25,70,110,0.16)');
      // снежок-подложка
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#E7B24E';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // подкова магнита
      ctx.save();
      ctx.rotate(-0.5);
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#E8433F';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-11, -8);
      ctx.lineTo(-11, 1);
      ctx.arc(0, 1, 11, Math.PI, 0, true);
      ctx.lineTo(11, -8);
      ctx.stroke();
      ctx.fillStyle = '#E6EDF5';
      ctx.strokeStyle = '#93A8BF';
      ctx.lineWidth = 1.5;
      rr(ctx, -15.5, -13.5, 9, 8, 2); ctx.fill(); ctx.stroke();
      rr(ctx, 6.5, -13.5, 9, 8, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(-14, -1); ctx.stroke();
      ctx.restore();
      drawSparkle(ctx, 14, -15, 5.4, '#FFD24A', t * 1.2);
    }

    ctx.restore();
  };

  /* ============================ ДЕКОР ============================ */

  function drawBush(ctx, d, t) {
    var s = d.size;
    ctx.save();
    ctx.translate(d.x, d.y);
    fillEllipse(ctx, s * 0.15, s * 0.5, s * 1.1, s * 0.42, 'rgba(25,70,110,0.18)');
    var blobs = [
      [-0.55, 0.12, 0.56, '#3F8155'], [0.5, 0.18, 0.6, '#3F8155'], [0, -0.24, 0.7, '#4E9363'],
      [-0.28, -0.22, 0.43, '#62AA75'], [0.3, -0.12, 0.4, '#589E6C']
    ];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      ctx.fillStyle = b[3];
      ctx.beginPath(); ctx.arc(b[0] * s, b[1] * s, b[2] * s, 0, TAU); ctx.fill();
    }
    // снежные шапки
    ctx.fillStyle = 'rgba(246,252,255,0.95)';
    ctx.beginPath(); ctx.ellipse(-0.3 * s, -0.52 * s, 0.34 * s, 0.2 * s, -0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.34 * s, -0.34 * s, 0.28 * s, 0.16 * s, 0.15, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.04 * s, 0.22 * s, 0.26 * s, 0.13 * s, 0, 0, TAU); ctx.fill();
    // ягодки
    ctx.fillStyle = '#E8556C';
    ctx.beginPath(); ctx.arc(-0.28 * s, 0.2 * s, 0.085 * s, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0.42 * s, 0.3 * s, 0.075 * s, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawDriftSmall(ctx, d, t) {
    var s = d.size;
    ctx.save();
    ctx.translate(d.x, d.y);
    fillEllipse(ctx, s * 0.1, s * 0.35, s * 1.15, s * 0.5, 'rgba(30,75,120,0.14)');
    blobPath(ctx, s, d.seed * 9, 0.4, 0.72);
    var g = ctx.createRadialGradient(-s * 0.3, -s * 0.3, 1, 0, 0, s * 1.15);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.6, '#F1F9FF');
    g.addColorStop(1, '#CDE3F6');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,205,235,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-s * 0.22, -s * 0.22, s * 0.42, s * 0.2, -0.4, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawShard(ctx, d, t) {
    var s = d.size;
    ctx.save();
    ctx.translate(d.x, d.y);
    fillEllipse(ctx, s * 0.15, s * 0.4, s * 0.9, s * 0.36, 'rgba(25,70,110,0.18)');
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.3);
    ctx.lineTo(-s * 0.2, -s * 0.7);
    ctx.lineTo(s * 0.25, -s * 0.3);
    ctx.lineTo(s * 0.75, -s * 0.55);
    ctx.lineTo(s * 0.5, s * 0.45);
    ctx.lineTo(-s * 0.1, s * 0.6);
    ctx.closePath();
    var g = ctx.createLinearGradient(-s, -s, s, s);
    g.addColorStop(0, '#E9FAFF');
    g.addColorStop(0.5, '#A8DDF7');
    g.addColorStop(1, '#5FA6D9');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#4589BF';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.7); ctx.lineTo(-s * 0.1, s * 0.6); ctx.stroke();
    ctx.restore();
  }

  function drawMarker(ctx, d, t) {
    var s = d.size;
    var col = d.variant === 'b' ? '#3E8FD0' : '#FF7A3D';
    var sway = Math.sin(t * 2 + d.seed * 7) * 0.06;
    ctx.save();
    ctx.translate(d.x, d.y);
    fillEllipse(ctx, s * 0.35, s * 0.45, s * 0.9, s * 0.34, 'rgba(25,70,110,0.18)');
    ctx.rotate(sway);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, TAU); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.25);
    ctx.lineTo(s * 0.95, -s * 0.55);
    ctx.lineTo(0, -s * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawSnowClump(ctx, d, t) {
    var s = d.size;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.fillStyle = 'rgba(150,190,225,0.35)';
    ctx.beginPath(); ctx.ellipse(s * 0.12, s * 0.3, s * 1.15, s * 0.55, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.62, d.rot || 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s * 0.45, -s * 0.2, s * 0.45, s * 0.3, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawTrackMarks(ctx, d, t) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot || 0);
    ctx.strokeStyle = 'rgba(150,190,225,0.42)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3.5, -d.size);
    ctx.lineTo(-3.5, d.size);
    ctx.moveTo(3.5, -d.size);
    ctx.lineTo(3.5, d.size);
    ctx.stroke();
    ctx.restore();
  }

  Art.decor = function (ctx, d, t) {
    switch (d.type) {
      case 'fir':
        ctx.save();
        ctx.translate(d.x, d.y);
        drawFirShape(ctx, d.size, d.seed);
        ctx.restore();
        break;
      case 'bush': drawBush(ctx, d, t); break;
      case 'drift': drawDriftSmall(ctx, d, t); break;
      case 'shard': drawShard(ctx, d, t); break;
      case 'marker': drawMarker(ctx, d, t); break;
      case 'clump': drawSnowClump(ctx, d, t); break;
      case 'track': drawTrackMarks(ctx, d, t); break;
      case 'glint': {
        var a = 0.45 + 0.35 * Math.sin(t * 2.2 + d.seed * 9);
        drawSparkle(ctx, d.x, d.y, d.size, 'rgba(255,255,255,' + a + ')', 0.2 + d.seed);
        break;
      }
      case 'sparkle': {
        var b = 0.5 + 0.35 * Math.sin(t * 1.7 + d.seed * 7);
        var gg = ctx.createRadialGradient(d.x, d.y, 1, d.x, d.y, d.size * 2.2);
        gg.addColorStop(0, 'rgba(255,255,255,' + (0.4 * b) + ')');
        gg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.size * 2.2, 0, TAU); ctx.fill();
        drawSparkle(ctx, d.x, d.y, d.size, 'rgba(255,255,255,' + b + ')', t * 0.4 + d.seed);
        break;
      }
      default: break;
    }
  };

  Art.sparkle = drawSparkle;

  window.Art = Art;
})();
