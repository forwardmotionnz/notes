/* N67: Padgit itself opens without a signal. sw.js keeps the page and its libraries; everything else passes it by.
   The server itself is slow, in trouble or gone here, not a route in between, so that WebKit can say the same as Chromium (setSite in harness.mjs);
   it also stands for GitHub and the broker (elsewhere and relay there). */
import * as H from './harness.mjs'; import { readFileSync } from 'fs';
const t = H.suite('app-offline'); await H.start();
const FILES = { 'Quince.md': '# Quince\n\nwords of the quince\n\n- [ ] one\n', 'Garden/Beds.md': '# Beds\n\nbeans and peas\n' };
const CDN = 'https://cdnjs.cloudflare.com/', LIBS = H.APP().replace('127.0.0.1', 'localhost').replace('/notes/', '/libs/'), near = text => H.elsewhere(text.replaceAll(CDN, LIBS));   // the libraries' host: another origin, on this server
const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8'), NAMED = [...read('index.html').matchAll(/(?:src|href)="(https:\/\/cdnjs[^"]+)"/g)].map(m => m[1]);
// Counts what sw.js writes and what it answers.
const WATCH = `let puts = 0; const answered = [], put = Cache.prototype.put, respond = FetchEvent.prototype.respondWith; addEventListener("message", e => e.source.postMessage({ puts, answered }));
Cache.prototype.put = function (...a) { puts++; return put.apply(this, a); }; FetchEvent.prototype.respondWith = function (r) { answered.push(this.request.url); return respond.call(this, r); };\n`;
/* now: how the site answers: 'ok', 'gone' (not at all, as without a signal), 'slow' (once let go), 'half' (the page begins, and stops there), 'cut' (it begins,
   and the connection breaks), 'end' (the same, but the site did not say how much there is, so no browser can tell), or a number (that error). libs: the same for the
   libraries, or a function of the path that gives an answer or nothing. sw: put before sw.js, or 404. asked: what was asked for; own: by sw.js itself. */
// One answer for each connection: when one that is used again is gone, the network part of Playwright's WebKit for Linux falls over now and then
// (seen here in 11 of 20 runs side by side, and in none of 10 like this), and all it kept goes with it.
const site = {}; H.setSite(async (req, res) => {
  res.setHeader('Connection', 'close');
  const path = new URL(req.url, H.APP()).pathname, lib = path.startsWith('/libs/'), say = (status, contentType, body, headers) => { res.writeHead(status, { 'Content-Type': contentType, ...headers }); res.end(body); return true; };
  site.asked.push({ path, lib, own: req.headers['sec-fetch-dest'] === 'empty', from: req.headers.referer || '' });
  if ((lib ? site.libs : site.now) === 'gone') { req.socket.destroy(); return true; }
  if (path.startsWith('/host/')) { await H.relay(site.on, req, res); return true; }   // GitHub and the broker: there while the site is, slow or not
  if (lib) { const a = typeof site.libs === 'function' && site.libs(path) || H.library(path); return say(a.status || 200, a.contentType || 'application/javascript', a.body, { 'access-control-allow-origin': '*' }); }
  if (typeof site.now === 'number') return say(site.now, 'text/html', '<title>The site says no</title>'); if (site.now === 'slow') await site.gate;
  if (['half', 'cut'].includes(site.now) && path === '/notes/') { const page = near(read('index.html')); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': Buffer.byteLength(page) }); res.write(page.slice(0, 120000)); if (site.now === 'cut') setTimeout(() => req.socket.destroy(), 300); return true; }
  if (site.now === 'end' && path === '/notes/') { req.socket.end('HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nConnection: close\r\n\r\n' + near(read('index.html')).slice(0, 120000)); return true; }
  if (path.endsWith('/sw.js')) return site.sw === 404 ? say(404, 'text/plain', 'no') : say(200, 'text/javascript', WATCH + site.sw + near(read('sw.js'))); return false;
});
const version = n => H.setPageEdit(html => near(html.replace('<title>Padgit', `<title>Padgit ${n}`))), title = p => p.title();
/* One device, signed in, with the app kept. */
async function device({ files = FILES, sign = true, how, sw = '' } = {}) {
  Object.assign(site, { now: 'ok', libs: 'ok', sw, asked: [] }); const gh = H.fakeGitHub({ files: { ...files } }), c = site.on = await H.context(gh, { workers: true, deploy: { broker: H.atHost('broker.test') } });
  const p = await H.page(c); p.setDefaultTimeout(8000); if (sign) { await H.signIn(p, how); await p.waitForFunction(() => treeState === 'ok'); if (!how && !sw) await ready(p); } return { gh, c, p };
}
async function until(p, fn, arg) { for (let i = 0; i < 160; i++) { if (await p.evaluate(fn, arg).catch(() => false)) return true; await p.waitForTimeout(50); } return false; }
// Kept: the page (with these words in it) and its libraries.
const ready = (p, words = '') => until(p, async words => { for (const n of await caches.keys()) if (n.startsWith('padgit-app')) { const page = await (await caches.open(n)).match(document.baseURI.split(/[?#]/)[0]); if (page && (await page.text()).includes(words)) return true; } }, words);
const box = p => p.evaluate(async () => { const out = {}; for (const n of await caches.keys()) out[n.replace(/ .*/, '')] = (await (await caches.open(n)).keys()).map(k => k.url); return out; }), libs = async p => { let all; for (let i = 0; i < 60 && !all; i++) { all = (await box(p))['padgit-app']; if (!all) await p.waitForTimeout(50); } return (all || []).filter(u => /marked/.test(u)).join(); };   // under load WebKit names the cache a moment late
const did = p => p.evaluate(() => new Promise(done => { navigator.serviceWorker.onmessage = e => done(e.data); navigator.serviceWorker.ready.then(r => r.active.postMessage('')); }));
const opened = (p, path) => p.waitForFunction(path => current?.path === path && !opening, path).then(() => true, () => false), started = p => p.evaluate(() => navigator.serviceWorker.getRegistrations().then(r => r.length)), list = p => p.waitForFunction(() => window.cfg && treeState === 'ok');

{ // What is kept, and that nothing of the person is.
  version(1); const { c, p } = await device(), all = (await box(p))['padgit-app'] || [];
  t.check('the page and each library it names are kept, and nothing else', NAMED.length === 6 && all.length === 7 && NAMED.every(u => all.includes(near(u))) && all.includes(H.APP()), JSON.stringify(all));
  t.check('and the page gives each its hash where sw.js looks for it', [...read('index.html').matchAll(/"(https:\/\/cdnjs[^"\s]+)" integrity="sha384-[^"]+"/g)].map(m => m[1]).join() === NAMED.join());
  await p.evaluate(() => openFile('Quince.md')); await opened(p, 'Quince.md'); await p.reload(); await opened(p, 'Quince.md'); await H.settle(p, 400);
  const inside = await p.evaluate(async () => { const b = await caches.open((await caches.keys()).find(n => n.startsWith('padgit-app'))), out = []; for (const k of await b.keys()) { const r = await b.match(k); out.push([r.url, await r.text()]); } return { all: JSON.stringify(out), token: cfg.token, page: out.find(x => x[1].includes('<title>'))[0] }; }), found = [inside.token, 'Quince', 'words of the', 'obsidian-vault'].filter(w => inside.all.includes(w));
  t.check('no sign-in, no name of a note and no word of one is in it', inside.token.length > 5 && !found.length, String(found.length)); t.check('nor the address the page was asked for by', inside.page === '', inside.page);
  // Without a signal: nothing answers, neither the site, nor GitHub, nor the host of the libraries.
  site.now = site.libs = 'gone'; await p.reload(); t.check('without a signal Padgit opens, at the last note', await opened(p, 'Quince.md') && /words of the quince/.test(await p.textContent('#preview')), await p.textContent('#status').catch(() => 'no page'));
  t.check('with its libraries: Preview, and the editor', await p.evaluate(() => !!window.marked && !!window.DOMPurify && !!window.CodeMirror && inPreview())); t.check('and says what this is', /kept on this device/.test(await H.status(p)), await H.status(p));
  await H.preview(p, 'Garden/Beds.md'); await p.fill('#filter', 'beans'); await p.press('#filter', 'Enter'); await p.waitForFunction(() => !searching && matched); t.check('other notes open, and a search finds', (await p.textContent('#preview')).includes('beans and peas') && (await H.rows(p)).some(r => /Beds/.test(r)), JSON.stringify(await H.rows(p)));
  const q = await c.newPage(); await q.goto(H.APP() + '#note=' + encodeURIComponent(JSON.stringify(['roldaof', 'obsidian-vault', 'main', 'Garden/Beds.md']))).catch(() => {}); t.check('a new tab opens too, at the note its address names', await opened(q, 'Garden/Beds.md'), q.url()); await q.close();
  await p.goto(H.APP() + 'index.html').catch(() => {}); t.check('and by the name of the page', await p.waitForFunction(() => window.cfg && signedIn()).then(() => true, () => false)); site.now = site.libs = 'ok'; await p.reload(); await list(p); const bad = p.errors.filter(e => !/Failed to load resource/.test(e)); t.check('no page errors', !bad.length, bad.join(' | ')); await c.close();   // the browser itself says what it could not reach
}
{ // A new version of the app.
  version(1); const { c, p } = await device(); t.check('(version 1)', await title(p) === 'Padgit 1'); version(2); await p.reload(); t.check('a new version is there at the next launch', await title(p) === 'Padgit 2', await title(p)); t.check('and is the one kept', await ready(p, 'Padgit 2')); site.now = 'gone'; await p.reload(); t.check('also without a signal', await title(p) === 'Padgit 2', await title(p));
  // A slow answer: the page kept here after three seconds; what arrives later is for the next time.
  let go; site.gate = new Promise(r => { go = r; }); site.now = 'slow'; version(3); const began = Date.now(); await p.reload({ timeout: 9000, waitUntil: 'commit' }).catch(() => {}); await list(p); const took = Date.now() - began;   // not "load": Safari's engine waits with that for the manifest, which is slow too
  t.check('a site that does not answer is waited for three seconds, no longer', await title(p) === 'Padgit 2' && took > 2500 && took < 6500, `${await title(p)} ${took}`); go(); t.check('and what it said then is kept for the next time', await ready(p, 'Padgit 3')); site.now = 'gone'; await p.reload(); t.check('(it is)', await title(p) === 'Padgit 3', await title(p));
  for (const [now, words] of [['half', 'stops in the middle of the page'], ['cut', 'breaks off in the middle of it'], ['end', 'breaks off, and the browser cannot tell']]) { site.now = now; await p.reload({ timeout: 9000, waitUntil: 'commit' }).catch(() => {}); await list(p).catch(() => {}); t.check(`a connection that ${words}: the page kept here, whole`, await title(p) === 'Padgit 3' && await p.evaluate(() => !!window.cfg && treeState === 'ok').catch(() => false), await title(p).catch(e => e.message)); }
  site.now = 503; await p.reload(); t.check('a site in trouble: the page kept here', await title(p) === 'Padgit 3', await title(p)); site.now = 404; await p.reload(); t.check('one that is no longer there says so', await title(p) === 'The site says no', await title(p));
  site.now = 'ok'; await p.reload(); await list(p); t.check('neither was kept', await ready(p, 'Padgit 3')); await c.close();
}
{ // A new version with another library.
  version(1); const { c, p } = await device(), other = { ...H.library(NAMED.find(u => /marked/.test(u))) }, only = a => path => /18\.0\.99/.test(path) && a; H.setPageEdit(html => near(html.replace('<title>Padgit', '<title>Padgit 2').replace(/https:\/\/cdnjs[^"\s]+marked[^"\s]+/g, u => u.replace('18.0.14', '18.0.99'))));
  for (const [name, answer] of [['cannot be had', { status: 404, body: 'no' }], ['is not the one the page asks for', { body: 'window.marked = "not this one";' }]]) {
    site.libs = only(answer); await p.reload(); await list(p); await H.settle(p, 500); site.now = 'gone'; await p.reload(); await H.settle(p, 200);
    t.check(`a library that ${name}: the version before stays, whole`, await title(p) === 'Padgit 1' && await p.evaluate(() => typeof window.marked === 'object') && /18\.0\.14/.test(await libs(p)) && !/18\.0\.99/.test(await libs(p)), await title(p) + ' ' + await libs(p)); site.now = 'ok';
  }
  site.libs = only(other); await p.reload(); t.check('once it can be had, the new version is kept with it, and the old one goes', await ready(p, 'Padgit 2') && await until(p, async () => { for (const n of await caches.keys()) if (n.startsWith('padgit-app')) return !(await (await caches.open(n)).keys()).some(k => k.url.includes('18.0.14')); }) && /18\.0\.99/.test(await libs(p)), await libs(p));
  site.now = 'gone'; await p.reload(); t.check('and opens without a signal', await title(p) === 'Padgit 2' && await p.evaluate(() => typeof window.marked === 'object')); await c.close();
}
{ // What passes by.
  version(1); const { c, p, gh } = await device(); await p.reload(); await list(p); await H.preview(p, 'Quince.md'); await H.tick(p, 'one'); await H.settle(p, 600); const mine = u => u.split('#')[0] === H.APP() || u.startsWith(LIBS);
  let from = (await did(p)).answered; t.check('only the page and its libraries are answered from here, nothing of GitHub', from.length >= 7 && from.every(mine), JSON.stringify([...new Set(from)])); t.check('a tick is saved as ever', /\[x\] one/.test(gh.files['Quince.md']));
  const other = await H.page(c, H.APP() + 'docs/guide.html'); await other.goto(H.APP() + '?demo'); await other.waitForFunction(() => window.cfg); t.check('(the demo)', await other.evaluate(() => DEMO)); from = (await did(p)).answered; t.check('other pages of the site and the demo are left to the site', from.every(mine) && !from.some(u => /guide|demo/.test(u)), JSON.stringify(from.filter(u => !mine(u)))); await other.close();
  // Signing out and in again, through GitHub and back.
  await p.click('#btn-settings'); await Promise.all([p.waitForNavigation(), p.click('#f-forget')]); await p.waitForFunction(() => window.cfg && !signedIn()); await H.settle(p, 400); const left = await box(p);
  t.check('Sign out: the notes go; what stays is the app, with nothing of the person', !left['padgit-notes'] && left['padgit-app']?.length === 7 && !JSON.stringify(left).includes('Quince'), JSON.stringify(left)); const page = await p.evaluate(async () => { for (const n of await caches.keys()) for (const k of await (await caches.open(n)).keys()) if (/Quince|obsidian-vault|gh[uor]_\w/.test(await (await (await caches.open(n)).match(k)).text())) return k.url; return ''; }); t.check('(looked through)', page === '', page);
  await H.signIn(p); await list(p); await H.settle(p, 300); from = (await did(p)).answered; t.check('signing in again, through GitHub and back, passes by', !from.some(u => /[?&](code|state)=/.test(u)) && site.asked.length > 0 && await p.evaluate(() => signedIn()), JSON.stringify(from.filter(u => /\?/.test(u)))); t.check('and its address is not kept', !/code=|state=/.test(JSON.stringify(await box(p)))); await c.close();
}
{ // Where nothing is to be kept, it does not start.
  for (const [name, args] of [['the sign-in screen', { sign: false }], ['Forget me when I close the browser', { how: { remember: false } }]]) { const { c, p } = await device(args); await H.settle(p, 500); t.check(`not started: ${name}`, await started(p) === 0 && !(await box(p))['padgit-app'], JSON.stringify(await box(p))); await c.close(); }
  const { c, p } = await device({ sign: false }); await p.goto(H.APP() + '?demo'); await list(p); await H.settle(p, 400); t.check('not started: the demo', await started(p) === 0 && !Object.keys(await box(p)).length);
  await p.evaluate(() => localStorage.setItem('notes.nocopy', '1')); await p.goto(H.APP()); await H.signIn(p); await list(p); await H.settle(p, 500); t.check('not started: the copy turned off', await started(p) === 0 && !Object.keys(await box(p)).length, JSON.stringify(await box(p))); await c.close();
}
{ // No more asked for, or written, than is new; and a new sw.js is the one that works from then on.
  version(1); const { c, p } = await device(), own = () => site.asked.filter(a => a.lib && a.own && !a.from).map(a => a.path), first = (await did(p)).puts; site.asked = []; await p.reload(); await H.settle(p, 400); t.check('the same page again: nothing is written', first === 7 && (await did(p)).puts === 7, `${first} then ${(await did(p)).puts}`);
  version(2); await p.reload(); await ready(p, 'Padgit 2'); await H.settle(p, 200); t.check('a new page with the same libraries: only the page is, and no library is asked for again', (await did(p)).puts === 8 && !site.asked.some(a => a.lib), JSON.stringify(site.asked.filter(a => a.lib)));
  await p.evaluate(async () => { const b = await caches.open((await caches.keys()).find(n => n.startsWith('padgit-app'))); await b.delete((await b.keys()).find(k => /marked/.test(k.url))); }); await p.reload(); t.check('a library that got lost is fetched again, though the page is the same', await until(p, async () => (await (await caches.open((await caches.keys()).find(n => n.startsWith('padgit-app')))).keys()).length === 7)); site.asked = [];
  await p.evaluate(async () => { for (const n of await caches.keys()) if (n.startsWith('padgit-app')) await caches.delete(n); }); await p.reload(); t.check('all of it thrown away by the browser: kept again at the next launch', await ready(p, 'Padgit 2')); t.check('the host of the libraries is told nothing of who asks', own().length === 6 && new Set(own()).size === 6, JSON.stringify(site.asked.filter(a => a.lib)));   // one with an address is the page's own request, as ever
  await p.evaluate(async () => { window.was = (await navigator.serviceWorker.getRegistration()).active; }); site.sw = '// a newer one\n'; t.check('a new sw.js takes over at once, with the page open', await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); for (let i = 0; i < 60; i++) { if (r.active !== window.was && r.active?.state === 'activated') return true; await new Promise(d => setTimeout(d, 50)); } return false; })); await c.close();
}
{ // Another copy of Padgit on the same site, and a page that is not the app.
  version(1); const { c, p } = await device(), q = await H.page(c), sizes = p => p.evaluate(async () => { const out = []; for (const n of await caches.keys()) if (n.startsWith('padgit-app')) out.push((await (await caches.open(n)).keys()).length); return out.join(); }); await q.goto(H.APP().replace('/notes/', '/a-fork/')); await until(q, async () => (await caches.keys()).filter(n => n.startsWith('padgit-app')).length === 2);
  await until(q, async () => { for (const n of await caches.keys()) if (n.startsWith('padgit-app') && (await (await caches.open(n)).keys()).length !== 7) return false; return true; }); t.check('another copy of Padgit on the same site keeps its own', await sizes(q) === '7,7', await sizes(q)); await q.close(); await p.reload(); await H.settle(p, 300); t.check('and neither takes the other\u2019s away', await sizes(p) === '7,7', await sizes(p));
  H.setPageEdit(() => '<title>Back soon</title>'); await p.reload(); t.check('a page that is not the app is shown', await title(p) === 'Back soon'); site.now = 'gone'; await p.reload(); t.check('but never kept', await title(p) === 'Padgit 1', await title(p)); await c.close();
}
{ // It cannot be had, or cannot keep anything: the app is as it was.
  // A device that is full says so once it has looked, when the rest of what was asked for is there: a worker that ends in the middle of that makes WebKit fall over (calm in harness.mjs).
  const refuse = (what, words, ms = 0) => `${what} = () => new Promise((_, no) => { setTimeout(no, ${ms}, new DOMException("no", "${words}")); });\n`; version(1);
  for (const [name, sw] of [['no sw.js on the site', 404], ['a device that is full', refuse('Cache.prototype.put', 'QuotaExceededError', 400)], ['storage refused', refuse('CacheStorage.prototype.open', 'SecurityError')],
    ['a store that stops working later', 'let on = true; addEventListener("activate", () => { on = false; }); for (const f of ["open", "match"]) { const was = CacheStorage.prototype[f]; CacheStorage.prototype[f] = function (...a) { return on ? was.apply(this, a) : Promise.reject(new DOMException("no", "UnknownError")); }; }\n']]) {
    const { c, p, gh } = await device({ sw }); await H.settle(p, 500); await p.reload(); await list(p); const whole = await p.evaluate(() => !!window.marked && !!window.CodeMirror); await H.preview(p, 'Quince.md'); await H.edit(p); await H.setEditor(p, '# Quince\n\nchanged\n'); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty());
    const bad = p.errors.filter(e => sw !== 404 || !/^console: .*(script|sw\.js)/i.test(e)); t.check(`${name}: the app opens and saves as ever`, whole && gh.files['Quince.md'] === '# Quince\n\nchanged\n' && !bad.length, `${whole} ${bad.join(' | ')}`); await c.close();   // the browser itself says that a script is not there
  }
}
H.setPageEdit(null); H.setSite(null); await H.stop(); t.finish();
