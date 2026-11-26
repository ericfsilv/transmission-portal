/* ═══════════════════════════════════════
   AMAZON LEO — segment feed for Power Automate (RSS, standard connector)
   GET /api/leo/feed?circuit=<id>&token=<feed token>[&at=<ISO time>]
   Returns the Zabbix alarm affecting the circuit at that moment (active, or
   ended in the 2 h before) as RSS items: title = segment codes ("A x B"),
   description = "between City (UF) and City (UF)", category = ongoing |
   resolved | none. No alarm → one item "No events on the route" (category none).
   The customer e-mail text/variations live in the Power Automate flow.
   Token: env FEED_TOKEN or server/data/feed-token.txt.
   ═══════════════════════════════════════ */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');

const CIRCUITS = { RJOOCR964161: 'SLZ501', SPOOCR964174: 'SLZ501', '21-90090-252671': 'CPV501', '21-90090-252668': 'CPV501',
  '21-104836-400826': 'MEA501', '21-104836-400825': 'MEA501' };
const LOOKBACK = 2 * 3600e3;

/* site names come from the DWDM map (assets/js/network-data.js) + a few extras */
const EXTRA = { 'PE-SNH-A01': ['Sanharó', 'PE'], 'PE-BJM-A01': ['Belo Jardim', 'PE'], 'PE-VUS-A01': ['Venturosa', 'PE'] };
let CITY = null;
function cities() {
  if (CITY) return CITY;
  CITY = {};
  try {
    const ctx = {}; vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'network-data.js'), 'utf8'), ctx);
    (ctx.NET_SITES || []).forEach((s) => { CITY[s.id] = [String(s.city).replace(/\s*\(.*\)\s*/, ''), s.uf]; });
  } catch (e) { /* map unavailable — codes are used */ }
  Object.assign(CITY, EXTRA);
  return CITY;
}
function place(code) { const c = cities()[code]; return c ? c[0] + ' (' + c[1] + ')' : code; }

/* "PB-CGE-A01 x SP-SPO-A01 down!" → { codes, text: "between Campina Grande (PB) and São Paulo (SP)" } */
function segment(problem) {
  const m = /([A-Z]{2}-[A-Z]{3,4}-A\d{2})\s*(?:\([^)]*\))?\s*x\s*([A-Z]{2}-[A-Z]{3,4}-A\d{2})/i.exec(problem || '');
  if (!m) return { codes: String(problem || '').replace(/\s*down!?\s*$/i, '').trim(), text: 'on our transport network' };
  return { codes: m[1] + ' x ' + m[2], text: 'between ' + place(m[1]) + ' and ' + place(m[2]) };
}

function x(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function find(store, circuit, atMs) {
  const site = CIRCUITS[circuit];
  return store.read('leoalarms')
    .filter((a) => a.severity >= 2 && (a.circuit === circuit || (!a.circuit && a.site === site)))
    .filter((a) => {
      const s = new Date(a.start).getTime(), e = a.end ? new Date(a.end).getTime() : Infinity;
      return s <= atMs && e >= atMs - LOOKBACK;   /* active at that time, or ended shortly before */
    })
    .sort((a, b) => (a.status === 'problem' ? 0 : 1) - (b.status === 'problem' ? 0 : 1) || b.severity - a.severity || String(b.start).localeCompare(String(a.start)));
}

function feed(q, store) {
  const norm = (v) => String(v || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const circuit = Object.keys(CIRCUITS).find((c) => norm(c) === norm(q.circuit));
  if (!circuit) throw new Error('unknown circuit');
  const at = q.at && !isNaN(Date.parse(q.at)) ? Date.parse(q.at) : Date.now();
  const hits = find(store, circuit, at);
  /* title = segment codes (for the spreadsheet), description = "between City (UF) and City (UF)"
     (for the e-mail text, written in Power Automate), category = ongoing | resolved | none */
  const items = hits.length ? hits.slice(0, 5).map((a) => {
    const sg = segment(a.trigger), on = a.status === 'problem' || !a.end || Date.parse(a.end) > at;
    return { title: sg.codes, desc: sg.text, cat: on ? 'ongoing' : 'resolved', date: a.start, guid: 'leo-' + crypto.createHash('sha1').update(String(a.eventId)).digest('hex').slice(0, 12) };
  }) : [{ title: 'No events on the route', desc: '', cat: 'none', date: new Date(at).toISOString(), guid: 'none-' + circuit + '-' + Math.floor(at / 60000) }];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>'
    + '<title>Amazon Leo ' + x(circuit) + '</title><link>http://transmission-portal/</link><description>Segment in alarm for ' + x(circuit) + '</description>'
    + items.map((i) => '<item><title>' + x(i.title) + '</title><description>' + x(i.desc) + '</description><category>' + i.cat + '</category><pubDate>' + new Date(i.date).toUTCString() + '</pubDate><guid isPermaLink="false">' + i.guid + '</guid></item>').join('')
    + '</channel></rss>\n';
}

function loadFeedToken(dataDir) {
  if (process.env.FEED_TOKEN) return process.env.FEED_TOKEN;
  const f = path.join(dataDir, 'feed-token.txt');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(18).toString('hex') + '\n', { mode: 0o600 });
  return fs.readFileSync(f, 'utf8').trim();
}

/* GET /api/leo/summary — compact state of every Amazon Leo circuit, for the home card:
   per circuit the worst active Zabbix alarm (≥ 4 = down, 2–3 = degraded), the segment it
   names ("PB-CGE x SP-SPO" + cities) and the optical Rx (NMS) */
const POP = { SPOOCR964174: 'SP4', RJOOCR964161: 'RJ2', '21-90090-252671': 'SP4', '21-90090-252668': 'RJ2',
  '21-104836-400826': 'SP4', '21-104836-400825': 'RJ2' };
const PLACE = { SLZ501: 'Ocara-CE', CPV501: 'Sanharó-PE', MEA501: 'Piúma-ES' };
const RX_FRESH = 15 * 60000;
function summary(store) {
  const now = Date.now();
  const active = store.read('leoalarms').filter((a) => a.severity >= 2 && a.status === 'problem');
  const metrics = store.read('leometrics');
  const meta = store.read('leozbxmeta')[0] || null;
  const circuits = Object.keys(CIRCUITS).map((id) => {
    const site = CIRCUITS[id];
    const al = active.filter((a) => a.circuit === id || (!a.circuit && a.site === site))
      .sort((a, b) => b.severity - a.severity || String(a.start).localeCompare(String(b.start)))[0];
    const m = metrics.find((x) => x.circuit === id);
    const fresh = m && m.at && now - Date.parse(m.at) < RX_FRESH;
    const out = { id, site, place: PLACE[site] || '', pop: POP[id] || '', state: 'ok', since: null, segment: null, cities: null, problem: null,
      rx: fresh && !m.loss && m.rx != null ? m.rx : null, rxLoss: !!(fresh && m.loss) };
    if (al) {
      const sg = segment(al.trigger), cm = /^between (.+) and (.+)$/.exec(sg.text);
      Object.assign(out, { state: al.severity >= 4 ? 'down' : 'warn', since: al.start, problem: String(al.trigger || '').slice(0, 160),
        segment: cm ? sg.codes : null, cities: cm ? cm[1] + ' ↔ ' + cm[2] : null });
    } else if (out.rxLoss) out.state = 'warn';
    return out;
  });
  return { generatedAt: new Date(now).toISOString(), monitoring: !!meta, circuits };
}

module.exports = { feed, loadFeedToken, segment, summary };
