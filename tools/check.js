// Checks js/course.js and js/more.js for mistakes. Run: node tools/check.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
require('../js/sync.js'); require('../js/course.js'); require('../js/more.js'); require('../js/engine.js'); require('../js/sound.js');
const { words, units } = COURSE, bad = [], missing = new Set(), say = m => bad.push(m), ids = new Set();
const pic = (p, at) => { if (!fs.existsSync(path.join(root, 'img', ENGINE.picFile(p)))) /^[a-z]+$/.test(p) ? say(`${at}: no picture file img/${ENGINE.picFile(p)}`) : missing.add(p); };
ENGINE.clash.forEach(id => say(`word id ${id} is used twice`));
for (const id of Object.keys(MORE)) if (!ENGINE.byId[id]) say(`more.js: no lesson called ${id}`);
const seenEn = {}; for (const [id, w] of Object.entries(words)) { if (seenEn[w[1]]) say(`${id} and ${seenEn[w[1]]} have the same English: ${w[1]}`); seenEn[w[1]] = id; }
for (const [id, w] of Object.entries(words)) { if (!w[0] || !w[1]) say(`word ${id} is incomplete`); pic(w[2], 'word ' + id); }
for (const u of units) for (const l of u.lessons) {
  if (ids.has(l.id)) say(`lesson id ${l.id} is used twice`); ids.add(l.id);
  pic(l.icon, l.id); l.tip.rows.forEach(r => pic(r[2], l.id));
  [...l.words, ...l.parts.flatMap(p => p.extra)].forEach(w => words[w] || say(`${l.id}: unknown word ${w}`));
  l.fills.forEach(f => { if (!f.opts.includes(f.a)) say(`${l.id}: the answer "${f.a}" is not among the options`); if (!/_/.test(f.hr)) say(`${l.id}: no blank in "${f.hr}"`); });
  l.sentences.forEach(s => { if (!ENGINE.checkText(s.hr, s).ok) say(`${l.id}: "${s.hr}" does not accept its own answer`); });
  if (!bad.length) for (let i = 0; i < 30; i++) for (const audio of [true, false]) for (const v of l.parts.keys())
    ENGINE.lesson(l.id, audio, {}, v).forEach(q => {
      if (q.opts && (new Set(q.opts).size !== q.opts.length || q.opts.length < 2 || !q.opts.includes(q.a))) say(`${l.id}: bad options in ${q.t} ${q.k}: ${q.opts}`);
      if (q.t === 'match' && q.ids.length < 3) say(`${l.id}: too few pairs`);
    });
}
// Every text needs its recording in sound/, and no recording should be left over.
const need = new Map([...SOUND.every(COURSE)].map(([k, t]) => [SOUND.file(k).slice(6), t])), have = new Set(fs.existsSync(path.join(root, 'sound')) ? fs.readdirSync(path.join(root, 'sound')).filter(f => f.endsWith('.mp3')) : []);
if (need.size !== SOUND.every(COURSE).size) say('two texts share one recording name');
for (const [f, t] of need) if (!have.has(f)) say(`no recording of "${t}" (sound/${f})`);
for (const f of have) if (!need.has(f)) say(`sound/${f} is not used any more`);
const shown = {}; for (const id of ENGINE.CLEAR) { if (!words[id]) say(`CLEAR in engine.js: unknown word ${id}`); else if (shown[words[id][2]]) say(`CLEAR in engine.js: ${id} and ${shown[words[id][2]]} share a picture`); else shown[words[id][2]] = id; }
if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); }
console.log(`OK: ${units.length} units, ${ids.size} lessons, ${ENGINE.all.reduce((n, l) => n + l.parts.length, 0)} versions, ${Object.keys(words).length} words`);
if (missing.size) console.log(`${missing.size} pictures have no file in img/ yet, so the device's own emoji is shown: ${[...missing].join(' ')}`);
