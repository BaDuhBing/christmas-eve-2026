/* Pixel scenes drawn on a 160x90 canvas and scaled up by whole numbers.
   Step 3 placeholders: house at dusk, and a cozy room. Step 4 replaces these
   with the detailed family scenes. */
(function () {
  'use strict';

  const W = 160, H = 90;
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  let current = 'house';
  let t = 0;

  const snow = [];
  for (let i = 0; i < 70; i++) {
    snow.push({ x: Math.random() * W, y: Math.random() * H, s: 0.15 + Math.random() * 0.35, d: Math.random() * 6.28 });
  }

  function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); }

  // Seeded random so stars and lights stay in place between frames.
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

  function fit() {
    const box = canvas.parentElement.clientWidth || W;
    const scale = Math.max(1, Math.floor(Math.min(box, 520) / W));
    canvas.style.width = (W * scale) + 'px';
    canvas.style.height = (H * scale) + 'px';
  }

  function drawHouse() {
    // Dusk sky bands
    const sky = ['#1b1b3a', '#262449', '#33305a', '#4a3d6b', '#6b4f7a', '#8a5f7f'];
    for (let i = 0; i < sky.length; i++) px(0, i * 9, W, 9, sky[i]);
    const r = rng(7);
    for (let i = 0; i < 28; i++) {
      const x = r() * W, y = r() * 36;
      if ((Math.floor(t / 20) + i) % 7 !== 0) px(x, y, 1, 1, '#e8e4ff');
    }
    px(130, 8, 7, 7, '#f4ecc8'); px(132, 8, 5, 5, '#2a2850'); // moon

    // Far hills and trees
    px(0, 52, W, 38, '#2a3550');
    const r2 = rng(3);
    for (let i = 0; i < 14; i++) {
      const x = r2() * W, h = 8 + r2() * 8;
      for (let k = 0; k < h; k++) px(x - k / 3, 52 - h + k, 1 + (2 * k) / 3, 1, '#1d2a3a');
    }

    // Snowy ground
    px(0, 66, W, 24, '#dfe6f2');
    px(0, 66, W, 2, '#f4f7fc');

    // House body
    px(46, 38, 68, 30, '#7a3b2e');
    for (let y = 40; y < 68; y += 4) px(46, y, 68, 1, '#6a3226');
    // Roof
    for (let i = 0; i < 18; i++) px(42 + i, 38 - i, 76 - i * 2, 1, '#3a2a2a');
    for (let i = 0; i < 18; i++) px(42 + i, 37 - i, 3, 1, '#f4f7fc');
    for (let i = 0; i < 18; i++) px(115 - i, 37 - i, 3, 1, '#f4f7fc');
    // Chimney and smoke
    px(98, 18, 7, 12, '#5a2c22'); px(97, 17, 9, 2, '#f4f7fc');
    for (let i = 0; i < 4; i++) {
      const sy = 14 - ((t / 3 + i * 6) % 24);
      px(100 + Math.sin((t + i * 30) / 20) * 2, sy, 3, 2, 'rgba(220,220,235,' + (0.5 - i * 0.1) + ')');
    }

    // Windows with warm glow
    const glow = 220 + Math.sin(t / 15) * 20;
    const warm = 'rgb(' + glow + ',' + (glow - 60) + ',90)';
    [[52, 44], [96, 44]].forEach(function (w) {
      px(w[0] - 1, w[1] - 1, 14, 12, '#3a2a2a');
      px(w[0], w[1], 12, 10, warm);
      px(w[0] + 5, w[1], 2, 10, '#3a2a2a');
      px(w[0], w[1] + 4, 12, 2, '#3a2a2a');
    });
    // Door with wreath
    px(74, 48, 12, 20, '#3d2418');
    px(77, 51, 6, 6, '#2f6b4f'); px(79, 53, 2, 2, '#3d2418'); px(79, 56, 2, 1, '#b8323a');
    px(84, 58, 1, 1, '#f2c36b');
    // Light spill on snow
    px(50, 68, 16, 2, 'rgba(255,200,120,.35)'); px(94, 68, 16, 2, 'rgba(255,200,120,.35)');

    // String lights along the roof edge
    const colors = ['#ff5a5a', '#5aff8a', '#5ab4ff', '#ffd75a'];
    for (let i = 0; i < 12; i++) {
      const on = (Math.floor(t / 12) + i) % 3 !== 0;
      px(48 + i * 5.5, 38, 2, 2, on ? colors[i % 4] : '#3a2a2a');
    }

    // Little tree by the house
    for (let k = 0; k < 16; k++) px(126 - k / 2.2, 50 + k, 1 + k / 1.1, 1, '#24553f');
    px(125, 66, 3, 3, '#4a2e1e');
    px(125, 48, 3, 3, '#f2c36b');

    drawSnow();
  }

  function drawRoom() {
    // Wall and floor
    px(0, 0, W, 62, '#5a3b3b');
    for (let x = 0; x < W; x += 10) px(x, 0, 1, 62, '#523535');
    px(0, 62, W, 28, '#6b4a33');
    for (let y = 64; y < H; y += 5) px(0, y, W, 1, '#5e4029');
    px(0, 60, W, 3, '#3e2a22');

    // Window with snow outside
    px(18, 12, 34, 30, '#3a2a2a');
    px(20, 14, 30, 26, '#26304f');
    const saved = snow.slice(0, 18);
    saved.forEach(function (f) {
      const x = 20 + (f.x % 30), y = 14 + (f.y % 26);
      px(x, y, 1, 1, '#e8eefc');
    });
    px(34, 14, 2, 26, '#3a2a2a'); px(20, 26, 30, 2, '#3a2a2a');

    // Fireplace
    px(64, 30, 40, 32, '#7b6a62');
    for (let y = 32; y < 62; y += 5) px(64, y, 40, 1, '#6a5a53');
    px(60, 28, 48, 4, '#4a3530');
    px(72, 40, 24, 22, '#1d1412');
    for (let i = 0; i < 6; i++) {
      const fh = 6 + Math.abs(Math.sin((t + i * 17) / 6)) * 8;
      px(75 + i * 3, 62 - fh, 3, fh, i % 2 ? '#ff9a3c' : '#ffcf5a');
    }
    px(74, 58, 20, 3, '#5a3a24');
    // Stockings
    [68, 84, 98].forEach(function (x, i) {
      px(x, 32, 4, 7, i === 1 ? '#2f6b4f' : '#b8323a');
      px(x, 32, 4, 2, '#f4f7fc');
      px(x - 2, 37, 4, 3, i === 1 ? '#2f6b4f' : '#b8323a');
    });
    // Candles on mantel
    px(66, 22, 3, 6, '#f4ecc8'); px(99, 22, 3, 6, '#f4ecc8');
    if (t % 20 < 17) { px(67, 20, 1, 2, '#ffcf5a'); px(100, 20, 1, 2, '#ffcf5a'); }

    // Tree with twinkling lights
    for (let k = 0; k < 44; k++) px(136 - k / 2.6, 14 + k, 1 + k / 1.3, 1, k % 9 < 1 ? '#1f4a36' : '#2a5f45');
    px(133, 58, 6, 4, '#4a2e1e');
    px(134, 10, 4, 4, '#f2c36b');
    const r = rng(11);
    const colors = ['#ff5a5a', '#5aff8a', '#5ab4ff', '#ffd75a', '#ff8ad8'];
    for (let i = 0; i < 20; i++) {
      const k = 6 + r() * 36, x = 136 - k / 2.6 + r() * (k / 1.3);
      const on = (Math.floor(t / 10) + i) % 4 !== 0;
      px(x, 14 + k, 1, 1, on ? colors[i % 5] : '#1f4a36');
    }
    // Presents
    px(118, 54, 8, 8, '#b8323a'); px(121, 54, 2, 8, '#f2c36b');
    px(142, 56, 9, 6, '#3a6fb8'); px(146, 56, 1, 6, '#f4f7fc');

    // Rug and armchair
    px(52, 72, 64, 10, '#8e2229'); px(54, 74, 60, 6, '#a8323a');
    px(14, 50, 22, 16, '#2f5b4a'); px(12, 46, 26, 6, '#2a5040'); px(14, 66, 3, 4, '#3e2a22'); px(33, 66, 3, 4, '#3e2a22');
  }

  function drawSnow() {
    snow.forEach(function (f) {
      f.y += f.s; f.x += Math.sin((t + f.d * 40) / 30) * 0.15;
      if (f.y > H) { f.y = -1; f.x = Math.random() * W; }
      px(f.x, f.y, 1, 1, '#ffffff');
    });
  }

  function frame() {
    t++;
    if (current === 'house') drawHouse(); else drawRoom();
    if (current !== 'house') snow.forEach(function (f) { f.y += f.s; if (f.y > H) f.y = 0; });
    requestAnimationFrame(frame);
  }

  window.Scene = {
    set: function (name) { current = name; }
  };

  fit();
  window.addEventListener('resize', fit);
  requestAnimationFrame(frame);
})();
