/* The shape of saved progress, and how two copies of it are combined.
 * Used by the site (js/app.js) and by the laptop's server (serve.js), so both always agree. */
{
const DAYS = [0, 1, 2, 4, 8, 16, 32], DAY = 864e5, DAILY = [10, 20, 30, 50];
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const tidyName = n => String(n).normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 30);
const nameKey = n => tidyName(n).toLowerCase();

// Also used on restored backups and on what other devices send, so trust nothing.
// t: when a setting last changed. r: when progress was last erased or replaced.
const clean = x => {
  x = isObj(x) ? x : {}; const num = v => Number.isFinite(v) ? v : 0, nums = o => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([, v]) => Number.isFinite(v)));
  const srs = {}; for (const [k, v] of Object.entries(isObj(x.srs) ? x.srs : {})) if (/^[wsf]:/.test(k) && v && Number.isFinite(v.b) && Number.isFinite(v.d)) srs[k] = { b: Math.max(0, Math.min(6, v.b | 0)), d: v.d };
  return { v: 1, xp: num(x.xp), days: nums(x.days), done: nums(x.done), srs, goal: DAILY.includes(x.goal) ? x.goal : 20, open: x.open === true, t: num(x.t), r: num(x.r) };
};
const most = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = Math.max(o[k] || 0, v); return o; };
const answered = s => s.d - DAYS[s.b] * DAY; // when this item was last answered
const merge = (a, b) => {
  a = clean(a); b = clean(b);
  if (a.r !== b.r) return a.r > b.r ? a : b; // erased or replaced since: the older copy no longer counts
  const srs = { ...a.srs }; for (const [k, v] of Object.entries(b.srs)) if (!srs[k] || answered(v) > answered(srs[k])) srs[k] = v;
  const set = b.t > a.t ? b : a, days = most(a.days, b.days);
  return { v: 1, xp: Math.max(a.xp, b.xp, Object.values(days).reduce((n, x) => n + x, 0)), days, done: most(a.done, b.done), srs, goal: set.goal, open: set.open, t: set.t, r: a.r };
};
globalThis.SYNC = { DAYS, DAILY, tidyName, nameKey, clean, merge };
}
