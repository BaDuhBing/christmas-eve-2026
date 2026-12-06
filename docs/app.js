/* Christmas Eve 2026 invite. All data comes from the Apps Script backend at runtime.
   Sheet data is untrusted: text is always set with textContent, never innerHTML. */
(function () {
  'use strict';

  const API = window.INVITE_CONFIG.apiUrl;
  const ME_KEY = 'xmas2026.me';
  const ARRIVAL_CHOICES = ['3:00 PM', '4:00 PM'];
  const DEFAULT_ARRIVAL = '3:00 PM';
  const MAX_NEW_DISHES = 5;
  // What to call one item in each menu section, for "+ Add a ..."
  const SINGULAR = { beverages: 'beverage', appetizers: 'appetizer', 'main course': 'main dish', desserts: 'dessert', sides: 'side' };

  const app = document.getElementById('app');

  const S = {
    data: null,         // { event, guests, menu } from the server
    me: '',             // the person filling this out
    answers: {},        // name -> 'Yes' | 'No'
    touched: {},        // names whose answer was set on this visit
    companions: [],     // names already on the list that this person is answering for
    newGuests: [],      // [{ name, type }] not on the list yet
    arrival: '',
    claims: {},         // dishKey -> { category, item }
    newDishes: [],      // [{ category, item }]
    note: '',           // optional note from the review page
    notice: ''          // message shown on the food screen (conflicts)
  };

  // ---------- Small helpers ----------

  function el(tag, props, kids) {
    const n = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        const v = props[k];
        if (v == null || v === false) return;
        if (k === 'text') n.textContent = v;
        else if (k === 'class') n.className = v;
        else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? '' : v);
      });
    }
    (kids || []).forEach(function (c) {
      if (c == null || c === false) return;
      n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return n;
  }

  function key(s) { return String(s || '').trim().toLowerCase(); }
  function dishKey(category, item) { return key(category) + '|' + key(item); }
  function clean(s, max) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max); }
  function lowerFirst(s) { s = String(s || ''); return s.charAt(0).toLowerCase() + s.slice(1); }
  function ev(name) { return (S.data && S.data.event && S.data.event[name]) || ''; }
  function singular(cat) { return SINGULAR[key(cat)] || 'dish'; }
  function article(word) { return /^[aeiou]/i.test(word) ? 'an ' + word : 'a ' + word; }

  function render(nodes, scene) {
    app.replaceChildren.apply(app, nodes.filter(Boolean));
    if (scene) window.Scene.set(scene);
    window.scrollTo(0, 0);
  }

  function startMusic() { if (window.Music) window.Music.start(); }

  function findGuest(name) {
    const k = key(name);
    return S.data.guests.find(function (g) { return key(g.name) === k; }) || null;
  }

  function ownerOf(d) { return d.claimedFor || d.claimedBy; }
  function isMineFor(name, d) {
    const me = key(name);
    return (d.claimedBy && key(d.claimedBy) === me) || (!d.claimedBy && d.claimedFor && key(d.claimedFor) === me);
  }
  function isMine(d) { return isMineFor(S.me, d); }

  function categories() {
    const cats = [];
    S.data.menu.forEach(function (d) { if (cats.indexOf(d.category) === -1) cats.push(d.category); });
    return cats;
  }

  // "15:30" -> "3:30 PM", and back
  function to12h(hhmm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
    if (!m) return '';
    let h = Number(m[1]); const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + m[2] + ' ' + ap;
  }
  function to24h(label) {
    const m = /(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(label || '');
    if (!m) return '';
    let h = Number(m[1]) % 12; if (/pm/i.test(m[3])) h += 12;
    return (h < 10 ? '0' : '') + h + ':' + m[2];
  }

  // Load this person's saved answers from the server state.
  function loadMyAnswers() {
    S.answers = {}; S.touched = {}; S.companions = []; S.newGuests = []; S.claims = {}; S.newDishes = [];
    S.data.guests.forEach(function (g) { if (g.rsvp === 'Yes' || g.rsvp === 'No') S.answers[g.name] = g.rsvp; });
    const mine = findGuest(S.me);
    S.arrival = (mine && mine.arrival) || '';
    S.data.menu.forEach(function (d) { if (isMine(d)) S.claims[dishKey(d.category, d.item)] = { category: d.category, item: d.item }; });
    if (S.answers[S.me]) S.touched[S.me] = true;
  }

  function anyoneYes() {
    return Object.keys(S.touched).some(function (n) { return S.answers[n] === 'Yes'; });
  }

  // ---------- Networking ----------

  function fetchState() {
    return fetch(API, { method: 'GET' })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r.ok) throw new Error(r.error || 'Could not load.'); S.data = r.state; });
  }

  function submit() {
    const body = {
      action: 'submit',
      submittedBy: S.me,
      newGuests: S.newGuests,
      rsvps: Object.keys(S.touched).map(function (n) {
        return { name: n, rsvp: S.answers[n], arrival: S.answers[n] === 'Yes' ? S.arrival : '' };
      }),
      claims: Object.keys(S.claims).map(function (k) { return S.claims[k]; }),
      newDishes: S.newDishes,
      note: clean(S.note, 500)
    };
    // text/plain keeps this a "simple" request, so the browser skips the CORS preflight.
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }

  // ---------- Screens ----------

  function fallbackLine() {
    return el('p', { class: 'muted small', text: ev('fallback_contact') || "Can't use this page? Reply to the invite email." });
  }

  function showLoading(msg) {
    render([el('p', { class: 'loading', text: msg || 'Loading...' })]);
  }

  function showLoadError() {
    render([
      el('div', { class: 'card' }, [
        el('h2', { text: 'Hmm, that did not load' }),
        el('p', { text: 'Please check your connection and try again.' }),
        el('button', { class: 'btn-primary', text: 'Try again', onclick: start }),
        el('p', { class: 'muted small', text: "Can't get it working? Reply to the invite email." })
      ])
    ], 'house');
  }

  function welcome() {
    const address = ev('address');
    const map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address);
    const saved = localStorage.getItem(ME_KEY);
    const savedGuest = saved ? findGuest(saved) : null;

    let back = null;
    if (savedGuest) {
      const mineDishes = S.data.menu.filter(function (d) { return isMineFor(savedGuest.name, d); }).map(function (d) { return d.item; });
      const status = savedGuest.rsvp === 'Yes' ? "You said you're coming" + (savedGuest.arrival ? ', around ' + savedGuest.arrival : '') + '.'
        : savedGuest.rsvp === 'No' ? "You said you can't make it." : "You haven't answered yet.";
      back = el('div', { class: 'card welcome-back' }, [
        el('h2', { text: 'Welcome back, ' + savedGuest.name + '!' }),
        el('p', { text: status }),
        savedGuest.rsvp === 'Yes' ? el('p', null, [el('strong', { text: "You're bringing: " }), mineDishes.length ? mineDishes.join(', ') : 'nothing picked yet']) : null,
        el('button', { class: 'btn-primary', text: 'Change or add to my answers', onclick: function () { startMusic(); pick(savedGuest.name); } }),
        el('button', { class: 'btn-link', text: 'Not ' + savedGuest.name + '?', onclick: function () { localStorage.removeItem(ME_KEY); S.me = ''; welcome(); } })
      ]);
    }

    render([
      el('h1', { text: ev('hosts') ? 'Christmas Eve at ' + ev('hosts') + "'s" : 'Christmas Eve' }),
      back,
      el('div', { class: 'card' }, [
        el('ul', { class: 'details' }, [
          el('li', null, [el('strong', { text: 'When' }), ev('date')]),
          el('li', null, [el('strong', { text: 'Arrive' }), ev('arrival_time')]),
          el('li', null, [el('strong', { text: 'Dinner' }), ev('dinner_time')]),
          el('li', null, [el('strong', { text: 'Where' }), el('a', { href: map, target: '_blank', rel: 'noopener', text: address })])
        ]),
        savedGuest ? null : el('p', { class: 'muted', text: "Let us know who's coming and what you'd like to bring. It takes about two minutes." })
      ]),
      savedGuest ? null : el('button', { class: 'btn-primary', text: 'Tap to start', onclick: function () { startMusic(); who(); } }),
      el('button', { class: 'btn-secondary wide', text: "See what everyone's bringing", onclick: function () { startMusic(); menuView(welcome); } }),
      el('div', { class: 'center', style: 'margin-top:12px' }, [fallbackLine()])
    ], 'house');
  }

  // Everyone's food, read only
  function menuView(backTo) {
    const cats = categories();
    const coming = S.data.guests.filter(function (g) { return g.rsvp === 'Yes'; }).length;
    const card = el('div', { class: 'card' }, [
      el('h2', { text: "What everyone's bringing" }),
      el('p', { class: 'muted small', text: coming + (coming === 1 ? ' person has' : ' people have') + ' said yes so far.' })
    ]);
    cats.forEach(function (c) {
      const dishes = S.data.menu.filter(function (d) { return d.category === c; });
      card.appendChild(el('h3', { class: 'cat-title', text: c }));
      card.appendChild(el('ul', { class: 'menu-list' }, dishes.map(function (d) {
        const who = ownerOf(d);
        return el('li', { class: who ? '' : 'open' }, [
          el('span', { text: d.item }),
          el('span', { class: 'who-brings', text: who || 'Still needed' })
        ]);
      })));
    });
    render([
      card,
      el('div', { class: 'nav' }, [
        el('button', { class: 'btn-link', text: 'Back', onclick: function () { (backTo || welcome)(); } }),
        el('button', { class: 'btn-primary', text: 'Pick something to bring', onclick: function () { if (S.me) { food(); } else who(); } })
      ])
    ], 'kitchen');
  }

  // Step 1a: pick your name
  function who() {
    const saved = localStorage.getItem(ME_KEY);
    if (S.me) return rsvp();
    const search = el('input', { type: 'text', placeholder: 'Type to find your name', autocomplete: 'off', 'aria-label': 'Find your name' });
    const grid = el('div', { class: 'names' });
    const names = S.data.guests.map(function (g) { return g.name; }).sort(function (a, b) { return a.localeCompare(b); });

    function fill() {
      const q = key(search.value);
      grid.replaceChildren.apply(grid, names
        .filter(function (n) { return !q || key(n).indexOf(q) !== -1; })
        .map(function (n) { return el('button', { class: 'name-btn', text: n, onclick: function () { pick(n); } }); }));
    }
    search.addEventListener('input', fill);
    fill();

    const newName = el('input', { type: 'text', placeholder: 'Your name', maxlength: '40', autocomplete: 'name' });
    const addSelf = el('details', { class: 'more' }, [
      el('summary', { text: "I'm not on the list" }),
      el('div', { class: 'row', style: 'margin-top:6px' }, [
        newName,
        el('button', { class: 'btn-secondary shrink', text: "That's me", onclick: function () {
          const n = clean(newName.value, 40);
          if (n) pick(n);
        } })
      ])
    ]);

    const nodes = [el('p', { class: 'step', text: 'STEP 1 OF 3' })];
    if (saved && findGuest(saved)) {
      nodes.push(el('div', { class: 'card' }, [
        el('p', { text: 'Welcome back!' }),
        el('button', { class: 'btn-primary', text: "I'm " + saved, onclick: function () { pick(saved); } })
      ]));
    }
    nodes.push(el('div', { class: 'card' }, [el('h2', { text: 'Who are you?' }), search, grid, addSelf]));
    render(nodes, 'entry');
  }

  function pick(name) {
    const g = findGuest(name);
    S.me = g ? g.name : name;
    localStorage.setItem(ME_KEY, S.me);
    loadMyAnswers();
    if (!g) S.newGuests = [{ name: S.me, type: 'Adult' }];
    // Default to "Yes, coming" unless this person already answered.
    if (S.answers[S.me] !== 'Yes' && S.answers[S.me] !== 'No') S.answers[S.me] = 'Yes';
    S.touched[S.me] = true;
    rsvp();
  }

  function ynRow(name, type, note, onRemove) {
    const yes = el('button', { text: 'Yes', 'aria-label': name + ' is coming' });
    const no = el('button', { text: 'No', 'aria-label': name + ' is not coming' });
    function paint() {
      yes.className = S.answers[name] === 'Yes' ? 'on-yes' : '';
      no.className = S.answers[name] === 'No' ? 'on-no' : '';
    }
    function set(v) {
      S.answers[name] = v; S.touched[name] = true; paint(); refreshRsvp();
    }
    yes.addEventListener('click', function () { set('Yes'); });
    no.addEventListener('click', function () { set('No'); });
    paint();
    return el('div', { class: 'person' }, [
      el('div', { class: 'who' }, [
        name,
        type === 'Kid' ? el('span', { class: 'tag', text: 'kid' }) : null,
        note ? el('span', { class: 'was', text: note }) : null
      ]),
      el('div', { class: 'yn' }, [yes, no]),
      onRemove ? el('button', { class: 'remove-x', text: '×', 'aria-label': 'Remove ' + name, onclick: onRemove }) : null
    ]);
  }

  let arrivalBox = null;
  let nextBtn = null;
  function refreshRsvp() {
    if (arrivalBox) arrivalBox.style.display = anyoneYes() ? '' : 'none';
    if (nextBtn) nextBtn.disabled = !S.answers[S.me];
  }

  // "I'm bringing someone": type to search the list, or add someone new
  function companionPicker(onChange) {
    const input = el('input', { type: 'text', placeholder: 'Start typing a name', autocomplete: 'off', maxlength: '40', 'aria-label': 'Who are you bringing?', role: 'combobox', 'aria-expanded': 'false' });
    const list = el('div', { class: 'suggest', role: 'listbox' });
    const wrap = el('div', { class: 'combo', style: 'display:none' }, [input, list]);

    function close() { list.replaceChildren(); input.setAttribute('aria-expanded', 'false'); }
    function addExisting(g) {
      if (S.companions.indexOf(g.name) === -1) S.companions.push(g.name);
      S.answers[g.name] = 'Yes'; S.touched[g.name] = true;
      input.value = ''; close(); onChange();
    }
    function addNew(name, type) {
      if (!S.newGuests.some(function (x) { return key(x.name) === key(name); })) S.newGuests.push({ name: name, type: type });
      S.answers[name] = 'Yes'; S.touched[name] = true;
      input.value = ''; close(); onChange();
    }
    function fill() {
      const q = key(input.value);
      const taken = {}; taken[key(S.me)] = true;
      S.companions.forEach(function (n) { taken[key(n)] = true; });
      S.newGuests.forEach(function (n) { taken[key(n.name)] = true; });
      const matches = S.data.guests
        .filter(function (g) { return !taken[key(g.name)] && (!q || key(g.name).indexOf(q) !== -1); })
        .sort(function (a, b) {
          const as = key(a.name).indexOf(q) === 0 ? 0 : 1, bs = key(b.name).indexOf(q) === 0 ? 0 : 1;
          return as - bs || a.name.localeCompare(b.name);
        })
        .slice(0, 6);
      const items = matches.map(function (g) {
        return el('button', { class: 'suggest-item', role: 'option', onclick: function () { addExisting(g); } }, [
          g.name, g.type === 'Kid' ? el('span', { class: 'tag', text: 'kid' }) : null,
          g.rsvp ? el('span', { class: 'was', text: 'Said ' + g.rsvp.toLowerCase() }) : null
        ]);
      });
      const typed = clean(input.value, 40);
      const exact = typed && S.data.guests.some(function (g) { return key(g.name) === key(typed); });
      if (typed && !exact) {
        items.push(el('div', { class: 'suggest-new' }, [
          el('span', { class: 'plus', text: '+' }),
          el('span', { class: 'grow', text: 'Add "' + typed + '" (not on the list)' }),
          el('button', { class: 'btn-secondary mini', text: 'Adult', onclick: function () { addNew(typed, 'Adult'); } }),
          el('button', { class: 'btn-secondary mini', text: 'Kid', onclick: function () { addNew(typed, 'Kid'); } })
        ]));
      } else if (!typed) {
        items.push(el('div', { class: 'suggest-hint', text: '+ Not on the list? Type their name to add them.' }));
      }
      list.replaceChildren.apply(list, items);
      input.setAttribute('aria-expanded', 'true');
    }
    input.addEventListener('input', fill);
    input.addEventListener('focus', fill);
    return { wrap: wrap, open: function () { wrap.style.display = ''; input.focus(); fill(); } };
  }

  // Step 1b: RSVP for yourself and the people you're bringing
  function rsvp() {
    const meGuest = findGuest(S.me);
    if (!S.arrival) S.arrival = DEFAULT_ARRIVAL;

    const plusList = el('div');
    function fillPlus() {
      const rows = S.companions.map(function (n) {
        const g = findGuest(n);
        return ynRow(n, g ? g.type : 'Adult', 'Coming with you', function () {
          S.companions = S.companions.filter(function (x) { return x !== n; });
          delete S.touched[n];
          const orig = findGuest(n); if (orig && orig.rsvp) S.answers[n] = orig.rsvp; else delete S.answers[n];
          fillPlus(); refreshRsvp();
        });
      }).concat(S.newGuests.filter(function (n) { return key(n.name) !== key(S.me); }).map(function (n) {
        return ynRow(n.name, n.type, 'New to the list', function () {
          S.newGuests = S.newGuests.filter(function (x) { return x !== n; });
          delete S.answers[n.name]; delete S.touched[n.name];
          fillPlus(); refreshRsvp();
        });
      }));
      plusList.replaceChildren.apply(plusList, rows);
    }
    fillPlus();

    const picker = companionPicker(function () { fillPlus(); refreshRsvp(); });
    const bringBtn = el('button', { class: 'btn-secondary', style: 'width:100%;margin-top:10px', text: "+ I'm bringing someone", onclick: function () { picker.open(); } });

    // Arrival time: 3:00 PM (default), 4:00 PM, or another time
    const isCustom = ARRIVAL_CHOICES.indexOf(S.arrival) === -1;
    const timeInput = el('input', { type: 'time', class: 'time-input', value: isCustom ? to24h(S.arrival) : '', 'aria-label': 'Another arrival time' });
    const radios = el('div', { class: 'radios', role: 'radiogroup', 'aria-label': 'Arrival time' });
    function radio(value, label) {
      const id = 'arr-' + value.replace(/\W/g, '');
      const r = el('input', { type: 'radio', name: 'arrival', id: id, value: value });
      if ((value === 'other' && isCustom) || value === S.arrival) r.checked = true;
      r.addEventListener('change', function () {
        if (value === 'other') { timeInput.style.display = ''; timeInput.focus(); S.arrival = to12h(timeInput.value) || ''; }
        else { timeInput.style.display = 'none'; S.arrival = value; }
      });
      return el('label', { class: 'radio', for: id }, [r, el('span', { text: label })]);
    }
    ARRIVAL_CHOICES.forEach(function (c) { radios.appendChild(radio(c, c)); });
    radios.appendChild(radio('other', 'Another time'));
    timeInput.style.display = isCustom ? '' : 'none';
    timeInput.addEventListener('input', function () { S.arrival = to12h(timeInput.value); });

    arrivalBox = el('div', { class: 'card' }, [
      el('h3', { text: 'When do you think you will get there?' }),
      el('p', { class: 'muted small', text: 'Dinner is ' + lowerFirst(ev('dinner_time')) + '. Later is fine too.' }),
      radios,
      timeInput
    ]);
    nextBtn = el('button', { class: 'btn-primary', text: 'Next: food', onclick: function () {
      if (anyoneYes() && !S.arrival) { timeInput.focus(); return; }
      if (anyoneYes()) food(); else review();
    } });

    render([
      el('p', { class: 'step', text: 'STEP 1 OF 3' }),
      el('div', { class: 'card' }, [
        el('h2', { text: 'Hi, ' + S.me + '!' }),
        el('p', { text: 'Are you coming?' }),
        ynRow(S.me, meGuest ? meGuest.type : 'Adult', ''),
        plusList,
        bringBtn,
        picker.wrap,
        el('button', { class: 'btn-link', text: 'Not ' + S.me + '? Pick a different name', onclick: function () {
          S.me = ''; localStorage.removeItem(ME_KEY); who();
        } })
      ]),
      arrivalBox,
      el('div', { class: 'nav' }, [nextBtn])
    ], 'entry');
    refreshRsvp();
  }

  // Step 2: food picker, a grid of tiles per section
  function food() {
    const nodes = [el('p', { class: 'step', text: 'STEP 2 OF 3' })];
    if (S.notice) { nodes.push(el('div', { class: 'notice warn', text: S.notice })); S.notice = ''; }

    // "In past years you brought..."
    const first = key(S.me.split(' ')[0]);
    const re = first.length > 1 ? new RegExp('(^|[^a-z])' + first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)', 'i') : null;
    const past = re ? S.data.menu.filter(function (d) { return re.test(d.brought2024) || re.test(d.brought2025); }).map(function (d) { return d.item; }) : [];

    const picked = Object.keys(S.claims).map(function (k) { return S.claims[k].item; }).concat(S.newDishes.map(function (d) { return d.item; }));
    const intro = el('div', { class: 'card' }, [
      el('h2', { text: 'What would you like to bring?' }),
      el('p', { class: 'muted small', text: 'Tap to pick. Green still needs someone. Grey is taken.' }),
      el('div', { class: 'picked' }, [el('strong', { text: "You're bringing: " }), picked.length ? picked.join(', ') : 'nothing yet'])
    ]);
    if (past.length) intro.appendChild(el('div', { class: 'notice', text: 'In past years you brought: ' + past.slice(0, 4).join(', ') + '.' }));
    nodes.push(intro);

    categories().forEach(function (c) {
      const dishes = S.data.menu.filter(function (d) { return d.category === c; });
      const openCount = dishes.filter(function (d) { return !ownerOf(d); }).length;
      const grid = el('div', { class: 'tiles' }, dishes.map(dishTile));
      S.newDishes.forEach(function (d, i) {
        if (d.category !== c) return;
        grid.appendChild(el('div', { class: 'tile mine' }, [
          el('span', { class: 'tile-name', text: d.item }),
          el('span', { class: 'tile-sub', text: 'New, you ✓' }),
          el('button', { class: 'remove-x', text: '×', 'aria-label': 'Remove ' + d.item, onclick: function () { S.newDishes.splice(i, 1); keepScroll(food); } })
        ]));
      });
      nodes.push(el('div', { class: 'card cat-card' }, [
        el('h3', null, [c, openCount ? el('span', { class: 'count', text: openCount + ' open' }) : el('span', { class: 'count done', text: 'all covered' })]),
        grid,
        addInline(c)
      ]));
    });

    nodes.push(el('div', { class: 'nav' }, [
      el('button', { class: 'btn-link', text: 'Back', onclick: rsvp }),
      el('button', { class: 'btn-primary', text: 'Next: review', onclick: review })
    ]));
    render(nodes, 'kitchen');
  }

  function keepScroll(fn) { const y = window.scrollY; fn(); window.scrollTo(0, y); }

  function addInline(cat) {
    const word = singular(cat);
    const input = el('input', { type: 'text', placeholder: 'Name of the ' + word, maxlength: '80', 'aria-label': 'New ' + word });
    const add = function () {
      const v = clean(input.value, 80);
      if (!v) { input.focus(); return; }
      if (S.newDishes.length >= MAX_NEW_DISHES) return;
      S.newDishes.push({ category: cat, item: v });
      keepScroll(food);
    };
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    const form = el('div', { class: 'row', style: 'display:none;margin-top:8px' }, [input, el('button', { class: 'btn-secondary shrink', text: 'Add', onclick: add })]);
    const btn = el('button', { class: 'add-item', text: '+ Add ' + article(word), onclick: function () {
      if (S.newDishes.length >= MAX_NEW_DISHES) { btn.textContent = 'You can add up to ' + MAX_NEW_DISHES + ' new items'; return; }
      btn.style.display = 'none'; form.style.display = ''; input.focus();
    } });
    return el('div', null, [btn, form]);
  }

  function dishTile(d) {
    const k = dishKey(d.category, d.item);
    const owner = ownerOf(d);
    const mine = !!S.claims[k];
    const taken = owner && !isMine(d);
    const cls = 'tile ' + (taken ? 'taken' : mine ? 'mine' : 'open');
    return el('button', {
      class: cls,
      'aria-pressed': mine ? 'true' : 'false',
      disabled: taken ? true : null,
      onclick: function () {
        if (taken) return;
        if (S.claims[k]) delete S.claims[k]; else S.claims[k] = { category: d.category, item: d.item };
        keepScroll(food);
      }
    }, [
      el('span', { class: 'tile-name', text: d.item }),
      el('span', { class: 'tile-sub', text: taken ? owner : mine ? 'You ✓' : 'Still needed' })
    ]);
  }

  // Optional note to the hosts (saved privately in the Sheet)
  function noteBox() {
    const area = el('textarea', { class: 'note', rows: '3', maxlength: '500', placeholder: 'Allergies, running late, a question for us...', 'aria-label': 'Note for the hosts' });
    area.value = S.note;
    const count = el('span', { class: 'muted small', text: '' });
    function upd() { S.note = area.value; count.textContent = area.value.length ? (500 - area.value.length) + ' characters left' : ''; }
    area.addEventListener('input', upd);
    upd();
    return el('div', { class: 'card' }, [
      el('h3', { text: 'Anything we should know? (optional)' }),
      area,
      el('div', { class: 'note-foot' }, [el('span', { class: 'muted small', text: 'Only the hosts see this.' }), count])
    ]);
  }

  // Step 3: review and submit
  function review(errorMsg) {
    const people = Object.keys(S.touched);
    const yes = people.filter(function (n) { return S.answers[n] === 'Yes'; });
    const no = people.filter(function (n) { return S.answers[n] === 'No'; });
    const dishes = Object.keys(S.claims).map(function (k) { return S.claims[k].item; }).concat(S.newDishes.map(function (d) { return d.item + ' (new)'; }));

    const submitBtn = el('button', { class: 'btn-primary', text: 'Send my answers', onclick: function () {
      submitBtn.disabled = true; submitBtn.textContent = 'Sending...';
      submit().then(function (r) {
        if (!r.ok) { review(r.error || 'Something went wrong. Please try again.'); return; }
        S.data = r.state;
        const sentNote = !!clean(S.note, 500);
        S.note = ''; // saved with this submit, so don't send it twice
        if (r.conflicts && r.conflicts.length) {
          S.notice = r.conflicts.map(function (c) { return 'Sorry, ' + c.claimedBy + ' just claimed ' + c.item + '.'; }).join(' ') +
            ' Everything else was saved. Pick something else, or go to review to finish.';
          loadMyAnswers();
          food();
          return;
        }
        loadMyAnswers();
        done(sentNote);
      }).catch(function () {
        review('That did not go through. Check your connection and try again.');
      });
    } });

    render([
      el('p', { class: 'step', text: 'STEP 3 OF 3' }),
      typeof errorMsg === 'string' ? el('div', { class: 'error', text: errorMsg }) : null,
      el('div', { class: 'card' }, [
        el('h2', { text: 'Look good?' }),
        el('ul', { class: 'sum' }, [
          el('li', null, [el('strong', { text: 'Coming: ' }), yes.length ? yes.join(', ') : 'Nobody yet']),
          no.length ? el('li', null, [el('strong', { text: "Can't make it: " }), no.join(', ')]) : null,
          yes.length ? el('li', null, [el('strong', { text: 'Arriving: ' }), S.arrival || 'Not picked']) : null,
          yes.length ? el('li', null, [el('strong', { text: 'Bringing: ' }), dishes.length ? dishes.join(', ') : 'Nothing picked yet']) : null
        ])
      ]),
      noteBox(),
      el('div', { class: 'nav' }, [
        el('button', { class: 'btn-link', text: 'Back', onclick: function () { if (anyoneYes()) food(); else rsvp(); } }),
        submitBtn
      ]),
      el('div', { class: 'center', style: 'margin-top:12px' }, [fallbackLine()])
    ], 'dining');
  }

  // Done
  function done(sentNote) {
    const mineGuest = findGuest(S.me);
    const coming = mineGuest && mineGuest.rsvp === 'Yes';
    const dishes = S.data.menu.filter(isMine).map(function (d) { return d.item; });
    render([
      el('h1', { text: coming ? "You're all set!" : 'Thanks for letting us know' }),
      el('div', { class: 'card' }, [
        el('p', { text: coming ? 'See you on ' + ev('date') + '!' : "We'll miss you. Merry Christmas!" }),
        coming && mineGuest.arrival ? el('p', { text: 'Arriving: ' + mineGuest.arrival }) : null,
        dishes.length ? el('p', { text: 'You are bringing: ' + dishes.join(', ') + '.' }) : null,
        sentNote === true ? el('p', { text: 'Thanks for your note. We got it.' }) : null,
        el('p', { class: 'muted small', text: 'Come back to this page any time to see what you picked, change it, or add more.' }),
        el('button', { class: 'btn-secondary wide', text: "See what everyone's bringing", onclick: function () { menuView(done); } }),
        el('button', { class: 'btn-secondary wide', text: 'Change or add to my answers', onclick: function () { loadMyAnswers(); rsvp(); } })
      ])
    ], 'family');
  }

  // ---------- Start ----------

  function start() {
    showLoading();
    fetchState().then(welcome).catch(showLoadError);
  }

  start();
})();
