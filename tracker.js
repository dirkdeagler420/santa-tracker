// The flight, the clock and the text panel. Santa's place depends only on the time, so everyone sees the same flight.
const HOUR = 3600e3, KM = 6371, GIFTS = 2e9, POLE = {name: 'North Pole', country: '', lat: 90, lon: 0, home: true};
const $ = id => document.getElementById(id);
const rad = d => d * Math.PI / 180;
// Unit vector for a latitude and longitude, matching the globe's texture.
const vec = (lat, lon) => { const a = rad(lat), o = rad(lon); return [Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(a, b))));
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };

function makeFlight(year) {
  const xmas = Date.UTC(year, 11, 25), HOVER = 500; // hover time at a stop is worth 500 km of flying
  const takeoff = xmas - 15 * HOUR, landing = xmas + 12 * HOUR;
  const s = STOPS.map(([name, country, lat, lon, off], i) => ({i, name, country, lat, lon, off, v: vec(lat, lon)}));
  const pole = {...POLE, v: [0, 1, 0]};
  const p = [{...pole, arr: takeoff, dep: takeoff}, ...s, {...pole, arr: landing, dep: landing + 1}];
  for (let i = 1; i < p.length - 1;) {
    let j = i; while (j < p.length - 1 && p[j].off === p[i].off) j++;
    const start = xmas - p[i].off * 60e3, end = j < p.length - 1 ? xmas - p[j].off * 60e3 : landing;
    const w = []; for (let k = i; k < j; k++) w.push(HOVER + KM * angle(p[k].v, p[k + 1].v));
    const per = (end - start) / w.reduce((a, b) => a + b, 0);
    for (let k = i, t = start; k < j; k++) { p[k].arr = t; p[k].dep = t + HOVER * per * .8; t += w[k - i] * per; }
    i = j;
  }
  let km = 0; p.forEach((q, i) => { if (i) km += KM * angle(p[i - 1].v, q.v); q.km = km; });
  return {year, takeoff, landing, p, stops: s, n: s.length, km};
}

// Where Santa is at time t: leg index, progress, position, heading, distance flown.
function at(F, t) {
  const p = F.p; t = Math.min(F.landing, Math.max(F.takeoff, t));
  let lo = 0, hi = p.length - 2;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; p[m].arr <= t ? lo = m : hi = m - 1; }
  const a = p[lo], b = p[lo + 1], x = t <= a.dep ? 0 : Math.min(1, (t - a.dep) / (b.arr - a.dep));
  const f = x - .75 * Math.sin(2 * Math.PI * x) / (2 * Math.PI), w = angle(a.v, b.v), s = Math.sin(w) || 1;
  const A = Math.sin((1 - f) * w) / s, B = Math.sin(f * w) / s;
  const v = unit(a.v.map((c, k) => c * A + b.v[k] * B));
  const aim = f < .5 ? b.v : a.v, d = dot(v, aim), sg = f < .5 ? 1 : -1;
  return {i: lo, a, b, x, f, v, fwd: unit(aim.map((c, k) => sg * (c - v[k] * d))), km: a.km + (b.km - a.km) * f,
    alt: 2.2 + Math.sin(Math.PI * f) * Math.min(7, w * 14), hover: x === 0 && !a.home};
}

const F = makeFlight(new Date().getUTCFullYear());

// Clock: live, playing at some rate, or held at a chosen moment.
const clk = {mode: 'live', t: 0, w: 0, rate: 300};
function now() {
  if (clk.mode === 'live') return Date.now();
  if (clk.mode === 'hold') return clk.t;
  const t = clk.t + (performance.now() - clk.w) * clk.rate;
  if (t >= F.landing) { clk.mode = 'hold'; clk.t = F.landing; return clk.t; }
  return t;
}
const hold = t => { clk.t = Math.min(F.landing, Math.max(F.takeoff, t)); clk.mode = 'hold'; };
const play = t => { clk.t = t >= F.landing ? F.takeoff : Math.max(F.takeoff, t); clk.w = performance.now(); clk.mode = 'play'; };

const store = {get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} }};
const miles = /-(US|GB|LR|MM)\b/i.test(navigator.language || '');
const num = n => Math.round(n).toLocaleString();
const dist = km => miles ? num(km * .621371) + ' mi' : num(km) + ' km';
const speed = k => miles ? num(k * .621371) + ' mph' : num(k) + ' km/h';
const tf = new Intl.DateTimeFormat(undefined, {hour: 'numeric', minute: '2-digit'});
const tfd = new Intl.DateTimeFormat(undefined, {weekday: 'short', hour: 'numeric', minute: '2-digit'});
const tfu = new Intl.DateTimeFormat(undefined, {weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'UTC'});
const on = t => `${tf.format(t)} on ${new Intl.DateTimeFormat(undefined, {weekday: 'long'}).format(t)}`;
const there = s => tfu.format(s.arr + s.off * 60e3); // clock time in the stop's own zone
function span(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`;
}

// Town picker: start from the viewer's time zone.
function guess() {
  const saved = F.stops.findIndex(s => s.name === store.get('santa-home')); if (saved >= 0) return saved;
  let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  const plain = x => x.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase(), city = plain(z.split('/').pop());
  const hit = F.stops.findIndex(s => plain(s.name) === city); if (hit >= 0) return hit;
  const off = -new Date(F.year, 11, 25).getTimezoneOffset(), main = ['New York', 'Chicago', 'Denver', 'Los Angeles', 'Anchorage', 'London', 'Paris', 'Johannesburg', 'Halifax', 'São Paulo', 'Mumbai', 'Singapore', 'Brisbane'];
  const c = F.stops.filter(s => s.off === off);
  return (c.find(s => main.includes(s.name)) || c[0] || F.stops.find(s => s.name === 'London')).i;
}
let home = F.stops[guess()], picked = null;
$('home').append(...[...F.stops].sort((a, b) => a.name.localeCompare(b.name)).map(s => new Option(`${s.name}, ${s.country}`, s.i)));
$('home').value = home.i;
function setHome(i) { home = F.stops[i]; $('home').value = i; store.set('santa-home', home.name); ui(); }
$('home').onchange = e => setHome(+e.target.value);

// Flight plan list
$('list').append(...F.stops.map(s => {
  const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('span'), c = document.createElement('small'), t = document.createElement('time');
  n.textContent = s.name; c.textContent = s.country; n.append(c); t.textContent = tf.format(s.arr);
  b.append(document.createElement('i'), n, t); b.onclick = () => pick(s, true); li.append(b); s.row = b; return li;
}));
let shown = -9;
function markList(i, hover) {
  const key = i * 2 + hover; if (key === shown) return; const first = shown === -9; shown = key;
  F.stops.forEach(s => { const n = s.i + 1; s.row.className = n === (hover ? i : i + 1) ? 'now' : n <= i ? 'done' : ''; });
  const cur = F.stops[Math.min(F.n - 1, Math.max(0, hover ? i - 1 : i))].row, L = $('list');
  if (L.scrollHeight > L.clientHeight + 4) L.scrollTo({top: cur.parentNode.offsetTop - 52, behavior: first ? 'auto' : 'smooth'});
}

// Card for a picked town
function pick(s, turn) { picked = s; $('card').hidden = false; $('c-name').textContent = s.name; $('c-note').textContent = NOTES[s.name] || ''; $('c-note').hidden = !NOTES[s.name]; ui(); if (turn && window.lookAtStop) lookAtStop(s); }
$('shut').onclick = () => { picked = null; $('card').hidden = true; };
$('watch').onclick = () => { hold(picked.arr); play(picked.arr); clk.rate = 60; $('rate').value = 60; $('shut').click(); if (window.setView) setView('follow', true); ui(); };
$('sethome').onclick = () => { setHome(picked.i); $('shut').click(); };

// Time controls
const R = $('scrub'); R.min = F.takeoff; R.max = F.landing;
R.oninput = () => { hold(+R.value); ui(); };
$('play').onclick = () => { if (clk.mode === 'play') hold(now()); else play(clk.mode === 'live' ? F.takeoff : now()); ui(); };
$('rate').onchange = e => { const t = now(); clk.rate = +e.target.value; if (clk.mode === 'play') play(t); };
$('live').onclick = () => { clk.mode = 'live'; if (window.setView) setView(view.mode, true); ui(); };
function ticks() {
  const every = $('ticks').clientWidth < 520 ? 6 : 3, out = [], hf = new Intl.DateTimeFormat(undefined, {hour: 'numeric'});
  const d = new Date(F.takeoff); d.setMinutes(0, 0, 0);
  for (; +d < F.landing; d.setHours(d.getHours() + 1)) { const f = (d - F.takeoff) / (F.landing - F.takeoff); if (d.getHours() % every || f < .03 || f > .97) continue; const e = document.createElement('span'); e.textContent = hf.format(d); e.style.left = `calc(13px + (100% - 26px) * ${f})`; out.push(e); }
  $('ticks').replaceChildren(...out);
}
const tickRO = new ResizeObserver(ticks); tickRO.observe($('ticks'));

const put = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
function ui() {
  const t = now(), s = at(F, t), live = clk.mode === 'live', left = Math.max(0, F.n - s.i);
  $('chip').classList.toggle('off', !live); put('chip', live ? 'Live' : clk.mode === 'play' ? 'Replay' : 'Paused');
  $('live').hidden = live; put('p-text', clk.mode === 'play' ? 'Pause' : live ? 'Replay the trip' : 'Play');
  $('p-icon').setAttribute('d', clk.mode === 'play' ? 'M4 2h4v14H4zM11 2h4v14h-4z' : 'M4 2l12 7-12 7z');
  put('clock', tfd.format(t)); if (document.activeElement !== R || live || clk.mode === 'play') R.value = t;
  R.style.setProperty('--p', 100 * Math.min(1, Math.max(0, (t - F.takeoff) / (F.landing - F.takeoff))) + '%');
  R.setAttribute('aria-valuetext', tfd.format(t));

  let note = '';
  if (t < F.takeoff) { put('head', 'Santa is loading the sleigh'); put('sub', `Takeoff from the North Pole in ${span(F.takeoff - t)}`); }
  else if (t >= F.landing) { put('head', 'Santa is home'); const nx = Date.UTC(F.year + 1, 11, 24, 9); put('sub', live ? `Every present delivered. Next takeoff in ${span(nx - t)}` : 'Every present delivered.'); }
  else if (s.hover) { put('head', `Delivering in ${s.a.name}`); put('sub', `${s.a.country}. Off to ${s.b.name} in ${span(s.a.dep - t)}`); note = NOTES[s.a.name] || ''; }
  else if (s.b.home) { put('head', 'Heading home'); put('sub', `Back at the North Pole in ${span(s.b.arr - t)}`); }
  else { put('head', `Flying to ${s.b.name}`); put('sub', `${s.b.country}, landing in ${span(s.b.arr - t)}`); note = NOTES[s.b.name] || ''; }
  put('note', note);

  put('s-speed', speed((at(F, t + 500).km - at(F, t - 500).km) * 3600)); put('s-dist', dist(s.km));
  put('s-stops', `${Math.min(F.n, s.i)} of ${F.n}`);
  const gifts = num(GIFTS * Math.min(1, Math.max(0, (t - F.p[1].arr) / (F.p[F.n].dep - F.p[1].arr))));
  put('s-gifts', gifts); put('t-gifts', gifts); // panel on wide screens, over the globe on phones

  const h = F.p[home.i + 1], same = tfd.format(h.arr) === there(h);
  if (t < h.arr) { put('eta', `Here in ${span(h.arr - t)}`); put('etasub', `He lands in ${h.name} at ${on(h.arr)}${same ? '' : ` your time, ${there(h)} there`}. Be asleep by then.`); }
  else if (t < h.dep) { put('eta', 'Santa is here now'); put('etasub', 'Eyes shut. No peeking.'); }
  else { put('eta', 'Santa has been'); put('etasub', `He stopped in ${h.name} at ${on(h.arr)}${same ? '' : ` your time, ${there(h)} there`}.`); }
  if (picked) { const q = F.p[picked.i + 1], mine = tfd.format(q.arr), local = there(q);
    put('c-when', `${q.country}. Santa ${t < q.arr ? 'lands' : 'landed'} at ${local}${local === mine ? '' : ` local time, ${mine} yours`}.`); }
  markList(s.i, t >= F.landing ? false : s.hover);
}
ui(); setInterval(ui, 250);
