/* Recognises Croatian speech on the learner's own device. Runs in the background so the page stays smooth.
 * Engine and model: tinyasr by dkaraush, Apache License 2.0 (speech/LICENSE).
 *   { type: 'init', wasm, vad, model } -> { type: 'ready' }
 *   { type: 'hear', id, pcm }          -> { type: 'heard', id, text }     pcm: 16 kHz mono, -1..1 */
let x, models;
const mem = () => new Uint8Array(x.memory.buffer);
const text = p => { if (!p) return null; const m = mem(); let e = p; while (m[e]) e++; return new TextDecoder().decode(m.slice(p, e)); };
const put = b => { const p = x.tinyasr_alloc(b.length); mem().set(b, p); return p; };
const orThrow = (n, make) => { const err = x.tinyasr_alloc(n); mem()[err] = 0; const p = make(err, n), why = text(err); x.tinyasr_dealloc(err, n); if (!p) throw new Error(why || 'speech engine failed'); return p; };

const init = async ({ wasm, vad, model }) => {
  x = (await WebAssembly.instantiate(wasm, { env: { now: () => performance.now() / 1000 } })).instance.exports;
  const m = new Uint8Array(model), v = new Uint8Array(vad), pm = put(m), pv = put(v);
  try { models = orThrow(256, (err, n) => x.tinyasr_load(pm, m.length, pv, v.length, err, n)); } finally { x.tinyasr_dealloc(pm, m.length); x.tinyasr_dealloc(pv, v.length); }
};
const hear = pcm => {
  const lang = new TextEncoder().encode('hr\0'), pl = put(lang); let f, out = [];
  try { f = orThrow(512, (err, n) => x.tinyasr_file_new(models, pl, 0, err, n)); } finally { x.tinyasr_dealloc(pl, lang.length); }
  const drain = () => { for (let r; (r = x.tinyasr_file_next(f));) out.push(...JSON.parse(text(r)).map(w => w.text)); };
  try {
    const p = x.tinyasr_alloc(pcm.length * 4); new Float32Array(x.memory.buffer, p, pcm.length).set(pcm);
    x.tinyasr_file_push(f, p, pcm.length); x.tinyasr_dealloc(p, pcm.length * 4);
    drain(); x.tinyasr_file_finish(f); drain();
  } finally { x.tinyasr_file_free(f); }
  return out.map(w => w.trim()).filter(Boolean).join(' ');
};
onmessage = async e => {
  const m = e.data;
  try {
    if (m.type === 'init') { await init(m); postMessage({ type: 'ready' }); }
    if (m.type === 'hear') postMessage({ type: 'heard', id: m.id, text: hear(m.pcm) });
  } catch (err) { postMessage({ type: 'error', id: m.id, text: String(err && err.message || err) }); }
};
