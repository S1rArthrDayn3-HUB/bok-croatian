/* The Record button: gets the speech files once, records, and has js/ear-worker.js write down what was said.
 * The sound stays on the device. Needs https or localhost, and a browser from about 2023 (iPadOS 16.4).
 *   EAR.can()            can this browser do it?
 *   EAR.stored()         are the speech files already on this device?
 *   EAR.load(progress)   fetches (first time) and starts the recogniser; progress(0..1)
 *   EAR.listen(done)     records until a pause; done(guesses, problem). Returns { stop, abort } */
(() => {
const FILES = [['wasm', 'speech/tinyasr.wasm', 885977], ['vad', 'speech/silero_vad.onnx.gz', 1936861], ['model', 'speech/bg-sr-hr-bs-sl-mk.tzf.gz', 36792926]];
const STORE = 'bok-speech-1', TOTAL = FILES.reduce((n, f) => n + f[2], 0), RATE = 16000;
// The smallest program that uses the fast maths the recogniser needs.
const SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
const can = () => { try { return /^http/.test(location.protocol) && isSecureContext && !!navigator.mediaDevices && !!window.AudioWorkletNode && !!window.DecompressionStream && !!window.Worker && WebAssembly.validate(SIMD); } catch { return false; } };

/* ---------- speech files ---------- */
const openStore = async () => { try { return await caches.open(STORE); } catch { return null; } };
const stored = async () => { const c = await openStore(); if (!c) return false; for (const f of FILES) if (!await c.match(f[1])) return false; return true; };
const unzip = buf => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const get = async ([, url, size], onBytes) => {
  const c = await openStore(), old = c && await c.match(url);
  if (old) { const b = await old.arrayBuffer(); if (b.byteLength === size) { onBytes(size); return b; } }
  const r = await fetch(url); if (!r.ok) throw new Error('download');
  const parts = []; let n = 0;
  for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  if (n !== size) throw new Error('download');
  const blob = new Blob(parts);
  // Storage may be full or switched off. The recogniser still works, and is fetched again next time.
  if (c) try { await c.put(url, new Response(blob)); } catch {}
  return blob.arrayBuffer();
};

/* ---------- recogniser ---------- */
let worker = null, loading = null, up = false, turn = 0; const waiting = new Map();
const drop = why => { if (worker) worker.terminate(); worker = null; loading = null; up = false; for (const w of waiting.values()) w.no(new Error(why)); waiting.clear(); };
const load = progress => {
  tell = progress || tell;
  return loading = loading || (async () => {
    let n = 0; const add = k => { n += k; if (tell) tell(Math.min(1, n / TOTAL)); };
    const got = {}; for (const f of FILES) { const b = await get(f, add); got[f[0]] = f[1].endsWith('.gz') ? await unzip(b) : b; }
    worker = new Worker('js/ear-worker.js');
    await new Promise((ok, no) => {
      waiting.set('init', { ok, no });
      worker.onerror = e => { e.preventDefault(); drop('engine'); };
      worker.onmessage = ({ data: m }) => { const k = m.type === 'ready' || m.id === undefined ? 'init' : m.id, w = waiting.get(k); waiting.delete(k); if (w) m.type === 'error' ? w.no(new Error('engine')) : w.ok(m.text); };
      worker.postMessage({ type: 'init', ...got }, Object.values(got));
    });
    up = true;
  })().catch(e => { drop('engine'); throw e; });
};
let tell = null;
const hear = pcm => new Promise((ok, no) => { if (!worker) return no(new Error('engine')); const id = ++turn; waiting.set(id, { ok, no }); worker.postMessage({ type: 'hear', id, pcm }, [pcm.buffer]); });

/* ---------- sound ---------- */
const TAP = "registerProcessor('tap',class extends AudioWorkletProcessor{process(i){const c=i[0][0];if(c)this.port.postMessage(c.slice());return true}})";
const join = parts => { const a = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { a.set(p, i); i += p.length; } return a; };
const to16k = async (a, rate) => {
  const off = new OfflineAudioContext(1, Math.ceil(a.length / rate * RATE), RATE), b = off.createBuffer(1, a.length, rate), s = off.createBufferSource();
  b.copyToChannel(a, 0); s.buffer = b; s.connect(off.destination); s.start(); return (await off.startRendering()).getChannelData(0);
};
// Evens out the volume and puts half a second of quiet around the sound. Single short words need both.
const frame = (a, times) => {
  let top = 0; for (const v of a) top = Math.max(top, Math.abs(v));
  const gain = top ? Math.min(30, .9 / top) : 1, pad = RATE / 2, gap = Math.round(RATE * .35), out = new Float32Array(2 * pad + times * a.length + (times - 1) * gap);
  for (let t = 0; t < times; t++) for (let i = 0, o = pad + t * (a.length + gap); i < a.length; i++) out[o + i] = a[i] * gain;
  return out;
};
// enough(guesses) says whether the first try is good enough. If not, the same sound is tried twice in a row.
const understand = async (a, enough) => {
  const first = await hear(frame(a, 1)), got = first ? [first] : [];
  if (a.length < RATE * 3 && !(got.length && enough && enough(got))) { const again = await hear(frame(a, 2)); if (again) got.push(again); }
  return got;
};

/* ---------- recording ---------- */
let plain = false; // some devices give silence unless the browser does its own sound processing
const listen = (done, { enough, state = () => {} } = {}) => {
  let over = false, stopNow = null, stream = null; const ctx = new AudioContext(); // made during the tap, as Safari requires
  const close = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (ctx.state !== 'closed') ctx.close().catch(() => {}); };
  const end = (got, problem) => { if (over) return; over = true; close(); done(got, problem); };
  (async () => {
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: plain || { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { return end([], /NotFound|Overconstrained/.test(e.name) ? 'audio-capture' : /NotAllowed|Security/.test(e.name) ? 'not-allowed' : 'unknown'); }
    if (over) return close();
    const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    if (ctx.state === 'suspended') await ctx.resume();
    if (over) return;
    const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, 'tap'), rate = ctx.sampleRate, parts = [];
    let n = 0, floor = 1, from = -1, last = 0, loud = 0, sum = 0, count = 0, busy = false, got = [], top = 0, recent = [];
    // A pause ends it only if words were heard. A click, such as AirPods make when they switch on, is not the learner's answer: keep listening.
    const piece = (a, b) => join(parts).slice(Math.max(0, Math.floor(a)), Math.ceil(b)), recognise = async a => understand(await to16k(a, rate), enough);
    await new Promise((ok, no) => {
      const guard = setTimeout(ok, 12000), finish = () => { clearTimeout(guard); ok(); }; stopNow = finish;
      node.port.onmessage = ({ data: c }) => {
        parts.push(c); n += c.length; for (const v of c) sum += v * v; count += c.length;
        if (count < rate * .03) return;
        const level = Math.sqrt(sum / count), len = count; sum = count = 0;
        floor = Math.min(floor * 1.01 + 1e-6, Math.max(level, 1e-4));
        // A steady sound for over a second is the room or the microphone, not speech: speech goes up and down.
        recent.push(level); if (recent.length > 40) recent.shift();
        if (from >= 0 && recent.length === 40 && Math.max(...recent) < 2.5 * Math.min(...recent)) { floor = recent.reduce((a, v) => a + v) / 40; from = -1; loud = 0; }
        // Once someone speaks, much quieter than that counts as a pause, so sound in the background does not keep it going.
        top = from >= 0 || loud ? Math.max(top, level) : 0;
        if (level > Math.max(.006, floor * 3.5, from >= 0 ? top * .2 : 0)) { loud += len; last = n; if (from < 0 && loud > rate * .09) from = Math.max(0, n - loud - rate * .3); } else if (from < 0) loud = 0;
        const t = n / rate; if (t > 10 || from < 0 && !busy && t > 7) return finish();
        if (from >= 0 && !busy && n - last > rate * .9) {
          const a = piece(from, last + rate * .25); from = -1; loud = 0; busy = true;
          recognise(a).then(g => { busy = false; if (g.length && !over) { got = g; finish(); } }, no);
        }
      };
      src.connect(node); state('listening');
    });
    node.port.onmessage = null; close(); if (over) return;
    if (!got.length) {
      if (!parts.some(p => p.some(v => Math.abs(v) > 1e-4))) { plain = !plain; return end([], 'no-speech'); }
      state('checking');
      if (from >= 0) got = await recognise(piece(from, last + rate * .25));
      if (!got.length && n > rate * .2) got = await recognise(join(parts)); // too quiet or too noisy to tell where the word was
    }
    end(got, got.length ? '' : 'no-speech');
  })().catch(() => end([], 'engine'));
  return { stop: () => stopNow && stopNow(), abort: () => { over = true; if (stopNow) stopNow(); close(); } };
};
window.EAR = { can, stored, load, listen, ready: () => up, MB: Math.round(TOTAL / 1e6) };
})();
