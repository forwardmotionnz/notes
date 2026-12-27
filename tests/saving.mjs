/* What the suites about saving share: two devices, two tabs, a signal that comes and goes, answers that wait, fail or are lost. */
import * as H from './harness.mjs';
export const API = 'https://api.github.com/**', BROKER = 'https://broker.test/**', PHONE = { viewport: { width: 390, height: 760 }, touch: true }, CORS = { 'access-control-allow-origin': '*' };
export const said = p => H.status(p), text = p => p.evaluate(() => editor?.getValue()), path = p => p.evaluate(() => current?.path || null), footer = p => p.textContent('#note-save-status');
export const until = async (p, act, ms = 6000) => { for (let i = 0; i < ms / 50; i++) { if (await act()) return true; await p.waitForTimeout(50); } return false; };
export const at = (p, x) => p.waitForFunction(x => current?.path === x && !opening, x, { timeout: 6000 }).then(() => true, () => false), go = async (p, x) => { await p.evaluate(x => { openFile(x); }, x); return at(p, x); };
export const drafts = p => p.evaluate(() => Object.fromEntries([localStorage, sessionStorage].flatMap(s => Object.keys(s).filter(k => k.startsWith('notes.draft')).map(k => [k.split(':').pop(), JSON.parse(s.getItem(k)).text]))));
// Each of two tabs knows what the other one has written down, and has been told of it. How soon a browser passes that on is up to it, in the order in which it was written (https://html.spec.whatwg.org/multipage/webstorage.html#concept-storage-broadcast); a person who goes from one to the other is slower.
const told = async (from, to) => {
  const mark = String(Math.random()); await to.evaluate(mark => { addEventListener('storage', e => { if (e.newValue === mark) window.told = mark; }, true); }, mark);
  await from.evaluate(mark => { localStorage.setItem('tests.told', mark); localStorage.removeItem('tests.told'); }, mark); return until(to, () => to.evaluate(mark => window.told === mark, mark));
};
export const bothKnow = async (a, b) => await until(b, async () => { const [x, y] = [await drafts(a), await drafts(b)].map(d => JSON.stringify(Object.entries(d).sort())); return x === y; }) && await told(a, b) && await told(b, a);
export const tabs = p => p.evaluate(() => [...document.querySelectorAll('#note-tabs span')].map(s => s.textContent)), none = x => !Object.keys(x).length;
// As somebody types: at the end of the note, a key at a time.
export const type = async (p, words) => { await p.evaluate(() => { if (inPreview()) readView(false); editor.focus(); const ta = document.getElementById('cm-stub'); ta.setSelectionRange(ta.value.length, ta.value.length); }); await p.keyboard.type(words); };
// The waits made short: two seconds after the last key, and ten or thirty between two tries. A request keeps its thirty seconds: an answer held back here is waited for, however slow the machine.
export const quick = p => p.evaluate(() => { AUTOSAVE_MS = 200; const later = window.setTimeout0 = window.setTimeout; window.setTimeout = (f, ms, ...x) => later(f, (ms === 1e4 || ms === 3e4) && !/abort/.test(f) ? 600 : ms, ...x); });
export const saved = p => p.waitForFunction(() => !saving && !saveAgain.size && !Object.keys(pinBusy).length && !checking && treeState === 'ok' && !opening, null, { timeout: 15000 }).then(() => H.settle(p, 200));
export async function tab(c) { const p = await H.page(c); p.setDefaultTimeout(8000); await p.waitForFunction(() => treeState === 'ok' && !pinScanning, null, { timeout: 20000 }); await quick(p); return p; }
export async function device(files, opts = {}) { const gh = H.fakeGitHub({ files: { ...files }, ...opts.gh }), c = await H.context(gh, opts); await opts.before?.(c, gh); const p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p, opts.sign); await p.waitForFunction(() => treeState === 'ok' && !pinScanning, null, { timeout: 20000 }); await H.settle(p, 200); await quick(p); return { gh, c, p }; }
export async function hold(c, match, what = API) { // the answers wait until free()
  let through = false; const waiting = []; await c.route(what, async r => { if (!through && match(r.request())) await new Promise(go => waiting.push(go)); return r.fallback().catch(() => {}); });
  return { get n() { return waiting.length; }, free() { through = true; waiting.splice(0).forEach(go => go()); }, again() { through = false; } };
}
export const real = p => p.evaluate(() => { window.setTimeout = window.setTimeout0; }), forget = p => p.evaluate(async () => { readCache.clear(); copied.clear(); await caches.delete('padgit-notes'); copyBox = null; });   // the usual waits again; no text on the device
export async function gates(c, what) { const list = []; await c.route(API, async r => { if (what(r.request())) await new Promise(go => list.push(go)); return r.fallback().catch(() => {}); }); return list; }   // each answer waits for its own turn: list[n]()
export const slow = (c, ms) => c.route(API, async r => { const d = ms(r.request()); if (d) await new Promise(go => setTimeout(go, d)); return r.fallback().catch(() => {}); });
export async function noSignal(c) { let off = true; for (const what of [API, BROKER]) await c.route(what, r => off ? r.abort() : r.fallback()); return { back() { off = false; }, lost() { off = true; } }; }
export const agent = { name: 'an agent' }, moves = (gh, from, to, edit = x => x) => { gh.files[to] = edit(gh.files[from]); delete gh.files[from]; gh.touch('Tidy up', agent); };
export const reading = file => r => r.method() === 'GET' && decodeURIComponent(r.url()).includes('/contents/' + file), putting = r => r.method() === 'PUT', asking = r => r.method() === 'GET' && /\/repos\/[^/]+\/[^/?]+$/.test(r.url());
// The next `k` requests of a kind fail; or they reach GitHub, are done there, and only the answer is lost.
export async function fails(c, match, status = 502) { let left = 0, n = 0; await c.route(API, r => left > 0 && match(r.request()) ? (left--, n++, r.fulfill({ status, headers: CORS, body: 'Bad gateway' })) : r.fallback()); return { next(k = 1) { left = k; }, get n() { return n; } }; }
export async function lose(c, match) { let left = 0, n = 0; await c.route(API, r => left > 0 && match(r.request()) ? (left--, n++, c.answers['api.github.com']({ request: () => r.request(), fulfill: () => r.abort() })) : r.fallback()); return { next(k = 1) { left = k; }, get n() { return n; } }; }
export const edits = (gh, file, edit) => { gh.files[file] = edit(gh.files[file]); gh.touch('Agent: ' + file, agent); }, listing = r => r.method() === 'GET' && /\/git\/trees\//.test(r.url());
// Such a request reaches GitHub and is done there; no answer ever comes, and the page goes on waiting for it.
export async function mute(c, match) { let left = 0, n = 0; await c.route(API, async r => { if (!(left > 0 && match(r.request()))) return r.fallback(); left--; n++; await c.answers['api.github.com']({ request: () => r.request(), fulfill: async () => {} }); }); return { next(k = 1) { left = k; }, get n() { return n; } }; }
export const killed = p => p.close({ runBeforeUnload: false }), signal = p => p.evaluate(() => { dispatchEvent(new Event('online')); });   // as when a phone takes the page out of memory; the signal is back
// GitHub's answers may be some seconds behind what was written. For `ms` after a save lands (or after hide), that file on the branch is answered as before it, and with `list` its commits too.
// One commit never changes: a file read at one ("The name of the commit/branch/tag") is answered as it is there (https://docs.github.com/en/rest/repos/contents#get-repository-content).
// Writes are judged by what is really there. `n` counts the answers from the past. hide(file, 3) shows it as it was three commits ago; after show() every answer is the newest.
export async function behind(c, gh, ms, list) {
  const old = {}; let on = true, n = 0; const hide = (file, ago = 0) => { const history = gh.history.slice(0, gh.history.length - ago); old[file] = { was: ago ? history.at(-1).files[file] : gh.files[file], history, until: Date.now() + ms }; };
  await c.route(API, r => {
    const q = r.request(), u = new URL(q.url()), commits = /\/commits$/.test(u.pathname), file = commits ? list && u.searchParams.get('path') : decodeURIComponent(/\/contents\/(.+)/.exec(u.pathname)?.[1] || ''), o = old[file]; if (!file) return r.fallback();
    if (q.method() === 'PUT') { if (on && !(o && Date.now() < o.until)) hide(file); return r.fallback(); }
    if (q.method() !== 'GET' || !o || Date.now() >= o.until || !commits && gh.history.some(x => x.sha === u.searchParams.get('ref'))) return r.fallback();
    n++; const { history } = gh, now = gh.files[file], had = file in gh.files; if (o.was === undefined) delete gh.files[file]; else gh.files[file] = o.was; if (commits) gh.history = o.history;
    const done = c.answers['api.github.com'](r); gh.history = history; if (had) gh.files[file] = now; else delete gh.files[file]; return done;   // it reads the files and the history at once
  });
  return { stop() { on = false; }, show() { on = false; for (const file in old) delete old[file]; }, hide, get n() { return n; } };
}
// Only the list of commits is behind: from hide() until show() it is answered as it was then.
export async function unlisted(c, gh) {
  let was = null, n = 0; await c.route(API, r => { if (!was || !/\/commits\?/.test(r.request().url())) return r.fallback(); n++; const now = gh.history; gh.history = was; const done = c.answers['api.github.com'](r); gh.history = now; return done; });
  return { hide() { was = gh.history.slice(); }, show() { was = null; }, get n() { return n; } };
}
// Each scene on its own: one that comes to a halt is a failure by its name, and the next ones run.
export const scenes = t => async (name, f) => { try { await f(); } catch (e) { t.check(name + ': runs to its end', false, String(e.message).split('\n')[0] + ' ' + (/\w[\w-]*\.test\.mjs:\d+:\d+/.exec(e.stack) || '')); } };
// The three notes somebody writes in: the day's, a new one, and one that was there. Each with how it is opened and the first words for it.
export const today = async p => { await p.evaluate(() => { todayNote(); }); await until(p, async () => /\d{4}-\d\d-\d\d\.md$/.test(await path(p) || '')); }, NEW = p => H.newNote(p, 'Idea').then(() => at(p, 'Idea.md')), OLD = p => go(p, 'A.md');
export const KINDS = [['Today', today, 'Buy milk'], ['a new note', NEW, 'my idea'], ['a note that was there', OLD, 'first']], AGENT = 'Agent: the plumber comes at ten.', FILES = { 'A.md': '# A\n\n', 'B.md': '# B\n' };
export const times = (all, x) => (all || '').split(x).length - 1, better = x => x.replace(/milk|idea|first/, w => 'good ' + w), clear = async p => !await p.evaluate(() => !!current?.conflict) && none(await drafts(p)) && !/onflict|same place/.test(await said(p));
