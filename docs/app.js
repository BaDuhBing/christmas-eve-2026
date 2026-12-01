/* Christmas Eve 2026 invite. All data comes from the Apps Script backend at runtime.
   Sheet data is untrusted: text is always set with textContent, never innerHTML. */
(function () {
  'use strict';

  const API = window.INVITE_CONFIG.apiUrl;
  const ME_KEY = 'xmas2026.me';
  const ARRIVALS = ['Around 2:00 PM', 'Around 2:30 PM', 'Around 3:00 PM', 'Around 3:30 PM', 'Around 4:00 PM', 'Around 4:30 PM', 'Around 5:00 PM', 'Later in the evening', 'Not sure yet'];
  const MAX_NEW_DISHES = 5;

  const app = document.getElementById('app');

  const S = {
    data: null,         // { event, guests, menu } from the server
    me: '',             // the person filling this out
    answers: {},        // name -> 'Yes' | 'No'
    touched: {},        // names whose answer was set on this visit
    newGuests: [],      // [{ name, type }]
    arrival: '',
    claims: {},         // dishKey -> { category, item }
    newDishes: [],      // [{ category, item }]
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

  function render(nodes, scene) {
    app.replaceChildren.apply(app, nodes.filter(Boolean));
    if (scene) window.Scene.set(scene);
    window.scrollTo(0, 0);
  }

  function findGuest(name) {
    const k = key(name);
    return S.data.guests.find(function (g) { return key(g.name) === k; }) || null;
  }

  function isMine(d) {
    const me = key(S.me);
    return (d.claimedBy && key(d.claimedBy) === me) || (!d.claimedBy && d.claimedFor && key(d.claimedFor) === me);
  }

  // Load this person's saved answers from the server state.
  function loadMyAnswers() {
    S.answers = {}; S.touched = {}; S.newGuests = []; S.claims = {}; S.newDishes = [];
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
      newDishes: S.newDishes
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
    render([
      el('h1', { text: ev('hosts') ? 'Christmas Eve at ' + ev('hosts') + "'s" : 'Christmas Eve' }),
      el('div', { class: 'card' }, [
        el('ul', { class: 'details' }, [
          el('li', null, [el('strong', { text: 'When' }), ev('date')]),
          el('li', null, [el('strong', { text: 'Arrive' }), ev('arrival_time')]),
          el('li', null, [el('strong', { text: 'Dinner' }), ev('dinner_time')]),
          el('li', null, [el('strong', { text: 'Where' }), el('a', { href: map, target: '_blank', rel: 'noopener', text: address })])
        ]),
        el('p', { class: 'muted', text: "Let us know who's coming and what you'd like to bring. It takes about two minutes." })
      ]),
      el('button', { class: 'btn-primary', text: 'Tap to start', onclick: function () { if (window.Music) window.Music.start(); who(); } }),
      el('div', { class: 'center', style: 'margin-top:12px' }, [fallbackLine()])
    ], 'house');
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
    if (!g) {
      S.newGuests = [{ name: S.me, type: 'Adult' }];
      S.answers[S.me] = 'Yes'; S.touched[S.me] = true;
    }
    rsvp();
  }

  function ynRow(name, type, note) {
    const yes = el('button', { text: 'Yes', 'aria-label': name + ' is coming' });
    const no = el('button', { text: 'No', 'aria-label': name + ' is not coming' });
    function paint() {
      yes.className = S.answers[name] === 'Yes' ? 'on-yes' : '';
      no.className = S.answers[name] === 'No' ? 'on-no' : '';
    }
    function set(v) {
      S.answers[name] = v; S.touched[name] = true; paint(); refreshArrival();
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
      el('div', { class: 'yn' }, [yes, no])
    ]);
  }

  let arrivalBox = null;
  let nextBtn = null;
  function refreshArrival() {
    if (arrivalBox) arrivalBox.style.display = anyoneYes() ? '' : 'none';
    if (nextBtn) nextBtn.disabled = !S.answers[S.me];
  }

  // Step 1b: RSVP for yourself and anyone else
  function rsvp() {
    const meGuest = findGuest(S.me);
    const others = S.data.guests.filter(function (g) { return key(g.name) !== key(S.me); });

    const othersList = el('div');
    function fillOthers() {
      const rows = others.map(function (g) {
        const note = !S.touched[g.name] && g.rsvp ? 'Already said ' + g.rsvp.toLowerCase() : '';
        return ynRow(g.name, g.type, note);
      });
      othersList.replaceChildren.apply(othersList, rows);
    }
    fillOthers();

    // "I'm bringing someone": people not on the list yet
    const plusList = el('div');
    function fillPlus() {
      plusList.replaceChildren.apply(plusList, S.newGuests
        .filter(function (n) { return key(n.name) !== key(S.me); })
        .map(function (n) {
          const row = ynRow(n.name, n.type, 'Coming with you');
          row.appendChild(el('button', { class: 'btn-link', text: 'Remove', 'aria-label': 'Remove ' + n.name, onclick: function () {
            S.newGuests = S.newGuests.filter(function (x) { return x !== n; });
            delete S.answers[n.name]; delete S.touched[n.name];
            fillPlus(); refreshArrival();
          } }));
          return row;
        }));
    }
    fillPlus();

    const addName = el('input', { type: 'text', placeholder: 'Their name', maxlength: '40', 'aria-label': 'Name of the person you are bringing' });
    const addType = el('select', { 'aria-label': 'Adult or kid' }, [el('option', { value: 'Adult', text: 'Adult' }), el('option', { value: 'Kid', text: 'Kid' })]);
    const addMsg = el('p', { class: 'muted small' });
    const addForm = el('div', { style: 'display:none;margin-top:8px' }, [
      addName,
      el('div', { class: 'row', style: 'margin-top:8px' }, [addType, el('button', { class: 'btn-secondary shrink', text: 'Add', onclick: function () {
        const n = clean(addName.value, 40);
        addMsg.textContent = '';
        if (!n) return;
        if (findGuest(n)) { addMsg.textContent = n + ' is already on the list. Answer for them under "Answering for anyone else?" below.'; return; }
        if (S.newGuests.some(function (x) { return key(x.name) === key(n); })) { addName.value = ''; return; }
        S.newGuests.push({ name: n, type: addType.value });
        S.answers[n] = 'Yes'; S.touched[n] = true;
        addName.value = ''; addType.value = 'Adult';
        fillPlus(); refreshArrival();
      } })]),
      addMsg
    ]);
    const bringBtn = el('button', { class: 'btn-secondary', style: 'width:100%;margin-top:10px', text: "+ I'm bringing someone", onclick: function () {
      addForm.style.display = ''; addName.focus();
    } });

    const arrival = el('select', { 'aria-label': 'Arrival time' }, [el('option', { value: '', text: 'Pick a time' })].concat(
      ARRIVALS.map(function (a) { return el('option', { value: a, text: a }); })));
    if (S.arrival && ARRIVALS.indexOf(S.arrival) === -1) arrival.appendChild(el('option', { value: S.arrival, text: S.arrival }));
    arrival.value = S.arrival;
    arrival.addEventListener('change', function () { S.arrival = arrival.value; });

    arrivalBox = el('div', { class: 'card' }, [
      el('h3', { text: 'When do you think you will get there?' }),
      el('p', { class: 'muted small', text: 'Plan is to arrive ' + lowerFirst(ev('arrival_time')) + ' and eat ' + lowerFirst(ev('dinner_time')) + '. Later is fine too.' }),
      arrival
    ]);
    nextBtn = el('button', { class: 'btn-primary', text: 'Next: food', onclick: function () {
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
        addForm,
        el('button', { class: 'btn-link', text: 'Not ' + S.me + '? Pick a different name', onclick: function () {
          S.me = ''; localStorage.removeItem(ME_KEY); who();
        } })
      ]),
      el('div', { class: 'card' }, [
        el('h3', { text: 'Answering for anyone else?' }),
        el('p', { class: 'muted small', text: 'Tap Yes or No for anyone in your family. Leave the rest alone.' }),
        el('details', { class: 'more' }, [el('summary', { text: 'Show everyone on the list' }), othersList])
      ]),
      arrivalBox,
      el('div', { class: 'nav' }, [nextBtn])
    ], 'entry');
    refreshArrival();
  }

  // Step 2: food picker
  function food() {
    const nodes = [el('p', { class: 'step', text: 'STEP 2 OF 3' })];
    if (S.notice) { nodes.push(el('div', { class: 'notice warn', text: S.notice })); S.notice = ''; }

    // "Last year you brought..."
    const first = key(S.me.split(' ')[0]);
    const re = first.length > 1 ? new RegExp('(^|[^a-z])' + first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)', 'i') : null;
    const past = re ? S.data.menu.filter(function (d) { return re.test(d.brought2024) || re.test(d.brought2025); }).map(function (d) { return d.item; }) : [];

    const cats = [];
    S.data.menu.forEach(function (d) { if (cats.indexOf(d.category) === -1) cats.push(d.category); });
    const open = S.data.menu.filter(function (d) { return !d.claimedBy && !d.claimedFor; });

    const intro = el('div', { class: 'card' }, [
      el('h2', { text: 'What would you like to bring?' }),
      el('p', { class: 'muted', text: 'Tap a dish to claim it. Green ones still need someone. Grey ones are already taken.' })
    ]);
    if (past.length) intro.appendChild(el('div', { class: 'notice', text: 'In past years you brought: ' + past.slice(0, 4).join(', ') + '.' }));
    if (open.length) {
      const byCat = cats.map(function (c) {
        const n = open.filter(function (d) { return d.category === c; }).length;
        return n ? c + ' (' + n + ')' : null;
      }).filter(Boolean);
      intro.appendChild(el('p', { class: 'small', text: 'Still open: ' + byCat.join(', ') + '.' }));
    }
    nodes.push(intro);

    const list = el('div', { class: 'card' });
    cats.forEach(function (c) {
      const dishes = S.data.menu.filter(function (d) { return d.category === c; });
      const openCount = dishes.filter(function (d) { return !d.claimedBy && !d.claimedFor; }).length;
      list.appendChild(el('div', { class: 'cat' }, [
        el('h3', null, [c, openCount ? el('span', { class: 'count', text: openCount + ' open' }) : null])
      ].concat(dishes.map(dishButton))));
    });
    S.newDishes.forEach(function (d, i) {
      list.appendChild(el('div', { class: 'dish mine' }, [
        el('span', { class: 'box', text: '✓' }),
        el('span', { class: 'txt' }, [d.item, el('span', { class: 'sub', text: 'New dish, ' + d.category })]),
        el('button', { class: 'btn-link', text: 'Remove', onclick: function () { S.newDishes.splice(i, 1); food(); } })
      ]));
    });
    nodes.push(list);

    if (S.newDishes.length < MAX_NEW_DISHES) {
      const item = el('input', { type: 'text', placeholder: 'Dish name', maxlength: '80' });
      const cat = el('select', { 'aria-label': 'Category' }, cats.map(function (c) { return el('option', { value: c, text: c }); }));
      nodes.push(el('div', { class: 'card' }, [
        el('h3', { text: 'Bringing something else?' }),
        item,
        el('div', { class: 'row', style: 'margin-top:8px' }, [cat, el('button', { class: 'btn-secondary shrink', text: 'Add', onclick: function () {
          const v = clean(item.value, 80);
          if (!v) return;
          S.newDishes.push({ category: cat.value, item: v });
          food();
        } })])
      ]));
    }

    nodes.push(el('div', { class: 'nav' }, [
      el('button', { class: 'btn-link', text: 'Back', onclick: rsvp }),
      el('button', { class: 'btn-primary', text: 'Next: review', onclick: review })
    ]));
    render(nodes, 'kitchen');
  }

  function dishButton(d) {
    const k = dishKey(d.category, d.item);
    const owner = d.claimedFor || d.claimedBy;
    const mine = !!S.claims[k];
    const taken = owner && !isMine(d);
    const last = [d.brought2025 && '2025: ' + d.brought2025, d.brought2024 && '2024: ' + d.brought2024].filter(Boolean).join(' · ');
    const sub = taken ? owner + ' is bringing this' : last;
    const cls = 'dish ' + (taken ? 'taken' : mine ? 'mine' : 'open');
    return el('button', {
      class: cls,
      'aria-pressed': mine ? 'true' : 'false',
      disabled: taken ? true : null,
      onclick: function () {
        if (taken) return;
        if (S.claims[k]) delete S.claims[k]; else S.claims[k] = { category: d.category, item: d.item };
        const y = window.scrollY; food(); window.scrollTo(0, y);
      }
    }, [
      el('span', { class: 'box', text: mine ? '✓' : '' }),
      el('span', { class: 'txt' }, [d.item, sub ? el('span', { class: 'sub', text: sub }) : null]),
      !taken && !mine ? el('span', { class: 'badge', text: 'Still needed' }) : null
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
        if (r.conflicts && r.conflicts.length) {
          S.notice = r.conflicts.map(function (c) { return 'Sorry, ' + c.claimedBy + ' just claimed ' + c.item + '.'; }).join(' ') +
            ' Everything else was saved. Pick something else, or go to review to finish.';
          loadMyAnswers();
          food();
          return;
        }
        loadMyAnswers();
        done();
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
      el('div', { class: 'nav' }, [
        el('button', { class: 'btn-link', text: 'Back', onclick: function () { if (anyoneYes()) food(); else rsvp(); } }),
        submitBtn
      ]),
      el('div', { class: 'center', style: 'margin-top:12px' }, [fallbackLine()])
    ], 'dining');
  }

  // Done
  function done() {
    const mineGuest = findGuest(S.me);
    const coming = mineGuest && mineGuest.rsvp === 'Yes';
    const dishes = S.data.menu.filter(isMine).map(function (d) { return d.item; });
    render([
      el('h1', { text: coming ? "You're all set!" : 'Thanks for letting us know' }),
      el('div', { class: 'card' }, [
        el('p', { text: coming ? 'See you on ' + ev('date') + '!' : "We'll miss you. Merry Christmas!" }),
        coming && mineGuest.arrival ? el('p', { text: 'Arriving: ' + mineGuest.arrival }) : null,
        dishes.length ? el('p', { text: 'You are bringing: ' + dishes.join(', ') + '.' }) : null,
        el('p', { class: 'muted small', text: 'You can come back to this page any time to change your answers.' }),
        el('button', { class: 'btn-secondary', text: 'Change my answers', onclick: function () { loadMyAnswers(); rsvp(); } })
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
