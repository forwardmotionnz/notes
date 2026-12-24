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
await b.waitForFunction(() => !cfg.token && localStorage.getItem('notes.config.v2') === null);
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
await H.stop();
t.finish();
