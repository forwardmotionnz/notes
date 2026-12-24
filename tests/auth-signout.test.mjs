/* A late profile reply must not restore credentials during sign-out navigation. */
import * as H from './harness.mjs';

const t = H.suite('auth-signout');
const bounded = promise => Promise.race([promise, new Promise((_, reject) => {
  const timer = setTimeout(() => reject(new Error('Timed out waiting for the controlled response')), 5000);
  timer.unref();
})]);
await H.start();
const gh = H.fakeGitHub();
const ctx = await H.context(gh);
const a = await H.page(ctx);
await H.signIn(a);
await a.waitForFunction(() => configured() && treeState === 'ok' && cfg.login);
const b = await H.page(ctx);
await b.waitForFunction(() => configured() && treeState === 'ok');

let releaseUser, releaseList, sawUser, sawList, profileAttempted, listAttempted;
const userGate = new Promise(resolve => { releaseUser = resolve; });
const listGate = new Promise(resolve => { releaseList = resolve; });
const userStarted = new Promise(resolve => { sawUser = resolve; });
const listStarted = new Promise(resolve => { sawList = resolve; });
const profileFinished = new Promise(resolve => { profileAttempted = resolve; });
const listFinished = new Promise(resolve => { listAttempted = resolve; });
// Observe completion of the real profile callback without altering its write.
await a.exposeFunction('__profileAttempted', profileAttempted);
await a.exposeFunction('__listAttempted', listAttempted);
await a.evaluate(() => {
  const original = saveCfg;
  saveCfg = function () { original(); window.__profileAttempted(); };
  const originalList = loadRepoList;
  loadRepoList = function () { return originalList().then(() => window.__listAttempted()); };
  // Keep the old document alive until we reload explicitly. WebKit aborts
  // requests when a full navigation starts, even if its response is held.
  // A same-document destination models the window before page destruction.
  const destination = redirectUri();
  redirectUri = () => destination + '#signout-pending';
});
await a.route('https://api.github.com/user', async route => {
  sawUser(); await userGate; return route.fallback();
});
await a.route(/^https:\/\/api\.github\.com\/user\/installations\/[^/]+\/repositories(?:\?|$)/, async route => {
  sawList(); await listGate; return route.fallback();
});
await a.click('#btn-settings');
await bounded(Promise.all([userStarted, listStarted]));
await a.click('#f-forget');
// The other tab starts again at its sign-in: wait until it has, WebKit cannot be asked anything on the way.
await b.waitForFunction(() => window.cfg && !cfg.token && localStorage.getItem('notes.config.v2') === null && document.getElementById('settings').open && performance.getEntriesByType('navigation')[0].type === 'reload');
releaseUser();
await bounded(profileFinished);
t.check('late profile completion cannot recreate stored credentials', (await H.stored(b)).local === null);
releaseList();
await bounded(listFinished);
t.check('late repository list cannot recreate forgotten preferences',
  await b.evaluate(() => localStorage.getItem('notes.ui.v1') === null));
await a.reload({ waitUntil: 'load' });
await H.settle(a, 500);
t.check('sign-out navigation remains signed out', await a.evaluate(() => !cfg.token &&
  localStorage.getItem('notes.config.v2') === null && document.getElementById('settings').open &&
  !document.getElementById('view-signin').hidden));
t.check('the other tab has no restored token behind its sign-in dialog',
  await b.evaluate(() => !cfg.token && document.getElementById('settings').open));
await ctx.close();

/* Nothing is written back after Sign out, by whatever was still going on (review of N61, 2026-12-24): a task being saved, the search for pins,
   a tab that slept through it and was woken by Back, a letter typed there. When GitHub ends the sign-in, unsaved words do stay. */
const API = 'https://api.github.com/**', left = p => p.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter(k => /^notes\.(draft|ui|config|navigation)/.test(k)));
const files = { 'jobs.md': '# Jobs\n\n- [ ] private errand\n- [ ] call Ana\n', 'b.md': '# B\n' };
async function two(more = {}) {
  const gh = H.fakeGitHub({ files: { ...files, ...more } }), c = await H.context(gh), a = await H.page(c); await H.signIn(a); await a.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.settle(a, 500);
  return { gh, c, a };
}
const signOut = async p => { await p.click('#btn-settings'); await Promise.all([p.waitForNavigation(), p.click('#f-forget')]); };
const editTask = async (p, from, to) => { await H.taskAction(p, 'Edit task: ' + from); await p.locator('.task-edit').fill(to); await p.locator('.task-edit').press('Enter'); };
// Holds writes until told, then fails them.
async function holdWrites(c) { let go; const gate = new Promise(r => { go = r; }), seen = { n: 0 }; await c.route(API, async r => { if (r.request().method() !== 'PUT') return r.fallback(); seen.n++; await gate; return r.fulfill({ status: 401, json: { message: 'Bad credentials' } }); }); return { seen, go }; }
{
  const { c, a } = await two(), b = await H.page(c); await b.waitForFunction(() => treeState === 'ok');
  await H.preview(a, 'jobs.md'); const held = await holdWrites(c);
  await editTask(a, 'private errand', 'a very private errand'); await editTask(a, 'call Ana', 'call Ana about the secret');
  for (let i = 0; i < 40 && !held.seen.n; i++) await a.waitForTimeout(50);
  t.check('(a task is being saved, and its words are kept as a draft)', held.seen.n === 1 && (await left(a)).some(k => k.startsWith('notes.draft')), JSON.stringify(await left(a)));
  await signOut(b); held.go(); await a.waitForTimeout(800);
  t.check('signed out in another tab while a task is saved: its text is not written back', (await left(b)).length === 0, JSON.stringify(await left(b)));
  await c.close();
}
{
  // The same, and that page is slow to start again: the answer comes while it is still there.
  const { c, a } = await two(), b = await H.page(c); await b.waitForFunction(() => treeState === 'ok');
  await H.preview(a, 'jobs.md'); const held = await holdWrites(c); await editTask(a, 'private errand', 'a very private errand'); for (let i = 0; i < 40 && !held.seen.n; i++) await a.waitForTimeout(50);
  let go; const slow = new Promise(r => { go = r; }); let asked = 0; await a.route(u => u.href.startsWith(H.APP()) && !/icon|manifest/.test(u.href), async r => { asked++; await slow; return r.fallback(); });
  await signOut(b); await a.waitForTimeout(300); held.go(); await a.waitForTimeout(700); const then = await left(b), copies = await b.evaluate(async () => (await caches.keys()).length && (await (await caches.open('padgit-notes')).keys()).length);
  t.check('nor while the page that heard of it is slow to start again', asked === 1 && then.length === 0 && !copies, JSON.stringify([asked, then, copies])); go(); await a.waitForTimeout(300); await c.close();
}
{
  // Another tab writes the names of the notes just as they are being removed.
  const { c, a } = await two(), look = await c.newPage(); await look.goto(H.APP() + 'icon.svg');
  await a.evaluate(() => { const real = Storage.prototype.removeItem; let first = true; Storage.prototype.removeItem = function (k) { real.call(this, k); if (first && this === localStorage && k === UI_KEY) { first = false; this.setItem(k, '{"last":"private name.md"}'); } }; });
  await signOut(a); t.check('names written by another tab while signing out go too', (await left(look)).length === 0, JSON.stringify(await left(look))); await c.close();
}
{
  // The same in one tab, whose page is slow to load again.
  const { c, a } = await two(), look = await c.newPage(); await look.goto(H.APP() + 'icon.svg');   // the same storage, but not the app
  await H.preview(a, 'jobs.md'); const held = await holdWrites(c); await editTask(a, 'private errand', 'a very private errand'); await editTask(a, 'call Ana', 'call Ana about the secret');
  await a.evaluate(() => { const to = redirectUri(); redirectUri = () => to + '#leaving'; });   // the old page lives on until the new one arrives
  await a.click('#btn-settings'); await a.click('#f-forget'); await a.waitForTimeout(200); held.go(); await a.waitForTimeout(800);
  t.check('signed out while a task is saved, the page slow to go: nothing is written back', (await left(look)).length === 0, JSON.stringify(await left(look)));
  await c.close();
}
{
  // The search for pins meets a file that is not text just then.
  const { gh, c, a } = await two(), look = await c.newPage(); await look.goto(H.APP() + 'icon.svg');
  gh.files['private name.md'] = '\xff\xfe not text'; gh.raw = { ...(gh.raw || {}), 'private name.md': true }; gh.touch('agent');
  let go, n = 0; const gate = new Promise(r => { go = r; }); await c.route(API, async r => { if (r.request().method() !== 'GET' || !decodeURIComponent(r.request().url()).includes('/contents/private name.md')) return r.fallback(); n++; await gate; return r.fallback().catch(() => {}); });
  await a.evaluate(() => { refreshTree(); }); for (let i = 0; i < 60 && !n; i++) await a.waitForTimeout(50);
  await a.evaluate(() => { const to = redirectUri(); redirectUri = () => to + '#leaving'; }); await a.click('#btn-settings'); await a.click('#f-forget'); await a.waitForTimeout(200); go(); await a.waitForTimeout(800);
  t.check('signed out while the notes are looked through: no names are written back', n === 1 && (await left(look)).length === 0, JSON.stringify([n, await left(look)]));
  await c.close();
}
{
  // A tab in the browser's memory (left by a link, say) hears nothing of the sign-out until Back brings it to life.
  const { c, a } = await two(); await c.addInitScript(() => { if (window.name === 'sleeper') addEventListener('storage', e => e.stopImmediatePropagation(), true); });
  const b = await c.newPage(); await b.goto(H.APP() + 'icon.svg'); await b.evaluate(() => { window.name = 'sleeper'; }); await b.goto(H.APP()); await b.waitForFunction(() => treeState === 'ok' && !pinScanning);
  await b.evaluate(() => openFile('jobs.md')); await b.waitForFunction(() => current?.path === 'jobs.md'); await H.settle(b, 300);
  await signOut(a); t.check('(the sleeping tab has heard nothing)', await b.evaluate(() => signedIn()) && (await left(a)).length === 0, JSON.stringify(await left(a)));
  await b.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; }); await b.waitForTimeout(100);
  await b.click('#btn-tree'); await b.waitForTimeout(100); t.check('Files hidden in it: the names of its notes are not written', (await left(a)).length === 0, JSON.stringify(await left(a)));
  t.check('nor when it is put away', (await left(a)).length === 0, JSON.stringify(await left(a)));
  const asked = []; await c.route(API, r => { asked.push(r.request().method() + ' ' + r.request().url()); return r.fallback(); });
  await H.setEditor(b, '# Jobs\n\nprivate words\n'); await b.waitForTimeout(100);
  t.check('a letter typed in a tab that slept through the sign-out is not kept in the browser', (await left(a)).length === 0, JSON.stringify(await left(a)));
  await b.evaluate(() => { dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }); await b.waitForTimeout(3000);
  t.check('woken by Back it is signed out too, with nothing sent or written', await b.evaluate(() => !signedIn() && document.getElementById('settings').open) && !asked.length && (await left(a)).length === 0, JSON.stringify([asked, await left(a)]));
  await c.close();
}
{
  // GitHub ends the sign-in while a task is saved: nobody chose to sign out, so the words stay for later.
  const { gh, c, a } = await two(); await H.preview(a, 'jobs.md'); const held = await holdWrites(c); await editTask(a, 'private errand', 'a very private errand'); for (let i = 0; i < 40 && !held.seen.n; i++) await a.waitForTimeout(50);
  gh.expireAll(); for (const r of gh.refresh.values()) r.used = true; held.go(); await a.waitForFunction(() => !signedIn(), null, { timeout: 6000 }).catch(() => {}); await a.waitForTimeout(500);
  t.check('signed out by GitHub while a task is saved: its words are kept', await a.evaluate(() => !signedIn() && Object.keys(localStorage).some(k => k.startsWith('notes.draft') && localStorage.getItem(k).includes('a very private errand'))), JSON.stringify(await left(a)));
  await c.close();
}
{
  // One tab with "Forget me", another remembered: what the first does with its own storage is no sign-out for the second.
  const { c, a } = await two(); const b = await H.page(c); await b.waitForFunction(() => treeState === 'ok');
  await b.click('#btn-settings'); await b.check('#f-session'); await b.click('#f-save'); await b.waitForTimeout(400);
  await H.signIn(a).catch(() => {}); await a.waitForFunction(() => signedIn() && treeState === 'ok' && !pinScanning); await a.evaluate(() => openFile('jobs.md')); await a.waitForFunction(() => current?.path === 'jobs.md'); await H.settle(a, 300);
  await b.evaluate(() => openFile('b.md')); await b.waitForFunction(() => current?.path === 'b.md'); await a.waitForTimeout(400);
  t.check('a tab with Forget me opens a note: the remembered tab keeps its own tabs and last note', await a.evaluate(() => ui.last === 'jobs.md' && !!ui.recent && signedIn()), JSON.stringify(await a.evaluate(() => [ui, signedIn()])));
  await c.close();
}

/* A page belongs to the sign-in it was made with (second review of N61, 2026-12-24): somebody else signs in on the same computer, or the same
   person has new tokens, while it was left open or slept in the browser's memory until Back woke it. */
const bob = async (gh, a) => { gh.user.login = 'bob'; gh.repos[0] = { ...gh.repos[0], owner: { login: 'bob' }, name: 'bobs-notes', full_name: 'bob/bobs-notes' }; await H.signIn(a); await a.waitForFunction(() => signedIn()); await H.settle(a, 500); };
const asking = (c, first) => { const list = []; c.on('request', r => { if (/api\.github\.com/.test(r.url())) list.push([(r.headers().authorization || '').slice(7) === first ? 'first' : 'second', r.method(), r.url().replace('https://api.github.com', '')].join(' ')); }); return list; };
const inStore = p => p.evaluate(() => [localStorage, sessionStorage].flatMap(s => Object.keys(s).map(k => k + ' ' + s.getItem(k))).filter(x => /private|secret|jobs\.md|roldaof/.test(x)));
const seen = p => p.evaluate(() => document.body.innerText + (window.editor ? editor.getValue() : '') + [...document.querySelectorAll('textarea,input')].map(e => e.value).join(' ') + JSON.stringify([current, files, cfg.login, cfg.repo]));
async function sleeper(c, path = 'jobs.md') { // hears nothing of the other tabs until wake()
  await c.addInitScript(() => { if (window.name === 'sleeper') addEventListener('storage', e => { if (!window.awake) e.stopImmediatePropagation(); }, true); });
  const b = await c.newPage(); b.on('dialog', d => d.accept().catch(() => {})); await b.goto(H.APP() + 'icon.svg'); await b.evaluate(() => { window.name = 'sleeper'; }); await b.goto(H.APP()); await b.waitForFunction(() => treeState === 'ok' && !pinScanning);
  await b.evaluate(path => openFile(path), path); await b.waitForFunction(path => current?.path === path && !openingPath, path); await H.settle(b, 300); return b;
}
const wake = (p, then) => p.evaluate(then => { window.awake = true; dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); if (then) togglePin(); }, !!then).catch(() => {}); // the page may start again under it
{
  const { gh, c, a } = await two(), b = await sleeper(c), first = await b.evaluate(() => cfg.token); await signOut(a); await bob(gh, a); const his = await H.stored(a), sent = asking(c, first);
  await wake(b, true); await H.settle(b, 1200);
  t.check('brought back with Back after somebody else signed in: nothing of the first person shows', !/private errand|jobs\.md|roldaof/.test((await seen(b)).replace(/"path":"jobs\.md"/g, '')) || await b.evaluate(() => cfg.login === 'bob'), (await seen(b)).slice(0, 300));
  t.check('nothing goes out with their token', !sent.some(x => x.startsWith('first')), JSON.stringify(sent));
  t.check('nor does the name of their note stand in the address', !/jobs|roldaof/.test(b.url()) && !/another repository/.test(await H.status(b)), JSON.stringify([b.url(), await H.status(b)]));
  t.check('and the second person stays signed in, as themselves', JSON.parse((await H.stored(a)).local || '{}').token === JSON.parse(his.local).token && JSON.parse((await H.stored(a)).local).login === 'bob', JSON.stringify([his, await H.stored(a)]).slice(0, 400)); await c.close();
}
for (const what of ['words typed', 'a task being saved']) {
  const { gh, c, a } = await two(), b = await H.page(c), asked = []; b.on('dialog', d => { asked.push(d.type()); }); await b.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.preview(b, 'jobs.md'); await H.settle(b, 200); const first = await b.evaluate(() => cfg.token);
  let hold = true, go; const gate = new Promise(r => { go = r; }), put = []; await c.route(API, async r => { if (r.request().method() !== 'PUT') return r.fallback(); put.push(Buffer.from(JSON.parse(r.request().postData()).content, 'base64').toString()); if (hold) await gate; return r.fallback().catch(() => {}); });
  if (what === 'words typed') { await H.edit(b); await b.evaluate(() => { AUTOSAVE_MS = 1e7; }); await H.setEditor(b, '# Jobs\n\nsecret words\n'); await b.keyboard.press('End'); await b.waitForTimeout(100); } else { await editTask(b, 'private errand', 'secret errand'); await b.waitForTimeout(200); }
  await signOut(a); await H.settle(a, 200); put.length = 0; const sent = asking(c, first); await bob(gh, a); await a.waitForTimeout(400); go(); hold = false; await a.waitForTimeout(700);
  t.check(`${what} in one tab, signed out and somebody else signed in in another: the words go nowhere`, !put.length && !sent.some(x => /^first|PUT/.test(x)) && !(await inStore(a)).some(x => /secret|private/.test(x)), JSON.stringify([put, sent.filter(x => /^first|PUT/.test(x)), await inStore(a)]));
  t.check('and no question keeps the page as it is', !asked.includes('beforeunload'), JSON.stringify(asked)); // the other tab has asked
  t.check('and are not left on the page', !/secret|private errand/.test(await seen(b)) || await b.evaluate(() => cfg.login === 'bob' && !dirty()), (await seen(b)).slice(0, 300)); await c.close();
}
{
  // One person: the other tab has renewed the sign-in, which uses up the tokens this one slept with.
  const { gh, c, a } = await two(), b = await sleeper(c); await b.evaluate(() => { cfg.expires = Date.now() - 1000; listedAt = Date.now() - 1e4; }); await a.evaluate(() => { cfg.expires = Date.now() - 1000; return refreshTokens(); }); await H.settle(a, 200); const fresh = await a.evaluate(() => cfg.refresh);
  await wake(b, true); await H.settle(b, 1500);
  t.check('the sign-in renewed in another tab while this one slept, then the star at once: both stay signed in, and it is saved', await a.evaluate(() => signedIn()) && await b.evaluate(() => signedIn()) && /pinned: true/.test(gh.files['jobs.md']) && await a.evaluate(() => JSON.parse(localStorage.getItem('notes.config.v2')).refresh) === fresh, JSON.stringify([await a.evaluate(() => signedIn()), await b.evaluate(() => signedIn()), gh.files['jobs.md'], await H.status(b)])); await c.close();
}
for (const asleep of [false, true]) {
  const { c, a } = await two(), b = asleep ? await sleeper(c) : await H.page(c); if (!asleep) { await b.waitForFunction(() => treeState === 'ok'); await b.evaluate(() => openFile('jobs.md')); await b.waitForFunction(() => current?.path === 'jobs.md' && !openingPath); }
  await signOut(a); await b.waitForTimeout(300); if (asleep) await wake(b); await H.settle(b, 500); await b.bringToFront(); for (let i = 0; i < 6; i++) { await b.keyboard.press('Escape'); await b.waitForTimeout(80); }
  t.check(`signed out in another tab${asleep ? ' while this one slept' : ''}: the note cannot be read behind the sign-in, whatever is pressed`, await b.evaluate(() => !signedIn() && document.getElementById('settings').open) && !/private errand|jobs\.md/.test(await seen(b)), (await seen(b)).slice(0, 400));
  t.check('nor its name in the address', !/jobs/.test(b.url()), b.url()); await c.close();
}
{ // This tab hears of the sign-in in the other one before a repository is chosen there. It asks for one too, until it hears of that as well.
  const { gh, c, a } = await two(), b = await H.page(c); await b.waitForFunction(() => treeState === 'ok' && !pinScanning); let choose; const chosen = new Promise(done => { choose = done; });
  for (const [p, when] of [[a, chosen], [b, new Promise(() => {})]]) await p.route(/\/user\/installations/, async r => { await when; return r.fallback(); });
  gh.expireAll(); for (const r of gh.refresh.values()) r.used = true; await a.evaluate(() => { cfg.expires = Date.now() - 1000; refreshTree(); }); await a.waitForFunction(() => !signedIn(), null, { timeout: 8000 }); await H.settle(b, 400); await H.signIn(a);
  const asked = await b.waitForFunction(() => window.cfg && signedIn() && !configured() && document.getElementById('settings').open, null, { timeout: 8000 }).then(() => true, () => false); choose(); await b.waitForFunction(() => configured() && treeState === 'ok', null, { timeout: 8000 }).catch(() => {}); await H.settle(b, 200);
  t.check('signed in again in one tab, and a repository chosen a little later: the other tab does not go on asking for one', asked && await b.evaluate(() => configured() && !document.getElementById('settings').open && files.length > 0), JSON.stringify([asked, await b.evaluate(() => [configured(), document.getElementById('settings').open, files.length])])); await c.close();
}
{
  // The same person signs in again in the other tab: this one goes on, with the words that were not saved.
  const { gh, c, a } = await two(), b = await H.page(c); await b.waitForFunction(() => treeState === 'ok' && !pinScanning); await b.evaluate(() => { AUTOSAVE_MS = 1e7; return openFile('jobs.md'); }); await b.waitForFunction(() => current?.path === 'jobs.md' && !openingPath); await H.setEditor(b, '# Jobs\n\nnot saved yet\n'); await b.waitForTimeout(100);
  gh.expireAll(); for (const r of gh.refresh.values()) r.used = true; await a.evaluate(() => { cfg.expires = Date.now() - 1000; refreshTree(); }); await a.waitForFunction(() => !signedIn(), null, { timeout: 8000 }); await H.settle(b, 400);
  t.check('(the sign-in has run out in both)', await b.evaluate(() => !signedIn() && document.getElementById('settings').open)); await H.signIn(a); await a.waitForFunction(() => signedIn() && treeState === 'ok'); await b.waitForFunction(() => signedIn() && current, null, { timeout: 8000 }).catch(() => {}); await H.settle(b, 500);
  t.check('signed in again in one tab: the other goes on too, and shows what was not saved yet', await b.evaluate(() => signedIn() && !document.getElementById('settings').open && editor.getValue().includes('not saved yet')), JSON.stringify([await b.evaluate(() => [signedIn(), document.getElementById('settings').open, current && current.path]), await H.status(b)])); await c.close();
}
{
  // Woken without a word from the browser: the first thing it asks GitHub for tells.
  const { c, a } = await two(), b = await sleeper(c), first = await b.evaluate(() => cfg.token); await signOut(a); const sent = asking(c, first);
  await b.evaluate(() => { togglePin(); }).catch(() => {}); await H.settle(b, 1200);
  t.check('a tab that slept through a sign-out, and is not told that it was: its first request ends it', !sent.some(x => x.startsWith('first')) && await b.evaluate(() => !signedIn() && document.getElementById('settings').open) && (await left(a)).length === 0, JSON.stringify([sent, await left(a)])); await c.close();
}
{
  // Who is signed in, learnt by one tab, is known to all: else a tab could not tell that somebody else is in by now.
  const { gh, c, a } = await two(), b = await H.page(c); await b.waitForFunction(() => treeState === 'ok' && !pinScanning); await b.evaluate(() => { cfg.login = ''; }); await a.evaluate(() => { cfg.login = 'roldaof'; cfg.avatar = 'data:,'; saveCfg(); }); await H.settle(b, 300);
  t.check('a tab learns from another who is signed in', await b.evaluate(() => cfg.login) === 'roldaof', await b.evaluate(() => cfg.login)); await c.close();
}
{
  // Asleep with a task on its way; somebody else is in when it wakes, and it is slow to start again. The answer comes just then.
  const { gh, c, a } = await two(), b = await sleeper(c), held = await holdWrites(c); await editTask(b, 'private errand', 'a very private errand'); for (let i = 0; i < 40 && !held.seen.n; i++) await b.waitForTimeout(50);
  await signOut(a); await bob(gh, a); let go; const slow = new Promise(r => { go = r; }); let asked = 0; await b.route(u => u.href.startsWith(H.APP()) && !/icon|manifest/.test(u.href), async r => { asked++; await slow; return r.fallback(); });
  await wake(b); await a.waitForTimeout(300); held.go(); await a.waitForTimeout(800); const his = await inStore(a);
  t.check('woken after somebody else signed in, and slow to start again: what was on its way leaves nothing with them', held.seen.n === 1 && asked === 1 && !his.some(x => /private|roldaof/.test(x)), JSON.stringify([held.seen.n, asked, his])); go(); await a.waitForTimeout(300); await c.close();
}
await H.stop();
t.finish();
