/* Turns course content into questions, checks answers, and decides when to review.
 * No screen code here, so tools/check.js can test it. */
{
const { words, units } = COURSE;
/* ---------- lesson versions: add the ones in more.js to each lesson ---------- */
// Version 1 comes first in every list, so the positions used in saved progress never move.
const clash = [];
for (const u of units) for (const l of u.lessons) {
  l.parts = [];
  for (const v of [{ words: l.words, extra: l.extra, fills: l.fills, sentences: l.sentences }, ...((globalThis.MORE || {})[l.id] || [])]) {
    const first = !l.parts.length, ids = first ? l.words : Object.keys(v.words), f0 = first ? 0 : l.fills.length, s0 = first ? 0 : l.sentences.length;
    if (!first) {
      for (const id of ids) { if (words[id]) clash.push(id); words[id] = v.words[id]; }
      l.words = [...l.words, ...ids]; l.fills = [...l.fills, ...v.fills]; l.sentences = [...l.sentences, ...v.sentences];
    }
    l.parts.push({ words: ids, extra: v.extra || [], fills: v.fills.map((_, i) => f0 + i), sentences: v.sentences.map((_, i) => s0 + i) });
  }
}
const all = units.flatMap(u => u.lessons.map(l => ({ ...l, unit: u })));
const byId = Object.fromEntries(all.map(l => [l.id, l]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uniq = a => [...new Set(a)];

const picFile = p => /^[a-z]+$/.test(p) ? p + '.svg'
  : [...(p.includes('\u200d') ? p : p.replace(/\ufe0f/g, ''))].map(c => c.codePointAt(0).toString(16)).join('-') + '.svg';

/* ---------- checking answers ---------- */
const clean = s => s.normalize('NFC').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[’‘]/g, "'").replace(/[.,!?…;:"]/g, ' ').replace(/\s+/g, ' ').trim();
const plain = s => clean(s).replace(/đ/g, 'd').replace(/dj/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Croatian lets you drop or move small words. Accept those versions too.
const variants = hr => {
  const c = clean(hr), v = [c]; let m;
  if (/^(pijem|jedem|želim|volim|imam|nemam|idem)\b/.test(c)) v.push('ja ' + c);
  if (m = c.match(/^(ja|ti|mi|vi) (sam|si|smo|ste) (.+)$/)) v.push(`${m[3]} ${m[2]}`);
  if (m = c.match(/^(ja|ti|mi|vi) (nisam|nisi|nismo|niste) (.+)$/)) v.push(`${m[2]} ${m[3]}`);
  return v;
};
const checkText = (given, { hr, alt = [] }) => {
  const right = [hr, ...alt].flatMap(variants);
  if (right.includes(clean(given))) return { ok: true };
  if (right.some(r => plain(r) === plain(given))) return { ok: true, accents: true };
  return { ok: false };
};

/* ---------- a rough "sounds like" line for beginners ---------- */
const SOUND = { a: 'ah', e: 'eh', i: 'ee', o: 'oh', u: 'oo', c: 'ts', 'č': 'ch', 'ć': 'ch', 'š': 'sh', 'ž': 'zh', j: 'y', lj: 'ly', nj: 'ny', 'đ': 'j', 'dž': 'j' };
const soundWord = w => {
  const L = w.match(/dž|lj|nj|./g) || [], V = L.map((c, i) => 'aeiou'.includes(c) || (c === 'r' && !/[aeiou]/.test(L[i - 1] || '') && !/[aeiou]/.test(L[i + 1] || '') && L.length > 1 && i > 0));
  const starts = []; let prev = -1;
  V.forEach((v, i) => { if (!v) return;
    let s = i; if (prev < 0) s = 0; else { if (i - prev > 1) s = i - 1; if (i - prev > 2 && /^(r|l|j|v|lj)$/.test(L[i - 1]) && !/^(r|l|j|n|m)$/.test(L[i - 2])) s = i - 2; }
    starts.push(s); prev = i; });
  return starts.map((s, n) => L.slice(s, starts[n + 1]).map(c => SOUND[c] || c).join('')).join('-') || w;
};
const sounds = hr => clean(hr).split(' ').map(soundWord).join(' ');

/* ---------- speaking ---------- */
const distance = (a, b) => { let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const now = [i]; for (let j = 1; j <= b.length; j++) now[j] = Math.min(row[j] + 1, now[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = now; } return row[b.length]; };
// Compares what the device heard with what was asked for: 'yes', 'close' or 'no'.
// č and ć, and đ and dž, count as the same sound here, as they do for many Croatians.
const hears = (heard, hr) => {
  const goal = plain(hr), solid = goal.replace(/ /g, ''); let close = false;
  for (const h of heard.map(plain)) {
    if ((' ' + h + ' ').includes(' ' + goal + ' ') || h.replace(/ /g, '') === solid) return 'yes';
    if (distance(h, goal) <= (goal.length > 7 ? 2 : goal.length > 3 ? 1 : 0)) close = true;
  }
  return close ? 'close' : 'no';
};
// Words of one or two letters are too short for a device to recognise reliably.
const sayable = id => plain(words[id][0]).length > 2;
const speakWord = id => ({ t: 'speak', k: wordKey(id), id, hr: words[id][0], en: words[id][1], pic: words[id][2] });
const speaking = (srs, n = 8) => shuffle(Object.keys(srs).filter(k => k[0] === 'w').map(k => k.slice(2)).filter(w => words[w] && sayable(w))).sort((a, b) => srs[wordKey(a)].b - srs[wordKey(b)].b).slice(0, n).map(speakWord);

/* ---------- hints ---------- */
// The first n letters of every word, with a line for each letter still hidden.
const LETTER = /[\p{L}]/u;
const maskText = (hr, n) => hr.replace(/\([^)]*\)/g, '').trim().split(/\s+/).map(w => { let k = 0; return [...w].map(c => !LETTER.test(c) || k++ < n ? c : '_').join('\u2009'); }).join('\u2003');
// The tiles to show next: keep what is right so far, drop the rest, add one more.
const nextTiles = (q, picked) => {
  const word = i => clean(q.tiles[i]), goals = (q.to === 'hr' ? [q.s.hr, ...(q.s.alt || [])] : [q.s.en]).map(x => clean(x).split(' '));
  let best = null;
  for (const goal of goals) {
    const free = q.tiles.map((_, i) => i), use = []; let same = true;
    for (const [n, w] of goal.entries()) { same = same && n < picked.length && word(picked[n]) === w; const i = same ? picked[n] : free.find(x => word(x) === w && !use.includes(x)); if (i === undefined) break; use.push(i); }
    let k = 0; while (k < picked.length && k < goal.length && word(picked[k]) === goal[k]) k++;
    if (use.length === goal.length && (!best || k > best.k)) best = { k, use };
  }
  return best ? best.use.slice(0, best.k + 1) : picked;
};

/* ---------- making questions ---------- */
const wordKey = id => 'w:' + id;
// Wrong options: different picture, different meaning, from words met so far.
const decoys = (id, pool, n) => {
  const out = [], pics = new Set([words[id][2]]), ens = new Set([words[id][1]]);
  for (const w of shuffle(pool)) {
    if (out.length === n) break;
    if (w === id || pics.has(words[w][2]) || ens.has(words[w][1])) continue;
    pics.add(words[w][2]); ens.add(words[w][1]); out.push(w);
  }
  return out;
};
const metBy = lessonId => { const i = all.findIndex(l => l.id === lessonId); return uniq(all.slice(0, i + 1).flatMap(l => [...l.words, ...(l.extra || [])])); };
// Words whose picture can only mean one thing, so it can stand alone as an answer. No two may share a picture.
const CLEAR = new Set(`mama tata baka djed beba kava voda riba caj cokolada zaba kuca cvijece konj kruh pas macka pivo vino
  sok mlijeko juha jabuka sir more plaza auto autobus vlak brod salata sunce ruka nos oko limun banana
  most sesir kljuc noz casa cizma puz mis cipela svijeca knjiga ptica zec jaje krava pijetao janje drvo
  pizza torta krumpir naranca kruska jagoda sladoled zlica sendvic glazba nogomet crkva bolnica zahod planina
  bicikl avion poklon piletina riza hobotnica med`.split(/\s+/));
// A 'pic' question never shows a word and its picture together in an answer, which would give it away:
// way 'word' asks for the Croatian word, way 'mean' gives the word and asks for the picture.
const choice = (t, id, pool) => {
  const mean = t === 'pic' && CLEAR.has(id) && Math.random() < .65, near = uniq(pool).filter(w => w !== id && CLEAR.has(w));
  // Pictures explain themselves, so words from later lessons can fill in when too few were met.
  return { t, ...(t === 'pic' ? { way: mean ? 'mean' : 'word' } : {}), k: wordKey(id), id, a: id, opts: shuffle([id, ...decoys(id, !mean ? pool : near.length > 3 ? near : [...CLEAR], 3)]) };
};
const typeWord = id => ({ t: 'type', k: wordKey(id), id, en: words[id][1], hr: words[id][0], alt: words[id][4] || [], pic: words[id][2] });

const NAMES = /^(I|I'm|Ana|Ivan|Iva|Marko|Luka|Hrvatsk.|Amerik.|Zagreb.?|Kanad.|Australij.|Italij.|Njemačk.|Slovenij.|Europ.|Croatia|America|Canada|Australia|Italy|Germany|Slovenia|Europe)$/;
const tilesOf = s => s.replace(/\([^)]*\)/g, '').replace(/[.,!?…]/g, '').trim().split(/\s+/).map(w => NAMES.test(w) ? w : w.toLowerCase());
const build = (l, i, to, pool = metBy(l.id)) => {
  const s = l.sentences[i], target = tilesOf(s[to]);
  const have = new Set(target.map(w => w.toLowerCase()));
  const others = shuffle(all.slice(0, all.findIndex(x => x.id === l.id) + 1).flatMap(x => x.sentences).flatMap(x => tilesOf(x[to])));
  // Early lessons have few sentences, so top up with single words already met.
  const single = shuffle(pool).map(w => words[w][to === 'hr' ? 0 : 1]).filter(w => !/[ /?]/.test(w));
  const extra = uniq([...(to === 'hr' ? s.x || [] : []), ...others, ...single]).filter(w => !have.has(w.toLowerCase())).slice(0, Math.max(2, Math.min(4, 7 - target.length)));
  return { t: 'build', k: `s:${l.id}:${i}`, to, s, tiles: shuffle([...target, ...extra]) };
};
const fill = (l, i) => { const f = l.fills[i]; return { t: 'fill', k: `f:${l.id}:${i}`, f, a: f.a, opts: shuffle(f.opts) }; };
const typeSentence = (l, i) => ({ t: 'type', k: `s:${l.id}:${i}`, ...l.sentences[i], s: l.sentences[i] });

// Pick a version with new words if there is one. Otherwise, or if several fit, the one opened longest ago.
// recent lists the versions opened so far, oldest first.
const unseen = (id, srs = {}) => byId[id].parts.map((p, v) => v).filter(v => !byId[id].parts[v].words.some(w => srs[wordKey(w)]));
const pickVersion = (id, srs, recent = []) => {
  const fresh = unseen(id, srs), any = byId[id].parts.map((p, v) => v), last = recent[recent.length - 1];
  const from = [fresh, any].map(x => x.filter(v => v !== last)).find(x => x.length) || any;
  return shuffle(from).sort((a, b) => recent.lastIndexOf(a) - recent.lastIndexOf(b))[0];
};
const lesson = (id, audio, srs = {}, v = 0) => {
  const l = byId[id], p = l.parts[v], met = w => srs[wordKey(w)];
  const near = uniq([...p.words, ...p.extra, ...metBy(id).filter(met)]), pool = near.length > 6 ? near : uniq([...near, ...metBy(id), ...all.slice(0, 2).flatMap(x => x.words)]);
  const q = [{ t: 'tip', l }];
  // Words this version borrows from other lessons get a card too, if they are new to the learner.
  const borrowed = p.extra.filter(w => !met(w));
  for (let i = 0; i < borrowed.length; i += 2) q.push({ t: 'meet', ids: borrowed.slice(i, i + 2) });
  for (let i = 0; i < p.words.length;) {
    const left = p.words.length - i, n = left === 3 || left === 1 ? left : 2, group = p.words.slice(i, i + n);
    q.push({ t: 'meet', ids: group }, ...shuffle(group).map(w => choice('pic', w, pool)));
    i += n;
  }
  const practise = shuffle([...p.words, ...p.extra]);
  if (audio) q.push(choice('listen', practise[0], pool));
  q.push(...p.fills.map(i => fill(l, i)));
  const pairs = practise.slice(0, 5); while (pairs.length < 4) { const [w] = shuffle(pool.filter(p => !pairs.includes(p) && !pairs.some(x => words[x][1] === words[p][1]))); if (!w) break; pairs.push(w); }
  q.push({ t: 'match', ids: pairs });
  q.push(...shuffle(p.words.filter(sayable)).slice(0, 2).map(speakWord));
  p.sentences.forEach((i, n) => q.push(build(l, i, n % 2 ? 'en' : 'hr', pool)));
  if (audio) q.push(choice('listen', practise[1 % practise.length], pool));
  shuffle(p.words).slice(0, 2).forEach(w => q.push(typeWord(w)));
  const say = l.sentences[p.sentences[0]];
  q.push({ t: 'speak', k: `s:${l.id}:${p.sentences[0]}`, hr: say.hr, en: say.en });
  if (p.sentences.length > 1) q.push(typeSentence(l, p.sentences[p.sentences.length - 1]));
  return q;
};

// One question for any saved item. Later stages ask for harder recall.
const forKey = (k, box, audio, pool) => {
  const [t, a, i] = k.split(':');
  if (t === 'w') { if (!words[a]) return null;
    return box >= 2 ? typeWord(a) : audio && Math.random() < .4 ? choice('listen', a, pool) : choice('pic', a, pool); }
  const l = byId[a]; if (!l) return null;
  if (t === 'f') return l.fills[i] ? fill(l, +i) : null;
  return l.sentences[i] ? (box >= 2 ? typeSentence(l, +i) : build(l, +i, Math.random() < .6 ? 'hr' : 'en')) : null;
};
// A unit review only asks about the versions this learner has done.
const checkpoint = (unitId, audio, srs = {}) => {
  const u = units.find(x => x.id === unitId), last = u.lessons[u.lessons.length - 1];
  const done = l => { const p = l.parts.filter(p => p.words.some(w => srs[wordKey(w)])); return p.length ? p : [l.parts[0]]; };
  const w = shuffle(uniq(u.lessons.flatMap(l => done(l).flatMap(p => p.words))));
  const near = uniq([...w, ...metBy(last.id).filter(x => srs[wordKey(x)])]), pool = near.length > 6 ? near : metBy(last.id);
  return shuffle([
    ...w.slice(0, 3).map(typeWord), ...w.slice(3, 5).map(x => choice(audio ? 'listen' : 'pic', x, pool)),
    ...shuffle(u.lessons.flatMap(l => done(l).flatMap(p => p.fills).map(i => fill(l, i)))).slice(0, 4),
    ...u.lessons.map(l => { const [i] = shuffle(done(l).flatMap(p => p.sentences)); return Math.random() < .5 ? typeSentence(l, i) : build(l, i, 'hr', pool); }),
  ]);
};

/* ---------- spaced repetition: right answers wait longer, mistakes come back today ---------- */
const { DAYS } = SYNC, DAY = 864e5;
// Right with a hint: the item keeps its strength instead of growing, so it returns sooner.
const schedule = (old, ok, now, hinted) => { const had = old ? old.b : 0, box = !ok ? 0 : hinted ? had : Math.min(had + 1, 6); return { b: box, d: now + DAYS[box] * DAY }; };
const review = (srs, now, audio, n = 12) => {
  const keys = Object.keys(srs), due = keys.filter(k => srs[k].d <= now), seen = keys.filter(k => k[0] === 'w').map(k => k.slice(2)).filter(w => words[w]);
  const pool = seen.length > 5 ? seen : uniq([...seen, ...all[0].words, ...all[1].words]);
  const pick = shuffle(due).sort((a, b) => srs[a].b - srs[b].b).slice(0, n);
  if (pick.length < n) pick.push(...shuffle(keys.filter(k => !due.includes(k))).sort((a, b) => srs[a].d - srs[b].d).slice(0, n - pick.length));
  return shuffle(pick.map(k => forKey(k, srs[k].b, audio, pool)).filter(Boolean));
};

globalThis.ENGINE = { all, byId, shuffle, picFile, clean, checkText, sounds, lesson, checkpoint, review, schedule, hears, speaking, maskText, nextTiles, wordKey, unseen, pickVersion, clash, CLEAR };
}
