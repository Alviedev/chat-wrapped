// PARSER START
const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const AMPM = '(?:\\s*([ap])\\.?\\s?m\\.?)?';
const DT = '(\\d{1,4})[\\/.\\-](\\d{1,2})[\\/.\\-](\\d{1,4}),?\\s+(\\d{1,2})[:.](\\d{2})(?:[:.](\\d{2}))?' + AMPM;
const RE_IOS = new RegExp('^\\[' + DT + '\\]\\s?(.*)$', 'i');
const RE_AND = new RegExp('^' + DT + '\\s[-\\u2013]\\s(.*)$', 'i');
const MEDIA = /omitted|omitid[oa]|<attached:|<adjunto:|<media omitted>|<multimedia omitido>|\.(jpg|jpeg|png|webp|opus|mp4|pdf) \(file attached\)|\(archivo adjunto\)/i;
const BOTS = /^meta ai$/i; // AI assistants are not chatters
const URL_RE = /https?:\/\/\S+|www\.\S+/gi;
const NOISE = /<?(this message was edited|se edit[oó] este mensaje\.?|this message was deleted|you deleted this message|se elimin[oó] este mensaje\.?|eliminaste este mensaje\.?|mensaje eliminado|null)>?/gi;
const TOKEN = /[\p{L}\p{N}]+(?:'[\p{L}]+)?/gu;
const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200d\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*/gu;
const LAUGH = /^(?:[jh][aeiu]){2,}[jh]?$|^(?:js){2,}j?$|^l+o+l+$|^x+d+$|^lmf?a+o+$|^ja+$/;
const STOP = new Set((
 // English
 "the a an and or but if then so to of in on at for with from by about as into over after before up down out off is am are was were be been being have has had do does did doing done " +
 "i me my mine myself you your yours yourself he him his she her hers it its we us our ours they them their theirs this that these those there here what which who whom whose when where why how " +
 "all any both each few more most other some such no nor not only own same than too very can will just should would could might must shall may now also still even ever again back really " +
 "i'm i've i'll i'd you're you've you'll you'd he's she's it's we're we've we'll they're they've that's there's what's let's don't doesn't didn't isn't aren't wasn't weren't won't wouldn't can't couldn't shouldn't haven't hasn't hadn't " +
 "im ive ill dont doesnt didnt isnt cant wont thats whats theres youre theyre yeah yes yep yup nope okay ok oki okey sure well like get got go going gonna wanna gotta know think see say said one two lol omg btw idk tho though " +
 "something anything nothing everything someone anyone everyone thing things way much many lot lots because cause cuz also just maybe guys hey hello hola bye thanks thank please pls plz " +
 // Spanish
 "que qué de la el los las un una unos unas y o u e a en con por para sin sobre entre hasta desde hacia contra según tras del al lo le les se me te nos os mi mis tu tus su sus mío mía tuyo tuya suyo " +
 "yo tú tu él ella ello nosotros nosotras ustedes ellos ellas usted es son era eran fue fueron ser soy eres somos estar está esta estás estas estoy están estamos estaba estaban este esto esos esas eso ese esa estos " +
 "aquí ahí allí allá acá hay había haber he has ha han hemos hace hacer hago hizo tengo tiene tienen tienes tener tenía voy vas va vamos van ir iba dijo decir digo dice ver veo vi " +
 "no sí si ya muy más mas menos pero porque pq xq q k como cómo cuando cuándo donde dónde quien quién cual cuál qué todo toda todos todas nada algo alguien nadie otro otra otros otras mismo misma " +
 "también tambien tampoco solo sólo así asi bien mal bueno buena pues entonces luego ahora hoy ayer mañana siempre nunca vez veces cada tan tanto mucho mucha muchos muchas poco poca " +
 "ok oki okey sale va vale neta wey güey we wei oye órale orale ajá aja eh ah oh mmm ps xd jaja " +
 "puedo puede pueden podemos creo cree sé sabe saber quiero quiere quieres está bueno gracias favor hola buenas buenos ando anda estaría sería fue igual cosa cosas onda"
).split(/\s+/));

function tokenize(body) {
  const clean = body.replace(BIDI, '').replace(/[’`]/g, "'").replace(URL_RE, ' ').replace(NOISE, ' ').replace(/@\S+/g, ' ');
  return { toks: (clean.toLowerCase().match(TOKEN) || []), emo: clean.match(EMOJI) || [], q: /[?¿]/.test(clean), ex: /!/.test(clean) };
}
const LAUGH_EMO = /^(😂|🤣|💀|😹|😆)/u;
const MEDIA_LABEL = { image: '📷 a photo', video: '🎬 a video', sticker: '🎭 a sticker', audio: '🎙️ a voice note', gif: '🎞️ a GIF', doc: '📄 a document', other: '📎 a photo/video/sticker' };
const DELETED =/this message was deleted|you deleted this message|se elimin[oó] este mensaje|eliminaste este mensaje|mensaje eliminado/i;
const EDITED = /this message was edited|se edit[oó] este mensaje/i;
const inc = (map, k, n = 1) => map.set(k, (map.get(k) || 0) + n);
const topN = (map, n, min = 1) => [...map.entries()].filter(e => e[1] >= min).sort((a, b) => b[1] - a[1]).slice(0, n);
const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

function parseChat(text, forceOrder) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/[\u202f\u00a0]/g, ' ').split('\n');
  const raw = [];
  let maxA = 0, maxB = 0, ymd = false;
  for (const line0 of lines) {
    const line = line0.replace(/^[\u200e\u200f\ufeff]+/, '');
    const m = line.match(RE_IOS) || line.match(RE_AND);
    if (!m) { if (raw.length) raw[raw.length - 1].body += '\n' + line0; continue; }
    const [, a, b, c, h, mi, s, ap, rest0] = m;
    if (a.length === 4) ymd = true;
    maxA = Math.max(maxA, +a); maxB = Math.max(maxB, +b);
    const rest = rest0.replace(/^[\u200e\u200f]+/, '');
    const idx = rest.indexOf(': ');
    if (idx < 0) { raw.push({ sys: true, body: '' }); continue; }
    const sender = rest.slice(0, idx).replace(BIDI, '').replace(/^~\s*/, '').trim();
    if (BOTS.test(sender)) { raw.push({ sys: true, body: '' }); continue; }
    raw.push({ a, b, c, h: +h, mi: +mi, ap: ap ? ap.toLowerCase() : null, sender, body: rest.slice(idx + 2) });
  }
  let order = forceOrder || (ymd ? 'YMD' : maxA > 12 ? 'DMY' : maxB > 12 ? 'MDY' : 'DMY');
  const out = [], sysSenders = new Map();
  for (const r of raw) {
    if (r.sys) continue;
    const first = r.body.split('\n')[0];
    const del = DELETED.test(r.body);
    const media = !del && MEDIA.test(first);
    if (!media && !del && /^[\u200e\u200f]/.test(r.body)) { inc(sysSenders, r.sender); continue; } // iOS system notice
    const mtype = !media ? null : /sticker|\.webp/i.test(first) ? 'sticker' : /audio|\.opus|ptt|nota de voz/i.test(first) ? 'audio'
      : /gif/i.test(first) ? 'gif' : /video|\.mp4|\.mov/i.test(first) ? 'video' : /image|imagen|photo|foto|\.jpe?g|\.png|\.heic/i.test(first) ? 'image'
      : /document|\.pdf|\.docx?|\.xlsx?/i.test(first) ? 'doc' : 'other';
    let y, mo, d;
    if (order === 'YMD') { y = +r.a; mo = +r.b; d = +r.c; }
    else if (order === 'MDY') { mo = +r.a; d = +r.b; y = +r.c; }
    else { d = +r.a; mo = +r.b; y = +r.c; }
    if (y < 100) y += 2000;
    let h = r.h;
    if (r.ap) h = (h % 12) + (r.ap === 'p' ? 12 : 0);
    const date = new Date(y, mo - 1, d, h, r.mi);
    if (isNaN(date) || mo < 1 || mo > 12) continue;
    const words = media ? 0 : (r.body.replace(BIDI, '').match(/\S+/g) || []).length;
    const tk = media || del ? { toks: [], emo: [], q: false, ex: false } : tokenize(r.body);
    const nonLaugh = tk.toks.filter(t => !LAUGH.test(t) && !STOP.has(t)).length;
    const laugh = tk.toks.some(t => LAUGH.test(t)) || tk.emo.some(e => LAUGH_EMO.test(e));
    const text = media ? MEDIA_LABEL[mtype] : del ? '' : r.body.replace(BIDI, '').replace(NOISE, '').replace(/<>/g, '').trim().slice(0, 600);
    out.push({ t: date.getTime(), y, mo, d, h, wd: date.getDay(), sender: r.sender, media, mtype, words: del ? 0 : words, text, laugh, pure: laugh && nonLaugh <= 2,
      toks: tk.toks, emo: tk.emo, q: tk.q, ex: tk.ex, del, ed: EDITED.test(r.body), links: (r.body.match(URL_RE) || []).length,
      day: Math.floor(Date.UTC(y, mo - 1, d) / 864e5) });
  }
  out.sort((p, q) => p.t - q.t);
  const groupName = topN(sysSenders, 1)[0]?.[0] || null;
  return { messages: out, order, groupName };
}

// "Lift": how much more one person/period uses a word than everyone/always. Plain arithmetic, no AI.
function distinctive(sub, subTotal, all, allTotal, minCount) {
  let best = null, bs = 0;
  for (const [w, c] of sub) {
    if (c < minCount) continue;
    const rest = all.get(w) - c, restTotal = Math.max(allTotal - subTotal, 1);
    const lift = ((c + 0.5) / subTotal) / ((rest + 0.5) / restTotal);
    const s = Math.log(lift) * Math.log(1 + c);
    if (s > bs) { bs = s; best = [w, c]; }
  }
  return best;
}

function computeStats(msgs, exclude = new Set(), byYearPeriod = false) {
  const people = new Map();
  const byWdHour = Array(168).fill(0), byHour = Array(24).fill(0), byWd = Array(7).fill(0), byMonth = Array(12).fill(0);
  const byYear = new Map(), byDay = new Map();
  const wordC = new Map(), phraseC = new Map(), emojiC = new Map(), periodW = new Map(), periodN = new Map();
  let totalWords = 0, totalLaughs = 0;
  let prev = -Infinity, prevM = null, run = 0;
  for (const m of msgs) {
    let p = people.get(m.sender);
    if (!p) people.set(m.sender, p = { name: m.sender, count: 0, media: 0, words: 0, texts: 0, night: 0, early: 0, starts: 0, laughs: 0, wm: new Map(), wn: 0,
      hours: Array(24).fill(0), wds: Array(7).fill(0), em: new Map(), emojis: 0, days: new Set(), weekend: 0, work: 0, late: 0, q: 0, ex: 0, links: 0, del: 0, ed: 0,
      madeLaugh: 0, mt: {}, replyTo: new Map(), repliedBy: new Map(), gaps: [], runs: 0, maxRun: 0, closes: 0, maxSilence: 0, lastT: null, longest: 0 });
    // conversation dynamics
    const gap = prevM ? m.t - prevM.t : Infinity;
    if (prevM && prevM.sender !== m.sender) {
      if (gap <= 30 * 60e3) { inc(p.replyTo, prevM.sender); inc(people.get(prevM.sender).repliedBy, m.sender); }
      if (gap <= 12 * 3600e3) p.gaps.push(gap);
    }
    if (prevM && prevM.sender === m.sender && gap <= 30 * 60e3) run++; else { run = 1; p.runs++; }
    p.maxRun = Math.max(p.maxRun, run);
    if (prevM && gap >= 4 * 3600e3) people.get(prevM.sender).closes++;
    if (p.lastT !== null) p.maxSilence = Math.max(p.maxSilence, m.t - p.lastT);
    p.lastT = m.t; prevM = m;
    p.hours[m.h]++; p.wds[m.wd]++; p.days.add(m.day);
    if (m.wd === 0 || m.wd === 6) p.weekend++; else if (m.h >= 9 && m.h < 18) p.work++;
    if (m.h >= 21 || m.h < 5) p.late++;
    if (m.q) p.q++; if (m.ex) p.ex++; if (m.del) p.del++; if (m.ed) p.ed++; p.links += m.links;
    if (m.mtype) p.mt[m.mtype] = (p.mt[m.mtype] || 0) + 1;
    p.longest = Math.max(p.longest, m.words);
    for (const e of m.emo) { inc(p.em, e); p.emojis++; }
    const per = byYearPeriod ? m.y : m.mo;
    if (!periodW.has(per)) periodW.set(per, new Map());
    const pw = periodW.get(per);
    let last = null, mid = null; // phrases: two content words, optionally with one small word between ("tacos al pastor")
    for (const t of m.toks) {
      if (LAUGH.test(t)) { p.laughs++; totalLaughs++; last = null; continue; }
      const ok = t.length >= 3 && !STOP.has(t) && !/^\d+$/.test(t) && !exclude.has(t);
      if (ok) {
        inc(wordC, t); inc(p.wm, t); inc(pw, t); p.wn++; totalWords++; inc(periodN, per);
        if (last) inc(phraseC, last + (mid ? ' ' + mid : '') + ' ' + t);
        last = t; mid = null;
      } else if (last && mid === null && !exclude.has(t)) mid = t;
      else last = null;
    }
    for (const e of m.emo) { inc(emojiC, e); if (e === '😂' || e === '🤣') { p.laughs++; totalLaughs++; } }
    p.count++;
    if (m.media) p.media++; else { p.texts++; p.words += m.words; }
    if (m.h < 5) p.night++;
    if (m.h >= 5 && m.h < 8) p.early++;
    if (m.t - prev >= 4 * 3600e3) p.starts++;
    prev = m.t;
    byHour[m.h]++; byWd[m.wd]++; byWdHour[m.wd * 24 + m.h]++; byMonth[m.mo - 1]++;
    byYear.set(m.y, (byYear.get(m.y) || 0) + 1);
    const key = m.y + '-' + String(m.mo).padStart(2, '0') + '-' + String(m.d).padStart(2, '0');
    byDay.set(key, (byDay.get(key) || 0) + 1);
  }
  if (prevM) people.get(prevM.sender).closes++;
  // ---- Funniest messages: each laugh ("jaja", 😂, 💀...) is credited to the latest message from someone else shortly before it.
  const credit = new Map();
  msgs.forEach((m, i) => {
    if (!m.laugh) return;
    for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
      const c = msgs[j];
      if (m.t - c.t > 15 * 60e3) break;
      if (c.sender === m.sender || c.pure || c.del) continue;
      let x = credit.get(j); if (!x) credit.set(j, x = { m: c, who: new Set(), n: 0 });
      x.who.add(m.sender); x.n++; break;
    }
  });
  for (const x of credit.values()) people.get(x.m.sender).madeLaugh += x.who.size;
  const funny = [...credit.values()].sort((a, b) => b.who.size - a.who.size || b.n - a.n);
  for (const f of funny) { const p = people.get(f.m.sender); if (!p.funniest) p.funniest = f; }
  // ---- Messages that blew up: after 2h+ of silence, which message set off the biggest burst in the next 30 minutes?
  const blew = [];
  msgs.forEach((m, i) => {
    if (i && m.t - msgs[i - 1].t < 2 * 3600e3) return;
    let k = 0; const who = new Set();
    for (let j = i + 1; j < msgs.length && msgs[j].t - m.t <= 30 * 60e3; j++) { k++; if (msgs[j].sender !== m.sender) who.add(msgs[j].sender); }
    if (who.size >= Math.min(2, people.size - 1)) blew.push({ m, k, who });
  });
  blew.sort((a, b) => b.k - a.k);
  const ranked = [...people.values()].sort((a, b) => b.count - a.count);
  for (const p of ranked) {
    p.signature = p.wn >= 40 ? distinctive(p.wm, p.wn, wordC, totalWords, 4) : null;
    p.medGap = median(p.gaps);
    const ds = [...p.days].sort((a, b) => a - b); let s = 0, cur = 0;
    ds.forEach((d, i) => { cur = i && d === ds[i - 1] + 1 ? cur + 1 : 1; s = Math.max(s, cur); });
    p.streak = s;
  }
  // best duo: most back-and-forth between two people
  let duo = null;
  for (const a of ranked) for (const [b, n] of a.replyTo) {
    if (a.name >= b) continue;
    const tot = n + (people.get(b).replyTo.get(a.name) || 0);
    if (!duo || tot > duo[2]) duo = [a.name, b, tot];
  }
  const periods = [...periodW.keys()].sort((a, b) => a - b).map(k =>
    [k, periodN.get(k) >= 30 ? distinctive(periodW.get(k), periodN.get(k), wordC, totalWords, 3) : null]);
  assignPersonality(ranked);
  assignAwards(ranked);
  return { total: msgs.length, ranked, byHour, byWdHour, byWd, byMonth, byYear, byDay, totalLaughs, duo, funny: funny.slice(0, 10), blew: blew.slice(0, 5),
    topWords: topN(wordC, 30, 2), topPhrases: topN(phraseC, 12, 3), topEmoji: topN(emojiC, 12), periods };
}
const fmt = n => Math.round(n).toLocaleString();
const pct = x => Math.round(100 * x) + '%';
const dur = ms => ms < 60e3 ? 'under a minute' : ms < 3600e3 ? Math.round(ms / 60e3) + ' min' : (ms / 3600e3).toFixed(1) + ' hours';

// ---- Chat personality: 4 traits, each compared with the group's median (like Spotify's listening personality)
const NOUNS = {
  LS: ['Machine Gun', 'fires off message after message, short and fast'],
  LE: ['Narrator', 'talks a lot, and in full paragraphs'],
  QS: ['Sniper', "doesn't say much, but every message lands"],
  QE: ['Sage', 'speaks rarely, but when they do it’s a whole thought'] };
const ADJS = {
  DT: ['Sunlit', 'Mostly active in daylight, and a words person'],
  DV: ['Technicolor', 'Talks in photos, stickers and audios, mostly by day'],
  NT: ['Midnight', 'Comes alive after dark, and a words person'],
  NV: ['Neon', 'Lights up the night with memes, stickers and media'] };
function assignPersonality(R) {
  const E = R.filter(p => p.count >= 10); if (!E.length) return;
  const avgW = p => p.texts ? p.words / p.texts : 0;
  const mc = median(E.map(p => p.count)), mw = median(E.map(avgW)),
    ml = median(E.map(p => p.late / p.count)), mm = median(E.map(p => p.media / p.count));
  for (const p of R) {
    if (p.count < 10) { p.persona = null; continue; }
    const L = p.count >= mc ? 'L' : 'Q', S = avgW(p) > mw ? 'E' : 'S',
      N = p.late / p.count > ml ? 'N' : 'D', V = p.media / p.count > mm ? 'V' : 'T';
    const noun = NOUNS[L + S], adj = ADJS[N + V];
    p.persona = { code: L + S + N + V, name: 'The ' + adj[0] + ' ' + noun[0],
      desc: adj[1] + '. This person ' + noun[1] + '.',
      traits: [[L === 'L' ? 'Loud' : 'Quiet', L === 'L' ? 'chats more than most' : 'chats less than most'],
        [S === 'E' ? 'Essays' : 'Short bursts', `${avgW(p).toFixed(1)} words per message`],
        [N === 'N' ? 'Night' : 'Day', `${pct(p.late / p.count)} of messages after 9 PM`],
        [V === 'V' ? 'Visual' : 'Text', `${pct(p.media / p.count)} photos, stickers & media`]] };
  }
}

// ---- Awards: everyone gets one, given to whoever stands out most (above the group average) in each category.
const per = (k) => p => p[k] / p.count;
const AWARDS = [
  { id: 'main', e: '👑', t: 'The Main Character', v: p => p.count, d: p => `${fmt(p.count)} messages, more than anyone`, any: true },
  { id: 'owl', e: '🦉', t: 'Night Owl', v: per('night'), d: p => `${pct(p.night / p.count)} of their messages were sent between midnight and 5 AM` },
  { id: 'bird', e: '🌅', t: 'Early Bird', v: per('early'), d: p => `${pct(p.early / p.count)} of their messages were sent between 5 and 8 AM` },
  { id: 'media', e: '📸', t: 'The Paparazzi', v: per('media'), d: p => `${fmt(p.media)} photos, videos, stickers & audios` },
  { id: 'audio', e: '🎙️', t: 'Podcast Host', v: p => (p.mt.audio || 0) / p.count, d: p => `${fmt(p.mt.audio)} voice notes. Nobody asked for an episode.` },
  { id: 'sticker', e: '🎭', t: 'Sticker Lord', v: p => (p.mt.sticker || 0) / p.count, d: p => `${fmt(p.mt.sticker)} stickers sent` },
  { id: 'novel', e: '📜', t: 'The Novelist', v: p => p.texts >= 10 ? p.words / p.texts : 0, d: p => `${(p.words / p.texts).toFixed(1)} words per message. Their longest was ${fmt(p.longest)} words.` },
  { id: 'short', e: '🎯', t: 'Short & Sweet', v: p => p.texts >= 10 ? 1 / Math.max(p.words / p.texts, 0.5) : 0, d: p => `just ${(p.words / p.texts).toFixed(1)} words per message on average` },
  { id: 'fast', e: '⚡', t: 'Fastest Thumbs', v: p => p.gaps.length >= 10 && p.medGap < 30 * 60e3 ? 1 / (p.medGap + 30e3) : 0, d: p => `usually replies in ${dur(p.medGap)}` },
  { id: 'slow', e: '🐢', t: 'Fashionably Late', v: p => p.gaps.length >= 10 ? p.medGap : 0, d: p => `typically takes ${dur(p.medGap)} to reply` },
  { id: 'ice', e: '🧊', t: 'The Icebreaker', v: per('starts'), d: p => `revived a dead chat (4+ hours of silence) ${fmt(p.starts)} times` },
  { id: 'closer', e: '🚪', t: 'The Closer', v: per('closes'), d: p => `got the last word before the chat went quiet ${fmt(p.closes)} times` },
  { id: 'laugh', e: '😂', t: 'Laugh Track', v: per('laughs'), d: p => `${fmt(p.laughs)} jajas, hahas and 😂` },
  { id: 'curious', e: '❓', t: 'The Curious One', v: per('q'), d: p => `asked ${fmt(p.q)} questions` },
  { id: 'double', e: '🔁', t: 'Double Texter', v: p => p.count / p.runs, d: p => `sends ${(p.count / p.runs).toFixed(1)} messages in a row on average` },
  { id: 'mono', e: '🎤', t: 'Monologue Master', v: p => p.maxRun, d: p => `once sent ${fmt(p.maxRun)} messages in a row with nobody answering` },
  { id: 'emoji', e: '😍', t: 'Emoji Artist', v: per('emojis'), d: p => `${fmt(p.emojis)} emojis, about ${(p.emojis / p.count).toFixed(1)} per message` },
  { id: 'links', e: '🔗', t: 'The Librarian', v: per('links'), d: p => `shared ${fmt(p.links)} links` },
  { id: 'del', e: '🗑️', t: 'The Deleter', v: per('del'), d: p => `deleted ${fmt(p.del)} messages. What were they hiding?` },
  { id: 'ed', e: '✏️', t: 'The Perfectionist', v: per('ed'), d: p => `edited ${fmt(p.ed)} messages after sending` },
  { id: 'streak', e: '📅', t: 'Always There', v: p => p.streak, d: p => `showed up ${fmt(p.streak)} days in a row` },
  { id: 'weekend', e: '🏖️', t: 'Weekend Warrior', v: per('weekend'), d: p => `${pct(p.weekend / p.count)} of their messages were on weekends` },
  { id: 'work', e: '💼', t: 'Chatting From Work', v: per('work'), d: p => `${pct(p.work / p.count)} of their messages were sent weekdays 9 to 6. Boss, look away.` },
  { id: 'hype', e: '📣', t: 'Hype Machine', v: per('ex'), d: p => `${fmt(p.ex)} messages with an exclamation mark!` },
  { id: 'influencer', e: '🌟', t: 'The Influencer', v: p => [...p.repliedBy.values()].reduce((a, b) => a + b, 0) / p.count, d: p => `got ${fmt([...p.repliedBy.values()].reduce((a, b) => a + b, 0))} quick replies from the group` },
  { id: 'ghost', e: '👻', t: 'The Ghost', v: p => p.maxSilence, d: p => `once vanished for ${fmt(p.maxSilence / 864e5)} days straight` },
  { id: 'glue', e: '🤝', t: 'The Glue', v: p => p.replyTo.size + p.repliedBy.size, d: p => `went back and forth with ${fmt(new Set([...p.replyTo.keys(), ...p.repliedBy.keys()]).size)} different people` },
];
function assignAwards(R) {
  const minC = R.some(p => p.count >= 10) ? 10 : 1;
  const E = R.filter(p => p.count >= minC);
  const cands = [];
  for (const p of R) { p.award = null; p.tops = []; }
  for (const a of AWARDS) {
    const vals = E.map(p => { const v = a.v(p); return isFinite(v) && v > 0 ? v : 0; });
    const pos = vals.filter(v => v > 0);
    if (pos.length < Math.min(2, E.length)) continue;
    const mean = vals.reduce((x, y) => x + y, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((x, y) => x + (y - mean) ** 2, 0) / vals.length) || 1;
    const order = E.map((p, i) => [p, vals[i]]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]);
    order.forEach(([p, v], i) => {
      if (i < 3 && E.length >= 3) p.tops.push({ a, rank: i + 1 });
      const z = (v - mean) / sd;
      if (z > 0 || E.length <= 2) cands.push({ a, p, z: z + (i === 0 ? 0.5 : 0) });
    });
  }
  const taken = new Set();
  const give = (p, a, prefix = '') => { p.award = { ...a, t: prefix + a.t, desc: a.d(p) }; taken.add(a.id); };
  if (E[0]) give(E[0], AWARDS[0]); // the champion
  cands.sort((x, y) => y.z - x.z);
  for (const c of cands) if (!c.p.award && !taken.has(c.a.id)) give(c.p, c.a);
  for (const p of E) if (!p.award) { // more people than categories: runner-up in their strongest one
    const c = cands.find(c => c.p === p);
    p.award = c ? { ...c.a, e: '🥈', t: 'Runner-up ' + c.a.t, desc: c.a.d(p) } : { e: '⭐', t: 'Just Vibing', desc: 'kept it perfectly balanced, as all things should be' };
  }
  for (const p of R) if (!p.award) p.award = { e: '🫥', t: 'The Mysterious Lurker', desc: `only ${fmt(p.count)} message${p.count === 1 ? '' : 's'}, but we know you're reading` };
  for (const p of R) p.tops = p.tops.filter(t => t.a.id !== (p.award.id || '')).sort((x, y) => x.rank - y.rank).slice(0, 4);
}


// ---- 1-on-1 chats (couples, best friends). Plain pattern counting, nothing leaves the page.
const LOVE_RE = /(?<![\p{L}])(i love you|love you|love u|luv u|ily|i love u|te amo|te quiero|tqm|tkm|te adoro)(?![\p{L}])/iu;
const GN_RE = /(?<![\p{L}])(good ?night|gn|nighty night|night night|buenas noches|descansa|dulces sue[ñn]os|que descanses)(?![\p{L}])/iu;
const GM_RE = /(?<![\p{L}])(good ?morning|gm|buenos d[ií]as|buen d[ií]a)(?![\p{L}])/iu;
const SORRY_RE = /(?<![\p{L}])(sorry|sry|my bad|perd[oó]n|perdona|lo siento|disculpa)(?![\p{L}])/iu;
const MISS_RE = /(?<![\p{L}])(miss you|miss u|te extra[ñn]o|te echo de menos)(?![\p{L}])/iu;
const HEARTS = new Set(['❤', '🥰', '😍', '😘', '💕', '💖', '💗', '💓', '💞', '💘', '♥', '💜', '💙', '💚', '🧡', '💛', '🤍', '🖤', '😻', '💋']);

function computeDuo(msgs, stats) {
  const [A, B] = stats.ranked;
  const names = [A.name, B.name];
  const side = n => (n === A.name ? 0 : 1);
  const two = () => [0, 0];
  const love = two(), gn = two(), gm = two(), sorry = two(), miss = two(), hearts = two(), gnFirst = two(), gmFirst = two(), photos = two();
  const gnSeen = new Set(), gmSeen = new Set();
  let longest = null, cur = null, silence = null;
  const daysBy = [new Set(), new Set()];
  msgs.forEach((m, i) => {
    const s = side(m.sender);
    daysBy[s].add(m.day);
    if (m.mtype === 'image' || m.mtype === 'video') photos[s]++;
    for (const e of m.emo) if (HEARTS.has([...e.replace(/\uFE0F/g, '')][0])) hearts[s]++;
    if (!m.media && !m.del && m.text) {
      if (LOVE_RE.test(m.text)) love[s]++;
      if (SORRY_RE.test(m.text)) sorry[s]++;
      if (MISS_RE.test(m.text)) miss[s]++;
      if (GN_RE.test(m.text) && (m.h >= 20 || m.h < 5)) { gn[s]++; const k = Math.floor((m.t - 6 * 3600e3) / 864e5); if (!gnSeen.has(k)) { gnSeen.add(k); gnFirst[s]++; } }
      if (GM_RE.test(m.text) && m.h >= 5 && m.h < 13) { gm[s]++; if (!gmSeen.has(m.day)) { gmSeen.add(m.day); gmFirst[s]++; } }
    }
    const prev = msgs[i - 1];
    if (prev && (!silence || m.t - prev.t > silence.ms)) silence = { ms: m.t - prev.t, from: prev.t, to: m.t, breaker: m.sender };
    if (!cur || m.t - prev.t > 45 * 60e3) { if (cur && (!longest || cur.n > longest.n)) longest = cur; cur = { start: m.t, end: m.t, n: 0, by: two() }; }
    cur.end = m.t; cur.n++; cur.by[s]++;
  });
  if (cur && (!longest || cur.n > longest.n)) longest = cur;
  // days where you both showed up, and the longest run of them
  const both = [...daysBy[0]].filter(d => daysBy[1].has(d)).sort((a, b) => a - b);
  let streak = 0, run = 0;
  both.forEach((d, i) => { run = i && d === both[i - 1] + 1 ? run + 1 : 1; streak = Math.max(streak, run); });
  const span = msgs.length ? msgs[msgs.length - 1].day - msgs[0].day + 1 : 1;
  // clock sync: how much your hour-of-day patterns overlap (100% = identical)
  const norm = p => p.hours.map(h => h / Math.max(p.count, 1));
  const ha = norm(A), hb = norm(B);
  const sync = 1 - 0.5 * ha.reduce((t, v, i) => t + Math.abs(v - hb[i]), 0);
  const val = (p, k) => p[k] || 0;
  const rows = [
    ['💬', 'Messages sent', A.count, B.count, 'more'],
    ['⌨️', 'Words typed', A.words, B.words, 'more'],
    ['🧊', 'Conversations started', A.starts, B.starts, 'more'],
    ['⚡', 'Typical reply time', A.medGap, B.medGap, 'less', 'dur'],
    ['🚪', 'Got the last word', A.closes, B.closes, 'more'],
    ['😂', 'Made the other laugh', A.madeLaugh, B.madeLaugh, 'more'],
    ['❤️', '"I love you"s', love[0], love[1], 'more'],
    ['🥺', '"I miss you"s', miss[0], miss[1], 'more'],
    ['🌙', 'Said good night first', gnFirst[0], gnFirst[1], 'more'],
    ['☀️', 'Said good morning first', gmFirst[0], gmFirst[1], 'more'],
    ['🙏', 'Apologies', sorry[0], sorry[1], 'more'],
    ['❓', 'Questions asked', A.q, B.q, 'more'],
    ['🎙️', 'Voice notes', val(A.mt, 'audio'), val(B.mt, 'audio'), 'more'],
    ['📸', 'Photos & videos', photos[0], photos[1], 'more'],
    ['🎭', 'Stickers', val(A.mt, 'sticker'), val(B.mt, 'sticker'), 'more'],
    ['😍', 'Emojis', A.emojis, B.emojis, 'more'],
    ['💗', 'Hearts sent', hearts[0], hearts[1], 'more'],
    ['🔁', 'Longest double-text streak', A.maxRun, B.maxRun, 'more'],
    ['🦉', 'Late-night messages', A.late, B.late, 'more'],
    ['🗑️', 'Deleted messages', A.del, B.del, 'more'],
  ].filter(r => (r[2] || 0) + (r[3] || 0) > 0 && isFinite(r[2]) && isFinite(r[3]));
  return { A, B, names, love, gn, gm, sorry, miss, hearts, gnFirst, gmFirst, photos, longest, silence, streak, bothDays: both.length, span, sync, rows,
    first: msgs.find(m => !m.del) || msgs[0] };
}
