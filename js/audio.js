/* Ватрушка: Зимний спуск — звуки без файлов, на Web Audio API */
(function () {
  'use strict';

  var STORE_KEY = 'vatrushka_sound_v1';
  var ctx = null;
  var master = null;
  var enabled = true;
  var noiseBuffer = null;

  try {
    if (window.localStorage.getItem(STORE_KEY) === '0') enabled = false;
  } catch (e) { /* localStorage может быть недоступен */ }

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(ctx.destination);
    } catch (e) {
      ctx = null;
      master = null;
    }
    return ctx;
  }

  function unlock() {
    var c = ensure();
    if (c && c.state === 'suspended') {
      try { c.resume(); } catch (e) { /* ignore */ }
    }
  }

  function tone(o) {
    if (!enabled) return;
    var c = ensure();
    if (!c) return;
    try {
      var t0 = c.currentTime + (o.delay || 0);
      var dur = o.dur || 0.15;
      var osc = c.createOscillator();
      var g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, o.f0), t0);
      if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + dur);
      var vol = o.vol == null ? 0.14 : o.vol;
      var attack = o.attack == null ? 0.008 : o.attack;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.06);
    } catch (e) { /* звук не критичен для игры */ }
  }

  function noise(o) {
    if (!enabled) return;
    var c = ensure();
    if (!c) return;
    try {
      var dur = o.dur || 0.15;
      var t0 = c.currentTime + (o.delay || 0);
      if (!noiseBuffer) {
        noiseBuffer = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
        var data = noiseBuffer.getChannelData(0);
        for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      var src = c.createBufferSource();
      src.buffer = noiseBuffer;
      var filter = c.createBiquadFilter();
      filter.type = o.filter || 'lowpass';
      filter.frequency.setValueAtTime(o.cut || 900, t0);
      if (o.cut2) filter.frequency.exponentialRampToValueAtTime(o.cut2, t0 + dur);
      var g = c.createGain();
      var vol = o.vol == null ? 0.12 : o.vol;
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    } catch (e) { /* ignore */ }
  }

  var Sfx = {
    get enabled() { return enabled; },

    setEnabled: function (value) {
      enabled = !!value;
      try { window.localStorage.setItem(STORE_KEY, enabled ? '1' : '0'); } catch (e) { /* ignore */ }
      if (enabled) {
        unlock();
        Sfx.click();
      }
    },

    toggle: function () {
      Sfx.setEnabled(!enabled);
      return enabled;
    },

    unlock: unlock,

    /** Хрустальный звон за снежинку; чем длиннее серия, тем выше нота. */
    pickup: function (combo) {
      var step = Math.min(9, Math.max(0, combo || 0));
      var base = 880 * Math.pow(2, step / 12);
      tone({ f0: base, dur: 0.16, vol: 0.08, type: 'sine' });
      tone({ f0: base * 2.02, dur: 0.22, vol: 0.035, type: 'sine', delay: 0.01 });
      tone({ f0: base * 2.98, dur: 0.12, vol: 0.018, type: 'triangle', delay: 0.02 });
    },

    /** Получен бонус: короткая восходящая арпеджио. */
    power: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        tone({ f0: notes[i], dur: 0.2, vol: 0.09, type: 'triangle', delay: i * 0.065 });
      }
    },

    /** Ледяной щит принял удар и рассыпался. */
    shieldBreak: function () {
      noise({ dur: 0.22, vol: 0.1, filter: 'bandpass', cut: 2200, cut2: 600 });
      tone({ f0: 900, f1: 280, dur: 0.28, vol: 0.1, type: 'triangle' });
    },

    /** Столкновение с препятствием. */
    hit: function () {
      tone({ f0: 240, f1: 70, dur: 0.32, vol: 0.17, type: 'sawtooth' });
      tone({ f0: 130, f1: 48, dur: 0.34, vol: 0.18, type: 'sine' });
      noise({ dur: 0.16, vol: 0.11, filter: 'lowpass', cut: 800, cut2: 200 });
    },

    /** Сугроб: мягкое «пух-пух» и лёгкий шорох снега. */
    drift: function () {
      tone({ f0: 300, f1: 150, dur: 0.26, vol: 0.1, type: 'sine' });
      tone({ f0: 430, f1: 230, dur: 0.2, vol: 0.06, type: 'sine', delay: 0.1 });
      noise({ dur: 0.3, vol: 0.07, filter: 'lowpass', cut: 500, cut2: 150 });
    },

    click: function () {
      tone({ f0: 560, f1: 460, dur: 0.05, vol: 0.05, type: 'triangle' });
    },

    start: function () {
      var notes = [392, 523.25, 659.25];
      for (var i = 0; i < notes.length; i++) {
        tone({ f0: notes[i], dur: 0.2, vol: 0.09, type: 'triangle', delay: i * 0.08 });
      }
    },

    /** Трамплин: пружинистое «боинг!» и свист снежного ветра. */
    trampoline: function () {
      tone({ f0: 180, f1: 760, dur: 0.16, vol: 0.13, type: 'sine' });
      tone({ f0: 760, f1: 300, dur: 0.34, vol: 0.11, type: 'triangle', delay: 0.14 });
      noise({ dur: 0.5, vol: 0.06, filter: 'bandpass', cut: 600, cut2: 2400, delay: 0.05 });
      var notes = [659.25, 880, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        tone({ f0: notes[i], dur: 0.18, vol: 0.06, type: 'sine', delay: 0.16 + i * 0.06 });
      }
    },

    /** Мягкое приземление в снег. */
    land: function () {
      tone({ f0: 150, f1: 60, dur: 0.22, vol: 0.14, type: 'sine' });
      noise({ dur: 0.26, vol: 0.09, filter: 'lowpass', cut: 500, cut2: 160 });
    },

    /** Не хватает снежинок на покупку. */
    deny: function () {
      tone({ f0: 260, f1: 210, dur: 0.12, vol: 0.08, type: 'triangle' });
      tone({ f0: 200, f1: 150, dur: 0.16, vol: 0.08, type: 'triangle', delay: 0.1 });
    },

    over: function () {
      var notes = [523.25, 392, 329.63, 261.63];
      for (var i = 0; i < notes.length; i++) {
        tone({ f0: notes[i], dur: 0.32, vol: 0.11, type: 'triangle', delay: i * 0.16 });
      }
      tone({ f0: 130.81, dur: 0.6, vol: 0.1, type: 'sine', delay: 0.55 });
    }
  };

  window.Sfx = Sfx;
})();
