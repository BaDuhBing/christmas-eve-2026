/**
 * Christmas Eve 2026 invite backend.
 * Bound to the "Christmas Eve 2026 Planning" Sheet (Extensions > Apps Script).
 * Deploy: Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *
 * GET               -> { ok, state }
 * POST (text/plain) -> body is JSON:
 *   {
 *     action: "submit",
 *     submittedBy: "Alex",
 *     newGuests:  [{ name: "Sam", type: "Adult" }],
 *     rsvps:      [{ name: "Alex", rsvp: "Yes", arrival: "3:00 PM" }],
 *     claims:     [{ category: "Desserts", item: "Cheesecake" }],   // full list this person wants
 *     newDishes:  [{ category: "Desserts", item: "Tiramisu" }],     // added and claimed
 *     note:       "We'll be a little late"                           // optional, added to Guest notes
 *   }
 *   -> { ok, conflicts: [{ category, item, claimedBy }], state }
 *
 * Columns are found by header text, so the Sheet owner can reorder or add columns in the Sheet.
 */

const TAB = { guests: 'Guests', menu: 'Menu', event: 'Event', log: 'Submissions' };
const LIMITS = {
  body: 20000,      // characters in the raw POST body
  name: 40,
  dish: 80,
  arrival: 30,
  rsvps: 40,
  claims: 40,
  newDishes: 5,
  newGuests: 10,
  logPayload: 5000,
  note: 500
};

// ---------- Web entry points ----------

function doGet() {
  try {
    return json_({ ok: true, state: getState_() });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'Could not load the invite. Please try again.' });
  }
}

function doPost(e) {
  const raw = (e && e.postData && e.postData.contents) || '';
  if (raw.length > LIMITS.body) return json_({ ok: false, error: 'That request was too large.' });

  let body;
  try {
    body = JSON.parse(raw || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'Bad request.' });
  }
  if (!body || body.action !== 'submit') return json_({ ok: false, error: 'Unknown action.' });

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, error: 'The invite is busy. Please try again in a moment.' });
  }
  try {
    const conflicts = submit_(body, raw);
    SpreadsheetApp.flush();
    return json_({ ok: true, conflicts: conflicts, state: getState_() });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: err.userMessage || 'Something went wrong saving your answers. Please try again.' });
  } finally {
    lock.releaseLock();
  }
}

// ---------- Read ----------

function getState_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const event = {};
  const ev = readTable_(ss.getSheetByName(TAB.event));
  ev.rows.forEach(function (r) {
    const k = String(cell_(r, ev.cols, 'Key')).trim();
    if (k) event[k] = String(cell_(r, ev.cols, 'Value'));
  });

  const g = readTable_(ss.getSheetByName(TAB.guests));
  const guests = g.rows
    .filter(function (r) { return String(cell_(r, g.cols, 'Name')).trim(); })
    .map(function (r) {
      return {
        name: String(cell_(r, g.cols, 'Name')).trim(),
        type: String(cell_(r, g.cols, 'Adult / Kid')),
        rsvp: String(cell_(r, g.cols, 'RSVP 2026')),
        arrival: String(cell_(r, g.cols, 'Arrival time'))
      };
    });

  const m = readTable_(ss.getSheetByName(TAB.menu));
  const menu = m.rows
    .filter(function (r) { return String(cell_(r, m.cols, 'Item')).trim(); })
    .map(function (r) {
      return {
        category: String(cell_(r, m.cols, 'Category')).trim(),
        item: String(cell_(r, m.cols, 'Item')).trim(),
        brought2024: String(cell_(r, m.cols, 'Brought in 2024')),
        brought2025: String(cell_(r, m.cols, 'Brought in 2025')),
        claimedFor: String(cell_(r, m.cols, 'Claimed for 2026')),
        claimedBy: String(cell_(r, m.cols, 'Claimed by guest'))
      };
    });

  return { event: event, guests: guests, menu: menu };
}

// ---------- Write ----------

function submit_(body, raw) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const by = cleanText_(body.submittedBy, LIMITS.name);
  if (!by) throw userError_('Please pick or enter your name.');

  // 1. Guests: add new people, then set RSVPs and arrival times.
  const gSheet = ss.getSheetByName(TAB.guests);
  let g = readTable_(gSheet);
  requireCols_(g.cols, ['Name', 'Adult / Kid', 'RSVP 2026', 'Arrival time'], TAB.guests);

  const known = {};
  g.rows.forEach(function (r) {
    const n = String(cell_(r, g.cols, 'Name')).trim();
    if (n) known[key_(n)] = true;
  });

  const toAdd = [];
  list_(body.newGuests, LIMITS.newGuests).forEach(function (ng) {
    const name = cleanText_(ng && ng.name, LIMITS.name);
    if (name && !known[key_(name)]) {
      known[key_(name)] = true;
      toAdd.push({ name: name, type: ng.type === 'Kid' ? 'Kid' : 'Adult' });
    }
  });
  if (!known[key_(by)]) {
    known[key_(by)] = true;
    toAdd.push({ name: by, type: 'Adult' });
  }
  toAdd.forEach(function (p) {
    const row = blankRow_(g.width);
    row[g.cols['Name'] - 1] = p.name;
    row[g.cols['Adult / Kid'] - 1] = p.type;
    if (g.cols['On 2024 list']) row[g.cols['On 2024 list'] - 1] = 'No';
    if (g.cols['Notes']) row[g.cols['Notes'] - 1] = 'Added from the invite page by ' + by;
    gSheet.appendRow(row);
  });
  if (toAdd.length) g = readTable_(gSheet);

  const rowOf = {};
  g.rows.forEach(function (r, i) {
    const n = String(cell_(r, g.cols, 'Name')).trim();
    if (n && !(key_(n) in rowOf)) rowOf[key_(n)] = i + 2; // sheet row number
  });

  list_(body.rsvps, LIMITS.rsvps).forEach(function (rv) {
    const name = cleanText_(rv && rv.name, LIMITS.name);
    const sheetRow = rowOf[key_(name)];
    if (!sheetRow) return;
    const answer = rv.rsvp === 'Yes' ? 'Yes' : rv.rsvp === 'No' ? 'No' : '';
    if (!answer) return;
    gSheet.getRange(sheetRow, g.cols['RSVP 2026']).setValue(answer);
    const arrival = answer === 'Yes' ? cleanText_(rv.arrival, LIMITS.arrival) : '';
    setText_(gSheet.getRange(sheetRow, g.cols['Arrival time']), arrival);
  });

  // Optional note: added as a new dated line in the sender's "Guest notes" cell (private to the Sheet).
  const note = cleanText_(body.note, LIMITS.note);
  if (note && g.cols['Guest notes'] && rowOf[key_(by)]) {
    const cell = gSheet.getRange(rowOf[key_(by)], g.cols['Guest notes']);
    const prev = String(cell.getDisplayValue() || '').trim();
    const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMM d');
    setText_(cell, (prev ? prev + String.fromCharCode(10) : '') + stamp + ': ' + note);
  }

  // 2. Menu: add new dishes, then claim and release.
  const mSheet = ss.getSheetByName(TAB.menu);
  let m = readTable_(mSheet);
  requireCols_(m.cols, ['Category', 'Item', 'Claimed for 2026', 'Claimed by guest', 'Claimed at'], TAB.menu);

  const categories = {};
  const dishes = {};
  m.rows.forEach(function (r) {
    const c = String(cell_(r, m.cols, 'Category')).trim();
    const it = String(cell_(r, m.cols, 'Item')).trim();
    if (c) categories[key_(c)] = c;
    if (it) dishes[dishKey_(c, it)] = true;
  });

  const wanted = {};
  list_(body.claims, LIMITS.claims).forEach(function (d) {
    if (d) wanted[dishKey_(cleanText_(d.category, LIMITS.dish), cleanText_(d.item, LIMITS.dish))] = true;
  });

  let added = 0;
  list_(body.newDishes, LIMITS.newDishes).forEach(function (d) {
    const item = cleanText_(d && d.item, LIMITS.dish);
    if (!item) return;
    const cat = categories[key_(cleanText_(d.category, LIMITS.dish))] || 'Other';
    const k = dishKey_(cat, item);
    wanted[k] = true;
    if (dishes[k]) return; // already on the menu: treat as a claim
    dishes[k] = true;
    const row = blankRow_(m.width);
    row[m.cols['Category'] - 1] = cat;
    row[m.cols['Item'] - 1] = item;
    if (m.cols['Notes']) row[m.cols['Notes'] - 1] = 'Added from the invite page by ' + by;
    mSheet.appendRow(row);
    added++;
  });
  if (added) m = readTable_(mSheet);

  const conflicts = [];
  const now = new Date();
  const me = key_(by);
  m.rows.forEach(function (r, i) {
    const cat = String(cell_(r, m.cols, 'Category')).trim();
    const item = String(cell_(r, m.cols, 'Item')).trim();
    if (!item) return;
    const sheetRow = i + 2;
    const claimedFor = String(cell_(r, m.cols, 'Claimed for 2026')).trim();
    const claimedBy = String(cell_(r, m.cols, 'Claimed by guest')).trim();
    const owner = claimedBy || claimedFor;
    const mine = (claimedBy && key_(claimedBy) === me) || (!claimedBy && claimedFor && key_(claimedFor) === me);

    if (wanted[dishKey_(cat, item)]) {
      if (!owner) {
        setText_(mSheet.getRange(sheetRow, m.cols['Claimed for 2026']), by);
        setText_(mSheet.getRange(sheetRow, m.cols['Claimed by guest']), by);
        mSheet.getRange(sheetRow, m.cols['Claimed at']).setValue(now);
      } else if (mine && !claimedBy) {
        setText_(mSheet.getRange(sheetRow, m.cols['Claimed by guest']), by);
      } else if (!mine) {
        conflicts.push({ category: cat, item: item, claimedBy: claimedFor || claimedBy });
      }
    } else if (mine) {
      if (key_(claimedFor) === me) setText_(mSheet.getRange(sheetRow, m.cols['Claimed for 2026']), '');
      setText_(mSheet.getRange(sheetRow, m.cols['Claimed by guest']), '');
      mSheet.getRange(sheetRow, m.cols['Claimed at']).setValue('');
    }
  });

  // 3. Log the raw request.
  const log = ss.getSheetByName(TAB.log);
  if (log) log.appendRow([now, by, "'" + raw.slice(0, LIMITS.logPayload)]);

  return conflicts;
}

// ---------- Helpers ----------

function readTable_(sheet) {
  if (!sheet) throw new Error('Missing tab');
  const values = sheet.getDataRange().getDisplayValues();
  const header = values[0] || [];
  const cols = {};
  header.forEach(function (h, i) {
    const t = String(h).trim();
    if (t && !cols[t]) cols[t] = i + 1;
  });
  return { cols: cols, rows: values.slice(1), width: header.length };
}

function cell_(row, cols, name) {
  return cols[name] ? row[cols[name] - 1] : '';
}

function requireCols_(cols, names, tab) {
  names.forEach(function (n) {
    if (!cols[n]) throw new Error('Column "' + n + '" is missing on the ' + tab + ' tab');
  });
}

function blankRow_(width) {
  const row = [];
  for (let i = 0; i < width; i++) row.push('');
  return row;
}

// Store as plain text so Sheets doesn't turn "3:30 PM" into a time or "=..." into a formula.
function setText_(range, value) {
  range.setNumberFormat('@').setValue(value);
}

// Trim, collapse whitespace, drop control characters and leading formula characters, cap length.
function cleanText_(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[=+\-@]+/, '')
    .trim()
    .slice(0, max);
}

function key_(s) {
  return String(s == null ? '' : s).trim().toLowerCase();
}

function dishKey_(category, item) {
  return key_(category) + '|' + key_(item);
}

function list_(value, max) {
  return Array.isArray(value) ? value.slice(0, max) : [];
}

function userError_(message) {
  const err = new Error(message);
  err.userMessage = message;
  return err;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
