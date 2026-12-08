/* Super Cup Soccer v2 — audio.js
   All sound is synthesised with WebAudio: no audio files, no network.
   Whistle, kick thump, crowd cheer, horn, click and a short goal jingle. */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};

  function AudioEngine() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.crowdNodes = null;
    this.cheerLevel = 0;
  }

  AudioEngine.prototype.ensure = function () {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch (e) { return false; }
  };

  AudioEngine.prototype.setMuted = function (m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
  };

  AudioEngine.prototype.tone = function (freq, dur, type, vol, slideTo, delay) {
    if (!this.ensure() || this.muted) return;
    var t0 = this.ctx.currentTime + (delay || 0);
    var osc = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  };

  AudioEngine.prototype.noise = function (dur, vol, lowpass, delay) {
    if (!this.ensure() || this.muted) return;
    var t0 = this.ctx.currentTime + (delay || 0);
    var len = Math.floor(this.ctx.sampleRate * dur);
    var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = this.ctx.createBufferSource();
    src.buffer = buf;
    var filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = lowpass || 1200;
    var g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.3, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt); filt.connect(g); g.connect(this.master);
    src.start(t0);
  };

  // A short blast for a foul, a long one for half/full time.
  AudioEngine.prototype.whistle = function (long) {
    var d = long ? 0.55 : 0.28;
    this.tone(2350, d, 'square', 0.10);
    this.tone(2470, d, 'square', 0.08);
    if (long) { this.tone(2350, 0.5, 'square', 0.10, null, 0.6); this.tone(2470, 0.5, 'square', 0.08, null, 0.6); }
  };

  // Double blast: substitution / tactical change.
  AudioEngine.prototype.whistleDouble = function () {
    this.tone(2350, 0.16, 'square', 0.10);
    this.tone(2350, 0.16, 'square', 0.10, null, 0.22);
  };

  // Boot-on-ball thump; pitch rises with shot power.
  AudioEngine.prototype.kick = function (power) {
    var p = SCS.util.clamp(power || 0.5, 0.1, 1);
    this.tone(150 + 60 * p, 0.09, 'sine', 0.5, 55);
    this.noise(0.06, 0.22 * p, 900);
  };

  AudioEngine.prototype.pass = function () {
    this.tone(190, 0.06, 'sine', 0.28, 90);
    this.noise(0.04, 0.10, 1400);
  };

  AudioEngine.prototype.bounce = function () {
    this.tone(120, 0.05, 'sine', 0.16, 70);
  };

  AudioEngine.prototype.post = function () {
    this.tone(620, 0.16, 'triangle', 0.3, 420);
    this.tone(930, 0.1, 'triangle', 0.14, 700);
  };

  AudioEngine.prototype.tackle = function () {
    this.noise(0.14, 0.3, 700);
    this.tone(110, 0.1, 'sine', 0.3, 60);
  };

  AudioEngine.prototype.click = function () {
    this.tone(880, 0.05, 'square', 0.08);
  };

  // Crowd roar that swells and fades over ~2.5 seconds.
  AudioEngine.prototype.cheer = function (big) {
    if (!this.ensure() || this.muted) return;
    this.noise(big ? 2.6 : 1.6, big ? 0.5 : 0.32, 2600);
    this.noise(big ? 2.2 : 1.2, 0.25, 900, 0.15);
    this.tone(523, 0.5, 'triangle', 0.05, null, 0.1);
    this.tone(659, 0.5, 'triangle', 0.05, null, 0.25);
    this.tone(784, 0.7, 'triangle', 0.06, null, 0.4);
    this.cheerLevel = 1;
  };

  // Air horn for full time.
  AudioEngine.prototype.horn = function () {
    this.tone(220, 0.9, 'sawtooth', 0.16);
    this.tone(277, 0.9, 'sawtooth', 0.12);
    this.tone(330, 0.9, 'sawtooth', 0.10);
  };

  // Rhythmic crowd chant: clap-clap-clap plus a two-note horn swell.
  AudioEngine.prototype.chant = function () {
    if (!this.ensure() || this.muted) return;
    for (var i = 0; i < 3; i++) this.noise(0.07, 0.3, 2000, i * 0.22);
    this.tone(392, 0.4, 'sawtooth', 0.05, null, 0.7);
    this.tone(523, 0.4, 'sawtooth', 0.05, null, 0.7);
    this.noise(0.5, 0.2, 1800, 0.75);
  };

  // A disappointed "oooh" when a shot flies just wide.
  AudioEngine.prototype.ooh = function () {
    if (!this.ensure() || this.muted) return;
    this.noise(0.7, 0.22, 1100);
    this.tone(330, 0.5, 'sine', 0.06, 262, 0.05);
  };

  // Short goal jingle: rising major arpeggio.
  AudioEngine.prototype.goalJingle = function () {
    var notes = [523, 659, 784, 1047];
    for (var i = 0; i < notes.length; i++) this.tone(notes[i], 0.22, 'triangle', 0.16, null, i * 0.12);
  };

  // Low continuous crowd bed; call once per match, intensity follows play.
  AudioEngine.prototype.startCrowdBed = function () {
    if (!this.ensure() || this.crowdNodes) return;
    var len = this.ctx.sampleRate * 2;
    var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    var filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = 500; filt.Q.value = 0.6;
    var g = this.ctx.createGain();
    g.gain.value = 0.035;
    src.connect(filt); filt.connect(g); g.connect(this.master);
    src.start();
    this.crowdNodes = { src: src, gain: g };
  };

  AudioEngine.prototype.setCrowdExcitement = function (level) {
    if (this.crowdNodes) this.crowdNodes.gain.gain.value = 0.02 + 0.09 * SCS.util.clamp(level, 0, 1);
  };

  AudioEngine.prototype.stopCrowdBed = function () {
    if (this.crowdNodes) { try { this.crowdNodes.src.stop(); } catch (e) {} this.crowdNodes = null; }
  };

  SCS.AudioEngine = AudioEngine;
  SCS.audio = new AudioEngine();
})();
