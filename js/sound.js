/* Which recording goes with which Croatian text. Shared by the site and the tools.
 * SOUND.file('kava') -> 'sound/kava-1a2b3c4d.mp3'. The same text always gets the same name, so a changed text needs a new recording. */
(() => {
const LETTERS = { a: 'a', b: 'be', c: 'ce', č: 'če', ć: 'će', d: 'de', dž: 'dže', đ: 'đe', e: 'e', f: 'ef', g: 'ge', h: 'ha', i: 'i', j: 'je', k: 'ka', l: 'el', lj: 'elj', m: 'em', n: 'en', nj: 'enj', o: 'o', p: 'pe', r: 'er', s: 'es', š: 'eš', t: 'te', u: 'u', v: 've', z: 'ze', ž: 'že' };
const key = t => String(t).normalize('NFC').replace(/\*/g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/[.!…\s]+$/, '');
const hash = s => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
const plain = s => s.replace(/đ/g, 'd').normalize('NFD').replace(/[^a-z0-9 ]/g, '').trim().replace(/ +/g, '-').slice(0, 30).replace(/-$/, '');
const file = t => { const k = key(t); return `sound/${plain(k)}-${hash(k)}.mp3`; };
const TEST = 'Bok! Dobro došli!';
// Every text the site can say, as { key: text to read out }.
const every = ({ words, units, alphabet }) => {
  const all = new Map(), add = t => { const k = key(t), old = all.get(k), clean = String(t).replace(/\*/g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim(); if (k && (!old || /[.!?…]$/.test(clean) && !/[.!?…]$/.test(old))) all.set(k, clean); };
  add(TEST); for (const w of Object.values(words)) add(w[0]);
  for (const u of units) for (const l of u.lessons) {
    l.tip.rows.forEach(r => add(r[0])); l.fills.forEach(f => add(f.hr.replace(/_+/, f.a)));
    l.sentences.forEach(s => { add(s.hr); (s.x || []).forEach(add); s.hr.replace(/\([^)]*\)/g, '').replace(/[.,!?…]/g, '').trim().split(/\s+/).forEach(add); });
  }
  for (const [a] of alphabet) add(a);
  return all;
};
globalThis.SOUND = { file, key, every, LETTERS, TEST };
})();
