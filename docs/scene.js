/* Scene images with gentle motion layered on top.
   Images are illustrations (no photos of real people). Motion is drawn on a canvas
   over the image: falling snow in windows, flickering fire and candle glow,
   twinkling lights, rising steam. A slow pan and zoom runs on the whole stage.

   Positions below are fractions of the image (0 to 1), so they hold at any size. */
(function () {
  'use strict';

  const SCENES = {
    house: {
      img: 'img/house.jpg',
      alt: 'A cozy two-story house at dusk in the snow, with colorful lights along the roof and a wreath on the door',
      snow: [[0, 0, 1, 1, 70]],
      twinkle: [[0.32, 0.15, 0.77, 0.52, 22]],
      glow: [[0.41, 0.36, 0.07, 0.25], [0.62, 0.37, 0.07, 0.25], [0.41, 0.58, 0.07, 0.22], [0.63, 0.58, 0.07, 0.22]]
    },
    arrivals: {
      img: 'img/arrivals.jpg',
      alt: 'Two smiling women arriving at the front door, one carrying a casserole in a green sweater, one holding a tiny chihuahua',
      snow: [[0.79, 0.17, 0.92, 0.78, 22], [0.95, 0.05, 1, 0.92, 8]],
      twinkle: [[0.06, 0.0, 0.39, 0.28, 14], [0.0, 0.7, 0.1, 0.95, 5]],
      glow: [[0.435, 0.42, 0.09, 0.35]]
    },
    kitchen: {
      img: 'img/kitchen.jpg',
      alt: 'A warm kitchen with family cooking: stirring a steaming pot, chopping vegetables, carrying a platter and laughing with a glass of wine',
      snow: [[0.06, 0.13, 0.3, 0.56, 22]],
      twinkle: [[0.06, 0.0, 0.87, 0.3, 26]],
      glow: [[0.17, 0.84, 0.08, 0.35], [0.53, 0.02, 0.08, 0.25], [0.82, 0.0, 0.08, 0.25]],
      steam: [[0.17, 0.64]]
    },
    dining: {
      img: 'img/dining.jpg',
      alt: 'Family laughing around a candlelit dining table while a woman holds up a purple game buzzer',
      snow: [[0.6, 0.22, 0.71, 0.5, 10], [0.88, 0.1, 0.98, 0.5, 10]],
      twinkle: [[0.0, 0.0, 0.14, 0.25, 6], [0.84, 0.0, 1, 0.25, 6]],
      glow: [[0.41, 0.82, 0.05, 0.5], [0.61, 0.83, 0.05, 0.5], [0.56, 0.93, 0.04, 0.45], [0.5, 0.05, 0.12, 0.3]]
    },
    fireplace: {
      img: 'img/fireplace.jpg',
      alt: 'A grandfather sitting on the rug by the fireplace playing peekaboo with three laughing kids',
      twinkle: [[0.33, 0.05, 0.53, 0.6, 30]],
      glow: [[0.1, 0.48, 0.13, 0.55]]
    },
    family: {
      img: 'img/family.jpg',
      alt: 'The whole family on Christmas Eve: kids by the fire, a dad with a toddler on his shoulders, and grown-ups at the table and in the kitchen',
      snow: [[0.24, 0.0, 0.29, 0.13, 4], [0.24, 0.27, 0.29, 0.57, 8], [0.49, 0.38, 0.54, 0.55, 5], [0.72, 0.3, 0.79, 0.45, 5]],
      twinkle: [[0.55, 0.1, 0.68, 0.72, 26], [0.3, 0.0, 0.99, 0.2, 18], [0.62, 0.62, 0.69, 0.79, 6]],
      glow: [[0.12, 0.63, 0.09, 0.5]]
    }
  };
  // Screens that slowly alternate between two scenes
  const ROTATE = { family: ['family', 'fireplace'] };

  const box = document.querySelector('.scene-box');
  box.replaceChildren();
  const stage = document.createElement('div'); stage.className = 'stage';
  const pan = document.createElement('div'); pan.className = 'pan';
  const imgA = document.createElement('img'), imgB = document.createElement('img');
  [imgA, imgB].forEach(function (im) { im.className = 'layer'; im.decoding = 'async'; im.alt = ''; pan.appendChild(im); });
  const fx = document.createElement('canvas'); fx.className = 'fx'; fx.setAttribute('aria-hidden', 'true');
  pan.appendChild(fx);
  const shade = document.createElement('div'); shade.className = 'shade';
  stage.appendChild(pan); stage.appendChild(shade); box.appendChild(stage);
  const ctx = fx.getContext('2d');

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let front = imgA, back = imgB, cfg = null, current = null, rotateTimer = null, rotateIdx = 0;
  let parts = [], W = 0, H = 0, t = 0;

  function size() {
    const r = pan.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
    fx.width = W; fx.height = H;
    build();
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  function build() {
    parts = [];
    if (!cfg) return;
    (cfg.snow || []).forEach(function (s) {
      for (let i = 0; i < s[4]; i++) parts.push({ k: 'snow', x0: s[0], y0: s[1], x1: s[2], y1: s[3], x: rand(s[0], s[2]), y: rand(s[1], s[3]), v: rand(0.0006, 0.0016), r: rand(0.8, 2.2), ph: rand(0, 6.28) });
    });
    (cfg.twinkle || []).forEach(function (s) {
      for (let i = 0; i < s[4]; i++) parts.push({ k: 'tw', x: rand(s[0], s[2]), y: rand(s[1], s[3]), ph: rand(0, 6.28), sp: rand(0.02, 0.05), r: rand(1.5, 3) });
    });
    (cfg.glow || []).forEach(function (g) { parts.push({ k: 'glow', x: g[0], y: g[1], rad: g[2], a: g[3], ph: rand(0, 6.28) }); });
    (cfg.steam || []).forEach(function (s) {
      for (let i = 0; i < 6; i++) parts.push({ k: 'steam', x: s[0], y: s[1], life: rand(0, 1), dx: rand(-0.01, 0.01) });
    });
  }

  function draw() {
    t++;
    ctx.clearRect(0, 0, W, H);
    const unit = W / 600; // particle size scale
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.k === 'snow') {
        if (!reduce) {
          p.y += p.v; p.x += Math.sin(t / 40 + p.ph) * 0.0003;
          if (p.y > p.y1) { p.y = p.y0; p.x = rand(p.x0, p.x1); }
        }
        if (p.x < p.x0 || p.x > p.x1) continue;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.r * unit, 0, 6.283); ctx.fill();
      } else if (p.k === 'tw') {
        const a = Math.max(0, Math.sin(t * p.sp + p.ph));
        if (a < 0.55) continue;
        const r = p.r * unit * (0.6 + a);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,240,200,' + (a - 0.5) + ')';
        ctx.fillRect(p.x * W - r, p.y * H - 0.6 * unit, r * 2, 1.2 * unit);
        ctx.fillRect(p.x * W - 0.6 * unit, p.y * H - r, 1.2 * unit, r * 2);
        ctx.globalCompositeOperation = 'source-over';
      } else if (p.k === 'glow') {
        const flick = reduce ? 0.8 : 0.75 + 0.15 * Math.sin(t / 7 + p.ph) + 0.1 * Math.sin(t / 2.3 + p.ph * 2);
        const rad = p.rad * W;
        const g = ctx.createRadialGradient(p.x * W, p.y * H, 0, p.x * W, p.y * H, rad);
        g.addColorStop(0, 'rgba(255,190,110,' + (p.a * flick) + ')');
        g.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g; ctx.fillRect(p.x * W - rad, p.y * H - rad, rad * 2, rad * 2);
        ctx.globalCompositeOperation = 'source-over';
      } else if (p.k === 'steam' && !reduce) {
        p.life += 0.004;
        if (p.life > 1) { p.life = 0; p.dx = rand(-0.01, 0.01); }
        const x = (p.x + p.dx * p.life + Math.sin(t / 30 + p.life * 6) * 0.006) * W;
        const y = (p.y - p.life * 0.25) * H;
        ctx.fillStyle = 'rgba(255,255,255,' + (0.18 * (1 - p.life)) + ')';
        ctx.beginPath(); ctx.arc(x, y, (4 + p.life * 14) * unit, 0, 6.283); ctx.fill();
      }
    }
    requestAnimationFrame(draw);
  }

  function show(name) {
    const s = SCENES[name];
    if (!s) return;
    back.onload = null;
    back.src = s.img; back.alt = s.alt;
    const target = back;
    const swap = function () {
      if (target !== back || target.getAttribute('src') !== s.img) return;
      back.classList.add('on'); front.classList.remove('on');
      const tmp = front; front = back; back = tmp;
      back.alt = '';
      cfg = s; build();
    };
    if (back.complete && back.naturalWidth) swap(); else back.onload = swap;
  }

  function set(name) {
    if (name === 'entry') name = 'arrivals';
    if (name === current) return;
    current = name;
    clearInterval(rotateTimer);
    const list = ROTATE[name];
    if (list) {
      rotateIdx = 0; show(list[0]);
      if (!reduce) rotateTimer = setInterval(function () { rotateIdx = (rotateIdx + 1) % list.length; show(list[rotateIdx]); }, 9000);
    } else show(name);
  }

  // Preload the rest after the first scene appears
  function preload() {
    Object.keys(SCENES).forEach(function (k) { const im = new Image(); im.src = SCENES[k].img; });
  }

  window.Scene = { set: set };
  window.addEventListener('resize', size);
  set('house');
  size();
  requestAnimationFrame(draw);
  window.addEventListener('load', function () { setTimeout(preload, 500); });
})();
