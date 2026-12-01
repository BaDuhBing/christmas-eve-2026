/* Background music: Silent Night (Franz Gruber, 1818, public domain) as a soft chiptune.

   TO SWAP THE TUNE: replace MELODY and BASS below.
   Format: "NOTE:LENGTH" separated by spaces. NOTE is like C4, F#4, Bb3, or R for a rest.
   LENGTH is in eighth notes. MELODY and BASS should add up to the same total length. */
(function () {
  'use strict';

  const TITLE = 'Silent Night';
  const SECONDS_PER_EIGHTH = 0.32;

  const MELODY =
    'G4:3 A4:1 G4:2 E4:6 G4:3 A4:1 G4:2 E4:6 ' +
    'D5:4 D5:2 B4:6 C5:4 C5:2 G4:6 ' +
    'A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 ' +
    'A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 ' +
    'D5:4 D5:2 F5:3 D5:1 B4:2 C5:6 E5:6 ' +
    'C5:3 G4:1 E4:2 G4:3 F4:1 D4:2 C4:12 R:6';

  const BASS =
    'C3:12 C3:12 G2:12 C3:12 F2:12 C3:12 F2:12 C3:12 G2:12 C3:12 C3:6 G2:6 C3:12 R:6';

  const MUTE_KEY = 'xmas2026.muted';
  let ac = null, master = null, nextStart = 0, timer = null, started = false;
  let muted = localStorage.getItem(MUTE_KEY) === '1';

  function freq(note) {
    const m = /^([A-G])(#|b)?(\d)$/.exec(note);
    if (!m) return 0;
    const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    const midi = 12 * (Number(m[3]) + 1) + semis;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function parse(s) {
    return s.trim().split(/\s+/).map(function (tok) {
      const parts = tok.split(':');
      return { note: parts[0], len: Number(parts[1]) || 1 };
    });
  }

  function voice(time, f, dur, type, vol, dest) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.02);
    g.gain.setTargetAtTime(vol * 0.55, time + 0.06, 0.12);
    g.gain.setTargetAtTime(0, time + Math.max(0.05, dur - 0.08), 0.04);
    o.connect(g); g.connect(dest);
    o.start(time); o.stop(time + dur + 0.3);
  }

  function track(src, start, type, vol, dest, octaveUp) {
    let tt = start;
    parse(src).forEach(function (n) {
      const d = n.len * SECONDS_PER_EIGHTH;
      if (n.note !== 'R') {
        voice(tt, freq(n.note), d, type, vol, dest);
        if (octaveUp) voice(tt + 0.012, freq(n.note) * 2, d, 'triangle', vol * 0.25, dest); // soft sparkle
      }
      tt += d;
    });
    return tt;
  }

  function scheduleLoop(start) {
    const end1 = track(MELODY, start, 'square', 0.045, master, true);
    const end2 = track(BASS, start, 'triangle', 0.11, master, false);
    return Math.max(end1, end2) + 0.6;
  }

  function pump() {
    while (nextStart < ac.currentTime + 3) nextStart = scheduleLoop(nextStart);
    timer = setTimeout(pump, 1000);
  }

  function setGain() {
    if (!master) return;
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.15);
  }

  function start() {
    if (started) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 2200;
    master = ac.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(filter); filter.connect(ac.destination);
    if (ac.state === 'suspended') ac.resume();
    nextStart = ac.currentTime + 0.15;
    started = true;
    pump();
  }

  function toggle() {
    muted = !muted;
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    if (!started && !muted) start();
    setGain();
    paint();
  }

  const btn = document.getElementById('mute');
  function paint() {
    if (!btn) return;
    btn.textContent = muted ? '♪ Off' : '♪ On';
    btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    btn.setAttribute('aria-label', muted ? 'Music is off. Tap to turn on ' + TITLE : 'Music is on. Tap to mute');
  }
  if (btn) btn.addEventListener('click', toggle);
  paint();

  document.addEventListener('visibilitychange', function () {
    if (!ac) return;
    if (document.hidden) ac.suspend(); else ac.resume();
  });

  window.Music = { start: start, toggle: toggle };
})();
