/* Screens, sound, saved progress and the lesson player. */
{
const { words, units, alphabet } = COURSE, E = ENGINE;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mark = s => esc(s).replace(/\*([^*]+)\*/g, '<mark>$1</mark>');
const bare = s => s.replace(/\*/g, '');
const pic = (p, cls = '') => `<img class="pic ${cls}" src="img/${E.picFile(p)}" alt="" data-p="${esc(p)}">`;
// A new picture with no file yet falls back to the plain emoji.
addEventListener('error', e => { const i = e.target; if (i.dataset && i.dataset.p) { const s = document.createElement('span'); s.className = i.className + ' emo'; s.textContent = i.dataset.p; i.replaceWith(s); } }, true);

/* ---------- Točka the Dalmatian ---------- */
const mascot = (mood = 'happy') => `<svg class="dog" viewBox="0 0 120 130" aria-hidden="true">
<path d="M26 130c0-26 12-40 34-40s34 14 34 40z" fill="#fff" stroke="#c9d3dc" stroke-width="2"/><ellipse cx="42" cy="121" rx="7" ry="5" fill="#2b2f36"/><circle cx="81" cy="117" r="4" fill="#2b2f36"/>
<path d="M60 12c26 0 37 17 37 39 0 25-16 41-37 41S23 76 23 51c0-22 11-39 37-39z" fill="#fff" stroke="#c9d3dc" stroke-width="2"/>
<path d="M36 17C18 12 6 28 8 49c1 14 9 20 16 15 8-6 5-30 12-47z" fill="#2b2f36"/><path d="M84 17c18-5 30 11 28 32-1 14-9 20-16 15-8-6-5-30-12-47z" fill="#2b2f36"/>
<circle cx="62" cy="22" r="5" fill="#2b2f36"/><circle cx="51" cy="29" r="2.600" fill="#2b2f36"/><circle cx="87" cy="70" r="3.500" fill="#2b2f36"/><circle cx="31" cy="73" r="2.500" fill="#2b2f36"/>
${mood === 'sad' ? '<path d="M37 40l12-4M83 40l-12-4" stroke="#2b2f36" stroke-width="3" stroke-linecap="round"/>' : ''}
<ellipse cx="45" cy="49" rx="7" ry="8.500" fill="#2b2f36"/><ellipse cx="75" cy="49" rx="7" ry="8.500" fill="#2b2f36"/><circle cx="47.500" cy="46" r="2.600" fill="#fff"/><circle cx="77.500" cy="46" r="2.600" fill="#fff"/>
<ellipse cx="60" cy="62" rx="8.500" ry="6" fill="#2b2f36"/><ellipse cx="58" cy="60" rx="2.500" ry="1.400" fill="#7b838d"/>
${mood === 'sad' ? '<path d="M51 80q9-8 18 0" fill="none" stroke="#2b2f36" stroke-width="3" stroke-linecap="round"/>' : '<path d="M47 70q13 20 26 0z" fill="#2b2f36"/><path d="M53 76q7-4 14 0-3 14-7 14t-7-14z" fill="#ff6f86"/>'}
<g><path d="M30 91q30 16 60 0l3 10q-33 17-66 0z" fill="#fff"/><path d="M30 91l8 3.500-1 5-8.500-3zM47 97.300l9 1.400v5l-9-1zM65 98.700l9-1.700 1 5-10 1.700zM82 94.500l8-3.500 1.500 5-8.500 3.500zM37 99.500l10 3.200v5l-11-2.700zM56 103.700l9 0v5.200l-9 0zM75 102l8-2.500 1.500 5.500-9.500 2.600z" fill="#e3263b"/></g></svg>`;

/* ---------- saved progress (kept in this browser, and on the laptop when it can be reached) ---------- */
const KEY = 'bok-croatian-v1', { DAILY, clean, merge, tidyName, nameKey } = SYNC;
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return stored = false; } };

/* People: everyone who types a name gets their own progress in this browser.
 * The first person has id '' and keeps the original key, so older progress is never lost. */
const PEOPLE = 'bok-croatian-people', LAST = 'bok-croatian-last', PLACE = 'bok-croatian-lesson', TAB = 'bok-croatian-tab';
const people = () => { const x = read(PEOPLE); return (Array.isArray(x) ? x : []).filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && tidyName(p.name)); };
const keyOf = (base, id) => id ? base + ':' + id : base;
let S, me = null, lastV = {}, stored = true;
const load = p => { me = p; try { if (p) sessionStorage.setItem(TAB, p.id); else sessionStorage.removeItem(TAB); } catch {} const id = p ? p.id : ''; S = clean(read(keyOf(KEY, id))); const v = read(keyOf(LAST, id)); lastV = v && typeof v === 'object' ? v : {}; };
const save = () => { write(keyOf(KEY, me ? me.id : ''), S); pushSoon(); };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Progress from before names existed, which nobody has claimed yet.
const unclaimed = () => !people().some(p => !p.id) && Object.keys(clean(read(KEY)).srs).length > 0;

/* The laptop: serve.js keeps everyone's progress in one file, so a name works on every device.
 * Without it (file opened directly, public website, laptop off) this browser's copy is used alone. */
// On GitHub Pages there is no laptop to look for.
const online = /\.github\.io$/.test(location.hostname);
let laptop = false, behind = false, pushTimer;
const call = async (what, body) => {
  if (online || !/^http/.test(location.protocol)) throw new Error('no server');
  const c = new AbortController(), t = setTimeout(() => c.abort(), 4000);
  try {
    const r = await fetch('api/' + what, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c.signal } : { signal: c.signal });
    if (r.status === 410) return { gone: true };
    if (!r.ok) throw new Error('status ' + r.status);
    const x = await r.json(); laptop = true; return x;
  } catch (e) { laptop = false; throw e; } finally { clearTimeout(t); }
};
const edit = (id, change) => write(PEOPLE, people().map(p => p.id === id ? { ...p, ...change } : p));
const dropLocal = id => { write(PEOPLE, people().filter(p => p.id !== id)); try { localStorage.removeItem(keyOf(KEY, id)); localStorage.removeItem(keyOf(LAST, id)); localStorage.removeItem(keyOf(PLACE, id)); } catch {} };
// Send one person's progress. The laptop adds it to what it has and answers with the combined copy.
const push = async p => {
  const now = people().find(x => x.id === p.id) || p, mine = me && me.id === p.id;
  const x = await call('save', { name: now.name, add: !now.synced, progress: mine ? S : clean(read(keyOf(KEY, p.id))) });
  if (x.gone) { dropLocal(p.id); if (me && me.id === p.id) { load(null); S = clean(); toast(`${p.name} was removed on another device.`); L = null; go('learn'); showWho(); } return; }
  edit(p.id, { synced: true });
  if (me && me.id === p.id) { const old = JSON.stringify(S); S = merge(S, x.progress); write(keyOf(KEY, p.id), S); if (JSON.stringify(S) !== old && !L && tab !== 'me' && $('#lesson').hidden && !openStep) draw(true); }
  else write(keyOf(KEY, p.id), merge(read(keyOf(KEY, p.id)), x.progress));
};
const pushNow = () => { clearTimeout(pushTimer); const p = me; if (!p) return; push(p).then(() => { behind = false; showSaved(); }, () => { behind = true; showSaved(); }); };
const pushSoon = () => { clearTimeout(pushTimer); if (me) pushTimer = setTimeout(pushNow, 600); };
// Bring this browser's list of people in line with the laptop's.
const pullAll = async () => {
  const x = await call('people'); if (!Array.isArray(x.people)) { laptop = false; return; }
  const there = new Map(x.people.map(p => [nameKey(p.name), p]));
  for (const p of people()) if (p.synced && !there.has(nameKey(p.name))) { dropLocal(p.id); if (me && me.id === p.id) { load(null); S = clean(); L = null; go('learn'); showWho(); } }
  const here = new Set(people().map(p => nameKey(p.name)));
  for (const [k, p] of there) if (!here.has(k)) { const id = newId(); write(PEOPLE, [...people(), { id, name: p.name, synced: true }]); write(keyOf(KEY, id), clean(p.progress)); }
  for (const p of people()) { const s = there.get(nameKey(p.name)); if (s && !(me && me.id === p.id)) write(keyOf(KEY, p.id), merge(read(keyOf(KEY, p.id)), s.progress)); }
  for (const p of people()) if (!p.synced || (me && me.id === p.id)) await push(p);
};
const savedText = () => !stored && !laptop ? 'This browser is not letting the site save progress. Copy a backup below before you close the page.'
  : online ? 'Saved in this browser only. To carry on with another device, use Backup below.'
  : laptop ? 'Saved on the laptop. Type the same name on your other devices to carry on there.'
  : 'Saved on this device only for now. It joins the copy on the laptop once the laptop can be reached.';
const showSaved = () => { const n = $('#saved'); if (n) n.textContent = savedText(); };
setInterval(() => { if (behind && !document.hidden) pushNow(); }, 30000);
document.addEventListener('visibilitychange', () => { if (me) pushNow(); });
// After a refresh, stay with the person this tab was using.
let tabId = null; try { tabId = sessionStorage.getItem(TAB); } catch {}
const sameTab = people().find(p => p.id === tabId);
load(sameTab || people()[0] || null);
const day = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const today = () => S.days[day()] || 0;
const streak = () => { let n = 0, o = today() ? 0 : -1; while (S.days[day(o)]) { n++; o--; } return n; };
const steps = units.flatMap(u => [...u.lessons.map(l => l.id), 'check-' + u.id]);
const nextStep = () => steps.find(s => !S.done[s]);
const isOpen = s => S.open || S.done[s] || s === nextStep();
const metWords = () => Object.keys(S.srs).filter(k => k.startsWith('w:') && words[k.slice(2)]).map(k => k.slice(2));
const dueCount = () => Object.values(S.srs).filter(x => x.d <= Date.now()).length;

/* ---------- sound ---------- */
// The site has its own recordings (sound/, named by js/sound.js). The device's own Croatian voice, if any, stands in when one cannot be played.
const player = new Audio(); let turn = 0;
const synth = window.speechSynthesis;
let voice = null, voices = [];
const findVoice = () => { try { voices = synth ? synth.getVoices() : []; } catch { voices = []; } voice = ['hr', 'bs'].map(l => voices.find(v => v.lang.toLowerCase().startsWith(l))).find(Boolean) || null; };
findVoice(); if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', findVoice);
const hush = () => { turn++; player.pause(); if (synth) synth.cancel(); };
const deviceSpeak = (text, slow) => {
  findVoice();
  if (!voice) return toast('This sound could not be played. Check the internet and try again.');
  const u = new SpeechSynthesisUtterance(bare(text)); u.lang = voice.lang; u.voice = voice; u.rate = slow ? .55 : .9; synth.speak(u);
};
const speak = (text, slow) => {
  hush(); const mine = turn;
  player.onerror = () => { if (mine === turn) deviceSpeak(text, slow); };
  player.src = SOUND.file(text); player.defaultPlaybackRate = player.playbackRate = slow ? .65 : 1;
  // Refused when nothing has been tapped yet, such as after a refresh: the learner taps the speaker instead.
  const p = player.play(); if (p) p.catch(() => {});
};
const sayBtn = (t, cls = '') => `<button class="say ${cls}" data-say="${esc(bare(t))}" aria-label="Hear ${esc(bare(t))}">${pic('🔊')}</button>`;

/* ---------- listening to the learner ---------- */
// Best: the site's own recogniser (js/ear.js), always set to Croatian, with the sound kept on the device.
// Older browsers, or the file opened directly: the browser's own recogniser, if it has one.
// Browsers allow the microphone only on https or on the computer itself. Elsewhere, such as an iPad
// on the home network, the learner uses the microphone key of the device's own keyboard instead.
const own = EAR.can();
const Recog = () => window.SpeechRecognition || window.webkitSpeechRecognition;
let micFailed = '', ear = null;
const canListen = () => (own || !!Recog()) && window.isSecureContext && !micFailed;
const stopEar = () => { if (ear) { const e = ear; ear = null; try { e.abort(); } catch {} } };
// Calls done(list of guesses, problem) once.
const listen = (done, enough, state) => {
  stopEar(); hush();
  if (own) {
    const mine = EAR.listen((got, problem) => { if (ear === mine) ear = null; if (/not-allowed|audio-capture/.test(problem)) micFailed = problem; done(got, problem); }, { enough, state });
    ear = mine; return;
  }
  const r = new (Recog())(); let got = [], problem = '', over = false;
  const end = () => { if (over) return; over = true; clearTimeout(limit); const mine = ear === r; if (mine) ear = null; if (mine || problem) done(got, problem); };
  const limit = setTimeout(() => { try { r.stop(); } catch {} setTimeout(end, 1500); }, 8000);
  r.lang = 'hr-HR'; r.maxAlternatives = 5; r.interimResults = false; r.continuous = false;
  r.onresult = e => { got = [...e.results].flatMap(x => [...x].map(a => a.transcript)); try { r.stop(); } catch {} };
  r.onerror = e => { if (e.error !== 'aborted') problem = e.error || 'unknown'; if (/not-allowed|audio-capture|language-not-supported/.test(problem)) micFailed = problem; };
  r.onend = end; ear = r;
  try { r.start(); } catch { problem = 'unknown'; end(); }
};
const PROBLEMS = { 'no-speech': "I didn't hear anything. Tap and try again.", network: 'Speech checking needs the internet, and it could not be reached. You can carry on.', 'not-allowed': 'The microphone is blocked for this site. Allow it in the browser, or use your keyboard microphone below.', 'audio-capture': 'No microphone was found.', download: 'The speech files did not finish downloading. Check the internet and tap again.', engine: 'Speech checking could not start on this device. Tap to try again, or carry on.', 'language-not-supported': 'This browser cannot recognise Croatian.' };
const problemText = p => PROBLEMS[p] || (/not-allowed/.test(p) ? 'This browser is not letting the site recognise speech.' : 'That did not work. Tap and try again.');
let toastTimer; const toast = m => { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = '', 3500); };

/* ---------- main screens ---------- */
const TABS = [['learn', 'Learn', '🏠'], ['practice', 'Practice', '🏋️'], ['words', 'Words', '📚'], ['guide', 'Grammar', '📖'], ['me', 'Me', '👤']];
let tab = 'learn', openStep = null;
const bar = (n, of) => `<div class="bar"><i style="width:${Math.min(100, Math.round(n / of * 100))}%"></i></div>`;
const stats = () => `<span title="Day streak">${pic('🔥')}<b>${streak()}</b><span class="sr"> day streak</span></span><span title="Total points">${pic('⭐')}<b>${S.xp}</b><span class="sr"> points</span></span>`;
const whoBtn = () => me ? `<button class="who" data-who aria-label="${esc(me.name)}, switch person">${pic('👤')}<b>${esc(me.name)}</b></button>` : '';

/* A backup for when the recordings will not play: how to get a Croatian voice on the device.
 * Windows voices work in Chrome, Edge and Firefox. Edge also brings its own, over the internet. */
const UA = navigator.userAgent, onEdge = /Edg\//.test(UA), onWindows = /Windows/.test(UA), onMac = /Macintosh/.test(UA) && !(navigator.maxTouchPoints > 1), onApple = /iPhone|iPad|iPod/.test(UA) || /Macintosh/.test(UA) && !onMac;
const ADD_VOICE = '<li>Open the Windows Start menu and choose Settings.</li><li>Choose Time &amp; language, then Speech.</li><li>Under Manage voices, choose Add voices.</li><li>Search for Croatian, tick it and choose Add. Wait for it to finish.</li>';
const VOICE_HELP = [
  ['Windows PC: Edge', onWindows && onEdge, '<p>Edge comes with Croatian voices, so there is nothing to install. They need the internet.</p><ol class="help"><li>Check that the PC is online.</li><li>Open this site in Edge and wait a few seconds.</li><li>Tap Test the voice. If it is silent, reload the page and try again.</li></ol>'],
  ['Windows PC: Chrome', onWindows && !onEdge && !/Firefox/.test(UA), `<p>Quickest: open this site in Edge instead. To keep using Chrome, add the voice to Windows:</p><ol class="help">${ADD_VOICE}<li>Close every Chrome window, then open this site again.</li></ol>`],
  ['Windows PC: Firefox', onWindows && /Firefox/.test(UA), `<p>Quickest: open this site in Edge instead. To keep using Firefox, add the voice to Windows:</p><ol class="help">${ADD_VOICE}<li>Close every Firefox window, then open this site again.</li></ol>`],
  ['iPhone or iPad', onApple, '<ol class="help"><li>Open Settings, then Accessibility.</li><li>Open the spoken content section, then Voices.</li><li>Choose Croatian and download a voice.</li><li>Close the browser fully, then open this site again.</li></ol>'],
  ['Mac', onMac, '<ol class="help"><li>Open System Settings, then Accessibility.</li><li>Open the spoken content section, then System voice, then Manage Voices.</li><li>Choose Croatian and download a voice.</li><li>Quit the browser, then open this site again.</li></ol>'],
];
const voiceHelp = () => `<p>The Croatian voice is built in, so there is nothing to install. It is made by a computer.</p><button class="btn ghost" data-say="${SOUND.TEST}">Test the voice</button>
    <h3>No sound?</h3><ol class="help"><li>Turn up the volume, and check that this browser tab is not muted.</li><li>Check the internet, then reload the page.</li><li>Still nothing? Add a Croatian voice to your device as a backup:</li></ol>
    ${[...VOICE_HELP].sort((a, b) => b[1] - a[1]).map(([name, here, html]) => `<details class="fix"><summary>${name}${here ? ' (this one)' : ''}</summary>${html}</details>`).join('')}`;

const screens = {
  learn() {
    let n = 0;
    return `<header class="top"><b class="brand">Bok!</b>${whoBtn()}${stats()}</header>` + units.map((u, ui) => {
      const nodes = [...u.lessons.map(l => [l.id, l.title, l.icon]), ['check-' + u.id, 'Unit review', '🏆']];
      return `<section class="unit ${u.color}"><div class="banner"><div><p>Unit ${ui + 1}</p><h2>${esc(u.title)}</h2><span>${esc(u.sub)}</span></div><button class="btn ghost" data-guide="${u.id}">Grammar</button></div>
      <div class="path">${nodes.map(([id, title, icon], i) => {
        const open = isOpen(id), done = S.done[id], cur = id === nextStep(), off = [0, 1, 1.5, 1, 0][i % 5] * (ui % 2 ? -1 : 1); n++;
        return `<div class="step" style="--off:${off}">${cur ? '<span class="start">Start</span>' : ''}
          <button class="node ${done ? 'done' : ''} ${open ? '' : 'locked'} ${cur ? 'cur' : ''}" data-step="${id}" aria-expanded="${openStep === id}" aria-label="${esc(title)}${done ? ', finished' : open ? '' : ', locked'}">${pic(open ? icon : '🔒')}</button>
          ${openStep === id ? `<div class="pop"><h3>${esc(title)}</h3><p>${open ? (id.startsWith('check') ? (done ? 'Finished. Go again for more points.' : '12 or so mixed questions from this unit.') : done ? (E.unseen(id, S.srs).length ? 'Finished. Go again to learn different words.' : 'Finished, with every word in it. Go again for more points.') : `${Math.min(...E.byId[id].parts.map(p => p.words.length))} or more new words, about 5 minutes. The words change each time you start.`) : 'Finish the lessons above to open this one.'}</p>${open ? `<button class="btn white" data-go="${id}">${done ? 'Practice again' : 'Start'}</button>` : ''}</div>` : ''}</div>`;
      }).join('')}<div class="pal" style="--side:${ui % 2 ? 1 : -1}">${mascot()}</div></div></section>`;
    }).join('') + `<p class="end">More units can be added any time. Ask your family which words they use at home.</p>`;
  },
  practice() {
    const total = Object.keys(S.srs).length, due = dueCount();
    return `<h1>Practice</h1>` + (total ? `<div class="hero">${mascot()}<div><h2>${due ? `${due} ${due === 1 ? 'thing is' : 'things are'} ready to review` : "You're all caught up"}</h2><p>Words you know well come back less often. Ones you missed come back today.</p><button class="btn" data-review>${due ? 'Start review' : 'Practice anyway'}</button></div></div>
    <div class="box talkcard"><h2>Speaking practice</h2><p>Say up to 8 words you have met, and have each one checked.</p><button class="btn ghost" data-talk>${pic('🎤')} Start speaking</button></div>
    <h2>Your strongest and weakest words</h2><div class="rows">${metWords().sort((a, b) => S.srs['w:' + a].b - S.srs['w:' + b].b).map(w => `<div class="row">${pic(words[w][2])}<div><b>${esc(words[w][0])}</b><span>${esc(words[w][1])}</span></div><span class="pips" aria-label="Strength ${S.srs['w:' + w].b} of 6">${[1, 2, 3, 4, 5, 6].map(i => `<i class="${i <= S.srs['w:' + w].b ? 'on' : ''}"></i>`).join('')}</span></div>`).join('')}</div>`
      : `<div class="hero">${mascot()}<div><h2>Nothing to review yet</h2><p>Finish your first lesson, and its words will show up here when it is time to see them again.</p><button class="btn" data-go="${steps[0]}">Start the first lesson</button></div></div>`);
  },
  words() {
    const met = new Set(metWords());
    return `<h1>Words</h1><input id="find" type="search" placeholder="Search in Croatian or English" aria-label="Search words" autocomplete="off">` + units.map(u => `<section class="group"><h2>${esc(u.title)}</h2><div class="cards">${u.lessons.flatMap(l => l.words).map(w => { const [hr, en, p, g] = words[w]; return `<button class="card word ${met.has(w) ? '' : 'new'}" data-say="${esc(hr)}" data-find="${esc((hr + ' ' + hr.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd') + ' ' + en).toLowerCase())}">${pic(p)}<b>${esc(hr)}</b><span>${esc(en)}</span><small>${esc(E.sounds(hr))}${g ? ` · ${{ m: 'masculine', f: 'feminine', n: 'neuter' }[g]}` : ''}</small></button>`; }).join('')}</div></section>`).join('') + `<p id="none" hidden>No words match that search.</p>`;
  },
  guide() {
    return `<h1>Easy grammar</h1><p class="lead">One idea per card. Tap any example to hear it.</p>
    <details class="abc"><summary>The 30 letters and their sounds</summary><div class="letters">${alphabet.map(([a, b]) => `<button data-say="${a}"><b>${a}</b><span>${esc(b)}</span></button>`).join('')}</div></details>` + units.map(u => `<section class="group ${u.color}" id="g-${u.id}"><h2>${esc(u.title)}</h2><div class="tips">${u.lessons.map(l => `<article class="tip"><h3>${esc(l.tip.title)}</h3><p>${esc(l.tip.text)}</p>${tipRows(l.tip)}</article>`).join('')}</div></section>`).join('');
  },
  me() {
    return `<h1>${me ? esc(me.name) : 'Me'}</h1><div class="pick"><button class="btn" data-who>Switch person</button>${me ? '<button class="btn ghost" data-forget>Remove this person</button>' : ''}</div><div class="tiles"><div>${pic('🔥')}<b>${streak()}</b><span>day streak</span></div><div>${pic('⭐')}<b>${S.xp}</b><span>points</span></div><div>${pic('💬')}<b>${metWords().length}</b><span>words met</span></div><div>${pic('🏆')}<b>${steps.filter(s => S.done[s]).length}/${steps.length}</b><span>steps finished</span></div></div>
    <p class="note" id="saved">${savedText()}</p>
    <h2>Daily goal</h2><div class="pick">${DAILY.map(g => `<button class="btn ${S.goal === g ? '' : 'ghost'}" data-goal="${g}" aria-pressed="${S.goal === g}">${g} points</button>`).join('')}</div>
    <h2>Lesson order</h2><label class="switch"><input type="checkbox" id="open" ${S.open ? 'checked' : ''}><span>Unlock every lesson, so I can skip ahead</span></label>
    <h2>Croatian voice</h2><div id="voice">${voiceHelp()}</div>
    <h2>Speaking</h2><p>${canListen() ? own ? `Tap the microphone in a lesson, allow it, and say the word. It always listens for Croatian, and your voice stays on this device. The first time, it downloads ${EAR.MB} MB, so use Wi-Fi.` : 'This browser can check your speech. Tap the microphone in a lesson, and allow it when the browser asks.' : 'The microphone button does not work here, so use the microphone key on your keyboard instead. It types what you say, and the lesson checks it.'}</p>
    ${canListen() ? '' : '<ul class="help"><li>iPhone or iPad: Settings, General, Keyboard. Turn on Enable Dictation, then open Keyboards and add Croatian.</li><li>In a speaking question, tap the box, hold the globe key, choose Croatian (Hrvatski), then tap the microphone key.</li><li>On the laptop, open http://localhost:8080 in Chrome or Edge to get the microphone button.</li></ul>'}
    ${own && canListen() ? `<h3>Good to know about the microphone button</h3><ul class="help"><li>Wait until the button says <b>Listening…</b> before you speak. This can take a moment, above all with AirPods or other wireless earphones.</li><li>It should stop by itself after you finish. If it keeps listening, tap the button again. Your answer still counts.</li><li>If it says it didn't hear anything, tap and try again. That is never a mistake.</li><li>Pause videos and music first. It can pick up other voices.</li><li>The first time, it may say <b>Ready! Tap and speak.</b> once the download is done. Tap it again to start.</li></ul>` : ''}
    <h2>Backup</h2><p>${online ? 'To move to another device: copy' : 'For a device that cannot reach the laptop. Copy'} the backup, then paste it into this box on the other device.</p>
    <textarea id="backup" rows="4" aria-label="Backup text" spellcheck="false" autocapitalize="off"></textarea><div class="pick"><button class="btn" data-backup>Create backup</button><button class="btn ghost" data-restore>Restore from this text</button></div>
    <h2>Start over</h2><button class="btn ghost" data-reset>Erase my progress</button>
    <p class="credit">© 2026 Fernando Cossich Jr. All rights reserved, except for these parts made by others. Pictures by Twemoji, licensed CC BY 4.0. Lettering in Nunito, SIL Open Font License. The Croatian voice is computer-made, with Supertonic 3 by Supertone (OpenRAIL-M). Speech recognition by <a href="https://github.com/dkaraush/tinyasr" target="_blank" rel="noopener">tinyasr</a>, Apache License 2.0, trained mainly on YODAS (CC BY 3.0), with Silero VAD (MIT). This is an independent project, not connected with Duolingo.</p>`;
  },
};
const tipRows = t => `<div class="egs">${t.rows.map(([hr, en, p]) => `<button data-say="${esc(bare(hr))}">${pic(p)}<span><b lang="hr">${mark(hr)}</b><i>${esc(en)}</i></span></button>`).join('')}</div>`;

const draw = (keep) => {
  $('#nav').innerHTML = `<div class="logo">${mascot()}<b>Bok!</b></div>` + TABS.map(([id, name, p]) => `<button data-tab="${id}" ${tab === id ? 'aria-current="page"' : ''}>${pic(p)}<span>${name}</span>${id === 'practice' && dueCount() ? '<i class="dot"></i>' : ''}</button>`).join('');
  $('#main').className = tab; $('#main').innerHTML = `<div class="inner">${screens[tab]()}</div>`;
  const tips = E.all.filter(l => S.done[l.id]), t = (tips.length ? tips[tips.length - 1] : E.all[0]).tip;
  $('#side').innerHTML = `${whoBtn()}<div class="box stats">${stats()}</div><div class="box"><h3>Daily goal</h3>${bar(today(), S.goal)}<p>${today() >= S.goal ? 'Goal reached. Bravo!' : `${today()} of ${S.goal} points today`}</p></div><div class="box"><h3>Review</h3><p>${dueCount() ? `${dueCount()} ready now` : 'Nothing waiting'}</p><button class="btn ghost" data-tab="practice">Open practice</button></div><div class="box"><h3>${esc(t.title)}</h3>${tipRows(t)}</div>`;
  if (!keep) scrollTo(0, 0);
};
const go = (t, keep) => { tab = screens[t] ? t : 'learn'; openStep = null; draw(keep);
  // Some embedded viewers refuse address changes. The site works without them.
  try { if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab); } catch {}
 };
addEventListener('hashchange', () => { if (!L) go(location.hash.slice(1)); });

const dialog = (html, buttons) => { const d = document.createElement('dialog'); d.innerHTML = `${html}<div class="pick">${buttons.map(([t, , c], i) => `<button class="btn ${c || ''}" data-i="${i}">${t}</button>`).join('')}</div>`; document.body.append(d); d.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { if (d.close) d.close(); else d.remove(); const f = buttons[b.dataset.i][1]; if (f) f(); } }; d.onclose = () => d.remove(); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); };

/* ---------- who is learning? ---------- */
const showWho = () => {
  const list = people(), old = unclaimed();
  $('#lesson').hidden = false; document.body.classList.add('busy');
  $('#lesson').innerHTML = `<div class="stage"><div class="done-card whos">${mascot()}<h1>Who is learning?</h1>${list.length ? `<div class="people">${list.map(p => { const s = clean(read(keyOf(KEY, p.id))), n = steps.filter(x => s.done[x]).length; return `<button class="opt" data-person="${esc(p.id)}">${pic('👤')}<span><b>${esc(p.name)}</b><small>${s.xp} points, ${n} of ${steps.length} steps finished</small></span></button>`; }).join('')}</div>` : ''}
    <form id="join"><label for="name">${old ? 'There is already progress on this device. Type your name to keep it.' : list.length ? 'New here? Type your name.' : 'Type your name. Your progress is saved under it.'}</label><input id="name" maxlength="30" autocomplete="off" required><button class="btn">${list.length ? 'Add me' : 'Start'}</button></form>
    <p class="credit">${laptop ? 'Progress is saved on the laptop, so your name works on every device at home. There are no passwords, so anyone on your Wi-Fi can open any name.' : 'Progress is saved on this device. There are no passwords, so anyone using it can open any name.'}</p></div></div>`;
};
const enter = p => { load(p); pushNow(); $('#lesson').hidden = true; $('#lesson').innerHTML = ''; document.body.classList.remove('busy'); go('learn'); toast(resume() ? 'Back where you left off.' : `Bok, ${p.name}!`); };
const join = raw => {
  const name = tidyName(raw), list = people(), old = unclaimed(); if (!name) return;
  // Typing a name that exists opens that person's progress again.
  let p = list.find(x => nameKey(x.name) === nameKey(name));
  if (p && old) { write(keyOf(KEY, p.id), merge(read(keyOf(KEY, p.id)), read(KEY))); try { localStorage.removeItem(KEY); } catch {} }
  if (!p) { p = { id: list.some(x => !x.id) ? newId() : '', name }; write(PEOPLE, [...list, p]); }
  enter(p);
};
const forget = async () => {
  const p = people().find(x => x.id === me.id) || me; clearTimeout(pushTimer);
  if (p.synced) try { await call('remove', { name: p.name }); } catch { return toast('The laptop cannot be reached, so nothing was removed. Try again when it is on.'); }
  dropLocal(p.id); load(null); if (people().length) S = clean(); go('learn'); showWho();
};
document.addEventListener('submit', e => { if (e.target.id === 'join') { e.preventDefault(); join($('#name').value); } });

/* ---------- lesson player ---------- */
let L = null; // { id, q, i, good, bad, state, total, right }
/* The lesson in progress is kept too, so a refresh or a closed browser returns to the same question. */
const keepPlace = () => write(keyOf(PLACE, me ? me.id : ''), { id: L.id, i: L.i + (L.checked ? 1 : 0), right: L.right, said: L.said, total: L.total || 0, seen: [...L.seen], q: L.q.map(q => q.t === 'tip' ? { t: 'tip', of: q.l.id } : q) });
const dropPlace = () => { try { localStorage.removeItem(keyOf(PLACE, me ? me.id : '')); } catch {} };
const resume = () => {
  const x = read(keyOf(PLACE, me ? me.id : '')); if (!me || !x) return false;
  try {
    const q = x.q.map(q => q.t === 'tip' ? { t: 'tip', l: E.byId[q.of] } : q);
    if (!q.length || !(x.i >= 0)) throw new Error('empty');
    L = { id: x.id, q, i: x.i, right: x.right, said: x.said || 0, total: x.total, missed: 0, seen: new Set(x.seen), checked: false };
    $('#lesson').hidden = false; document.body.classList.add('busy');
    if (L.i < q.length) show(); else finish();
    return true;
  } catch { quit(); return false; } // the course changed since: that lesson starts again
};
const begin = (id, q) => { if (!q.length) return; L = { id, q, i: 0, right: 0, said: 0, missed: 0, seen: new Set(), checked: false }; $('#lesson').hidden = false; document.body.classList.add('busy'); show(); };
// Remembers the last version of each lesson. Kept apart from progress, so starting over still brings different words.
const start = id => {
  if (id.startsWith('check-')) return begin(id, E.checkpoint(id.slice(6), true, S.srs));
  const recent = Array.isArray(lastV[id]) ? lastV[id] : [], v = E.pickVersion(id, S.srs, recent); lastV[id] = [...recent.filter(x => x !== v), v];
  write(keyOf(LAST, me ? me.id : ''), lastV);
  begin(id, E.lesson(id, true, S.srs, v));
};
const quit = () => { stopEar(); dropPlace(); L = null; hush(); $('#lesson').hidden = true; document.body.classList.remove('busy'); draw(true); };
const graded = q => !['tip', 'meet', 'speak', 'match'].includes(q.t);
const talkBox = () => canListen() ? `<button class="btn mic" data-mic>${pic('🎤')}<span>Tap and speak</span></button><small id="micnote">${own ? EAR.ready() ? 'Your voice stays on this device.' : `Your voice stays on this device. The first time, this downloads ${EAR.MB} MB, so use Wi-Fi.` : 'Your browser may send the sound to its maker, such as Google or Apple, to recognise it. This site does not keep it.'}</small>`
  : '<label for="spoken">Tap the box, tap the microphone key on your keyboard, and say it.</label><textarea id="spoken" rows="1" lang="hr" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="What you say appears here"></textarea><small>Set your keyboard to Croatian first. Me shows how. Your device may send the sound to its maker to recognise it.</small>';
// Shows what was heard. A miss is never a mistake: devices mishear people too.
const judge = heard => {
  const q = L && L.q[L.i]; if (!q || q.t !== 'speak') return;
  const r = E.hears(heard, q.hr), h = $('#heard'), said = `"${(heard.find(x => E.hears([x], q.hr) === r) || heard[0]).trim().replace(/[.!?…]+$/, '')}"`; h.className = r;
  h.textContent = r === 'yes' ? `Bravo! I heard ${said}.` : r === 'close' ? `Very close! I heard ${said}. Try once more, or carry on.` : `I heard ${said}. Listen again and have another go, or carry on.`;
  if (r === 'yes' && !L.spoke) { L.spoke = true; L.said++; $('#check').textContent = 'Continue'; }
};
const mic = async b => {
  if (L.checked || b.dataset.wait) return;
  if (ear) { try { ear.stop(); } catch {} return; }
  const at = L.i, q = L.q[at], here = () => L && L.i === at && !L.checked && b.isConnected, label = $('span', b) || b, was = label.textContent;
  const tell = p => { const h = $('#heard'); if (h) { h.className = 'no'; h.textContent = problemText(p); } else toast(problemText(p)); };
  if (own && !EAR.ready()) {
    const t = Date.now(); b.dataset.wait = 1; label.textContent = 'Getting ready…';
    try { await EAR.load(part => { if (b.isConnected && b.dataset.wait) label.textContent = part < 1 ? `Downloading… ${Math.floor(part * 100)}%` : 'Getting ready…'; }); }
    catch (e) { delete b.dataset.wait; label.textContent = was; if (here()) tell(e.message === 'engine' ? 'engine' : 'download'); return; }
    delete b.dataset.wait; label.textContent = was; if (!here()) return;
    const n = $('#micnote'); if (n) n.textContent = 'Your voice stays on this device.';
    // After a long wait the learner is no longer ready to speak, so ask for a fresh tap.
    if (Date.now() - t > 2500) { const h = $('#heard'); if (h) { h.className = ''; h.textContent = 'Ready! Tap and speak.'; } else toast('Ready! Tap and speak.'); return; }
  }
  b.classList.add('on'); label.textContent = own ? 'Starting…' : 'Listening…';
  listen((heard, problem) => {
    if (!here()) return;
    b.classList.remove('on'); delete b.dataset.wait; label.textContent = was;
    if (q.t === 'type') {
      if (!heard.length) { if (micFailed) b.remove(); return toast(problemText(problem || 'no-speech')); }
      const a = $('#answer'); a.value = heard.find(x => E.checkText(x, q).ok) || heard[0]; return a.oninput();
    }
    if (heard.length) return judge(heard);
    if (micFailed) { $('.talkback').innerHTML = talkBox(); wireSpoken(); }
    const h = $('#heard'); h.className = 'no'; h.textContent = problemText(problem || 'no-speech');
  }, got => q.t === 'type' ? got.some(x => E.checkText(x, q).ok) : E.hears(got, q.hr) === 'yes', s => { if (!here()) return; if (s === 'listening') label.textContent = 'Listening…'; else { b.classList.remove('on'); b.dataset.wait = 1; label.textContent = 'Checking…'; } });
};
// Already downloaded: start the recogniser quietly, so the first tap is quick.
const warmEar = async () => { if (own && !micFailed && !EAR.ready() && await EAR.stored()) EAR.load().catch(() => {}); };
let spokenTimer; const wireSpoken = () => { const s = $('#spoken'); if (s) s.oninput = () => { clearTimeout(spokenTimer); const v = s.value.trim(); if (!v) return; if (E.hears([v], L.q[L.i].hr) === 'yes') judge([v]); else spokenTimer = setTimeout(() => { if (s.isConnected && s.value.trim()) judge([s.value]); }, 1800); }; };

const ask = (h, sub = '') => `<h1>${h}</h1>${sub}`;
const bubble = html => `<div class="talk">${mascot()}<div class="bubble">${html}</div></div>`;
const hintBtn = '<button class="btn ghost hint" data-hint>Hint</button>';
const KEYS = ['č', 'ć', 'đ', 'š', 'ž'];
const views = {
  tip: q => `<div class="tipcard ${q.l.unit.color}">${mascot()}<h1>${esc(q.l.tip.title)}</h1><p>${esc(q.l.tip.text)}</p>${tipRows(q.l.tip)}</div>`,
  meet: q => ask('New words', '<p>Tap a card to hear it, and say it out loud.</p>') + `<div class="cards meet">${q.ids.map(w => `<button class="card" data-say="${esc(words[w][0])}">${pic(words[w][2])}<b lang="hr">${esc(words[w][0])}</b><span>${esc(words[w][1])}</span><small>sounds like ${esc(E.sounds(words[w][0]))}</small></button>`).join('')}</div>`,
  pic: q => q.way === 'mean'
    ? ask(`What does "<span lang="hr">${esc(words[q.id][0])}</span>" mean?`) + `<div class="ears">${sayBtn(words[q.id][0], 'big')}</div><div class="cards four">${q.opts.map((w, i) => `<button class="card opt" data-opt="${esc(w)}" aria-label="${esc(words[w][1])}">${pic(words[w][2])}<kbd>${i + 1}</kbd></button>`).join('')}</div>`
    : ask(`Which word means "${esc(words[q.id][1])}"?`) + `<div class="ears big-pic">${pic(words[q.id][2])}</div><div class="cards four only-words">${q.opts.map((w, i) => `<button class="card opt" data-opt="${esc(w)}"><b lang="hr">${esc(words[w][0])}</b><kbd>${i + 1}</kbd></button>`).join('')}</div>`,
  listen: q => ask('What do you hear?') + `<div class="ears">${sayBtn(words[q.id][0], 'big')}<button class="say" data-say="${esc(words[q.id][0])}" data-slow aria-label="Hear it slowly">${pic('🐢')}</button></div><div class="cards four">${q.opts.map((w, i) => `<button class="card opt" data-opt="${esc(w)}">${pic(words[w][2])}<b>${esc(words[w][1])}</b><kbd>${i + 1}</kbd></button>`).join('')}</div>`,
  fill: q => ask('Fill in the blank') + bubble(`<p class="hr" lang="hr">${esc(q.f.hr).replace(/_+/, '<u class="gap">&nbsp;</u>')}</p><p>${esc(q.f.en)}</p>`) + `<div class="list">${q.opts.map((o, i) => `<button class="opt" data-opt="${esc(o)}"><b lang="hr">${esc(o)}</b><kbd>${i + 1}</kbd></button>`).join('')}</div>`,
  build: q => ask(q.to === 'hr' ? 'Say this in Croatian' : 'What does this mean?') + bubble(q.to === 'hr' ? `<p>${esc(q.s.en)}</p>` : `${sayBtn(q.s.hr)}<p class="hr" lang="hr">${esc(q.s.hr)}</p>`) + `<div class="line" id="line" aria-label="Your answer"></div><div class="bank">${q.tiles.map((t, i) => `<button class="tile" data-tile="${i}">${esc(t)}</button>`).join('')}</div>${hintBtn}`,
  type: q => ask('Type it in Croatian') + bubble(`${q.pic ? pic(q.pic) : ''}<p>${esc(q.en)}</p>`) + `<p id="hint" lang="hr" aria-live="polite">${q.hint ? esc(E.maskText(q.hr, q.hint)) : ''}</p><textarea id="answer" rows="2" lang="hr" placeholder="Type in Croatian" aria-label="Your answer in Croatian" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea><div class="keys">${KEYS.map(k => `<button class="tile" data-key="${k}">${k}</button>`).join('')}${canListen() ? `<button class="btn ghost mic" data-mic>${pic('🎤')}<span>Say it</span></button>` : ''}${hintBtn}</div>`,
  speak: q => { if (!q.hr) Object.assign(q, { hr: q.s.hr, en: q.s.en }); return ask('Say it out loud') + bubble(`${q.pic ? pic(q.pic) : ''}${sayBtn(q.hr)}<p class="hr" lang="hr">${esc(q.hr)}</p><p>${esc(E.sounds(q.hr))}</p><p>${esc(q.en)}</p>`) + `<div class="talkback">${talkBox()}</div><p id="heard" aria-live="polite"></p><button class="btn ghost quiet" data-quiet>I can't talk right now</button>`; },
  match: q => { q.left = q.left || E.shuffle(q.ids); q.rightSide = q.rightSide || E.shuffle(q.ids); return ask('Match the pairs') + `<div class="pairs"><div>${q.left.map(w => `<button class="opt" data-pair="${w}" data-s="hr" data-word="${esc(words[w][0])}"><b lang="hr">${esc(words[w][0])}</b></button>`).join('')}</div><div>${q.rightSide.map(w => `<button class="opt" data-pair="${w}" data-s="en">${pic(words[w][2])}<b>${esc(words[w][1])}</b></button>`).join('')}</div></div>`; },
};
const show = () => {
  const q = L.q[L.i]; stopEar(); L.checked = false; L.pick = null; L.tiles = []; L.spoke = false; keepPlace();
  const free = ['tip', 'meet', 'speak'].includes(q.t);
  $('#lesson').innerHTML = `<header><button class="x" data-quit aria-label="Leave the lesson">✕</button>${bar(L.i, L.q.length)}</header><div class="stage"><div class="inner q-${q.t}">${q.again ? '<p class="again">One from earlier</p>' : ''}${views[q.t](q)}${q.opts && q.opts.length > 2 ? hintBtn : ''}</div></div><footer id="foot"><div class="msg" aria-live="polite"></div><button class="btn" id="check" ${free ? '' : 'disabled'}>${free ? (q.t === 'speak' ? 'Skip' : 'Continue') : q.t === 'match' ? 'Continue' : 'Check'}</button></footer>`;
  $('.stage').scrollTop = 0;
  if (q.t === 'listen' || q.way === 'mean') speak(words[q.id][0]);
  if (q.t === 'type') { const a = $('#answer'); a.oninput = () => { $('#check').disabled = !a.value.trim(); }; if (matchMedia('(pointer:fine)').matches) a.focus(); }
  if (q.t === 'match') q.leftCount = q.ids.length;
  if (q.t === 'speak') wireSpoken();
  if (q.t === 'speak' || q.t === 'type') warmEar();
  if (q.hint && q.opts) hideWrong(q);
  if (q.hint && q.t === 'type') hintDone(q);
};
/* Hints: a typed answer shows one more letter of each word, a sentence gets its next word,
 * and a choice loses a wrong option. */
const letters = q => Math.max(...q.hr.replace(/\([^)]*\)/g, '').split(/\s+/).map(w => (w.match(/\p{L}/gu) || []).length));
const hintDone = q => { const b = $('[data-hint]'); if (b) { b.textContent = q.hint ? 'Another hint' : 'Hint'; b.disabled = q.t === 'type' ? q.hint >= letters(q) : q.opts ? q.hint >= q.opts.length - 2 : false; } };
const hideWrong = q => { const wrong = q.opts.filter(o => o !== q.a).slice(0, q.hint); $$('.opt[data-opt]').forEach(b => { if (wrong.includes(b.dataset.opt)) { b.disabled = true; b.classList.add('out'); if (L.pick === b.dataset.opt) { L.pick = null; b.classList.remove('sel'); $('#check').disabled = true; } } }); hintDone(q); };
const hint = () => {
  const q = L.q[L.i]; if (L.checked) return;
  q.hint = (q.hint || 0) + 1; keepPlace();
  if (q.t === 'type') { $('#hint').textContent = E.maskText(q.hr, q.hint); hintDone(q); $('#answer').focus({ preventScroll: true }); }
  else if (q.t === 'build') { L.tiles = E.nextTiles(q, L.tiles); drawTiles(); hintDone(q); }
  else hideWrong(q);
};
const drawTiles = () => { const q = L.q[L.i]; $('#line').innerHTML = L.tiles.map(i => `<button class="tile" data-back="${i}">${esc(q.tiles[i])}</button>`).join(''); $$('[data-tile]').forEach(b => { const used = L.tiles.includes(+b.dataset.tile); b.classList.toggle('used', used); b.disabled = used; }); $('#check').disabled = !L.tiles.length; };

const check = () => {
  const q = L.q[L.i];
  if (L.checked || !graded(q)) return next();
  let ok, right = '', note = '', say = '';
  if (q.t === 'pic' || q.t === 'listen') {
    ok = L.pick === q.a; say = words[q.a][0]; right = `${words[q.a][0]} = ${words[q.a][1]}`;
    if (!ok) note = `You picked ${words[L.pick][0]}, which means ${words[L.pick][1]}.`;
  } else if (q.t === 'fill') {
    ok = L.pick === q.a; say = right = q.f.hr.replace(/_+/, q.f.a); note = q.f.why;
  } else {
    const given = q.t === 'build' ? L.tiles.map(i => q.tiles[i]).join(' ') : $('#answer').value;
    const want = q.t === 'build' ? (q.to === 'hr' ? q.s : { hr: q.s.en }) : q;
    const r = E.checkText(given, want); ok = r.ok; right = want.hr; say = q.s ? q.s.hr : q.hr;
    if (r.accents) note = `Watch the special letters: ${want.hr}`;
    if (!ok) note = q.s && q.s.why && (q.t === 'type' || q.to === 'hr') ? q.s.why : q.t === 'type' && !q.s ? `It sounds like ${E.sounds(q.hr)}.` : '';
  }
  if (ok && q.hint && !note) note = 'You used a hint, so this one will come back a little sooner.';
  L.checked = true;
  if (!q.again) { L.total = (L.total || 0) + 1; if (ok && !q.hint) L.right++; }
  // Only the first try in a lesson moves an item, so a retry cannot hide a mistake.
  if (!L.seen.has(q.k)) { L.seen.add(q.k); S.srs[q.k] = E.schedule(S.srs[q.k], ok, Date.now(), !!q.hint); }
  else if (!ok) S.srs[q.k] = E.schedule(S.srs[q.k], false, Date.now());
  save();
  if (!ok) L.q.push({ ...q, again: true, hint: 0, opts: q.opts && E.shuffle(q.opts), tiles: q.tiles && E.shuffle(q.tiles) });
  keepPlace();
  $$('.stage .opt,.stage .tile,#answer,[data-hint],[data-mic]').forEach(b => { b.disabled = true; if (b.dataset.opt === q.a && q.a) b.classList.add('good'); else if (b.dataset.opt && b.dataset.opt === L.pick) b.classList.add('bad'); });
  if (q.t === 'fill') $('.gap').textContent = q.f.a;
  // Now that it is answered, show picture, word and meaning together.
  if (q.t === 'pic') $$('.opt[data-opt]').forEach(b => { const w = words[b.dataset.opt]; if (b.dataset.opt === q.a || b.dataset.opt === L.pick) { b.removeAttribute('aria-label'); b.innerHTML = `${q.way === 'mean' ? pic(w[2]) : ''}<b lang="hr">${esc(w[0])}</b><span>${esc(w[1])}</span>`; } });
  const f = $('#foot'); f.className = ok ? 'good' : 'bad';
  $('.msg', f).innerHTML = `${mascot(ok ? 'happy' : 'sad')}<div><b>${ok ? ['Odlično!', 'Bravo!', 'Super!', 'Točno!'][Math.floor(Math.random() * 4)] : 'Not quite. The answer is:'}</b>${ok ? '' : `<p class="ans">${esc(right)}</p>`}${note ? `<p>${esc(note)}</p>` : ''}</div>`;
  $('#check').textContent = 'Continue'; $('#check').disabled = false; $('#check').focus({ preventScroll: true });
  speak(say);
};
const next = () => { L.i++; if (L.i < L.q.length) show(); else finish(); };
const finish = () => {
  stopEar(); dropPlace();
  const talk = !L.total; // speaking practice only
  const perfect = L.total > 0 && L.right === L.total, xp = talk && !L.said ? 0 : 10 + (perfect ? 5 : 0), before = today();
  S.xp += xp; S.days[day()] = before + xp; if (L.id !== 'review') S.done[L.id] = (S.done[L.id] || 0) + 1; save();
  const hit = before < S.goal && today() >= S.goal, pct = L.total ? Math.round(L.right / L.total * 100) : 100;
  $('#lesson').innerHTML = `<div class="stage"><div class="done-card">${mascot()}<h1>${perfect ? 'Perfect lesson!' : talk ? 'Speaking finished!' : L.id === 'review' ? 'Review finished!' : 'Lesson finished!'}</h1><div class="tiles"><div>${pic('⭐')}<b>+${xp}</b><span>points</span></div>${talk ? `<div>${pic('🎤')}<b>${L.said}/${L.q.length}</b><span>said well</span></div>` : `<div>${pic('🎯')}<b>${pct}%</b><span>right first time</span></div>`}<div>${pic('🔥')}<b>${streak()}</b><span>day streak</span></div></div>${hit ? `<p>You reached your goal of ${S.goal} points today.</p>` : ''}</div></div><footer id="foot"><div class="msg"></div><button class="btn" data-end id="check">Continue</button></footer>`;
  $('#check').focus({ preventScroll: true });
};
const pair = b => {
  const q = L.q[L.i], other = $('.pairs .sel');
  if (b.dataset.s === 'hr') speak(b.dataset.word);
  if (!other || other.dataset.s === b.dataset.s) { if (other) other.classList.remove('sel'); if (other !== b) b.classList.add('sel'); return; }
  other.classList.remove('sel');
  if (other.dataset.pair === b.dataset.pair) { [b, other].forEach(x => { x.classList.add('good'); x.disabled = true; }); if (!--q.leftCount) { $('#check').disabled = false; $('#check').focus({ preventScroll: true }); } }
  else [b, other].forEach(x => { x.classList.add('bad'); setTimeout(() => x.classList.remove('bad'), 500); });
};

/* ---------- one listener for every button ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.say !== undefined) return speak(d.say, 'slow' in d);
  if (d.tab) return go(d.tab);
  if (d.step) { openStep = openStep === d.step ? null : d.step; draw(true); const p = $('.pop'); if (p) p.scrollIntoView({ block: 'nearest' }); const n = $(`[data-step="${d.step}"]`); if (n) n.focus({ preventScroll: true }); return; }
  if (d.go) { openStep = null; return start(d.go); }
  if ('review' in d) return begin('review', E.review(S.srs, Date.now(), true));
  if ('talk' in d) return begin('review', E.speaking(S.srs));
  if (d.guide) { go('guide'); $('#g-' + d.guide).scrollIntoView(); return; }
  if ('who' in d) return showWho();
  if (d.person !== undefined) { const p = people().find(x => x.id === d.person); return p ? enter(p) : showWho(); }
  if ('forget' in d) return dialog(`<h2>Remove ${esc(me.name)}?</h2><p>All of ${esc(me.name)}'s progress is erased${online ? ' from this browser' : ', on the laptop too'}. This cannot be undone.</p>`, [['Remove', forget, 'danger'], ['Keep', null, 'ghost']]);
  if (d.goal) { S.goal = +d.goal; S.t = Date.now(); save(); return draw(true); }
  if ('backup' in d) { const t = $('#backup'); t.value = JSON.stringify(S); t.focus(); t.select(); const c = navigator.clipboard; if (c) c.writeText(t.value).then(() => toast('Backup copied'), () => toast('Copy the selected text')); else toast('Copy the selected text'); return; }
  if ('restore' in d) { let x; try { x = JSON.parse($('#backup').value); if (x.v !== 1) throw 0; } catch { return toast('That is not a complete backup. Copy all of the text and try again.'); }
    return dialog('<h2>Replace the progress on this device?</h2><p>The backup takes its place.</p>', [['Replace', () => { S = { ...clean(x), r: Date.now() }; save(); draw(); toast('Progress restored'); }], ['Cancel', null, 'ghost']]); }
  if ('reset' in d) return dialog('<h2>Erase all your progress?</h2><p>Your streak, points and reviews go back to zero. This cannot be undone.</p>', [['Erase', () => { S = { ...clean(), r: Date.now() }; save(); draw(); }, 'danger'], ['Keep it', null, 'ghost']]);
  if (!L) return;
  if ('quit' in d) return L.i ? dialog('<h2>Leave this lesson?</h2><p>You will start it from the beginning next time.</p>', [['Keep learning', null], ['Leave', quit, 'ghost']]) : quit();
  if ('end' in d) return quit();
  if ('mic' in d) return mic(b);
  if ('quiet' in d) { L.q = L.q.filter((q, i) => i < L.i || q.t !== 'speak'); toast('No more speaking in this lesson.'); return L.i < L.q.length ? show() : finish(); }
  if ('hint' in d) return hint();
  if (b.id === 'check') return check();
  if (d.opt !== undefined) { $$('.opt.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); L.pick = d.opt; $('#check').disabled = false; const q = L.q[L.i]; if (q.t === 'pic' && q.way !== 'mean') speak(words[d.opt][0]); return; }
  if (d.pair) return pair(b);
  if (d.tile !== undefined) { L.tiles.push(+d.tile); const q = L.q[L.i]; if (q.to === 'hr') speak(q.tiles[d.tile]); return drawTiles(); }
  if (d.back !== undefined) { L.tiles = L.tiles.filter(i => i !== +d.back); return drawTiles(); }
  if (d.key) { const a = $('#answer'); a.setRangeText(d.key, a.selectionStart, a.selectionEnd, 'end'); a.focus(); a.oninput(); }
});
document.addEventListener('keydown', e => {
  if (!L || $('dialog[open]')) return;
  if (e.key === 'Enter') { const c = $('#check'); if (e.target.closest('button') && e.target !== c) return; e.preventDefault(); if (c && !c.disabled && !e.repeat) c.click(); }
  else if (/^[1-4]$/.test(e.key) && e.target.tagName !== 'TEXTAREA') { const o = $$('.opt[data-opt]')[e.key - 1]; if (o && !o.disabled) o.click(); }
});
document.addEventListener('change', e => { if (e.target.id === 'open') { S.open = e.target.checked; S.t = Date.now(); save(); } });
document.addEventListener('input', e => { if (e.target.id !== 'find') return; const v = e.target.value.toLowerCase().trim(); let n = 0; $$('.group').forEach(g => { let any = 0; $$('.word', g).forEach(w => { w.hidden = !w.dataset.find.includes(v); if (!w.hidden) any++; }); g.hidden = !any; n += any; }); $('#none').hidden = n > 0; });

go(location.hash.slice(1));
if (people().length !== 1 && !sameTab) showWho();
else if (resume()) toast('Back where you left off.');
pullAll().then(() => {
  // Refresh the list of names if it is on screen, but never while someone is typing.
  const n = $('#name'), typed = n && n.value;
  if ($('#join')) { const f = document.activeElement === n; showWho(); if (typed) $('#name').value = typed; if (f) $('#name').focus(); }
  showSaved();
}).catch(() => { behind = true; showSaved(); });
if (tab === 'learn' && steps.some(s => S.done[s])) { const c = $('.node.cur'); if (c) c.scrollIntoView({ block: 'center' }); }
}
