// Everything below runs in your browser. Nothing is sent anywhere (and the page's security policy forbids it).
const $ = id => document.getElementById(id);
let parsed = null, rawText = '', stats = null, groupTitle = null, story = null, senderCount = 0;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const hr = h => (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
const sentence = t => { t = String(t); t = t[0].toUpperCase() + t.slice(1); return /[.!?]$/.test(t) ? t : t + '.'; };
const durShort = ms => !isFinite(ms) ? '—' : ms < 60e3 ? '<1 min' : ms < 3600e3 ? Math.round(ms / 60e3) + ' min' : (ms / 3600e3).toFixed(1) + ' h';

// ---------- hand-cut paper shapes (same recipe as the portfolio) ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f2 = n => n.toFixed(2);
function starPath(points = 12, inner = 0.68, seed = 1) {
  const r0 = rng(seed), p = [];
  for (let i = 0; i < points * 2; i++) { const a = Math.PI * i / points - Math.PI / 2, r = (i % 2 ? 46 * inner : 46) + (r0() - .5) * 5; p.push((i ? 'L' : 'M') + f2(50 + r * Math.cos(a)) + ' ' + f2(50 + r * Math.sin(a))); }
  return p.join(' ') + ' Z';
}
function blobPath(seed = 3, n = 7, wob = .22) {
  const r0 = rng(seed);
  const pts = Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n, r = 40 * (1 - wob / 2 + r0() * wob); return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
  let d = `M${f2(pts[0][0])} ${f2(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += ` C${f2(p1[0] + (p2[0] - p0[0]) / 6)} ${f2(p1[1] + (p2[1] - p0[1]) / 6)} ${f2(p2[0] - (p3[0] - p1[0]) / 6)} ${f2(p2[1] - (p3[1] - p1[1]) / 6)} ${f2(p2[0])} ${f2(p2[1])}`;
  }
  return d + ' Z';
}
function shape(kind, fill, css, seed = 1) {
  const st = 'stroke="#1e1b18" stroke-width="3" stroke-linejoin="round"';
  const body = kind === 'star' ? `<path d="${starPath(12, .68, seed)}" fill="${fill}" ${st}/>`
    : kind === 'burst' ? `<path d="${starPath(18, .78, seed)}" fill="${fill}" ${st}/>`
    : kind === 'blob' ? `<path d="${blobPath(seed)}" fill="${fill}" ${st}/>`
    : kind === 'dot' ? `<circle cx="50" cy="50" r="44" fill="${fill}" stroke="#1e1b18" stroke-width="4"/>`
    : kind === 'squig' ? `<path d="M3 50 q8 -16 16 0 t16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke="${fill}" stroke-width="8" stroke-linecap="round"/>`
    : `<path d="M50 88 C20 66 6 48 10 30 C14 14 36 10 50 28 C64 10 86 14 90 30 C94 48 80 66 50 88 Z" fill="${fill}" ${st}/>`; // heart
  return `<svg viewBox="0 0 100 100" aria-hidden="true" class="bob" style="${css}">${body}</svg>`;
}
const C = { sun: '#f6b526', tomato: '#d13a24', cobalt: '#2448d8', leaf: '#17804a', bubble: '#f49ac1', lilac: '#b9a8ee', paper: '#fffcf4' };
$('heroDeco').innerHTML =
  shape('star', C.sun, 'width:120px;right:5%;top:8%;--r:12deg') +
  shape('blob', C.bubble, 'width:90px;right:20%;top:40%;--d:-1.5s;opacity:.95') +
  shape('dot', C.leaf, 'width:44px;right:9%;bottom:16%;--d:-3s') +
  shape('heart', C.tomato, 'width:70px;right:30%;top:6%;--r:-10deg;--d:-2s') +
  shape('squig', C.cobalt, 'width:140px;right:4%;bottom:34%;--d:-.7s');

// ---------- reading the file (all local) ----------
async function readZip(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('that .zip looks damaged.');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  const entries = [];
  for (let i = 0; i < n; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
    const off = v.getUint32(p + 42, true);
    entries.push({ name: new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)), method, size, off });
    p += 46 + nl + xl + cl;
  }
  const txt = entries.filter(x => /\.txt$/i.test(x.name) && !/(^|\/)__MACOSX\//.test(x.name))
    .sort((a, b) => (/_chat\.txt$/i.test(b.name) - /_chat\.txt$/i.test(a.name)) || b.size - a.size)[0];
  if (!txt) throw new Error('there is no chat .txt file inside that .zip.');
  const lo = txt.off, start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
  const data = u8.subarray(start, start + txt.size);
  if (txt.method === 0) return new TextDecoder().decode(data);
  if (txt.method !== 8) throw new Error('unsupported zip compression.');
  const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(ds).text();
}
async function handleFile(f) {
  $('err').textContent = '';
  const fm = f.name.replace(/\.(zip|txt)$/i, '').match(/(?:WhatsApp Chat(?: with| -)?|Chat de WhatsApp con|Chat de WhatsApp -)\s*(.+)$/i);
  try {
    const buf = await f.arrayBuffer();
    const isZip = buf.byteLength > 4 && new Uint8Array(buf, 0, 4).join() === '80,75,3,4';
    start(isZip ? await readZip(buf) : new TextDecoder().decode(buf), fm ? fm[1].trim() : null);
  } catch (e) { $('err').textContent = 'Couldn\'t read that file: ' + e.message; }
}
function start(text, title) {
  rawText = text; groupTitle = title; $('year').innerHTML = ''; $('anon').checked = false;
  if (load()) { $('home').hidden = true; $('results').hidden = false; window.scrollTo(0, 0); }
}
function load(forceOrder) {
  parsed = parseChat(rawText, forceOrder);
  if (!parsed.messages.length) { $('err').textContent = 'No messages found. Make sure it\'s a WhatsApp "Export chat" file.'; return false; }
  senderCount = new Set(parsed.messages.map(m => m.sender)).size;
  const years = [...new Set(parsed.messages.map(m => m.y))].sort((a, b) => b - a);
  const sel = $('year'), keep = sel.value;
  sel.innerHTML = years.map(y => `<option value="${y}">${y}</option>`).join('') + '<option value="all">All time</option>';
  sel.value = years.map(String).includes(keep) || keep === 'all' ? keep : String(years[0]);
  $('order').textContent = parsed.order === 'DMY' ? 'day/month' : parsed.order === 'MDY' ? 'month/day' : 'y-m-d';
  render();
  return true;
}
function goHome() { parsed = null; rawText = ''; stats = null; $('out').innerHTML = ''; $('file').value = ''; $('results').hidden = true; $('home').hidden = false; window.scrollTo(0, 0); }

// ---------- shared rendering helpers ----------
let H = {};
function helpers(yv, anon) {
  const exclude = new Set();
  if (anon) for (const s of new Set(parsed.messages.map(m => m.sender))) for (const part of s.toLowerCase().match(TOKEN) || []) exclude.add(part);
  return { exclude, yv, anon, label: yv === 'all' ? 'all time' : yv, yearTxt: yv === 'all' ? 'all-time' : yv };
}
function finishHelpers(R) {
  const alias = new Map(R.map((p, i) => [p.name, 'Person ' + (i + 1)]));
  H.N = name => esc(H.anon ? (alias.get(name) || 'Someone') : name);
  const nameRe = H.anon && H.exclude.size ? new RegExp('(?<![\\p{L}\\p{N}])(' + [...H.exclude].map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\p{N}])', 'giu') : null;
  H.qText = t => { let s = t.length > 280 ? t.slice(0, 280) + '…' : t; s = esc(s); if (nameRe) s = s.replace(nameRe, '•••'); return s.replace(/\n/g, '<br>'); };
  H.when = m => new Date(m.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: H.yv === 'all' ? 'numeric' : undefined });
  H.list = s => { const a = [...s].map(H.N); return a.length <= 4 ? a.join(', ') : a.slice(0, 4).join(', ') + ` +${a.length - 4}`; };
  H.dayStr = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); };
  // With "Anonymize names" on, the group's own title is hidden too: a title like "Familia López" identifies people.
  H.group = R.length === 2 && (H.anon || !groupTitle) ? R.map(p => H.N(p.name)).join(' & ')
    : H.anon ? 'the group' : esc(groupTitle || parsed.groupName || 'the group');
}
const colChart = (vals, labels, color) => { const mx = Math.max(...vals, 1);
  return `<div class="cols">${vals.map((v, i) => `<div title="${labels[i]}: ${fmt(v)}"><i style="height:${(100 * v / mx).toFixed(1)}%;${color ? '--c:' + color : ''}"></i><span>${labels[i]}</span></div>`).join('')}</div><div class="axis"></div>`; };
function heatmap(cells, color) {
  const mx = Math.max(...cells, 1), order = [1, 2, 3, 4, 5, 6, 0];
  let h = '<div class="heat"><div></div>' + Array.from({ length: 24 }, (_, i) => `<div class="hl">${i % 3 === 0 ? i : ''}</div>`).join('');
  for (const d of order) {
    h += `<div class="lab">${DAYS[d].slice(0, 3)}</div>`;
    for (let i = 0; i < 24; i++) { const v = cells[d * 24 + i], k = v ? 12 + 88 * Math.sqrt(v / mx) : 0;
      h += `<div class="c" title="${DAYS[d]} ${hr(i)}: ${fmt(v)}" style="background:color-mix(in srgb, ${color} ${k.toFixed(0)}%, #fffcf4)"></div>`; }
  }
  return h + '</div>';
}
const sec = (title, hint, body, cls = '') => `<section class="sec ${cls}"><div class="sec-h"><h2>${title}</h2>${hint ? `<span class="hand">${hint}</span>` : ''}</div>${body}</section>`;
const quote = (m, meta, rank, right) => `<div class="quote${right ? ' right' : ''}"><div class="qr">${rank}</div><div><div class="qt${m.media ? ' qmedia' : ''}">${H.qText(m.text)}</div>
  <div class="qm"><b>${H.N(m.sender)}</b> · ${H.when(m)} · ${meta}</div></div></div>`;
function wordsBlock() {
  const maxW = stats.topWords.length ? stats.topWords[0][1] : 1;
  const chips = stats.topWords.map(([w, c]) => `<span class="chip" style="font-size:${(13 + 15 * Math.sqrt(c / maxW)).toFixed(0)}px">${esc(w)}<small>${fmt(c)}</small></span>`).join('');
  const phrases = stats.topPhrases.map(([w, c]) => `<span class="chip">${esc(w)}<small>${fmt(c)}</small></span>`).join('');
  const emojis = stats.topEmoji.map(([e, c]) => `<span class="chip emo">${e}<small>${fmt(c)}</small></span>`).join('');
  return { chips, phrases, emojis };
}
function periodsBlock() {
  return stats.periods.filter(x => x[1]).map(([k, w]) => `<div class="kv"><span>${H.yv === 'all' ? k : MONTHS[k - 1]}</span><b>“${esc(w[0])}”</b><small>${fmt(w[1])}×</small></div>`).join('');
}
const timelineChart = color => H.yv === 'all'
  ? (() => { const ys = [...stats.byYear.keys()].sort(); return colChart(ys.map(y => stats.byYear.get(y)), ys, color); })()
  : colChart(stats.byMonth, MONTHS, color);

function render() {
  const yv = $('year').value;
  const msgs = yv === 'all' ? parsed.messages : parsed.messages.filter(m => String(m.y) === yv);
  H = helpers(yv, $('anon').checked);
  stats = computeStats(msgs, H.exclude, yv === 'all');
  finishHelpers(stats.ranked);
  const duo = senderCount === 2 && stats.ranked.length === 2;
  $('out').className = duo ? 'v-duo' : 'v-group';
  $('out').innerHTML = duo ? renderDuo(msgs) : renderGroup();
  for (const el of document.querySelectorAll('[data-story]')) el.onclick = () => duo ? openDuoStory(msgs) : openStory(el.dataset.story);
}

// ---------- GROUP ----------
function renderGroup() {
  const { N } = H, R = stats.ranked, top = R[0];
  const busiestDay = [...stats.byDay.entries()].sort((a, b) => b[1] - a[1])[0];
  const peakHour = stats.byHour.indexOf(Math.max(...stats.byHour));
  const peakWd = stats.byWd.indexOf(Math.max(...stats.byWd));
  const activeDays = stats.byDay.size;
  const tilt = i => [-.5, .4, -.3, .5, -.4, .3][i % 6];
  const card = (i, fill, k, v, d, tape) => `<div class="stat sticker pinned ${fill}" style="--tilt:${tilt(i)}deg;--delay:${i * 70}ms;--tape:${tape}"><span class="tape"></span><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  let i = 0, cards = card(i++, 'f-cobalt', '👑 Top chatter', N(top.name), `${fmt(top.count)} messages, ${(100 * top.count / stats.total).toFixed(1)}% of everything`, C.sun)
    + card(i++, 'f-paper', '🔥 Busiest day', H.dayStr(busiestDay[0]), `${fmt(busiestDay[1])} messages in one day`, C.bubble)
    + card(i++, 'f-bubble', '⏰ Peak hour', hr(peakHour), `and ${DAYS[peakWd]} is the busiest day of the week`, C.lilac);
  if (stats.topWords.length) cards += card(i++, 'f-lilac', `🗣️ Word of the ${H.yv === 'all' ? 'chat' : 'year'}`, `“${esc(stats.topWords[0][0])}”`, `said ${fmt(stats.topWords[0][1])} times`, C.sun);
  if (stats.duo) cards += card(i++, 'f-tomato', '💞 Best duo', `${N(stats.duo[0])} & ${N(stats.duo[1])}`, `${fmt(stats.duo[2])} quick back-and-forth replies`, C.paper);
  cards += card(i++, 'f-leaf', '😂 Laughs', fmt(stats.totalLaughs), 'jajas, hahas, lols and 😂 in total', C.bubble);

  const fills = [C.sun, C.bubble, C.lilac, '#9fd8b4', '#a9b9ff', '#ffb59e'];
  const board = R.map((p, i) => `<div class="row"><div class="rk">${i + 1}</div><div class="nm" title="${N(p.name)}">${N(p.name)}</div>
      <div><div class="bar" style="width:${(100 * p.count / top.count).toFixed(1)}%;background:${fills[i % fills.length]};animation-delay:${Math.min(i, 12) * 50}ms"></div></div>
      <div class="ct">${fmt(p.count)}<small>${(100 * p.count / stats.total).toFixed(1)}%</small></div></div>`).join('');
  const medals = [['🥈', 1, 120, '#cfd6e0'], ['🥇', 0, 170, C.sun], ['🥉', 2, 90, '#e59a6c']];
  const podium = R.length >= 2 ? `<div class="podium">${medals.filter(m => R[m[1]]).map(([e, i, h, c]) =>
    `<div class="pod"><div class="who">${N(R[i].name)}</div><div class="blk" style="height:${h}px;background:${c};animation-delay:${[200, 0, 400][i]}ms">${e}<small>${fmt(R[i].count)}</small></div></div>`).join('')}</div>` : '';
  const awFill = [C.sun, C.bubble, C.lilac, '#9fd8b4', '#a9b9ff', '#ffb59e'];
  const awards = R.map((p, i) => `<button class="aw sticker" data-story="${i}" style="--tilt:${[-.5, .3, -.2, .5, -.3, .2][i % 6]}deg">
      <div class="badge">${shape('burst', awFill[i % awFill.length], 'animation:none', i + 3)}<span>${p.award.e}</span></div>
      <div class="at">${esc(p.award.t)}</div><div class="an">${N(p.name)}</div><div class="ad">${esc(sentence(p.award.desc))}</div><div class="go">▶ Open ${N(p.name)}'s Wrapped</div></button>`).join('');
  const funnyHtml = stats.funny.map((f, i) => quote(f.m, `😂 made <b>${f.who.size} ${f.who.size === 1 ? 'person' : 'people'}</b> laugh (${H.list(f.who)})`, i + 1)).join('');
  const blewHtml = stats.blew.map((b, i) => quote(b.m, `🔥 woke up the chat: <b>${fmt(b.k)} messages</b> in 30 min from ${b.who.size + 1} people`, i + 1)).join('');
  const sigs = R.filter(p => p.signature).map(p => `<div class="kv"><span>${N(p.name)}</span><b>“${esc(p.signature[0])}”</b><small>${fmt(p.signature[1])}×</small></div>`).join('');
  const per = periodsBlock(), w = wordsBlock();

  return `<div class="page-in">
    <div class="banner sticker">
      <div class="deco">${shape('star', C.tomato, 'width:110px;right:4%;top:10%;--r:10deg', 5)}${shape('blob', C.paper, 'width:80px;right:18%;bottom:10%;--d:-2s', 8)}${shape('dot', C.cobalt, 'width:40px;right:12%;top:58%;--d:-1s')}</div>
      <div class="eyebrow">Group Wrapped · ${esc(H.label)}</div>
      <h1>${H.anon ? 'Your group chat' : H.group}</h1>
      <p class="meta"><b>${fmt(stats.total)} messages</b> from <b>${R.length} people</b> across ${fmt(activeDays)} active days. That's about ${fmt(Math.round(stats.total / Math.max(activeDays, 1)))} a day.</p>
      <div class="cta"><button class="btn btn-paper" data-story="0">▶ Play ${N(top.name)}'s Wrapped</button></div>
    </div>
    <div class="stats">${cards}</div>
    ${sec('🏅 Awards ceremony', 'everyone gets one. tap to open their story', `<div class="awards">${awards}</div>`)}
    ${podium ? sec('🏆 The podium', '', `<div class="sticker panel board">${podium}</div>`) : ''}
    ${funnyHtml ? sec('😂 Funniest messages', 'ranked by how many people laughed right after', `<div class="quotes">${funnyHtml}</div>`) : ''}
    ${blewHtml ? sec('🔥 Messages that blew up the chat', 'after 2+ hours of silence', `<div class="quotes">${blewHtml}</div>`) : ''}
    ${sec('📊 Messages per person', '', `<div class="sticker panel"><div class="rows">${board}</div></div>`)}
    ${w.chips ? sec('🗣️ Most used words', 'filler words skipped', `<div class="sticker panel board"><div class="chips">${w.chips}</div></div>`) : ''}
    <div class="two">
      ${w.phrases ? sec('💬 Repeated phrases', '', `<div class="sticker panel"><div class="chips">${w.phrases}</div></div>`) : ''}
      ${w.emojis ? sec('😀 Top emojis', '', `<div class="sticker panel"><div class="chips">${w.emojis}</div></div>`) : ''}
    </div>
    <div class="two">
      ${sigs ? sec('✍️ Signature words', 'used way more than the rest', `<div class="sticker panel">${sigs}</div>`) : ''}
      ${per ? sec(`📌 What each ${H.yv === 'all' ? 'year' : 'month'} was about`, '', `<div class="sticker panel">${per}</div>`) : ''}
    </div>
    ${sec('🗓️ When the chat is alive', 'darker = busier', `<div class="sticker panel">${heatmap(stats.byWdHour, C.cobalt)}</div>`)}
    ${sec(`📅 ${H.yv === 'all' ? 'Messages per year' : 'Messages per month'}`, '', `<div class="sticker panel">${timelineChart(C.lilac)}</div>`)}
  </div>`;
}

// ---------- DUO (1-on-1) ----------
function renderDuo(msgs) {
  const { N } = H, D = computeDuo(msgs, stats), { A, B } = D;
  const tot = A.count + B.count, sa = A.count / tot;
  const lead = sa >= .5 ? A : B, leadShare = Math.max(sa, 1 - sa);
  const verdict = Math.abs(sa - .5) < .03 ? 'perfectly balanced, as all things should be ⚖️' : `${N(lead.name)} sends ${pct(leadShare)} of the messages`;
  const isLove = D.love[0] + D.love[1] + D.miss[0] + D.miss[1] >= 3 || D.hearts[0] + D.hearts[1] >= 20;
  const days = stats.byDay.size;
  let wins = [0, 0];
  const vsRows = D.rows.map(([e, label, a, b, better, kind]) => {
    const show = v => kind === 'dur' ? durShort(v) : fmt(v);
    const w = a === b ? -1 : (better === 'less' ? (a < b ? 0 : 1) : (a > b ? 0 : 1));
    if (w >= 0) wins[w]++;
    return `<div class="vs-row"><div class="va ${w === 0 ? 'win' : w === 1 ? 'lose' : ''}">${w === 0 ? '👑 ' : ''}${show(a)}</div><div class="cat"><i>${e}</i>${label}</div><div class="vb ${w === 1 ? 'win' : w === 0 ? 'lose' : ''}">${show(b)}${w === 1 ? ' 👑' : ''}</div></div>`;
  }).join('');
  const peak = stats.byHour.indexOf(Math.max(...stats.byHour));
  const startShare = A.starts + B.starts ? A.starts / (A.starts + B.starts) : .5;
  const starter = startShare >= .5 ? A : B;
  const lc = D.longest;
  const loveCard = (e, n, label, a, b) => `<div class="love-card sticker"><div class="e">${e}</div><div class="n">${fmt(n)}</div><div>${label}</div><div class="who2"><span class="pa">${N(A.name)} ${fmt(a)}</span><span class="pb">${N(B.name)} ${fmt(b)}</span></div></div>`;
  const loveCards = [
    D.love[0] + D.love[1] ? loveCard('❤️', D.love[0] + D.love[1], '“I love you”s', ...D.love) : '',
    D.miss[0] + D.miss[1] ? loveCard('🥺', D.miss[0] + D.miss[1], '“I miss you”s', ...D.miss) : '',
    D.hearts[0] + D.hearts[1] ? loveCard('💗', D.hearts[0] + D.hearts[1], 'hearts sent', ...D.hearts) : '',
    D.gnFirst[0] + D.gnFirst[1] ? loveCard('🌙', D.gnFirst[0] + D.gnFirst[1], 'nights someone said good night first', ...D.gnFirst) : '',
    D.gmFirst[0] + D.gmFirst[1] ? loveCard('☀️', D.gmFirst[0] + D.gmFirst[1], 'mornings someone said good morning first', ...D.gmFirst) : '',
    D.sorry[0] + D.sorry[1] ? loveCard('🙏', D.sorry[0] + D.sorry[1], 'apologies', ...D.sorry) : '',
  ].join('');
  const mx = Math.max(...A.hours, ...B.hours, 1);
  const fly = `<div class="fly">${A.hours.map((a, h) => `<div title="${hr(h)}: ${N(A.name)} ${fmt(a)}, ${N(B.name)} ${fmt(B.hours[h])}"><div class="up"><i style="height:${(100 * a / mx).toFixed(1)}%"></i></div><span>${h % 3 === 0 ? h : '&nbsp;'}</span><div class="dn"><i style="height:${(100 * B.hours[h] / mx).toFixed(1)}%"></i></div></div>`).join('')}</div>
    <div class="legend"><span><i style="background:var(--a)"></i>${N(A.name)}</span><span><i style="background:var(--b)"></i>${N(B.name)}</span><span>· ${pct(D.sync)} in sync</span></div>`;
  const side = (p, cls) => { const words = topN(p.wm, 8), emo = topN(p.em, 6);
    return `<div class="side sticker ${cls}"><h3>${N(p.name)}</h3>
      <div class="chips">${words.map(([w, c]) => `<span class="chip">${esc(w)}<small>${fmt(c)}</small></span>`).join('') || '<span class="chip">—</span>'}</div>
      ${emo.length ? `<div class="chips" style="margin-top:10px">${emo.map(([e, c]) => `<span class="chip emo">${e}<small>${fmt(c)}</small></span>`).join('')}</div>` : ''}
      ${p.signature ? `<p class="sig">Signature word: <b>“${esc(p.signature[0])}”</b>, said ${fmt(p.signature[1])} times, way more than ${N(p === A ? B.name : A.name)}.</p>` : ''}
      ${p.persona ? `<p class="sig">Chat personality: <b>${p.persona.name}</b> (${p.persona.code})</p>` : ''}</div>`; };
  const funnyHtml = stats.funny.slice(0, 6).map((f, i) => quote(f.m, `😂 got ${f.n} laugh${f.n === 1 ? '' : 's'}`, i + 1, f.m.sender === B.name)).join('');
  const w = wordsBlock(), per = periodsBlock();
  const card = (i, fill, k, v, d) => `<div class="stat sticker ${fill}" style="--delay:${i * 70}ms"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  const cards = card(0, 'f-sun', '📅 Days you talked', `${fmt(days)} <small style="font-size:.5em">of ${fmt(D.span)}</small>`, `that's ${pct(days / Math.max(D.span, 1))} of days. Longest streak: <b>${fmt(D.streak)} days</b> in a row`)
    + card(1, 'f-lilac', '🧊 Who texts first', N(starter.name), `starts ${pct(Math.max(startShare, 1 - startShare))} of conversations after 4+ quiet hours`)
    + card(2, 'f-paper', '⚡ Reply speed', `${durShort(A.medGap)} · ${durShort(B.medGap)}`, `typical reply time for ${N(A.name)} and ${N(B.name)}`)
    + (lc ? card(3, 'f-cobalt', '🗨️ Longest conversation', `${fmt(lc.n)} messages`, `${new Date(lc.start).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}, ${dur(lc.end - lc.start)} non-stop`) : '')
    + card(4, 'f-tomato', '⏰ Your hour', hr(peak), `the time you two talk the most. Busiest day: ${DAYS[stats.byWd.indexOf(Math.max(...stats.byWd))]}`)
    + (D.silence && D.silence.ms > 864e5 ? card(5, 'f-leaf', '👻 Longest silence', `${fmt(D.silence.ms / 864e5)} days`, `until ${N(D.silence.breaker)} broke it on ${new Date(D.silence.to).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`) : '');

  return `<div class="page-in">
    <div class="banner sticker">
      <div class="deco">${shape('heart', C.tomato, 'width:80px;left:5%;top:12%;--r:-12deg')}${shape('heart', C.paper, 'width:54px;right:7%;top:18%;--r:14deg;--d:-1.5s')}${shape('star', C.sun, 'width:90px;right:4%;bottom:8%;--d:-2.5s', 9)}${shape('dot', C.lilac, 'width:40px;left:10%;bottom:14%;--d:-1s')}</div>
      <div class="eyebrow">${isLove ? 'Couple' : '1-on-1'} Wrapped · ${esc(H.label)}</div>
      <div class="duo-names"><span class="name-tag a">${N(A.name)}</span><span class="duo-heart">${isLove ? '💞' : '🤝'}</span><span class="name-tag b">${N(B.name)}</span></div>
      <p class="meta"><b>${fmt(tot)} messages</b> between the two of you, about <b>${fmt(Math.round(tot / Math.max(days, 1)))} a day</b> when you talk.</p>
      <div class="cta"><button class="btn btn-paper" data-story="duo">▶ Play your Wrapped together</button></div>
    </div>
    ${sec('⚖️ Who carries the chat?', '', `<div class="sticker panel split"><div class="split-bar"><div class="sa" style="flex:${sa} 1 0">${pct(sa)}</div><div class="sb" style="flex:${1 - sa} 1 0">${pct(1 - sa)}</div></div>
      <div class="split-legend"><span>${N(A.name)} · ${fmt(A.count)}</span><span>${fmt(B.count)} · ${N(B.name)}</span></div><p class="verdict">${verdict}</p></div>`)}
    <div class="stats">${cards}</div>
    ${sec('🥊 Head to head', 'who wins each round', `<div class="sticker vs"><div class="vs-head"><span class="ha">${N(A.name)}</span><span></span><span class="hb">${N(B.name)}</span></div>${vsRows}
      <div class="vs-score"><span>Rounds won:</span><span style="color:var(--a)">${N(A.name)} ${wins[0]}</span><span>·</span><span style="color:var(--b)">${N(B.name)} ${wins[1]}</span></div></div>`)}
    ${loveCards ? sec(isLove ? '💕 The mushy part' : '🫶 The nice part', 'counted, not judged', `<div class="lovebox">${loveCards}</div>`) : ''}
    ${D.first && H.yv === 'all' ? sec('✉️ Where it all began', 'the oldest message in your export', `<div class="first-msg sticker"><span class="hand">${new Date(D.first.t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</span>${quote(D.first, 'the first message', '★', D.first.sender === B.name)}</div>`) : ''}
    ${funnyHtml ? sec('😂 The funniest stuff', 'messages that got the other one laughing', `<div class="quotes">${funnyHtml}</div>`) : ''}
    ${sec('🗣️ How each of you talks', 'top words & emojis', `<div class="sides">${side(A, 'a')}${side(B, 'b')}</div>`)}
    ${sec('🕐 Your daily rhythm', `${N(A.name)} up top, ${N(B.name)} below`, `<div class="sticker panel">${fly}</div>`)}
    ${w.chips ? sec('💬 Your shared vocabulary', '', `<div class="sticker panel board"><div class="chips">${w.chips}</div></div>`) : ''}
    <div class="two">
      ${w.phrases ? sec('🔁 Inside phrases', '', `<div class="sticker panel"><div class="chips">${w.phrases}</div></div>`) : ''}
      ${per ? sec(`📌 Each ${H.yv === 'all' ? 'year' : 'month'} in a word`, '', `<div class="sticker panel">${per}</div>`) : ''}
    </div>
    ${sec('🗓️ When you talk', 'darker = busier', `<div class="sticker panel">${heatmap(stats.byWdHour, C.tomato)}</div>`)}
    ${sec(`📅 ${H.yv === 'all' ? 'Messages per year' : 'Messages per month'}`, '', `<div class="sticker panel">${timelineChart(C.bubble)}</div>`)}
  </div>`;
}

// ---------- STORIES ----------
function slideDeco(i) {
  const k = ['star', 'blob', 'burst', 'dot', 'heart'][i % 5], fill = [C.sun, C.bubble, C.paper, C.lilac, C.tomato][(i * 3) % 5];
  return `<div class="sdeco">${shape(k, fill, `width:120px;right:-30px;bottom:-24px;--r:${i * 17}deg;opacity:.9`, i + 2)}${shape('dot', C.paper, `width:30px;left:20px;bottom:70px;--d:-1s;opacity:.85`)}</div>`;
}
function showSlide() {
  const [g, html] = story.S[story.i], el = $('slide');
  el.className = 'slide s-c-' + g;
  el.innerHTML = `<div class="bars">${story.S.map((_, i) => `<i class="${i <= story.i ? 'done' : ''}"></i>`).join('')}</div>
    <button class="x" id="sx" aria-label="Close">✕</button>${slideDeco(story.i)}${html}
    <div class="tap">${story.i < story.S.length - 1 ? 'tap right to continue, left to go back' : 'screenshot this card to share · tap to close'}</div>`;
  $('sx').onclick = e => { e.stopPropagation(); closeStory(); };
}
function play(S) { story = { S, i: 0 }; showSlide(); $('story').classList.add('on'); document.body.style.overflow = 'hidden'; }
function step(d) { const n = story.i + d; if (n < 0) return; if (n >= story.S.length) return closeStory(); story.i = n; showSlide(); }
function closeStory() { $('story').classList.remove('on'); story = null; document.body.style.overflow = ''; }
$('slide').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); step(e.clientX - r.left < r.width * 0.3 ? -1 : 1); };
$('story').onclick = e => { if (e.target.id === 'story') closeStory(); };
document.addEventListener('keydown', e => { if (!story) return;
  if (e.key === 'Escape') closeStory(); else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); step(1); } else if (e.key === 'ArrowLeft') step(-1); });

const chrono = h => h < 5 ? 'A certified night owl 🦉' : h < 9 ? 'An early riser 🌅' : h < 12 ? 'A morning person ☀️' : h < 18 ? 'An afternoon chatter 🌤️' : h < 21 ? 'An evening talker 🌆' : 'A late-night texter 🌙';
function openStory(name) {
  const { N, yearTxt, group } = H, R = stats.ranked;
  const p = R[+name]; if (!p) return;
  const rank = R.indexOf(p) + 1, beat = R.length > 1 ? (R.length - rank) / (R.length - 1) : 1;
  const ph = p.hours.indexOf(Math.max(...p.hours)), pwd = p.wds.indexOf(Math.max(...p.wds));
  const words = topN(p.wm, 5), emo = topN(p.em, 3);
  const buddy = topN(p.replyTo, 1)[0], fan = topN(p.repliedBy, 1)[0];
  const S = [];
  S.push(['lilac', `<div class="s-k">Chat Wrapped ${yearTxt}</div><div class="s-big">Hey ${N(p.name)} 👋</div>
    <p class="s-p">Your ${yearTxt} in <b>${group}</b>, by the numbers.</p><p class="s-hand">tap to continue →</p>`]);
  S.push(['leaf', `<div class="s-k">You sent</div><div class="s-big">${fmt(p.count)}</div><div class="s-mid">messages</div>
    <p class="s-p">That makes you <b>#${rank} of ${R.length}</b> in the group${R.length > 2 ? `, ahead of ${pct(beat)} of everyone` : ''}.</p>
    <p class="s-p">You showed up on <b>${fmt(p.days.size)} different days</b>, with a streak of <b>${fmt(p.streak)} days in a row</b>.</p>
    ${rank === 1 ? '<p class="s-hand">👑 officially the Main Character</p>' : ''}`]);
  S.push(['cobalt', `<div class="s-k">Your chat clock</div><div class="s-big">${hr(ph)}</div>
    <p class="s-p">is when you're most active. ${chrono(ph)}. Your favorite day to chat: <b>${DAYS[pwd]}</b>.</p>
    <div style="margin-top:18px">${colChart(p.hours, p.hours.map((_, h) => h % 6 === 0 ? h : ''), '')}</div>`]);
  if (words.length) S.push(['tomato', `<div class="s-k">Your top words</div>
    <ul class="s-list">${words.map(([w, c]) => `<li>${esc(w)}<small>${fmt(c)}×</small></li>`).join('')}</ul>
    ${p.signature ? `<p class="s-p">Your signature word: <b>“${esc(p.signature[0])}”</b>. You say it way more than anyone else.</p>` : ''}
    ${emo.length ? `<p class="s-p">Top emojis: <span style="font-size:28px;font-family:var(--emoji)">${emo.map(e => e[0]).join(' ')}</span></p>` : ''}`]);
  if (p.funniest) S.push(['ink', `<div class="s-k">Your funniest moment</div>
    <div class="s-quote${p.funniest.m.media ? ' qmedia' : ''}">${H.qText(p.funniest.m.text)}</div>
    <p class="s-p">${H.when(p.funniest.m)}. It made <b>${p.funniest.who.size} ${p.funniest.who.size === 1 ? 'person' : 'people'}</b> laugh: ${H.list(p.funniest.who)}.</p>`]);
  if (buddy || fan) S.push(['sun', `<div class="s-k">Your people</div>
    ${buddy ? `<p class="s-p">The person you reply to the most</p><div class="s-mid">${N(buddy[0])}</div><p class="s-p">${fmt(buddy[1])} quick replies</p>` : ''}
    ${fan ? `<p class="s-p" style="margin-top:22px">Who replies to you the most</p><div class="s-mid">${N(fan[0])}</div><p class="s-p">${fmt(fan[1])} times</p>` : ''}`]);
  if (p.persona) S.push(['bubble', `<div class="s-k">Your chat personality</div><div class="s-big" style="font-size:64px">${p.persona.code}</div>
    <div class="s-mid">${p.persona.name}</div><p class="s-p">${p.persona.desc}</p>
    <div class="traits">${p.persona.traits.map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div>`]);
  S.push(['sun', `<div class="s-k">And your award goes to…</div><div class="s-emoji">${p.award.e}</div><div class="s-mid">${esc(p.award.t)}</div>
    <p class="s-p">${esc(sentence(p.award.desc))}</p>
    ${p.tops.length ? `<p class="s-p" style="margin-top:16px">Also on the podium for:</p>${p.tops.map(t => `<p class="s-p" style="margin:2px 0">#${t.rank} ${t.a.e} ${esc(t.a.t)}</p>`).join('')}` : ''}`]);
  S.push(['paper', `<div class="s-k">${N(p.name)} · ${yearTxt}</div>
    <div class="s-mid" style="margin-top:8px">${p.award.e} ${esc(p.award.t)}</div>
    <div class="sum">
      <div><div class="lab">Messages</div><div class="val">${fmt(p.count)}</div></div>
      <div><div class="lab">Rank</div><div class="val">#${rank} of ${R.length}</div></div>
      <div><div class="lab">Top words</div><div class="val">${words.slice(0, 3).map(w => esc(w[0])).join('<br>') || '—'}</div></div>
      <div><div class="lab">Top emojis</div><div class="val" style="font-size:24px;font-family:var(--emoji)">${emo.map(e => e[0]).join(' ') || '—'}</div></div>
      <div><div class="lab">Peak hour</div><div class="val">${hr(ph)}</div></div>
      <div><div class="lab">Best streak</div><div class="val">${fmt(p.streak)} days</div></div>
      ${p.persona ? `<div class="full"><div class="lab">Chat personality</div><div class="val">${p.persona.code} · ${p.persona.name}</div></div>` : ''}
    </div><div class="brand">💬 Chat Wrapped · ${group}</div>`]);
  play(S);
}
function openDuoStory(msgs) {
  const { N, yearTxt } = H, D = computeDuo(msgs, stats), { A, B } = D;
  const tot = A.count + B.count, sa = A.count / tot, days = stats.byDay.size;
  const both = `${N(A.name)} & ${N(B.name)}`;
  const isLove = D.love[0] + D.love[1] + D.miss[0] + D.miss[1] >= 3 || D.hearts[0] + D.hearts[1] >= 20;
  const lead = sa >= .5 ? A : B;
  const startShare = A.starts + B.starts ? A.starts / (A.starts + B.starts) : .5, starter = startShare >= .5 ? A : B;
  const faster = (A.medGap || Infinity) <= (B.medGap || Infinity) ? A : B;
  const peak = stats.byHour.indexOf(Math.max(...stats.byHour));
  const both2 = stats.ranked;
  const S = [];
  S.push(['bubble', `<div class="s-k">Chat Wrapped ${yearTxt}</div><div class="s-big" style="font-size:clamp(44px,12vw,68px)">${N(A.name)}<br>${isLove ? '💞' : '&'}<br>${N(B.name)}</div>
    <p class="s-p">Your ${yearTxt}, together.</p><p class="s-hand">tap to continue →</p>`]);
  S.push(['cobalt', `<div class="s-k">Together you sent</div><div class="s-big">${fmt(tot)}</div><div class="s-mid">messages</div>
    <p class="s-p">You talked on <b>${fmt(days)} of ${fmt(D.span)} days</b> (${pct(days / Math.max(D.span, 1))}).</p>
    <p class="s-p">Longest streak of both showing up: <b>${fmt(D.streak)} days in a row</b>.</p>`]);
  S.push(['sun', `<div class="s-k">Who talks more?</div><div class="s-mid">${Math.abs(sa - .5) < .03 ? 'Dead even.' : N(lead.name)}</div>
    <div class="s-split"><div style="flex:${sa} 1 0"></div><div style="flex:${1 - sa} 1 0"></div></div>
    <p class="s-p"><b>${N(A.name)}</b> ${pct(sa)} · <b>${N(B.name)}</b> ${pct(1 - sa)}</p>
    <p class="s-hand">${Math.abs(sa - .5) < .03 ? 'perfectly balanced ⚖️' : Math.abs(sa - .5) < .1 ? 'pretty even, honestly' : `${N(lead.name)} has a lot to say`}</p>`]);
  S.push(['tomato', `<div class="s-k">Who texts first</div><div class="s-mid">${N(starter.name)}</div>
    <p class="s-p">started <b>${pct(Math.max(startShare, 1 - startShare))}</b> of your conversations after 4+ quiet hours.</p>
    <div class="s-k" style="margin-top:28px">Fastest thumbs</div><div class="s-mid">${N(faster.name)}</div>
    <p class="s-p">${N(A.name)} usually replies in <b>${durShort(A.medGap)}</b>, ${N(B.name)} in <b>${durShort(B.medGap)}</b>.</p>`]);
  S.push(['lilac', `<div class="s-k">Your hour</div><div class="s-big">${hr(peak)}</div>
    <p class="s-p">is when you two talk the most. Your clocks are <b>${pct(D.sync)} in sync</b>.</p>
    <div style="margin-top:18px">${colChart(stats.byHour, stats.byHour.map((_, h) => h % 6 === 0 ? h : ''), '')}</div>`]);
  const loveN = D.love[0] + D.love[1];
  if (isLove) S.push(['bubble', `<div class="s-k">The mushy part</div><div class="s-emoji">💕</div>
    ${loveN ? `<div class="s-mid">${fmt(loveN)} “I love you”s</div><p class="s-p">${N(A.name)} ${fmt(D.love[0])} · ${N(B.name)} ${fmt(D.love[1])}</p>` : ''}
    ${D.hearts[0] + D.hearts[1] ? `<p class="s-p">plus <b>${fmt(D.hearts[0] + D.hearts[1])} hearts</b> sent.</p>` : ''}
    ${D.gnFirst[0] + D.gnFirst[1] ? `<p class="s-p">Says good night first: <b>${N(D.gnFirst[0] >= D.gnFirst[1] ? A.name : B.name)}</b> (${fmt(Math.max(...D.gnFirst))} nights)</p>` : ''}`]);
  else S.push(['leaf', `<div class="s-k">Who makes who laugh</div><div class="s-emoji">😂</div>
    <p class="s-p">${N(A.name)} got <b>${fmt(A.madeLaugh)}</b> laughs out of ${N(B.name)}.</p><p class="s-p">${N(B.name)} got <b>${fmt(B.madeLaugh)}</b> laughs out of ${N(A.name)}.</p>
    <p class="s-hand">${A.madeLaugh === B.madeLaugh ? 'a comedy duo' : `${N(A.madeLaugh > B.madeLaugh ? A.name : B.name)} is the funny one`}</p>`]);
  const f = stats.funny[0];
  if (f) S.push(['ink', `<div class="s-k">Your funniest moment</div><div class="s-quote${f.m.media ? ' qmedia' : ''}">${H.qText(f.m.text)}</div>
    <p class="s-p">${N(f.m.sender)}, ${H.when(f.m)}. It got ${f.n} laugh${f.n === 1 ? '' : 's'}.</p>`]);
  const wa = topN(A.wm, 3), wb = topN(B.wm, 3);
  if (wa.length || wb.length) S.push(['sun', `<div class="s-k">How you talk</div>
    <p class="s-p" style="margin-top:14px"><b>${N(A.name)}</b> says</p><div class="s-mid">${wa.map(w => esc(w[0])).join(', ') || '—'}</div>
    <p class="s-p" style="margin-top:14px"><b>${N(B.name)}</b> says</p><div class="s-mid">${wb.map(w => esc(w[0])).join(', ') || '—'}</div>
    ${stats.topWords[0] ? `<p class="s-p" style="margin-top:14px">Word of the ${H.yv === 'all' ? 'chat' : 'year'}: <b>“${esc(stats.topWords[0][0])}”</b> (${fmt(stats.topWords[0][1])}×)</p>` : ''}`]);
  if (D.longest) S.push(['cobalt', `<div class="s-k">Your longest conversation</div><div class="s-big">${fmt(D.longest.n)}</div><div class="s-mid">messages</div>
    <p class="s-p">on <b>${new Date(D.longest.start).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</b>, ${dur(D.longest.end - D.longest.start)} without a break.</p>`]);
  let wins = [0, 0];
  for (const [, , a, b, better] of D.rows) if (a !== b) wins[(better === 'less' ? a < b : a > b) ? 0 : 1]++;
  S.push(['paper', `<div class="s-k">${both} · ${yearTxt}</div><div class="s-mid" style="margin-top:8px">${isLove ? '💞' : '🤝'} ${fmt(tot)} messages</div>
    <div class="sum">
      <div><div class="lab">${N(A.name)}</div><div class="val">${fmt(A.count)} msgs</div></div>
      <div><div class="lab">${N(B.name)}</div><div class="val">${fmt(B.count)} msgs</div></div>
      <div><div class="lab">Texts first</div><div class="val">${N(starter.name)}</div></div>
      <div><div class="lab">Replies faster</div><div class="val">${N(faster.name)}</div></div>
      <div><div class="lab">Peak hour</div><div class="val">${hr(peak)}</div></div>
      <div><div class="lab">Best streak</div><div class="val">${fmt(D.streak)} days</div></div>
      <div class="full"><div class="lab">Head to head</div><div class="val">${N(A.name)} ${wins[0]} – ${wins[1]} ${N(B.name)}</div></div>
    </div><div class="brand">💬 Chat Wrapped</div>`]);
  play(S);
}

// ---------- CSV (a local download, made in your browser) ----------
function downloadCSV() {
  const rows = [['rank', 'person', 'messages', 'percent', 'media', 'words']];
  stats.ranked.forEach((p, i) => rows.push([i + 1, H.anon ? 'Person ' + (i + 1) : p.name, p.count, (100 * p.count / stats.total).toFixed(2), p.media, p.words]));
  // A cell starting with = + - @ (or a tab/CR) could run as a formula in Excel or Sheets: a WhatsApp name like
  // =HYPERLINK(...). A leading apostrophe makes the spreadsheet treat it as plain text.
  const cell = c => { let v = String(c); if (typeof c === 'string' && /^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const csv = rows.map(r => r.map(cell).join(',')).join('\n');
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  a.href = url; a.download = 'chat-wrapped-' + $('year').value + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- wiring ----------
const drop = $('drop');
$('file').onchange = e => e.target.files[0] && handleFile(e.target.files[0]);
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => e.dataTransfer.files[0] && handleFile(e.dataTransfer.files[0]));
// Dropping a file anywhere else shouldn't make the browser navigate away to it.
['dragover', 'drop'].forEach(ev => window.addEventListener(ev, e => e.preventDefault()));
for (const b of document.querySelectorAll('[data-sample]')) b.onclick = () => { const s = makeSample(b.dataset.sample); start(s.text, s.title); };
$('year').onchange = render;
$('anon').onchange = render;
$('csv').onclick = downloadCSV;
$('back').onclick = goHome;
$('swap').onclick = () => load(parsed.order === 'DMY' ? 'MDY' : 'DMY');
