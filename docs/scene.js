/* Pixel scenes on a 192x108 canvas, scaled up by whole device pixels.
   Characters are drawn from code (no photos, no names), based on visible
   traits from the family photo: hair, glasses, beards, sweaters.

   Scenes: house (welcome), entry (who's coming), kitchen (food),
           dining (review), family (all set). */
(function () {
  'use strict';

  const W = 192, H = 108;
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  let current = 'house';
  let t = 0;

  function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
    const b = Math.min(255, Math.round((n & 255) * f));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  const LIGHTS = ['#ff5a5a', '#5aff8a', '#5ab4ff', '#ffd75a', '#ff8ad8'];
  const GOLD = '#e2c25a';

  // ---------- The family (traits only) ----------

  const SKIN = '#f1c9a5', SKIN2 = '#e6b48e';
  const PEOPLE = {
    blackShirtMan:   { skin: SKIN2, hair: '#3a2a22', style: 'short', beard: 'stubble', top: '#1c1c1f', pants: '#2a2a33' },
    merrySweater:    { skin: SKIN, hair: '#d9b26a', style: 'long', top: '#2f7d34', pattern: 'grinch', cuff: '#c0303a', pants: '#3a4a6b' },
    plaidGrandma:    { skin: SKIN, hair: '#8a7a6a', style: 'curly', top: '#cfcac2', pattern: 'plaid', plaid: '#6a6a70', pants: '#2a2a33' },
    redBlouse:       { skin: SKIN, hair: '#2a1a14', style: 'long', top: '#c22a30', pants: '#1d1d22' },
    flannelBeard:    { skin: SKIN2, hair: '#2a1a14', style: 'short', beard: 'full', top: '#a8262c', pattern: 'plaid', plaid: '#1a1a1a', inner: '#141414', pants: '#2a2a33', tall: true },
    bobBangs:        { skin: SKIN, hair: '#d2a85e', style: 'bob', top: '#151518', pants: '#151518' },
    santaSweater:    { skin: SKIN2, hair: '#2a1a14', style: 'slick', beard: 'goatee', top: '#141418', pattern: 'santa', chain: true, pants: '#c8b48a' },
    plaidShirtWoman: { skin: SKIN, hair: '#2a1a14', style: 'long', top: '#e2d8d4', pattern: 'plaid', plaid: '#b2333a', pants: '#2a2a33' },
    glassesWoman:    { skin: SKIN, hair: '#1f1714', style: 'long', glasses: true, top: '#141418', pants: '#141418' },
    bulbNecklace:    { skin: SKIN, hair: '#3a2a22', style: 'short', top: '#1d2433', lights: true, pants: '#1d1d22' },
    baldPolo:        { skin: SKIN2, hair: '#bdb6ae', style: 'bald', top: '#66665a', pattern: 'polo', pants: '#3a4f78', tall: true },
    darkHairMan:     { skin: SKIN2, hair: '#2a1a14', style: 'short', top: '#2b2b33', pants: '#2a2a33' },
    hoodieBoy:       { kind: 'kid', skin: SKIN, hair: '#5c3a24', style: 'short', top: '#1d2433', zip: true, pants: '#111114' },
    hoodBoy:         { kind: 'kid', skin: SKIN, hair: '#5c3a24', style: 'hood', hood: '#2b2b30', top: '#2b2b30', pants: '#5a4a3a' },
    stripeBoy:       { kind: 'kid', small: true, skin: SKIN, hair: '#d9b26a', style: 'short', top: '#1d2a4a', pattern: 'stripes', vest: '#b08850', pants: '#4a4a4a' },
    redDressGirl:    { kind: 'kid', small: true, skin: SKIN, hair: '#2a1a14', style: 'long', top: '#c0303a', dress: true, pants: '#c0303a' },
    toddler:         { kind: 'toddler', skin: SKIN, hair: '#2a1a14', style: 'short', top: '#1d2433', pants: '#c8c8cc' }
  };

  function dims(p) {
    if (p.kind === 'kid') return { w: 5, torso: 4, legs: p.small ? 2 : 3 };
    if (p.kind === 'toddler') return { w: 5, torso: 3, legs: 2 };
    return { w: 7, torso: 6, legs: p.tall ? 7 : 6 };
  }

  function drawHead(p, hx, y, ph) {
    const hc = p.hair;
    const blink = (t + ph * 53) % 210 < 6;
    if (p.style === 'long') { px(hx - 1, y + 1, 1, 6, hc); px(hx + 5, y + 1, 1, 6, hc); }
    if (p.style === 'bob') { px(hx - 1, y + 1, 1, 3, hc); px(hx + 5, y + 1, 1, 3, hc); }
    if (p.style === 'curly') { px(hx - 1, y, 1, 6, hc); px(hx + 5, y, 1, 6, hc); px(hx - 2, y + 2, 1, 3, hc); px(hx + 6, y + 2, 1, 3, hc); }
    if (p.style === 'hood') { px(hx - 1, y - 1, 7, 2, p.hood); px(hx - 1, y + 1, 1, 4, p.hood); px(hx + 5, y + 1, 1, 4, p.hood); }

    px(hx, y, 5, 5, p.skin);

    switch (p.style) {
      case 'slick': px(hx + 1, y - 1, 3, 1, hc); px(hx, y, 5, 1, hc); px(hx, y + 1, 1, 1, hc); px(hx + 4, y + 1, 1, 1, hc); break;
      case 'bob': px(hx, y, 5, 2, hc); break;
      case 'curly': px(hx, y - 1, 1, 1, hc); px(hx + 2, y - 1, 1, 1, hc); px(hx + 4, y - 1, 1, 1, hc); px(hx, y, 5, 1, hc); px(hx, y + 1, 1, 1, hc); px(hx + 4, y + 1, 1, 1, hc); break;
      case 'bald': px(hx, y + 1, 1, 2, hc); px(hx + 4, y + 1, 1, 2, hc); px(hx + 1, y, 1, 1, '#f8dcc4'); break;
      case 'hood': px(hx, y, 5, 1, hc); break;
      default: px(hx, y, 5, 1, hc); px(hx, y + 1, 1, 1, hc); px(hx + 4, y + 1, 1, 1, hc);
    }

    if (!blink) { px(hx + 1, y + 2, 1, 1, '#2a1a14'); px(hx + 3, y + 2, 1, 1, '#2a1a14'); }
    if (p.glasses) { px(hx, y + 2, 5, 1, '#3a2e2e'); px(hx + 1, y + 2, 1, 1, blink ? '#3a2e2e' : '#a9c4d8'); px(hx + 3, y + 2, 1, 1, blink ? '#3a2e2e' : '#a9c4d8'); }
    px(hx, y + 3, 1, 1, '#eba98f'); px(hx + 4, y + 3, 1, 1, '#eba98f'); // rosy cheeks
    px(hx + 2, y + 4, 1, 1, '#9a4a44'); // smile

    if (p.beard === 'full') { px(hx, y + 3, 1, 2, hc); px(hx + 4, y + 3, 1, 2, hc); px(hx + 1, y + 4, 1, 1, hc); px(hx + 3, y + 4, 1, 1, hc); }
    if (p.beard === 'goatee') { px(hx + 1, y + 3, 3, 1, hc); px(hx + 1, y + 4, 1, 1, hc); px(hx + 3, y + 4, 1, 1, hc); }
    if (p.beard === 'stubble') { px(hx, y + 4, 1, 1, '#b5876a'); px(hx + 4, y + 4, 1, 1, '#b5876a'); px(hx + 1, y + 4, 1, 1, '#c99a7c'); px(hx + 3, y + 4, 1, 1, '#c99a7c'); }
  }

  function drawPattern(p, x, y, w, h) {
    const L = x + 1, R = x + w - 2;
    if (p.inner) px(x + 2, y, w - 4, h, p.inner);
    switch (p.pattern) {
      case 'plaid':
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
          if (p.inner && c >= 2 && c <= w - 3) continue;
          if ((r + c) % 3 === 0) px(x + c, y + r, 1, 1, p.plaid);
        }
        break;
      case 'merry':
        for (let c = L; c <= R; c++) px(c, y + 2, 1, 1, (c - L) % 2 ? '#4c9a4c' : '#f4f4f4');
        px(L + 1, y + 4, 1, 1, '#f2c36b'); px(R - 1, y + 4, 1, 1, '#f2c36b');
        px(x, y + h - 1, 1, 1, p.cuff); px(x + w - 1, y + h - 1, 1, 1, p.cuff);
        break;
      case 'grinch': // green knit with the Grinch in a Santa hat
        for (let c = L; c <= R; c++) px(c, y + h - 2, 1, 1, (c - L) % 2 ? '#c0303a' : '#f4f4f4');
        px(x + 2, y, 3, 1, '#c0303a'); px(x + 4, y, 1, 1, '#f4f4f4');           // hat
        px(x + 2, y + 1, 3, 2, '#9acd4a');                                     // face
        px(x + 2, y + 1, 1, 1, '#ffe14a'); px(x + 4, y + 1, 1, 1, '#ffe14a');  // eyes
        px(x + 3, y + 2, 1, 1, '#3a5a1a');                                     // grin
        px(x, y + h - 1, 1, 1, p.cuff); px(x + w - 1, y + h - 1, 1, 1, p.cuff);
        break;
      case 'santa':
        for (let c = L; c <= R; c += 2) px(c, y, 1, 1, '#d8d8d8');
        px(x + 2, y + 1, 3, 3, '#e8e2d8'); px(x + 2, y + 2, 1, 1, '#3a2a22'); px(x + 4, y + 2, 1, 1, '#3a2a22');
        px(x + 1, y + 4, 1, 1, '#3d8a4a'); px(x + 5, y + 4, 1, 1, '#3d8a4a');
        break;
      case 'stripes':
        for (let r = 1; r < h; r += 2) px(L, y + r, R - L + 1, 1, '#dcdcdc');
        break;
      case 'polo': // textured gray-olive knit with a dark collar
        for (let r = 1; r < h; r++) for (let c = 1; c < w - 1; c++) if ((r * 3 + c) % 4 === 0) px(x + c, y + r, 1, 1, '#76766a');
        px(x + 1, y, 2, 1, '#2a2a2a'); px(x + w - 3, y, 2, 1, '#2a2a2a'); px(x + 3, y + 1, 1, 1, '#2a2a2a');
        break;
    }
    if (p.zip) px(x + Math.floor(w / 2), y, 1, h, '#8a92a0');
    if (p.vest) { px(x + 1, y, 1, h, p.vest); px(x + w - 2, y, 1, h, p.vest); }
    if (p.chain) { px(x + 2, y, 1, 1, GOLD); px(x + 4, y, 1, 1, GOLD); px(x + 3, y + 1, 1, 1, GOLD); }
    if (p.lights) {
      const pts = [[1, 0], [2, 1], [3, 2], [4, 1], [5, 0]];
      pts.forEach(function (q, i) { px(x + q[0], y + q[1], 1, 1, (Math.floor(t / 14) + i) % 4 ? LIGHTS[i] : '#333'); });
    }
  }

  // pose: stand | talk | wave | carry | stir | drink | sit | floor | shoulders
  // base: y of the bottom row (feet; torso bottom for "sit")
  function person(id, x, base, pose, ph, item) {
    const p = PEOPLE[id];
    const d = dims(p);
    ph = ph || 0;
    pose = pose || 'stand';
    const sleeve = shade(p.top, 0.8);
    const talking = (pose === 'sit' || pose === 'talk') && ((t + ph * 37) % 100) < 14;
    const onFloor = pose === 'floor' || pose === 'play';
    const bounce = onFloor && ((t + ph * 29) % 160) < 10 ? 1 : 0;

    let top;
    if (pose === 'sit') top = base - (5 + d.torso) + 1;
    else if (onFloor) top = base - (5 + d.torso + 1) + 1 - bounce;
    else top = base - (5 + d.torso + d.legs + 1) + 1;
    const hx = x + Math.floor((d.w - 5) / 2);
    const ty = top + 5;
    const ly = ty + d.torso;

    // legs
    if (onFloor) {
      px(x - 1, ly, d.w + 2, 1, p.pants);
      px(x - 1, ly, 1, 1, '#2a1e1a'); px(x + d.w, ly, 1, 1, '#2a1e1a');
    } else if (pose === 'shoulders') {
      px(x, ly, 1, 3, p.pants); px(x + d.w - 1, ly, 1, 3, p.pants);
    } else if (pose !== 'sit') {
      let legTop = ly, legH = d.legs;
      if (p.dress) { px(x - (d.w > 5 ? 0 : 0), ly, d.w, 2, p.top); px(x, ly + 1, d.w, 1, shade(p.top, 0.85)); legTop = ly + 2; legH = Math.max(1, d.legs - 2); }
      const legColor = p.dress ? p.skin : p.pants;
      if (d.w === 7) { px(x + 1, legTop, 2, legH, legColor); px(x + 4, legTop, 2, legH, legColor); }
      else { px(x + 1, legTop, 1, legH, legColor); px(x + 3, legTop, 1, legH, legColor); }
      const sy = legTop + legH;
      if (d.w === 7) { px(x + 1, sy, 2, 1, '#2a1e1a'); px(x + 4, sy, 2, 1, '#2a1e1a'); }
      else { px(x + 1, sy, 1, 1, '#2a1e1a'); px(x + 3, sy, 1, 1, '#2a1e1a'); }
    }

    // torso
    px(x, ty, d.w, d.torso, p.top);
    px(x, ty, 1, d.torso, sleeve); px(x + d.w - 1, ty, 1, d.torso, sleeve);
    drawPattern(p, x, ty, d.w, d.torso);

    // hands
    const sk = p.skin;
    const hy = ty + d.torso;
    switch (pose) {
      case 'wave': {
        const up = (Math.floor((t + ph * 11) / 12) % 2);
        px(x - 1, ty - 3, 1, 4, sleeve); px(x - 1 - up, ty - 4, 1, 1, sk);
        px(x + d.w - 1, hy, 1, 1, sk);
        break;
      }
      case 'carry':
        px(x + 1, ty + 3, 1, 1, sk); px(x + d.w - 2, ty + 3, 1, 1, sk);
        px(x - 1, ty + 2, d.w + 2, 1, '#ececec'); px(x, ty + 1, d.w, 1, '#a0522d'); px(x + 2, ty, 3, 1, '#c8743a');
        if ((t + ph * 7) % 40 < 20) px(x + 3, ty - 2 - ((t >> 3) % 2), 1, 1, 'rgba(255,255,255,.6)');
        break;
      case 'stir': {
        const s = (Math.floor((t + ph * 5) / 8) % 2);
        px(x + d.w, ty + 2, 1, 1, sleeve); px(x + d.w + 1, ty + 2 + s, 1, 1, sk);
        px(x + d.w + 1, ty + 3 + s, 1, 2, '#8a6a4a');
        px(x, hy, 1, 1, sk);
        break;
      }
      case 'drink':
        px(x + d.w - 2, ty + 3, 1, 1, sk); px(x + d.w - 2, ty + 1, 1, 2, '#c04a6a'); px(x + d.w - 2, ty + 3, 1, 1, sk);
        px(x, hy, 1, 1, sk);
        break;
      case 'sit':
        px(x + 1, hy - 1, 1, 1, sk); px(x + d.w - 2, hy - 1, 1, 1, sk);
        break;
      case 'floor':
        px(x, hy, 1, 1, sk); px(x + d.w - 1, hy, 1, 1, sk);
        break;
      case 'play': { // peekaboo, then reach out to tickle
        const beat = Math.floor((t + ph * 13) / 30) % 4;
        if (beat === 0 || beat === 2) {
          px(x, ty - 2, 1, 3, sleeve); px(x + d.w - 1, ty - 2, 1, 3, sleeve);
        } else {
          px(x - 1, ty + 2, 1, 1, sleeve); px(x - 2, ty + 2 - (beat === 1 ? 1 : 0), 1, 1, sk);
          px(x + d.w, ty + 2, 1, 1, sleeve); px(x + d.w + 1, ty + 2 - (beat === 3 ? 1 : 0), 1, 1, sk);
        }
        break;
      }
      case 'shoulders':
        break;
      default:
        px(x, hy, 1, 1, sk); px(x + d.w - 1, hy, 1, 1, sk);
    }

    drawHead(p, hx, top - (talking ? 1 : 0), ph);
    if (pose === 'play') { // hands over the face for peekaboo
      const beat = Math.floor((t + ph * 13) / 30) % 4;
      if (beat === 0 || beat === 2) { px(hx, top + 2, 2, 1, sk); px(hx + 3, top + 2, 2, 1, sk); }
    }
    if (item === 'buzzer') { // Taboo buzzer held in both hands, buzzing now and then
      const bx = x + Math.floor(d.w / 2) - 1, by = (pose === 'sit' ? ty : ty + 1);
      px(x + 1, by + 2, 1, 1, sk); px(x + d.w - 2, by + 2, 1, 1, sk);
      px(bx, by, 3, 3, '#6a2f9a'); px(bx, by, 3, 1, '#9a5ad0'); px(bx + 1, by - 1, 1, 1, '#f2c36b');
      if ((t + ph * 17) % 150 < 16) {
        const j = (t >> 1) % 2;
        px(bx - 2, by - 2 - j, 1, 1, '#ffe14a'); px(bx - 3, by - 1 + j, 1, 1, '#ffe14a');
        px(bx + 4, by - 2 + j, 1, 1, '#ffe14a'); px(bx + 5, by - 1 - j, 1, 1, '#ffe14a');
      }
    }
    if (item === 'chihuahua') { // small tan dog held at the chest
      const dx = x, dy = ty + (pose === 'sit' ? -1 : 2);
      const look = Math.floor((t + ph * 19) / 70) % 3 === 1 ? 1 : 0;
      const tan = '#d9a86a', tan2 = '#b9874a';
      px(dx + 1, dy + 2, 5, 2, tan); px(dx + 1, dy + 3, 5, 1, tan2);           // body
      px(dx, dy + 2, 1, 1, p.skin); px(dx + 6, dy + 2, 1, 1, p.skin);         // her hands
      const hx2 = dx + 3 + look;
      px(hx2, dy, 3, 2, tan);                                                  // head
      px(hx2, dy - 1, 1, 1, tan2); px(hx2 + 2, dy - 1, 1, 1, tan2);            // big ears
      px(hx2 + (look ? 2 : 0), dy, 1, 1, '#2a1a14');                           // eye
      px(hx2 + (look ? 2 : 1), dy + 1, 1, 1, '#3a2420');                       // nose
      const wag = (t >> 2) % 2;
      px(dx, dy + 1 + wag, 1, 1, tan2);                                        // tail
    }
    return { top: top, hx: hx };
  }

  // ---------- Shared props ----------

  const snow = [];
  for (let i = 0; i < 90; i++) snow.push({ x: Math.random() * W, y: Math.random() * H, s: 0.15 + Math.random() * 0.35, d: Math.random() * 6.28 });
  function stepSnow() {
    snow.forEach(function (f) {
      f.y += f.s; f.x += Math.sin((t + f.d * 40) / 30) * 0.15;
      if (f.y > H) { f.y = -1; f.x = Math.random() * W; }
      if (f.x < 0) f.x += W; if (f.x > W) f.x -= W;
    });
  }

  function snowWindow(x, y, w, h, seed) {
    px(x - 2, y - 2, w + 4, h + 4, '#3a2a2a');
    px(x, y, w, h, '#1f2747');
    px(x, y + h - 4, w, 4, '#cfd8ea');
    snow.forEach(function (f, i) {
      if (i % 3 !== (seed || 0) % 3) return;
      px(x + (f.x % w), y + (f.y % (h - 2)), 1, 1, '#eef3ff');
    });
    px(x + Math.floor(w / 2) - 1, y, 2, h, '#3a2a2a');
    px(x, y + Math.floor(h / 2) - 1, w, 2, '#3a2a2a');
    px(x - 3, y + h + 2, w + 6, 2, '#4a3530'); // sill
  }

  function garland(y) {
    for (let x = 0; x < W; x++) px(x, y + Math.round(Math.sin(x / 8) * 2 + 2), 1, 2, x % 3 ? '#2a5f45' : '#1f4a36');
    for (let i = 0; i < 24; i++) {
      const x = 4 + i * 8, yy = y + Math.round(Math.sin(x / 8) * 2 + 2) + 2;
      px(x, yy, 1, 1, (Math.floor(t / 12) + i) % 3 ? LIGHTS[i % 5] : '#1f4a36');
    }
  }

  function tree(cx, base, h, seed) {
    for (let k = 0; k < h; k++) px(cx - k / 2.6, base - h + k, 1 + k / 1.3, 1, k % 9 < 1 ? '#1f4a36' : '#2a5f45');
    px(cx - 2, base, 4, 3, '#4a2e1e');
    px(cx - 1, base - h - 3, 3, 3, '#f2c36b'); px(cx, base - h - 4, 1, 1, '#fff2b0');
    const r = rng(seed || 11);
    for (let i = 0; i < Math.floor(h / 2); i++) {
      const k = 4 + r() * (h - 6), x = cx - k / 2.6 + r() * (k / 1.3);
      px(x, base - h + k, 1, 1, (Math.floor(t / 10) + i) % 4 ? LIGHTS[i % 5] : '#1f4a36');
    }
  }

  function fireplace(x, y) { // 36 wide, 32 tall
    px(x, y, 36, 32, '#7b6a62');
    for (let r = y + 3; r < y + 32; r += 4) px(x, r, 36, 1, '#6a5a53');
    px(x - 4, y - 3, 44, 4, '#4a3530');
    px(x + 8, y + 10, 20, 22, '#1d1412');
    for (let i = 0; i < 6; i++) {
      const fh = 5 + Math.abs(Math.sin((t + i * 17) / 6)) * 8;
      px(x + 10 + i * 3, y + 32 - fh, 3, fh, i % 2 ? '#ff9a3c' : '#ffcf5a');
    }
    px(x + 9, y + 29, 18, 3, '#5a3a24');
    [x + 3, x + 16, x + 29].forEach(function (sx, i) {
      const c = i === 1 ? '#2f6b4f' : '#b8323a';
      px(sx, y + 1, 4, 6, c); px(sx, y + 1, 4, 1, '#f4f7fc'); px(sx - 2, y + 5, 4, 3, c);
    });
    px(x + 2, y - 9, 2, 6, '#f4ecc8'); px(x + 32, y - 9, 2, 6, '#f4ecc8');
    if (t % 24 < 20) { px(x + 2, y - 11, 1, 2, '#ffcf5a'); px(x + 33, y - 11, 1, 2, '#ffcf5a'); }
  }

  function floorBoards(y, c1, c2) {
    px(0, y, W, H - y, c1);
    for (let r = y + 3; r < H; r += 5) px(0, r, W, 1, c2);
    px(0, y - 2, W, 2, '#3e2a22');
  }

  function wall(c1, c2, toY) {
    px(0, 0, W, toY, c1);
    for (let x = 0; x < W; x += 12) px(x, 0, 1, toY, c2);
  }

  function counterRun(x, w, topY, floorY) {
    px(x, topY, w, 3, '#d8cfc0'); px(x, topY + 3, w, 1, '#b8ae9e');
    px(x, topY + 4, w, floorY - topY - 4, '#7a4a2e');
    for (let cx = x + 2; cx < x + w - 6; cx += 12) { px(cx, topY + 6, 10, floorY - topY - 8, '#6a3e26'); px(cx + 8, topY + 10, 1, 3, '#d8b878'); }
  }

  function stove(x, topY) { // 24 wide
    px(x, topY - 1, 24, 4, '#2a2a2e');
    px(x + 2, topY + 4, 20, 14, '#3a3a40'); px(x + 5, topY + 7, 14, 7, (t % 30 < 15) ? '#c86a2a' : '#b85e24');
    px(x + 4, topY - 8, 12, 7, '#9aa0aa'); px(x + 3, topY - 8, 14, 1, '#c0c6d0'); px(x + 2, topY - 6, 1, 2, '#9aa0aa'); px(x + 17, topY - 6, 1, 2, '#9aa0aa');
    for (let i = 0; i < 3; i++) {
      const sy = topY - 10 - ((t / 3 + i * 7) % 18);
      px(x + 7 + i * 3 + Math.sin((t + i * 20) / 12) * 1.5, sy, 2, 2, 'rgba(235,235,245,' + (0.45 - i * 0.1) + ')');
    }
  }

  function table(x, y, w) {
    px(x, y, w, 2, '#f2eadb'); px(x, y + 2, w, 8, '#e6dccb');
    px(x + Math.floor(w / 2) - 10, y, 20, 10, '#b8323a');
    for (let c = x; c < x + w; c += 4) px(c, y + 9, 2, 1, '#d4c8b4');
    px(x + 2, y + 10, 2, 8, '#4a2e1e'); px(x + w - 4, y + 10, 2, 8, '#4a2e1e');
  }

  function plates(xs, y) { xs.forEach(function (x) { px(x, y, 5, 1, '#ffffff'); px(x + 1, y - 1, 3, 1, '#d8c8a8'); }); }

  function candles(xs, y) {
    xs.forEach(function (x, i) {
      px(x, y - 5, 1, 5, '#f4ecc8');
      if ((t + i * 9) % 26 < 22) px(x, y - 7, 1, 2, '#ffcf5a');
    });
  }

  function rug(x, y, w, h) { px(x, y, w, h, '#8e2229'); px(x + 2, y + 1, w - 4, h - 2, '#a8323a'); }

  // ---------- Scenes ----------

  function sceneHouse() {
    const sky = ['#1b1b3a', '#262449', '#33305a', '#4a3d6b', '#6b4f7a', '#8a5f7f'];
    for (let i = 0; i < sky.length; i++) px(0, i * 15, W, 15, sky[i]);
    const r = rng(7);
    for (let i = 0; i < 40; i++) {
      const x = r() * W, y = r() * 50;
      if ((Math.floor(t / 20) + i) % 7 !== 0) px(x, y, 1, 1, '#e8e4ff');
    }
    px(160, 10, 8, 8, '#f4ecc8'); px(162, 9, 6, 6, '#2a2850');
    px(0, 66, W, 42, '#2a3550');
    const r2 = rng(3);
    for (let i = 0; i < 18; i++) {
      const x = r2() * W, h = 9 + r2() * 9;
      for (let k = 0; k < h; k++) px(x - k / 3, 66 - h + k, 1 + (2 * k) / 3, 1, '#1d2a3a');
    }
    px(0, 84, W, 24, '#dfe6f2'); px(0, 84, W, 2, '#f4f7fc');

    ctx.save();
    ctx.translate(16, 18);
    px(46, 38, 68, 30, '#7a3b2e');
    for (let y = 40; y < 68; y += 4) px(46, y, 68, 1, '#6a3226');
    for (let i = 0; i < 18; i++) px(42 + i, 38 - i, 76 - i * 2, 1, '#3a2a2a');
    for (let i = 0; i < 18; i++) { px(42 + i, 37 - i, 3, 1, '#f4f7fc'); px(115 - i, 37 - i, 3, 1, '#f4f7fc'); }
    px(98, 18, 7, 12, '#5a2c22'); px(97, 17, 9, 2, '#f4f7fc');
    for (let i = 0; i < 4; i++) {
      const sy = 14 - ((t / 3 + i * 6) % 24);
      px(100 + Math.sin((t + i * 30) / 20) * 2, sy, 3, 2, 'rgba(220,220,235,' + (0.5 - i * 0.1) + ')');
    }
    const glow = 220 + Math.sin(t / 15) * 20;
    const warm = 'rgb(' + Math.round(glow) + ',' + Math.round(glow - 60) + ',90)';
    [[52, 44], [96, 44]].forEach(function (w) {
      px(w[0] - 1, w[1] - 1, 14, 12, '#3a2a2a'); px(w[0], w[1], 12, 10, warm);
      px(w[0] + 5, w[1], 2, 10, '#3a2a2a'); px(w[0], w[1] + 4, 12, 2, '#3a2a2a');
    });
    // tiny tree silhouette in the left window
    for (let k = 0; k < 7; k++) px(57 - k / 2.4, 46 + k, 1 + k / 1.2, 1, '#2a5f45');
    px(74, 48, 12, 20, '#3d2418');
    px(77, 51, 6, 6, '#2f6b4f'); px(79, 53, 2, 2, '#3d2418'); px(79, 56, 2, 1, '#b8323a'); px(84, 58, 1, 1, '#f2c36b');
    px(50, 68, 16, 2, 'rgba(255,200,120,.35)'); px(94, 68, 16, 2, 'rgba(255,200,120,.35)');
    for (let i = 0; i < 12; i++) px(48 + i * 5.5, 38, 2, 2, (Math.floor(t / 12) + i) % 3 ? LIGHTS[i % 4] : '#3a2a2a');
    for (let k = 0; k < 16; k++) px(126 - k / 2.2, 50 + k, 1 + k / 1.1, 1, '#24553f');
    px(125, 66, 3, 3, '#4a2e1e'); px(125, 48, 3, 3, '#f2c36b');
    // path to the door
    px(76, 68, 8, 2, '#c9d2e2'); px(74, 70, 12, 2, '#c9d2e2'); px(72, 72, 16, 2, '#c9d2e2');
    ctx.restore();

    snow.forEach(function (f) { px(f.x, f.y, 1, 1, '#ffffff'); });
  }

  function sceneEntry() {
    wall('#5d3b33', '#55352e', 86);
    px(0, 64, W, 22, '#4a2e28'); px(0, 63, W, 2, '#6a4438');
    floorBoards(86, '#6b4a33', '#5e4029');
    garland(4);

    // open front door with snowy night outside
    px(10, 26, 36, 60, '#2a1a14');
    px(12, 28, 32, 58, '#1e2440');
    snow.forEach(function (f, i) { if (i % 2) px(12 + (f.x % 32), 28 + (f.y % 50), 1, 1, '#eef3ff'); });
    px(12, 76, 32, 10, '#dfe6f2');
    for (let k = 0; k < 14; k++) px(38 - k / 2.4, 62 + k, 1 + k / 1.2, 1, '#1d3a30'); // tree outside
    px(46, 28, 6, 58, '#3d2418'); px(47, 30, 4, 54, '#4a2c1e');
    px(47, 46, 4, 6, '#2f6b4f'); px(48, 48, 2, 2, '#3d2418'); px(48, 51, 2, 1, '#b8323a');
    px(8, 24, 40, 2, '#3a2418');

    // coat rack with coats
    px(166, 36, 2, 50, '#3a2418'); px(162, 84, 10, 2, '#3a2418'); px(162, 38, 10, 1, '#3a2418');
    px(160, 39, 5, 14, '#2f6b4f'); px(169, 39, 5, 16, '#8e2229'); px(164, 40, 4, 11, '#6a6a72');
    px(158, 52, 9, 2, '#e8e2d8'); // scarf

    // side table and lamp
    px(124, 70, 18, 3, '#4a2e1e'); px(126, 73, 2, 13, '#4a2e1e'); px(138, 73, 2, 13, '#4a2e1e');
    px(129, 58, 8, 7, '#f2d29a'); px(132, 65, 2, 5, '#3a2a22');
    px(126, 56, 14, 14, 'rgba(255,220,150,.08)');
    rug(60, 94, 80, 8);

    // arrivals and greeters
    person('merrySweater', 22, 98, 'carry', 1);
    person('baldPolo', 33, 98, 'stand', 2);
    person('hoodieBoy', 56, 99, 'stand', 3);
    person('stripeBoy', 64, 100, ((t >> 4) % 2) ? 'stand' : 'wave', 4);
    person('bobBangs', 96, 99, 'stand', 5, 'chihuahua');
    person('santaSweater', 108, 99, 'drink', 6);
  }

  function sceneKitchen() {
    px(0, 0, W, 88, '#e9dcc4');
    for (let y = 34; y < 66; y += 5) px(0, y, W, 1, '#d9cab0');
    for (let x = 0; x < W; x += 8) px(x, 34, 1, 32, '#d9cab0');
    px(0, 6, W, 26, '#8a5a3a'); px(0, 30, W, 3, '#6a3e26');
    for (let x = 4; x < W; x += 20) { px(x, 9, 16, 19, '#7a4a2e'); px(x + 13, 22, 1, 4, '#d8b878'); }
    garland(0);
    snowWindow(84, 38, 28, 20, 1);
    floorBoards(88, '#cfc4b0', '#bdb29e');
    for (let x = 0; x < W; x += 8) for (let y = 88; y < H; y += 8) if (((x + y) / 8) % 2) px(x, y, 8, 8, '#bfb4a0');

    counterRun(0, W, 66, 88);
    stove(24, 66);
    // fridge
    px(164, 20, 26, 68, '#e6e6ea'); px(164, 46, 26, 1, '#b8b8c0'); px(186, 30, 1, 10, '#9aa0aa'); px(186, 52, 1, 12, '#9aa0aa');
    px(168, 26, 4, 4, '#b8323a'); px(174, 28, 3, 3, '#2f6b4f'); // magnets
    // counter items
    px(120, 64, 16, 2, '#c8a070'); px(123, 62, 3, 2, '#e04040'); px(128, 62, 4, 2, '#5aa04a'); px(133, 63, 2, 1, '#f2e2b0');
    px(144, 60, 5, 6, '#e8e8ec'); px(145, 58, 3, 2, '#c8743a'); // mixing bowl
    px(66, 60, 4, 6, '#6a2a3a'); px(72, 61, 4, 5, '#2f5a3a'); // bottles

    person('plaidGrandma', 62, 102, 'talk', 1);
    person('blackShirtMan', 36, 102, 'stir', 2);
    person('glassesWoman', 92, 102, 'carry', 3);
    person('redBlouse', 118, 102, 'stir', 4);
    person('santaSweater', 146, 102, 'drink', 5);
  }

  function sceneDining() {
    wall('#3e2f45', '#463550', 84);
    for (let y = 6; y < 60; y += 10) for (let x = 6; x < W; x += 12) px(x + ((y / 10) % 2) * 6, y, 1, 1, '#5a4a66');
    px(0, 60, W, 24, '#2e2236'); px(0, 59, W, 2, '#5a4632');
    floorBoards(86, '#5a3a28', '#4e3222');
    garland(0);
    snowWindow(150, 18, 26, 30, 2);
    // painting
    px(18, 16, 30, 20, '#c8a050'); px(20, 18, 26, 16, '#3a5a7a'); px(20, 28, 26, 6, '#e8eef4'); px(30, 22, 6, 6, '#7a3b2e');
    // chandelier
    px(95, 0, 1, 10, '#8a7a50'); px(86, 10, 20, 2, '#b89a50');
    [86, 92, 99, 105].forEach(function (x, i) { px(x, 7, 1, 3, '#f4ecc8'); if ((t + i * 7) % 22 < 19) px(x, 5, 1, 2, '#ffcf5a'); });
    px(80, 0, 32, 20, 'rgba(255,210,140,.05)');

    const seat = [['plaidGrandma', 40], ['flannelBeard', 52], ['plaidShirtWoman', 66], ['darkHairMan', 108], ['bulbNecklace', 122], ['glassesWoman', 136]];
    seat.forEach(function (s, i) { person(s[0], s[1], 77, 'sit', i + 1, s[0] === 'plaidGrandma' ? 'buzzer' : null); });
    table(30, 78, 124);
    plates(seat.map(function (s) { return s[1] + 1; }), 79);
    candles([88, 104], 78);
    px(91, 74, 10, 4, '#a0522d'); px(90, 77, 12, 1, '#ececec'); px(93, 73, 6, 1, '#c8743a'); // the roast
    px(80, 75, 4, 3, '#5aa04a'); px(108, 75, 4, 3, '#f2c36b'); // sides
    px(76, 74, 2, 4, '#c04a6a'); px(114, 74, 2, 4, '#c04a6a'); // wine
    px(46, 78, 4, 2, '#7a3fa0'); px(47, 78, 2, 1, '#f4f4f4'); px(52, 78, 4, 2, '#7a3fa0'); // game cards
  }

  function sceneFamily() {
    wall('#5a3b3b', '#523535', 86);
    floorBoards(86, '#6b4a33', '#5e4029');
    garland(0);

    // kitchen corner (left)
    px(0, 30, 48, 36, '#e9dcc4');
    for (let y = 34; y < 66; y += 5) px(0, y, 48, 1, '#d9cab0');
    px(0, 8, 48, 22, '#8a5a3a'); px(0, 28, 48, 3, '#6a3e26');
    px(3, 11, 18, 14, '#7a4a2e'); px(25, 11, 18, 14, '#7a4a2e');
    counterRun(0, 48, 70, 86);
    stove(12, 70);
    px(48, 8, 2, 78, '#3e2a22');

    // fireplace, kids, tree
    fireplace(72, 54);
    rug(62, 96, 52, 8);
    tree(124, 86, 34, 21);
    px(116, 82, 7, 5, '#b8323a'); px(119, 82, 1, 5, '#f2c36b');
    px(130, 83, 7, 4, '#3a6fb8'); px(133, 83, 1, 4, '#f4f7fc');

    // dining nook (right)
    snowWindow(156, 18, 26, 28, 0);
    px(146, 60, 46, 26, '#4a2e28');

    // people: kitchen
    person('blackShirtMan', 8, 101, 'stir', 1);
    person('redBlouse', 24, 101, 'talk', 2);
    person('glassesWoman', 37, 101, 'carry', 3);
    // people: living room
    person('merrySweater', 54, 101, 'drink', 4);
    const dad = person('bulbNecklace', 108, 102, 'stand', 6);
    person('toddler', dad.hx, dad.top + 2, 'shoulders', 7);
    // the man in the gray polo, on the floor playing with the little kids
    const giggle = Math.floor(t / 30) % 4;
    person('hoodieBoy', 64, 101, 'floor', 8);
    person('hoodBoy', 73, 102, 'floor', 9);
    person('baldPolo', 82, 102, 'play', 0);
    person('stripeBoy', 93, 101 - (giggle === 1 ? 1 : 0), giggle % 2 ? 'floor' : 'wave', 10);
    person('redDressGirl', 101, 102 - (giggle === 3 ? 1 : 0), 'floor', 11);
    // dining table
    const seat = [['plaidGrandma', 140], ['flannelBeard', 148], ['bobBangs', 156], ['santaSweater', 164], ['plaidShirtWoman', 172], ['darkHairMan', 180]];
    seat.forEach(function (s, i) { person(s[0], s[1], 83, 'sit', i + 12, s[0] === 'plaidGrandma' ? 'buzzer' : s[0] === 'bobBangs' ? 'chihuahua' : null); });
    table(138, 84, 52);
    candles([163, 166], 84);
    plates(seat.map(function (s) { return s[1] + 1; }), 85);
  }

  const SCENES = { house: sceneHouse, entry: sceneEntry, kitchen: sceneKitchen, dining: sceneDining, family: sceneFamily };

  // ---------- Loop ----------

  function fit() {
    const dpr = window.devicePixelRatio || 1;
    const box = Math.min(canvas.parentElement.clientWidth || W, 520);
    const s = Math.max(1, Math.floor((box * dpr) / W));
    canvas.style.width = (W * s / dpr) + 'px';
    canvas.style.height = (H * s / dpr) + 'px';
  }

  function frame() {
    t++;
    stepSnow();
    (SCENES[current] || sceneHouse)();
    requestAnimationFrame(frame);
  }

  window.Scene = { set: function (name) { if (SCENES[name]) current = name; } };

  canvas.width = W; canvas.height = H;
  fit();
  window.addEventListener('resize', fit);
  requestAnimationFrame(frame);
})();
