/* Background music.
   Plays the recorded songs in PLAYLIST in order, then loops. The songs are from the
   YouTube Audio Library, downloaded by the page owner for reuse.
   If a song file can't load, the page falls back to a built-in music-box medley of
   public-domain carols (SONGS below).

   TO CHANGE THE MUSIC: put MP3s in the audio/ folder and list them in PLAYLIST, in order.

   Music-box notes are "NOTE:LENGTH" separated by spaces. NOTE is like C4, F#4, Bb3, or R for a rest.
   LENGTH is in eighth notes. A song's melody and bass should add up to the same length.
   tempo = seconds per eighth note. shift = semitones to move the melody (12 = up an octave). */
(function () {
  'use strict';

  const PLAYLIST = [
    { title: 'Silent Night', src: 'audio/1-silent-night.mp3' },
    { title: 'Deck the Halls', src: 'audio/2-deck-the-halls.mp3' },
    { title: 'Auld Lang Syne', src: 'audio/3-auld-lang-syne.mp3' }
  ];
  const VOLUME = 0.7;

  const SONGS = [
    {
      title: 'Silent Night', tempo: 0.3, shift: 0,
      melody:
        'G4:3 A4:1 G4:2 E4:6 G4:3 A4:1 G4:2 E4:6 ' +
        'D5:4 D5:2 B4:6 C5:4 C5:2 G4:6 ' +
        'A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 ' +
        'A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 ' +
        'D5:4 D5:2 F5:3 D5:1 B4:2 C5:6 E5:6 ' +
        'C5:3 G4:1 E4:2 G4:3 F4:1 D4:2 C4:12',
      bass: 'C3:12 C3:12 G2:12 C3:12 F2:12 C3:12 F2:12 C3:12 G2:12 C3:12 C3:6 G2:6 C3:12'
    },
    {
      title: 'Deck the Halls', tempo: 0.2, shift: 12,
      melody:
        'G4:3 F4:1 E4:2 D4:2 C4:2 D4:2 E4:2 C4:2 D4:1 E4:1 F4:1 D4:1 E4:3 D4:1 C4:2 B3:2 C4:4 ' +
        'G4:3 F4:1 E4:2 D4:2 C4:2 D4:2 E4:2 C4:2 D4:1 E4:1 F4:1 D4:1 E4:3 D4:1 C4:2 B3:2 C4:4 ' +
        'D4:3 E4:1 F4:2 D4:2 E4:3 F4:1 G4:2 D4:2 E4:1 F#4:1 G4:2 A4:1 B4:1 C5:2 B4:2 A4:2 G4:4 ' +
        'G4:3 F4:1 E4:2 D4:2 C4:2 D4:2 E4:2 C4:2 A4:1 A4:1 A4:1 A4:1 G4:3 F4:1 E4:2 D4:2 C4:4',
      bass:
        'C3:8 C3:8 G2:8 C3:8 C3:8 C3:8 G2:8 C3:8 ' +
        'G2:8 C3:8 D3:8 G2:8 C3:8 C3:8 F2:8 G2:4 C3:4'
    },
    {
      title: 'We Wish You a Merry Christmas', tempo: 0.22, shift: 0,
      melody:
        'G4:2 C5:2 C5:1 D5:1 C5:1 B4:1 A4:2 A4:2 A4:2 D5:2 D5:1 E5:1 D5:1 C5:1 B4:2 G4:2 G4:2 ' +
        'E5:2 E5:1 F5:1 E5:1 D5:1 C5:2 A4:2 G4:1 G4:1 A4:2 D5:2 B4:2 C5:6',
      bass: 'R:2 C3:6 F2:6 D3:6 G2:6 E3:6 A2:6 F2:2 G2:4 C3:6'
    },
    {
      title: 'Jingle Bells', tempo: 0.17, shift: 12,
      melody:
        'E4:2 E4:2 E4:4 E4:2 E4:2 E4:4 E4:2 G4:2 C4:3 D4:1 E4:8 ' +
        'F4:2 F4:2 F4:3 F4:1 F4:2 E4:2 E4:2 E4:1 E4:1 E4:2 D4:2 D4:2 E4:2 D4:4 G4:4 ' +
        'E4:2 E4:2 E4:4 E4:2 E4:2 E4:4 E4:2 G4:2 C4:3 D4:1 E4:8 ' +
        'F4:2 F4:2 F4:2 F4:2 F4:2 E4:2 E4:2 E4:1 E4:1 G4:2 G4:2 F4:2 D4:2 C4:8',
      bass:
        'C3:8 C3:8 C3:8 C3:8 F2:8 C3:8 D3:8 G2:8 ' +
        'C3:8 C3:8 C3:8 C3:8 F2:8 C3:8 G2:8 C3:8'
    }
  ];
  const GAP_BETWEEN_SONGS = 1.4; // seconds of quiet between songs

  const MUTE_KEY = 'xmas2026.muted';
  let ac = null, master = null, nextStart = 0, timer = null, started = false, songIdx = 0;
  let muted = localStorage.getItem(MUTE_KEY) === '1';

  function freq(note, shift) {
    const m = /^([A-G])(#|b)?(\d)$/.exec(note);
    if (!m) return 0;
    const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    const midi = 12 * (Number(m[3]) + 1) + semis + (shift || 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function parse(s) {
    return s.trim().split(/\s+/).map(function (tok) {
      const parts = tok.split(':');
      return { note: parts[0], len: Number(parts[1]) || 1 };
    });
  }

  // Music box: a bright plucked tine (sine plus a quiet overtone) that rings and fades.
  function chime(time, f, dur, vol, dest) {
    const ring = Math.min(2.2, Math.max(0.6, dur + 0.7));
    [[1, vol], [2, vol * 0.22], [3.01, vol * 0.06]].forEach(function (p) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f * p[0];
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(p[1], time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, time + ring / p[0]);
      o.connect(g); g.connect(dest);
      o.start(time); o.stop(time + ring + 0.05);
    });
  }

  // Soft low bass: a gentle triangle with a slow fade.
  function bassNote(time, f, dur, vol, dest) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.3, dur * 0.95));
    o.connect(g); g.connect(dest);
    o.start(time); o.stop(time + dur + 0.1);
  }

  function track(src, start, tempo, play) {
    let tt = start;
    parse(src).forEach(function (n) {
      const d = n.len * tempo;
      if (n.note !== 'R') play(tt, n.note, d);
      tt += d;
    });
    return tt;
  }

  function scheduleSong(start) {
    const s = SONGS[songIdx % SONGS.length];
    songIdx++;
    const end1 = track(s.melody, start, s.tempo, function (tt, note, d) { chime(tt, freq(note, s.shift), d, 0.16, master); });
    const end2 = track(s.bass, start, s.tempo, function (tt, note, d) { bassNote(tt, freq(note, 0), d, 0.07, master); });
    return Math.max(end1, end2) + GAP_BETWEEN_SONGS;
  }

  function pump() {
    while (nextStart < ac.currentTime + 3) nextStart = scheduleSong(nextStart);
    timer = setTimeout(pump, 1000);
  }

  function setGain() {
    if (!master) return;
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.15);
  }

  function startBox() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    // Output chain: master -> soft lowpass -> speakers, plus a light echo for a roomy feel.
    const out = ac.createBiquadFilter();
    out.type = 'lowpass'; out.frequency.value = 5200;
    out.connect(ac.destination);
    master = ac.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(out);
    const delay = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
    delay.delayTime.value = 0.32; fb.gain.value = 0.28; wet.gain.value = 0.22;
    master.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(out);
    if (ac.state === 'suspended') ac.resume();
    nextStart = ac.currentTime + 0.15;
    started = true;
    pump();
  }

  // ---------- Recorded songs ----------

  let audio = null, trackIdx = 0, failures = 0, useBox = false;

  function loadTrack(i) {
    trackIdx = (i + PLAYLIST.length) % PLAYLIST.length;
    audio.src = PLAYLIST[trackIdx].src;
    audio.load();
  }

  function playIfOn() {
    if (muted || !audio) return;
    const p = audio.play();
    if (p && p.catch) p.catch(function () { /* blocked until the next tap; the mute button retries */ });
  }

  function startTracks() {
    audio = new Audio();
    audio.preload = 'auto';
    audio.volume = VOLUME;
    audio.setAttribute('playsinline', '');
    audio.addEventListener('ended', function () { failures = 0; loadTrack(trackIdx + 1); playIfOn(); });
    audio.addEventListener('playing', function () { failures = 0; });
    audio.addEventListener('error', function () {
      failures++;
      if (failures >= PLAYLIST.length) { // nothing will load: use the music box instead
        audio.pause(); audio = null; useBox = true;
        if (!muted) startBox();
        return;
      }
      loadTrack(trackIdx + 1); playIfOn();
    });
    loadTrack(0);
    playIfOn();
  }

  function start() {
    if (started) { if (useBox) startBox(); else playIfOn(); return; }
    started = true;
    if (useBox || !window.Audio) { useBox = true; startBox(); } else startTracks();
  }

  function toggle() {
    muted = !muted;
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    if (!started) { if (!muted) start(); }
    else if (audio) { if (muted) audio.pause(); else playIfOn(); }
    else { if (!muted) startBox(); setGain(); }
    paint();
  }

  const btn = document.getElementById('mute');
  function paint() {
    if (!btn) return;
    btn.textContent = muted ? '♪ Off' : '♪ On';
    btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    btn.setAttribute('aria-label', muted ? 'Music is off. Tap to turn on Christmas music' : 'Music is on. Tap to mute');
  }
  if (btn) btn.addEventListener('click', toggle);
  paint();

  document.addEventListener('visibilitychange', function () {
    if (audio) { if (document.hidden) audio.pause(); else playIfOn(); return; }
    if (!ac) return;
    if (document.hidden) ac.suspend(); else if (!muted) ac.resume();
  });

  window.Music = {
    start: start,
    toggle: toggle,
    songs: PLAYLIST.map(function (s) { return s.title; }),
    nowPlaying: function () { return audio ? PLAYLIST[trackIdx].title + (audio.paused ? ' (paused)' : '') : (useBox ? 'music box' : 'not started'); }
  };
})();
