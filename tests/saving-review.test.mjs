/* What the third review of saving and signing out found, 2026-12-24. Words somebody has written go to where the note is, whoever moved
   it meanwhile, and are tried again until they are there; no tab writes over another's; and nothing a tab does after it has slept
   belongs to somebody else's sign-in. */
import * as H from './harness.mjs';
const t = H.suite('saving-review'); await H.start();
const API = 'https://api.github.com/**', BROKER = 'https://broker.test/**', PHONE = { viewport: { width: 390, height: 760 }, touch: true }, CORS = { 'access-control-allow-origin': '*' };
const said = p => H.status(p), text = p => p.evaluate(() => editor?.getValue()), path = p => p.evaluate(() => current?.path || null), footer = p => p.textContent('#note-save-status');
const until = async (p, act, ms = 6000) => { for (let i = 0; i < ms / 50; i++) { if (await act()) return true; await p.waitForTimeout(50); } return false; };
const at = (p, x) => p.waitForFunction(x => current?.path === x && !openingPath, x, { timeout: 6000 }).then(() => true, () => false), go = async (p, x) => { await p.evaluate(x => { openFile(x); }, x); return at(p, x); };
const drafts = p => p.evaluate(() => Object.fromEntries([localStorage, sessionStorage].flatMap(s => Object.keys(s).filter(k => k.startsWith('notes.draft')).map(k => [k.split(':').pop(), JSON.parse(s.getItem(k)).text]))));
const tabs = p => p.evaluate(() => [...document.querySelectorAll('#note-tabs span')].map(s => s.textContent)), none = x => !Object.keys(x).length;
// As somebody types: at the end of the note, a key at a time.
const type = async (p, words) => { await p.evaluate(() => { if (inPreview()) previewView(false); editor.focus(); const ta = document.getElementById('cm-stub'); ta.setSelectionRange(ta.value.length, ta.value.length); }); await p.keyboard.type(words); };
// The waits made short: two seconds after the last key, and ten or thirty between two tries.
const quick = p => p.evaluate(() => { AUTOSAVE_MS = 200; const later = window.setTimeout0 = window.setTimeout; window.setTimeout = (f, ms, ...x) => later(f, ms === 1e4 || ms === 3e4 ? 600 : ms, ...x); });
const saved = p => p.waitForFunction(() => !saving && !saveAgain.size && !Object.keys(pinBusy).length && !accessPending && treeState === 'ok' && !openingPath, null, { timeout: 15000 }).then(() => H.settle(p, 200));
async function tab(c) { const p = await H.page(c); p.setDefaultTimeout(8000); await p.waitForFunction(() => treeState === 'ok' && !pinScanning, null, { timeout: 20000 }); await quick(p); return p; }
async function device(files, opts = {}) { const gh = H.fakeGitHub({ files: { ...files } }), c = await H.context(gh, opts), p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning, null, { timeout: 20000 }); await H.settle(p, 200); await quick(p); return { gh, c, p }; }
async function hold(c, match, what = API) { // the answers wait until free()
  let through = false; const waiting = []; await c.route(what, async r => { if (!through && match(r.request())) await new Promise(go => waiting.push(go)); return r.fallback().catch(() => {}); });
  return { get n() { return waiting.length; }, free() { through = true; waiting.splice(0).forEach(go => go()); }, again() { through = false; } };
}
const real = p => p.evaluate(() => { window.setTimeout = window.setTimeout0; }), forget = p => p.evaluate(async () => { noteReadCache.clear(); copied.clear(); await caches.delete('padgit-notes'); copyBox = null; });   // the usual waits again; no text on the device
async function gates(c, what) { const list = []; await c.route(API, async r => { if (what(r.request())) await new Promise(go => list.push(go)); return r.fallback().catch(() => {}); }); return list; }   // each answer waits for its own turn: list[n]()
const slow = (c, ms) => c.route(API, async r => { const d = ms(r.request()); if (d) await new Promise(go => setTimeout(go, d)); return r.fallback().catch(() => {}); });
async function noSignal(c) { let off = true; for (const what of [API, BROKER]) await c.route(what, r => off ? r.abort() : r.fallback()); return { back() { off = false; }, lost() { off = true; } }; }
const agent = { name: 'an agent' }, moves = (gh, from, to, edit = x => x) => { gh.files[to] = edit(gh.files[from]); delete gh.files[from]; gh.touch('Tidy up', agent); };
const reading = file => r => r.method() === 'GET' && decodeURIComponent(r.url()).includes('/contents/' + file), putting = r => r.method() === 'PUT', asking = r => r.method() === 'GET' && /\/repos\/[^/]+\/[^/?]+$/.test(r.url());

/* ===== a note that an agent moves or deletes while somebody writes in it ===== */
const TRIP = '# Trip\n\nTrain at 9:00\n\nBring:\n';
{ // Moved: the words follow it.
  const { gh, c, p } = await device({ 'inbox/Trip.md': TRIP, 'B.md': '# B\n' }); await go(p, 'B.md'); await go(p, 'inbox/Trip.md'); await H.settle(p, 200); moves(gh, 'inbox/Trip.md', 'travel/Trip.md'); await type(p, 'my own words');
  t.check('moved while somebody writes in it: the words are saved where it is now', await until(p, () => /my own words/.test(gh.files['travel/Trip.md'])) && !('inbox/Trip.md' in gh.files), JSON.stringify([gh.files, await said(p)])); await saved(p);
  t.check('the note stays open under its new name, and nothing is called a conflict', await path(p) === 'travel/Trip.md' && !await p.evaluate(() => current.conflict || dirty()) && await footer(p) === 'Saved' && !await p.isVisible('#btn-discard'), JSON.stringify([await path(p), await footer(p)]));
  t.check('and it says so', /Trip\.md was moved on GitHub: it is now travel\/Trip\.md\./.test(await said(p)), await said(p));
  t.check('its tab, its address and its draft have come along', (await tabs(p)).join() === 'B,Trip' && await p.evaluate(() => tabPaths().includes('travel/Trip.md') && !tabPaths().includes('inbox/Trip.md') && decodeURIComponent(location.hash).includes('travel/Trip.md')) && none(await drafts(p)), JSON.stringify([await tabs(p), await drafts(p)]));
  await type(p, ', and more'); t.check('writing goes on there', await until(p, () => /words, and more/.test(gh.files['travel/Trip.md'])), gh.files['travel/Trip.md']); await c.close();
}
{ // Moved, and changed in another line.
  const { gh, c, p } = await device({ 'inbox/Trip.md': TRIP }); await go(p, 'inbox/Trip.md'); await H.settle(p, 200); moves(gh, 'inbox/Trip.md', 'travel/Trip.md', x => x.replace('9:00', '10:15')); await type(p, 'my own words'); await until(p, () => /own words/.test(gh.files['travel/Trip.md']));
  t.check('moved and changed by the agent: both changes are in it', gh.files['travel/Trip.md'] === TRIP.replace('9:00', '10:15') + 'my own words' && !('inbox/Trip.md' in gh.files), JSON.stringify(gh.files)); await saved(p); t.check('and both show', await text(p) === gh.files['travel/Trip.md'], await text(p)); await c.close();
}
{ // GitHub cannot say at once where it went.
  const { gh, c, p } = await device({ 'inbox/Trip.md': TRIP }); await go(p, 'inbox/Trip.md'); await H.settle(p, 200); let bad = 2; await c.route(API, r => bad && /\/commits\?/.test(r.request().url()) ? (bad--, r.fulfill({ status: 502, headers: CORS, body: 'Bad gateway' })) : r.fallback());
  moves(gh, 'inbox/Trip.md', 'travel/Trip.md', x => x + 'a towel\n'); await type(p, 'my own words'); await until(p, () => bad < 2);
  t.check('while that cannot be asked, the words wait in the note and in its draft', /own words/.test(await text(p)) && /own words/.test(Object.values(await drafts(p)).join()), JSON.stringify([await text(p), await drafts(p)]));
  t.check('and it is asked again until they are there', await until(p, () => /own words/.test(gh.files['travel/Trip.md']), 9000) || /Conflict/.test(await said(p)) && await path(p) === 'travel/Trip.md', JSON.stringify([bad, gh.files, await said(p)])); await c.close();
}
{ // Deleted: the words stay, and Save brings the note back.
  const { gh, c, p } = await device({ 'inbox/Trip.md': TRIP, 'B.md': '# B\n' }); await go(p, 'inbox/Trip.md'); await H.settle(p, 200); delete gh.files['inbox/Trip.md']; gh.touch('Tidy up', agent); await type(p, 'my own words');
  t.check('deleted while somebody writes in it: it says so, and that the words are still here', await until(p, async () => /Trip\.md was deleted or moved on GitHub\. Your unsaved words are still here; Save brings the note back/.test(await said(p))) && /own words/.test(await text(p)), JSON.stringify([await said(p), await text(p)]));
  await p.waitForTimeout(900); t.check('nothing brings it back by itself', !('inbox/Trip.md' in gh.files), JSON.stringify(gh.files)); await p.click('#btn-save'); t.check('Save does', await until(p, () => gh.files['inbox/Trip.md'] === TRIP + 'my own words'), JSON.stringify([gh.files, await said(p)])); await c.close();
}
for (const status of [404, 409]) { // GitHub may say any of three things to a save of a note that is not there (422 is what the other scenes get).
  const { gh, c, p } = await device({ 'inbox/Trip.md': TRIP, 'inbox/Shop.md': '# Shop\n\n', 'B.md': '# B\n' }); gh.goneStatus = status; await go(p, 'inbox/Trip.md'); await H.settle(p, 200); moves(gh, 'inbox/Trip.md', 'travel/Trip.md'); await type(p, 'my own words');
  t.check(`moved, and GitHub answers ${status} to the save: the words follow the note`, await until(p, () => /my own words/.test(gh.files['travel/Trip.md'])) && await until(p, async () => await path(p) === 'travel/Trip.md' && await footer(p) === 'Saved'), JSON.stringify([gh.files, await said(p), await footer(p)])); await saved(p);
  await go(p, 'inbox/Shop.md'); await H.settle(p, 200); moves(gh, 'inbox/Shop.md', 'travel/Shop.md'); await type(p, 'a towel'); await go(p, 'B.md'); t.check(`and the same when it is left at once (${status})`, await until(p, () => /a towel/.test(gh.files['travel/Shop.md'])) && await until(p, async () => none(await drafts(p))), JSON.stringify([gh.files, await said(p), await drafts(p)]));
  await go(p, 'travel/Trip.md'); await H.settle(p, 200); delete gh.files['travel/Trip.md']; gh.touch('Tidy up', agent); await type(p, ', and more'); t.check(`deleted: it says so, and the words stay (${status})`, await until(p, async () => /Trip\.md was deleted or moved on GitHub\. Your unsaved words are still here/.test(await said(p))) && /and more/.test(await text(p)), JSON.stringify([await said(p), await text(p)])); await c.close();
}
{ // 404 also says that nothing can be written there: then the note is where it was.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n' }); await go(p, 'A.md'); await H.settle(p, 200); await c.route(API, r => putting(r.request()) ? r.fulfill({ status: 404, headers: CORS, json: { message: 'Not Found', status: '404' } }) : r.fallback()); await type(p, 'x'); await until(p, async () => await footer(p) === 'Not saved: try Save again');
  t.check('a 404 for a note that is there is no conflict, and no move', /GitHub/.test(await said(p)) && !/onflict|no longer there|moved/.test(await said(p) + await footer(p)) && await path(p) === 'A.md' && /x$/.test(await text(p)), JSON.stringify([await said(p), await footer(p)])); await c.close();
}
const JOBS = '# Jobs\n\n- [ ] ring the shop\n- [ ] buy paint\n- [ ] book the van\n';
for (const what of ['a tick', 'two ticks at once', 'a task\u2019s new words', 'the star', 'Undo']) { // from Preview
  const { gh, c, p } = await device({ 'inbox/Jobs.md': JOBS, 'B.md': '# B\n' }, PHONE); await go(p, 'inbox/Jobs.md'); await H.preview(p); await H.settle(p, 200); if (what === 'Undo') { await H.taskAction(p, 'Remove task: buy paint'); await saved(p); }
  moves(gh, 'inbox/Jobs.md', 'work/Jobs.md', x => x.replace('# Jobs', '# Jobs for this week')); const now = () => gh.files['work/Jobs.md'];
  if (what === 'a tick') await H.tick(p, 'ring the shop'); if (what === 'two ticks at once') { await H.tick(p, 'ring the shop'); await H.tick(p, 'book the van'); }
  if (what.endsWith('words')) { await p.locator('.task-text', { hasText: 'buy paint' }).click(); await p.locator('.task-edit').fill('buy paint, two litres'); await p.locator('.task-edit').press('Enter'); } if (what === 'the star') await p.click('#btn-pin'); if (what === 'Undo') await p.click('#pin-undo button');
  const want = { 'a tick': JOBS.replace('[ ] ring', '[x] ring'), 'two ticks at once': JOBS.replace('[ ] ring', '[x] ring').replace('[ ] book', '[x] book'), 'a task\u2019s new words': JOBS.replace('paint', 'paint, two litres'), 'the star': '---\npinned: true\n---\n' + JOBS, 'Undo': JOBS }[what].replace('# Jobs', '# Jobs for this week');
  await until(p, () => now() === want); await saved(p); t.check(`moved, then ${what}: it is in the note where it is now`, now() === want && !('inbox/Jobs.md' in gh.files), JSON.stringify([gh.files, await said(p)]));
  t.check(`and the note shows it there (${what})`, await path(p) === 'work/Jobs.md' && await text(p) === want && none(await drafts(p)) && await footer(p) === 'Saved', JSON.stringify([await path(p), await text(p), await drafts(p), await footer(p)])); await c.close();
}
for (const bad of ['a 502 from there', 'no signal just then']) { // Where it went is known, and then something fails; and somebody writes on.
  const { gh, c, p } = await device({ 'inbox/Jobs.md': JOBS, 'B.md': '# B\n' }); await go(p, 'inbox/Jobs.md'); await H.preview(p); await H.settle(p, 200); moves(gh, 'inbox/Jobs.md', 'work/Jobs.md', x => x.replace('# Jobs', '# Jobs for this week')); let n = 0; await c.route(API, r => !reading('work/Jobs.md')(r.request()) || n++ ? r.fallback() : bad.startsWith('a') ? r.fulfill({ status: 502, headers: CORS, body: 'Bad gateway' }) : r.abort());
  await p.locator('.task-text', { hasText: 'buy paint' }).click(); await p.locator('.task-edit').fill('buy paint, two litres'); await p.locator('.task-edit').press('Enter'); await until(p, () => n > 0); await H.settle(p, 200); await type(p, '- [ ] one more job'); const want = JOBS.replace('paint', 'paint, two litres').replace('# Jobs', '# Jobs for this week') + '- [ ] one more job';
  t.check(`moved, then a task\u2019s new words, and ${bad}: they are saved with what is written next`, await until(p, () => gh.files['work/Jobs.md'] === want, 9000), JSON.stringify([gh.files, await drafts(p), await said(p)])); await c.close();
}
{ // Left at once: nobody has the note open any more.
  const { gh, c, p } = await device({ 'inbox/Trip.md': TRIP, 'inbox/Jobs.md': JOBS, 'B.md': '# B\n' }); await go(p, 'inbox/Trip.md'); await H.settle(p, 200); moves(gh, 'inbox/Trip.md', 'travel/Trip.md'); await type(p, 'my own words'); await go(p, 'B.md');
  t.check('left right after the last word: the words follow the note all the same', await until(p, () => /own words/.test(gh.files['travel/Trip.md'])) && !('inbox/Trip.md' in gh.files), JSON.stringify([gh.files, await said(p)])); await saved(p);
  t.check('and it says where that is', await said(p) === 'Trip.md was moved on GitHub: it is now travel/Trip.md.', await said(p));
  t.check('its tab leads there, and does not say unsaved', await p.evaluate(() => tabPaths().includes('travel/Trip.md')) && !/unsaved/.test(await tabs(p)) && none(await drafts(p)), JSON.stringify([await tabs(p), await drafts(p)]));
  await go(p, 'inbox/Jobs.md'); await H.settle(p, 200); delete gh.files['inbox/Jobs.md']; gh.touch('Tidy up', agent); await type(p, '- [ ] one more job'); await go(p, 'B.md');
  t.check('left, and deleted meanwhile: it says so, and that the words are kept', await until(p, async () => /Jobs\.md was deleted on GitHub\. Your words are kept: open the note again to get them back\./.test(await said(p))), await said(p)); await saved(p);
  await p.evaluate(() => { openFile('inbox/Jobs.md'); }); t.check('and opening it gives them back', await at(p, 'inbox/Jobs.md') && /one more job/.test(await text(p)) && !('inbox/Jobs.md' in gh.files), JSON.stringify([await path(p), await text(p)])); await c.close();
}
{ // Deleted while a task's new words are on their way, and the list says so first.
  const { gh, c, p } = await device({ 'Jobs.md': JOBS, 'B.md': '# B\n' }); await real(p); await go(p, 'Jobs.md'); await H.preview(p); await H.settle(p, 200); const put = await hold(c, putting); await p.locator('.task-text', { hasText: 'buy paint' }).click(); await p.locator('.task-edit').fill('buy paint, two litres'); await p.locator('.task-edit').press('Enter'); await until(p, () => put.n === 1);
  delete gh.files['Jobs.md']; gh.touch('Tidy up', agent); await p.evaluate(() => refreshTree(true)); await H.settle(p, 200); put.free(); await p.waitForTimeout(1200);
  t.check('deleted while a task\u2019s new words were on their way: nothing brings it back by itself, and the words are there', !('Jobs.md' in gh.files) && /two litres/.test(await text(p)) && /Your unsaved words are still here; Save brings the note back/.test(await said(p)), JSON.stringify([gh.files, await text(p), await said(p)])); await c.close();
}
{ // A new note whose first save meets another commit at the same moment.
  for (const left of [false, true]) { const { gh, c, p } = await device({ 'B.md': '# B\n' }); let once = true; await c.route(API, r => once && putting(r.request()) ? (once = false, r.fulfill({ status: 409, headers: CORS, json: { message: 'is at 0123 but expected 9876', status: '409' } })) : r.fallback());
    await H.newNote(p, 'Fresh idea'); await at(p, 'Fresh idea.md'); await type(p, 'My idea.'); if (left) await go(p, 'B.md');
    t.check(`a new note${left ? ', left at once,' : ''} whose first save GitHub had no time for is saved the second time`, await until(p, () => /My idea\./.test(gh.files['Fresh idea.md'])) && !once, JSON.stringify([gh.files, await said(p)])); await saved(p); t.check('without a word about a conflict', !/onflict/.test(await said(p) + await footer(p)) && none(await drafts(p)), JSON.stringify([await said(p), await footer(p), await drafts(p)])); await c.close(); }
  const { gh, c, p } = await device({ 'B.md': '# B\n' }); await c.route(API, r => putting(r.request()) ? r.fulfill({ status: 422, headers: CORS, json: { message: 'path is not allowed', status: '422' } }) : r.fallback()); await H.newNote(p, 'Fresh idea'); await at(p, 'Fresh idea.md'); await type(p, 'My idea.');
  t.check('one that GitHub refuses says so: it is not looked for elsewhere', await until(p, async () => /GitHub could not complete that action/.test(await said(p))) && /My idea/.test(await text(p)) && await footer(p) === 'Not saved: try Save again', JSON.stringify([await said(p), await footer(p)])); await c.close();
}

/* ===== a tab that slept while somebody else signed in ===== */
const signOut = async p => { await p.click('#btn-settings'); await Promise.all([p.waitForNavigation(), p.click('#f-forget')]); };
const bob = async (gh, a) => { gh.user.login = 'bob'; gh.repos[0] = { ...gh.repos[0], owner: { login: 'bob' }, name: 'bobs-notes', full_name: 'bob/bobs-notes' }; await H.signIn(a); await a.waitForFunction(() => signedIn()); await H.settle(a, 400); };
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('notes.config.v2') || '{}')), OWN = 'private words, and a secret';
async function sleeper(c) { // hears nothing, and gets no turn at the lock, until it is woken: as a tab that the browser has put to sleep
  await c.addInitScript(() => { if (window.name !== 'sleeper') return; addEventListener('storage', e => { if (!window.awake) e.stopImmediatePropagation(); }, true); const ask = navigator.locks.request.bind(navigator.locks);
    navigator.locks.request = (name, how, fn) => ask(name, how, async lock => { while (lock && !how.ifAvailable && !window.awake) await new Promise(go => setTimeout(go, 50)); return fn(lock); }); });
  const b = await c.newPage(); b.setDefaultTimeout(8000); b.on('dialog', d => d.accept().catch(() => {})); await b.goto(H.APP() + 'icon.svg'); await b.evaluate(() => { window.name = 'sleeper'; }); await b.goto(H.APP()); await b.waitForFunction(() => treeState === 'ok' && !pinScanning); await quick(b);
  await go(b, 'jobs.md'); await H.edit(b); await H.settle(b, 300); await b.evaluate(() => { window.before = true; }); return b; }
const wake = b => b.evaluate(() => { window.awake = true; }).catch(() => {}), anew = async b => { await until(b, () => b.evaluate(() => !window.before && document.readyState === 'complete').catch(() => false)); return b.evaluate(() => !window.before).catch(() => false); };
{ // Its save waited for another tab to renew the sign-in.
  const { gh, c, p: a } = await device({ 'jobs.md': '# Jobs\n\n' }); a.on('dialog', d => d.accept().catch(() => {})); const b = await sleeper(c), renewing = await hold(c, r => r.frame().page() === a, BROKER), sent = []; let his = '';
  c.on('request', r => { if (his && r.url().includes('/repos/roldaof/')) sent.push([r.method(), r.headers().authorization === 'Bearer ' + his ? 'with the second person\u2019s token' : 'with another']); });
  for (const x of [a, b]) await x.evaluate(() => { cfg.expires = Date.now() - 1000; }); await a.evaluate(() => { listedAt = 0; refreshTree(true); }); await until(a, () => renewing.n === 1); await H.setEditor(b, '# Jobs\n\n' + OWN + '\n'); await b.waitForFunction(() => saving);
  renewing.free(); await a.waitForFunction(() => cfg.expires > Date.now()); await signOut(a); await bob(gh, a); his = await a.evaluate(() => cfg.token); await wake(b); await anew(b); await a.waitForTimeout(500);
  t.check('a save that waited for a new token does not go out with the second person\u2019s', !sent.length && gh.files['jobs.md'] === '# Jobs\n\n', JSON.stringify([sent, gh.files])); t.check('that tab has started again, as the second person', await b.evaluate(() => cfg.login) === 'bob' && !(await b.evaluate(() => document.body.innerText)).includes('secret'), await b.evaluate(() => cfg.login)); await c.close();
}
for (const next of ['nobody', 'the second person']) { // Its own renewal was on its way.
  const { gh, c, p: a } = await device({ 'jobs.md': '# Jobs\n\n' }); a.on('dialog', d => d.accept().catch(() => {})); const b = await sleeper(c), renewing = await hold(c, r => r.frame().page() === b, BROKER); await b.evaluate(() => { cfg.expires = Date.now() - 1000; listedAt = 0; refreshTree(true); }); await until(b, () => renewing.n === 1);
  await signOut(a); if (next !== 'nobody') await bob(gh, a); const before = await stored(a), asked = []; b.on('request', r => { if (r.url().includes('/repos/roldaof/')) asked.push(r.url()); }); await wake(b); renewing.free(); await anew(b); await a.waitForTimeout(400); const after = await stored(a);
  t.check(`signed out while a tab was renewing the sign-in: the answer does not bring it back (${next} signed in since)`, (after.token || '') === (before.token || '') && (after.login || '') === (next === 'nobody' ? '' : 'bob'), JSON.stringify([before.login, after.login, !!after.token])); t.check(`and nothing more is asked in the first person\u2019s name (${next})`, !asked.length, asked.join()); await c.close();
}
{ // Words typed, and Settings' question answered, before it hears of anything.
  const { gh, c, p: a } = await device({ 'jobs.md': '# Jobs\n\n' }); a.on('dialog', d => d.accept().catch(() => {})); const b = await sleeper(c), who = await hold(c, r => r.frame().page() === b && r.url().endsWith('/user')); await b.evaluate(() => { openSettings(); }); await until(b, () => who.n > 0); await signOut(a); await bob(gh, a); const before = await stored(a);
  await b.evaluate(() => { AUTOSAVE_MS = 1e6; }); await H.setEditor(b, '# Jobs\n\n' + OWN + '\n'); t.check('words typed there are not left in the second person\u2019s browser', !(await a.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes('secret'), JSON.stringify(await drafts(a)));
  who.free(); await b.waitForTimeout(400); const after = await stored(a); t.check('nor does an answer about the first person change who is signed in', after.token === before.token && after.login === 'bob' && after.repo === 'bobs-notes', JSON.stringify([before.login, after.login, after.repo]));
  const shown = () => a.evaluate(() => localStorage.getItem('notes.ui.v1')), his = await shown(); await b.evaluate(() => { ui.last = 'jobs.md'; saveUi(); for (let i = 0; i < 2; i++) saveCfg(); }); t.check('nor do the names of the first person\u2019s notes, or their settings, come back', await shown() === his && !/jobs\.md/.test(his) && (await stored(a)).login === 'bob', JSON.stringify([await shown(), (await stored(a)).login])); await c.close();
}
{ // GitHub never said either's name.
  const { gh, c, p: a } = await device({ 'jobs.md': '# Jobs\n\n' }); a.on('dialog', d => d.accept().catch(() => {})); await c.route(API, r => r.request().url().endsWith('/user') ? r.abort() : r.fallback()); await a.evaluate(() => { cfg.login = ''; saveCfg(); }); const b = await sleeper(c); await signOut(a); await bob(gh, a);
  await b.evaluate(() => { listedAt = 0; refreshTree(true); }); t.check('two sign-ins are told apart without their names', await anew(b) && (await stored(a)).login === '', JSON.stringify(await stored(a))); await c.close();
}
{ // A personal token that has expired, replaced in another tab.
  const [OLD, NEW] = ['OLD', 'NEW'].map(x => 'github_pat_11' + x.repeat(3) + '0123456789_abcdefghijklmnopqrstuvwxyz'), pat = { repos: ['roldaof/obsidian-vault'], write: true }, gh = H.fakeGitHub({ files: { 'jobs.md': '# Jobs\n\n' } }); gh.pats = new Map([[OLD, pat]]);
  const use = async (p, token) => { await p.waitForSelector('#f-signin:not([disabled])'); if (!await p.evaluate(() => document.getElementById('pat').open)) await p.click('#pat summary'); await p.fill('#f-pat', token); await p.click('#f-pat-go'); await p.waitForFunction(() => typeof configured === 'function' && configured() && treeState === 'ok' && files.length); await H.settle(p, 300); };
  const c = await H.context(gh), a = await H.page(c); a.setDefaultTimeout(8000); await use(a, OLD); const b = await sleeper(c), late = await hold(c, r => r.frame().page() === b); pat.revoked = true; await b.evaluate(() => { listedAt = 0; refreshTree(true); }); await until(b, () => late.n > 0);
  await a.evaluate(() => { listedAt = 0; refreshTree(true); }); await a.waitForFunction(() => !signedIn()); gh.pats.set(NEW, { ...pat, revoked: false }); await use(a, NEW); await wake(b); late.free(); await a.waitForTimeout(1200);
  t.check('an old token refused late does not sign out the tab with the new one', (await stored(a)).token === NEW && await a.evaluate(() => signedIn()) && await b.evaluate(() => signedIn()).catch(() => false), JSON.stringify([(await stored(a)).token, await a.evaluate(() => signedIn())])); await c.close();
}
{ // Two people with a personal token each.
  const [ONE, TWO] = ['ONE', 'TWO'].map(x => 'github_pat_11' + x.repeat(3) + '0123456789_abcdefghijklmnopqrstuvwxyz'), gh = H.fakeGitHub({ files: { 'jobs.md': '# Jobs\n\n' } }); gh.pats = new Map([ONE, TWO].map(x => [x, { repos: ['roldaof/obsidian-vault'], write: true }]));
  const use = async (p, token) => { await p.waitForSelector('#f-signin:not([disabled])'); if (!await p.evaluate(() => document.getElementById('pat').open)) await p.click('#pat summary'); await p.fill('#f-pat', token); await p.click('#f-pat-go'); await p.waitForFunction(() => typeof configured === 'function' && configured() && treeState === 'ok' && files.length); await H.settle(p, 300); };
  const c = await H.context(gh), a = await H.page(c); a.setDefaultTimeout(8000); a.on('dialog', d => d.accept().catch(() => {})); await use(a, ONE); const b = await sleeper(c); await signOut(a); await use(a, TWO); await H.setEditor(b, '# Jobs\n\n' + OWN + '\n').catch(() => {}); await wake(b);
  t.check('two personal tokens, one after the other: the tab that slept starts again, and leaves no words behind', await anew(b) && gh.files['jobs.md'] === '# Jobs\n\n' && !(await a.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes('secret') && (await stored(a)).token === TWO, JSON.stringify([gh.files, (await stored(a)).token])); await c.close();
}
{ // A tab asleep in the middle of its renewal keeps the lock.
  const { gh, c, p: a } = await device({ 'jobs.md': '# Jobs\n\n' }); await go(a, 'jobs.md'); await H.settle(a, 200); const b = await tab(c), renewing = await hold(c, r => r.frame().page() === b, BROKER); await real(b); await a.evaluate(() => { const wait = AbortSignal.timeout; AbortSignal.timeout = ms => wait.call(AbortSignal, ms / 20); });
  gh.expireAll(); for (const x of [a, b]) await x.evaluate(() => { cfg.expires = Date.now() - 1000; }); await b.evaluate(() => { listedAt = 0; refreshTree(true); }); await until(b, () => renewing.n === 1); await type(a, 'typed in the tab on screen');
  t.check('a tab asleep in the middle of renewing the sign-in does not hold up the others for ever', await until(a, () => /on screen/.test(gh.files['jobs.md']), 8000), JSON.stringify([gh.files, await said(a)])); renewing.free(); await c.close();
}

/* ===== the same note in two tabs ===== */
{
  const { gh, c, p: a } = await device({ 'Plan.md': '# Plan\n\n', 'B.md': '# B\n' }); await go(a, 'Plan.md'); await H.settle(a, 200); const b = await tab(c); await go(b, 'Plan.md'); await H.settle(b, 200); const net = await noSignal(c);
  await type(a, 'FIRST paragraph.'); await type(b, 'SECOND paragraph.'); const two = await drafts(a), names = Object.keys(two).sort();
  t.check('without a signal: what the second tab writes does not take the place of what the first has written', names.join() === 'Plan (unsaved copy).md,Plan.md' && /FIRST/.test(two[names[0]]) && /SECOND/.test(two[names[1]]), JSON.stringify(two));
  t.check('it says where the other words are, and they have a tab', /Other unsaved words for it are kept as Plan \(unsaved copy\)\.md\./.test(await said(b)) || /Could not reach/.test(await said(b)), await said(b)); t.check('(with its mark)', (await tabs(b)).includes('Plan (unsaved copy) (unsaved)'), JSON.stringify(await tabs(b)));
  await type(a, ' And on.'); await type(b, ' And more.'); await type(a, ' Again.'); const still = await drafts(a); t.check('both go on writing: two drafts, each with the last words of one tab', Object.keys(still).length === 2 && Object.values(still).some(x => /FIRST paragraph\. And on\. Again\./.test(x)) && Object.values(still).some(x => /SECOND paragraph\. And more\./.test(x)), JSON.stringify(still));
  await a.close(); await go(b, 'Plan (unsaved copy).md'); t.check('the copy opens, with a signal or without', /FIRST|SECOND/.test(await text(b)) && await path(b) === 'Plan (unsaved copy).md', JSON.stringify([await path(b), await text(b)]));
  net.back(); await b.click('#btn-save'); t.check('and can be saved as a note of its own', await until(b, () => 'Plan (unsaved copy).md' in gh.files), JSON.stringify([Object.keys(gh.files), await said(b)])); await c.close();
}
{ // One of them has left the note, and the save it left behind meets the other's.
  const { gh, c, p: a } = await device({ 'Plan.md': '# Plan\n\n', 'B.md': '# B\n' }); await go(a, 'Plan.md'); await H.settle(a, 200); const b = await tab(c); await go(b, 'Plan.md'); await H.settle(b, 200); const late = await hold(c, r => putting(r) && r.frame().page() === a);
  await type(a, 'FIRST paragraph.'); await go(a, 'B.md'); await until(a, () => late.n === 1); await type(b, 'SECOND paragraph.'); await until(b, () => /SECOND/.test(gh.files['Plan.md'])); await type(b, ' And more.'); late.free(); await saved(a); await saved(b); await a.waitForTimeout(300);
  const all = JSON.stringify([gh.files, await drafts(a), await text(b)]); t.check('a save left behind that meets another tab\u2019s: nobody\u2019s words are gone', /FIRST paragraph/.test(all) && /SECOND paragraph\. And more/.test(all), all); await c.close();
}
{ // In one tab: a picture's link asked for while a task's new words are being saved.
  const { gh, c, p } = await device({ 'A.md': JOBS, 'B.md': '# B\n', 'pic.png': 'not really a picture' }); await go(p, 'A.md'); await H.preview(p); await H.settle(p, 200); const put = await hold(c, putting); await p.locator('.task-text', { hasText: 'buy paint' }).click(); await p.locator('.task-edit').fill('buy paint at noon'); await p.evaluate(() => { openImage('pic.png'); });
  await p.click('#iv-insert'); await until(p, () => put.n === 1); t.check('the link to a picture waits for a task that is being saved', await p.evaluate(() => inPreview()), String(put.n)); put.free(); await p.waitForFunction(() => !inPreview()); await type(p, 'TYPED'); await go(p, 'B.md'); await saved(p);
  t.check('and task, link and words are all there', await until(p, () => /buy paint at noon/.test(gh.files['A.md']) && /pic\.png/.test(gh.files['A.md']) && /TYPED/.test(gh.files['A.md'])), gh.files['A.md']); await c.close();
}

/* ===== the last words before a note is left ===== */
{ // More typed while the first save of a new note is on its way.
  const { gh, c, p } = await device({ 'Other.md': '# Other\n' }); await slow(c, () => 400); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'First words.'); await p.waitForFunction(() => saving); await type(p, ' Last words.'); await go(p, 'Other.md');
  t.check('typed while a new note\u2019s first save was on its way, then left: the last words are saved', await until(p, () => /First words\. Last words\./.test(gh.files['Idea.md']), 9000), JSON.stringify([gh.files, await said(p)])); await saved(p);
  t.check('and its tab does not go on saying unsaved', (await tabs(p)).join() === 'Idea,Other' && none(await drafts(p)), JSON.stringify([await tabs(p), await drafts(p)])); await c.close();
}
{ // Left while its save is on its way.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n' }); await real(p); await go(p, 'B.md'); await go(p, 'A.md'); await H.settle(p, 200); const put = await hold(c, putting); await type(p, 'Words in A.'); await go(p, 'B.md'); await until(p, () => put.n === 1); const before = (await tabs(p)).join(); put.free(); await until(p, () => /Words/.test(gh.files['A.md']));
  t.check('left while its save is on its way: its tab says unsaved until that has arrived, and no longer', before === 'B,A (unsaved)' && await until(p, async () => (await tabs(p)).join() === 'B,A', 1500), JSON.stringify([before, await tabs(p)])); await c.close();
}
{ // Today while another note is still being opened, at a moment when it cannot be had.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n', 'F/C.md': '# C\n' }); await real(p); await go(p, 'A.md'); await H.settle(p, 200); await forget(p); const ask = await hold(c, asking), late = await hold(c, reading('B.md')); await p.evaluate(() => { openFile('B.md'); }); await until(p, () => late.n === 1); await p.evaluate(() => { checkAccess(); }); await p.click('#btn-today').catch(() => {}); await until(p, async () => /still being checked/.test(await said(p)));
  late.free(); ask.free(); await H.settle(p, 300); await p.evaluate(() => { moveNote('F/C.md', 'C.md'); }); t.check('Today, pressed while a note opens, cannot be had: nothing goes on waiting for that note', await until(p, () => 'C.md' in gh.files) && await path(p) === 'A.md', JSON.stringify([gh.files, await path(p), await said(p)]));
  await type(p, 'Words in A.'); t.check('and writing goes on in the one that is open', await until(p, () => /Words in A/.test(gh.files['A.md'])), JSON.stringify([gh.files, await said(p)])); await c.close();
}
for (const how of ['another note opened', 'its tab closed', 'back to the first']) { // Two notes wait for one save.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n\n', 'C.md': '# C\n' }); await go(p, 'A.md'); await go(p, 'B.md'); await H.settle(p, 200); const put = await hold(c, putting); await type(p, 'Words in B.'); await go(p, 'A.md'); await until(p, () => put.n === 1); await type(p, 'Words in A.');
  if (how === 'another note opened') { await go(p, 'C.md'); await type(p, 'Words in C.'); await p.evaluate(() => { saveCurrent(true); }); } else if (how === 'its tab closed') await p.evaluate(() => { closeNoteTab('A.md'); }); else await p.evaluate(() => { openFile('B.md'); });
  put.free(); await until(p, () => /Words in A\./.test(gh.files['A.md'])); await saved(p); t.check(`words in one note, typed while another was being saved, are saved too (${how})`, gh.files['A.md'] === '# A\n\nWords in A.' && gh.files['B.md'] === '# B\n\nWords in B.' && (!how.startsWith('another') || /Words in C/.test(gh.files['C.md'])), JSON.stringify(gh.files));
  t.check(`and none is left on the device (${how})`, none(await drafts(p)) && !/unsaved/.test(await tabs(p)), JSON.stringify([await drafts(p), await tabs(p)])); await c.close();
}
{ // While GitHub is asked whether the repository can be changed.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'C.md': '# C\n\n', 'Jobs.md': JOBS }); await go(p, 'A.md'); await H.settle(p, 200); const ask = await hold(c, asking); await p.click('#btn-refresh'); await until(p, () => ask.n === 1); await type(p, 'Quick words.'); await go(p, 'C.md'); await type(p, 'And here.'); await p.click('#btn-save');
  t.check('(nothing is written before the answer)', !/Quick/.test(gh.files['A.md']) && !/here/.test(gh.files['C.md']) && /Checking whether/.test(await said(p)), await said(p)); ask.free();
  t.check('typed and left while the access was being checked: saved when that is done', await until(p, () => gh.files['A.md'] === '# A\n\nQuick words.' && gh.files['C.md'] === '# C\n\nAnd here.'), JSON.stringify([gh.files, await said(p)])); await saved(p);
  await go(p, 'Jobs.md'); await H.preview(p); await H.settle(p, 200); ask.again(); await p.click('#btn-refresh'); await p.waitForFunction(() => accessPending); await p.locator('.task-text', { hasText: 'buy paint' }).click(); await p.locator('.task-edit').fill('buy paint, two litres'); await p.locator('.task-edit').press('Enter');
  t.check('a task\u2019s new words, saved at that moment, are not refused', await p.locator('.task-edit').count() === 0 && /two litres/.test(await text(p)), JSON.stringify([await said(p), await text(p)])); ask.free(); t.check('and go out with the rest', await until(p, () => /buy paint, two litres/.test(gh.files['Jobs.md'])), gh.files['Jobs.md']); await c.close();
}
{ // And the answer does not come.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'C.md': '# C\n' }); await go(p, 'A.md'); await H.settle(p, 200); await c.route(API, r => asking(r.request()) ? r.abort() : r.fallback()); const ask = await hold(c, asking); await p.evaluate(() => { checkAccess(); }); await type(p, 'Quick words.'); await p.waitForFunction(() => saveAgain.size); ask.free();
  t.check('typed while the access was being checked, and there is no answer: saved all the same', await until(p, () => gh.files['A.md'] === '# A\n\nQuick words.', 4000), JSON.stringify([gh.files, await said(p)])); await c.close();
}
{ // The star, at such moments.
  const { gh, c, p } = await device({ 'A.md': '# A\n\nwords\n', 'B.md': '# B\n\n', 'C.md': '# C\n' }); await go(p, 'A.md'); await H.settle(p, 200); const ask = await hold(c, asking); await p.click('#btn-refresh'); await until(p, () => ask.n === 1); await p.click('#btn-pin'); ask.free();
  t.check('a star pressed while the access was being checked is saved by itself', await until(p, () => /pinned: true/.test(gh.files['A.md'])), JSON.stringify([gh.files['A.md'], await said(p)])); await saved(p);
  const net = await noSignal(c); await go(p, 'C.md'); await H.settle(p, 200); await p.click('#btn-pin'); await until(p, async () => /Could not reach/.test(await said(p))); net.back(); t.check('and one pressed without a signal when that is back', await until(p, () => /pinned: true/.test(gh.files['C.md'])), JSON.stringify([gh.files['C.md'], await said(p)])); await c.close();
}

/* ===== unsaved words at a note's old place, and what is at its new one ===== */
const PLAN = '# Plan\n\nfirst line\n\nlast line\n', there = p => p.evaluate(() => [...document.querySelectorAll('#note-tabs span')].map(s => s.textContent).join());
async function clash(files = {}) { // The words in Plan.md clash with the agent's; it is left, and then the agent moves it.
  const d = await device({ 'Plan.md': PLAN, 'C.md': '# C\n', ...files }), { gh, p } = d; await go(p, 'Plan.md'); await H.settle(p, 200); gh.files['Plan.md'] = PLAN.replace('last line', 'last line, says the agent'); gh.touch('agent', agent);
  await p.evaluate(() => { previewView(false); editor.setValue(editor.getValue().replace('last line', 'last line, says I')); current.touched = true; saveCurrent(); }); await p.waitForFunction(() => current.conflict && !saving); await go(p, 'C.md'); await H.settle(p, 200); moves(gh, 'Plan.md', 'new/Plan.md'); await p.click('#btn-refresh'); await saved(p); return d;
}
{ // The new place is on the screen, with nothing unsaved in it.
  const { gh, c, p } = await clash(); await go(p, 'new/Plan.md'); await H.settle(p, 200); await p.evaluate(() => { openFile('Plan.md'); }); await at(p, 'new/Plan.md'); await H.settle(p, 300);
  t.check('unsaved words of a note that has moved, opened from its new place: they are there', /says I/.test((await text(p)) || '') && /says I/.test((await drafts(p))['new/Plan.md']), JSON.stringify([await path(p), await text(p), await drafts(p), await there(p)])); await c.close();
}
{ // At the new place somebody has written too, and that is not saved either.
  const { gh, c, p } = await clash(), net = await noSignal(c); await go(p, 'new/Plan.md'); await type(p, 'more, at the new place'); await go(p, 'C.md'); await H.settle(p, 200); const refuse = await hold(c, putting); net.back(); await p.evaluate(() => { openFile('Plan.md'); }); await p.waitForFunction(() => !openingPath && current?.path !== 'C.md'); await H.settle(p, 300);
  const kept = Object.values(await drafts(p)); t.check('unsaved words at both places: none takes the place of the others', kept.some(x => /says I/.test(x)) && kept.some(x => /at the new place/.test(x)), JSON.stringify([await drafts(p), await there(p), await said(p)]));
  t.check('those that were asked for are on the screen, and it says where the note is', /says I/.test(await text(p)) && /Plan\.md was moved on GitHub: it is now new\/Plan\.md\. Your unsaved text for it is here, as a new note\./.test(await said(p)), JSON.stringify([await path(p), await text(p), await said(p)]));
  refuse.free(); t.check('and the others are saved where the note is', await until(p, () => /more, at the new place/.test(gh.files['new/Plan.md']), 9000), JSON.stringify([gh.files, await said(p)])); await c.close();
}
{ // Both on their way at once.
  const { gh, c, p } = await device({ 'Plan.md': PLAN, 'C.md': '# C\n' }); await real(p); await go(p, 'C.md'); await go(p, 'Plan.md'); await H.settle(p, 200); const puts = await gates(c, putting); await type(p, 'from the old place'); await until(p, () => puts.length === 1); await go(p, 'C.md'); moves(gh, 'Plan.md', 'new/Plan.md'); await p.evaluate(() => { refreshTree(true); }); await p.waitForFunction(() => treeState === 'ok' && !!fileAt('new/Plan.md'));
  await go(p, 'new/Plan.md'); await p.evaluate(() => { const ta = document.getElementById('cm-stub'); if (inPreview()) previewView(false); editor.setValue(editor.getValue().replace('first line', 'first line, from the new place')); current.touched = true; saveCurrent(); }); await until(p, () => puts.length === 2); puts[0](); await H.settle(p, 500); puts[1](); for (let i = 2; i < 9; i++) { await until(p, () => puts.length > i, 700); puts[i]?.(); }
  t.check('words on their way to the old place and to the new one: both arrive', await until(p, () => gh.files['new/Plan.md'] === PLAN.replace('first line', 'first line, from the new place') + 'from the old place') && none(await drafts(p)) && !/unsaved/.test(await there(p)), JSON.stringify([gh.files, await drafts(p), await there(p), await said(p)])); await c.close();
}
{ // Both left, and sent once the signal is back: the ones at the new place have a way of their own.
  const { gh, c, p } = await device({ 'Plan.md': PLAN, 'C.md': '# C\n' }); await go(p, 'C.md'); await go(p, 'Plan.md'); await H.settle(p, 200); const net = await noSignal(c); await type(p, 'from the old place'); await until(p, async () => /Offline/.test(await footer(p))); await go(p, 'C.md'); net.back(); let first = true; const puts = await gates(c, r => putting(r) && !(first = !first && false));
  moves(gh, 'Plan.md', 'new/Plan.md'); await p.evaluate(() => { refreshTree(true); }); await p.waitForFunction(() => !!fileAt('new/Plan.md')); await go(p, 'new/Plan.md'); await p.evaluate(() => { if (inPreview()) previewView(false); editor.setValue(editor.getValue().replace('first line', 'first line, from the new place')); current.touched = true; }); await go(p, 'C.md'); for (let i = 0; i < 9; i++) { await until(p, () => puts.length > i, 900); puts[i]?.(); }
  t.check('the same, both left', await until(p, () => gh.files['new/Plan.md'] === PLAN.replace('first line', 'first line, from the new place') + 'from the old place') && none(await drafts(p)), JSON.stringify([gh.files, await drafts(p), await there(p), await said(p)])); await c.close();
}
{ // A tick on its way, and another tab renames the note; it is opened again before GitHub has answered.
  const { gh, c, p } = await device({ 'Jobs.md': JOBS, 'C.md': '# C\n' }); await real(p); await go(p, 'Jobs.md'); await H.preview(p); const q = await tab(c); await go(q, 'Jobs.md'); await H.settle(q, 300); const put = await hold(c, r => putting(r) && r.frame().page() === p); await H.tick(p, 'buy paint'); await until(p, () => put.n === 1);
  await H.moveNote(q, 'Paint.md'); await until(p, () => 'Paint.md' in gh.files); await until(p, async () => await path(p) === 'Paint.md'); await p.evaluate(() => { openFile('Paint.md'); }); await H.settle(p, 300); put.free();
  t.check('a tick on its way while another tab renames the note: it is in the note under its new name', await until(p, () => gh.files['Paint.md'] === JOBS.replace('[ ] buy', '[x] buy')) && !('Jobs.md' in gh.files) && await until(p, () => p.getByRole('checkbox', { name: 'buy paint', exact: true }).isChecked()), JSON.stringify([gh.files, await path(p), await said(p)])); await c.close();
}
{ // The open note is the one that moves, to where unsaved words wait.
  const { gh, c, p } = await device({ 'Plan.md': PLAN, 'C.md': '# C\n' }); await go(p, 'Plan.md'); await H.settle(p, 200); await p.evaluate(() => { draftStore().setItem(draftKey('new/Plan.md'), JSON.stringify({ text: '# Plan\n\nwords that waited there\n', sha: null })); draftKept[draftKey('new/Plan.md')] = draftWritten[draftKey('new/Plan.md')] = '# Plan\n\nwords that waited there\n'; });
  moves(gh, 'Plan.md', 'new/Plan.md'); await p.click('#btn-refresh'); await until(p, async () => await path(p) === 'new/Plan.md'); await H.settle(p, 200); await type(p, 'my own words'); await until(p, () => /my own words/.test(gh.files['new/Plan.md'])); await saved(p);
  t.check('the open note moves to where unsaved words wait: they are not written over', Object.values(await drafts(p)).some(x => /words that waited there/.test(x)) && /my own words/.test(gh.files['new/Plan.md']), JSON.stringify([gh.files, await drafts(p), await there(p)])); await c.close();
}
{ // Renamed here to the name of a new note that was never saved.
  const { gh, c, p } = await device({ 'Plan.md': PLAN, 'C.md': '# C\n' }); await c.route(API, r => putting(r.request()) ? r.fulfill({ status: 422, headers: CORS, json: { message: 'path is not allowed', status: '422' } }) : r.fallback()); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'my only copy'); await until(p, async () => /could not complete/.test(await said(p))); await go(p, 'Plan.md'); await H.settle(p, 300); await p.evaluate(() => { closeNoteTab('Idea.md'); });
  const why = await H.moveNote(p, 'Idea.md'); t.check('a note is not renamed to the name of one that waits to be saved', why === 'Idea.md is already open as a note. Choose another name.' && /my only copy/.test((await drafts(p))['Idea.md']) && 'Plan.md' in gh.files, JSON.stringify([why, await drafts(p), Object.keys(gh.files)])); await c.close();
}

/* ===== between two notes: the one that is left still shows while the next is fetched, and somebody writes on in it ===== */
for (const [where, change] of [['the same line', x => x.replace('One', 'One, says the agent')], ['another line', x => x.replace('first line', 'first line, says the agent')]]) { // Its save is on its way, and meets a change of the agent.
  const { gh, c, p } = await device({ 'B.md': '# B\n\nfirst line\n\n', 'C.md': '# C\n' }); await real(p); await go(p, 'B.md'); await H.settle(p, 200); await forget(p); const puts = await gates(c, putting), next = await gates(c, reading('C.md')); await type(p, 'One'); await until(p, () => puts.length === 1); await type(p, ' two'); await p.evaluate(() => { openFile('C.md'); }); await until(p, () => next.length === 1);
  puts[0](); await until(p, () => puts.length === 2); await type(p, ' three'); gh.files['B.md'] = change(gh.files['B.md']); gh.touch('agent', agent); const theirs = gh.files['B.md']; puts[1](); await H.settle(p, 300); for (let i = 2; i < 5; i++) { await until(p, () => puts.length > i, 600); puts[i]?.(); } next[0](); await at(p, 'C.md'); for (let i = 3; i < 7; i++) { await until(p, () => puts.length > i, 300); puts[i]?.(); } await H.settle(p, 300);
  if (where === 'another line') t.check('writing goes on in a note until the next one shows, while the agent writes in another line: everything is saved', gh.files['B.md'] === '# B\n\nfirst line, says the agent\n\nOne two three' && none(await drafts(p)) && (await tabs(p)).join() === 'B,C', JSON.stringify([gh.files['B.md'], await drafts(p), await tabs(p)]));
  else { t.check('and in the same line: the last words are kept, and the agent\u2019s stay', /One two three/.test((await drafts(p))['B.md']) && gh.files['B.md'] === theirs && (await tabs(p)).join() === 'B (unsaved),C', JSON.stringify([gh.files['B.md'], await drafts(p), await tabs(p)])); await go(p, 'B.md'); t.check('(they are there again when it is opened)', /One two three/.test(await text(p)), await text(p)); }
  await c.close();
}
{ // Nothing on its way: only the words written after the next note was chosen. Then the next note cannot be had, and the same note is chosen again.
  const { gh, c, p } = await device({ 'B.md': '# B\n\n', 'C.md': '# C\n' }); await real(p); await go(p, 'B.md'); await H.settle(p, 200); await forget(p); let lost = false; await c.route(API, r => lost && reading('C.md')(r.request()) ? r.abort() : r.fallback()); const next = await gates(c, reading('C.md')), same = await gates(c, reading('B.md')); await p.evaluate(() => { openFile('C.md'); }); await until(p, () => next.length === 1); await type(p, 'Late words.'); next[0](); await at(p, 'C.md');
  t.check('words written after the next note was chosen are saved too', await until(p, () => gh.files['B.md'] === '# B\n\nLate words.') && await until(p, async () => none(await drafts(p)) && (await tabs(p)).join() === 'B,C'), JSON.stringify([gh.files['B.md'], await drafts(p), await tabs(p)]));
  await p.evaluate(() => { openFile('B.md'); }); await until(p, () => same.length === 1); same[0](); await at(p, 'B.md'); await H.settle(p, 200); await forget(p); await p.evaluate(() => { openFile('C.md'); }); await until(p, () => next.length === 2); await type(p, ' And more.'); lost = true; next[1](); await until(p, async () => /Could not reach/.test(await said(p)));
  t.check('and when it cannot be had after all', await path(p) === 'B.md' && await until(p, () => gh.files['B.md'] === '# B\n\nLate words. And more.'), JSON.stringify([await path(p), gh.files['B.md'], await said(p)])); await H.settle(p, 200); await forget(p); await H.edit(p); await p.evaluate(() => { openFile('B.md'); }); await until(p, () => same.length === 2); await type(p, ' Still here.'); const where = () => p.evaluate(() => [current.path, editor.getValue().split('\n').pop(), document.activeElement.id, inPreview()].join('|')), before = await where(); same[1](); await p.waitForFunction(() => !openingPath);
  t.check('the note somebody writes in, chosen again: nothing moves under the hands', before === 'B.md|Late words. And more. Still here.|cm-stub|false' && await where() === before && await until(p, () => /Still here\./.test(gh.files['B.md'])), JSON.stringify([before, await where(), gh.files['B.md']])); await c.close();
}
{ // Words of an earlier visit, on a version GitHub no longer has; the note is left before they could be saved.
  const { gh, c, p } = await device({ 'A.md': '# A\n\nfirst line\n\nlast line\n\n', 'C.md': '# C\n' }); await go(p, 'A.md'); await H.settle(p, 200); const net = await noSignal(c); await type(p, 'My words.'); await until(p, async () => (await drafts(p))['A.md']); await p.close();
  gh.files['A.md'] = '# A\n\nfirst line\n\nby the agent\n\nlast line\n\n'; gh.touch('agent', agent); net.back(); const q = await tab(c); await go(q, 'A.md'); await H.settle(q, 200); const told = await said(q); net.lost(); await type(q, ' More.'); await go(q, 'C.md'); await H.settle(q, 200); net.back();
  t.check('words of an earlier visit, left before they could be saved: they go in, and what the agent wrote meanwhile stays', /also changed on GitHub/.test(told) && await until(q, () => /More\./.test(gh.files['A.md']), 9000) && gh.files['A.md'] === '# A\n\nfirst line\n\nby the agent\n\nlast line\n\nMy words. More.', JSON.stringify([told, gh.files['A.md'], await said(q)])); await until(q, async () => none(await drafts(q))); t.check('and this tab goes on in their place: there is no copy of them', none(await drafts(q)) && (await tabs(q)).join() === 'A,C', JSON.stringify([await drafts(q), await tabs(q)])); await c.close();
}
for (const end of ['put together', 'refused']) { // Whoever writes newer words into the note's draft while earlier ones are on their way: those stay.
  const { gh, c, p } = await device({ 'A.md': '# A\n\nfirst line\n\nlast line\n', 'C.md': '# C\n' }); await real(p); await go(p, 'C.md'); await go(p, 'A.md'); await H.settle(p, 200); const put = await hold(c, putting), net = await noSignal(c); await type(p, 'One'); await until(p, async () => /Offline/.test(await footer(p))); await go(p, 'C.md'); net.back(); await p.evaluate(() => { saveWaiting(true); }); await until(p, () => put.n > 0);
  gh.files['A.md'] = end === 'refused' ? gh.files['A.md'] + 'One, says the agent' : gh.files['A.md'].replace('first line', 'first line, says the agent'); gh.touch('agent', agent); await p.evaluate(() => { var d = readDraft('A.md'); keepDraft('A.md', d.text + ' two', d.sha); }); put.free(); await until(p, async () => /Merged|kept/.test(await said(p))); await H.settle(p, 200);
  t.check(`newer words in a note\u2019s draft stay when the earlier ones are ${end}`, /One two$/.test((await drafts(p))['A.md']) && /says the agent/.test(gh.files['A.md']), JSON.stringify([gh.files, await drafts(p), await said(p)])); await c.close();
}
for (const end of ['refused', 'not answered']) { // Two tabs write at the same moment: the other one, done with its own words, takes these out of the place they share.
  const { gh, c, p } = await device({ 'A.md': '# A\n\nfirst line\n\nlast line\n', 'C.md': '# C\n' }); await real(p); await go(p, 'C.md'); await go(p, 'A.md'); await H.settle(p, 200); const wait = []; await c.route(API, async r => { if (!putting(r.request()) || wait.length) return r.fallback(); await new Promise(go => wait.push(go)); return end === 'refused' ? r.fallback() : r.abort(); });
  await type(p, 'Mine.'); await until(p, () => wait.length > 0); await go(p, 'C.md'); await p.evaluate(() => { dropDraft('A.md'); }); if (end === 'refused') { gh.files['A.md'] += 'Theirs.'; gh.touch('agent', agent); } const net = end === 'refused' ? null : await noSignal(c); wait[0]();
  t.check(`words of a note that was left are kept when their save is ${end}, whatever another tab did to them`, await until(p, async () => /Mine\.$/.test((await drafts(p))['A.md'])), JSON.stringify([gh.files, await drafts(p), await said(p)]));
  if (net) { net.back(); await p.evaluate(() => { saveWaiting(true); }); t.check('and they go in once there is a signal', await until(p, async () => /Mine\.$/.test(gh.files['A.md'])) && await until(p, async () => none(await drafts(p))), JSON.stringify([gh.files, await drafts(p), await said(p)])); } await c.close();
}
{ // What is being discarded is not saved, whatever is typed until it is gone.
  const { gh, c, p } = await device({ 'B.md': '# B\n\nfirst line\n' }); await real(p); await go(p, 'B.md'); await H.settle(p, 200); gh.files['B.md'] = '# B\n\nfirst line, says the agent\n'; gh.touch('agent', agent); await p.evaluate(() => { previewView(false); editor.setValue('# B\n\nfirst line, says I\n'); current.touched = true; saveCurrent(); }); await p.waitForFunction(() => current.conflict && !saving); await H.settle(p, 200);
  const puts = gh.commits.length, again = await gates(c, reading('B.md')); await p.click('#btn-discard'); await until(p, () => again.length === 1); await type(p, 'typed after Discard'); await p.waitForTimeout(700); again[0](); await p.waitForFunction(() => !openingPath); await H.settle(p, 500);
  t.check('what is being discarded is not saved, nor what is typed until it is gone', gh.commits.length === puts && await text(p) === '# B\n\nfirst line, says the agent\n' && none(await drafts(p)) && !await p.evaluate(() => dirty()), JSON.stringify([gh.files['B.md'], await text(p), await drafts(p)])); await c.close();
}

/* ===== words in a task's field ===== */
for (const what of ['another note opened from its tab', 'Edit pressed', 'the page put away', 'the note renamed', 'Home pressed']) {
  const { gh, c, p } = await device({ 'Jobs.md': JOBS, 'Other.md': '# Other\n' }, PHONE); await go(p, 'Other.md'); await go(p, 'Jobs.md'); await H.preview(p); await H.settle(p, 200); await p.locator('.task-text', { hasText: 'buy paint' }).click(); await p.locator('.task-edit').fill('buy paint, two litres');
  if (what.startsWith('another')) await p.click('#note-tabs button[title="Other.md"]'); if (what === 'Edit pressed') await p.click('#btn-preview'); if (what === 'Home pressed') await p.click('#bar button[data-i="home"]'); if (what === 'the note renamed') await H.moveNote(p, 'Work/Jobs.md');
  if (what === 'the page put away') await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  const now = () => gh.files['Jobs.md'] || gh.files['Work/Jobs.md']; t.check(`words in a task\u2019s field are saved: ${what}`, await until(p, () => now() === JOBS.replace('paint', 'paint, two litres')), JSON.stringify([gh.files, await said(p)])); await saved(p);
  if (what === 'Edit pressed') t.check('and the editor has them', !await p.evaluate(() => inPreview()) && /two litres/.test(await text(p)), await text(p)); if (what === 'the note renamed') t.check('and the rename went on', await path(p) === 'Work/Jobs.md' && !('Jobs.md' in gh.files), JSON.stringify([gh.files, await said(p)])); await c.close();
}

/* ===== tried again until it is there ===== */
for (const [first, answer] of [['a 502', r => r.fulfill({ status: 502, headers: CORS, body: '<html>bad gateway</html>' })], ['the sign-in page of a hotel', r => r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/html' }, body: '<html>Welcome to the hotel</html>' })], ['GitHub\u2019s limit', r => r.fulfill({ status: 403, headers: { ...CORS, 'access-control-expose-headers': '*', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 2) }, json: { message: 'API rate limit exceeded' } })]]) {
  const { gh, c, p } = await device({ 'A.md': '# A\n\n' }); await go(p, 'A.md'); await H.settle(p, 200); const net = await noSignal(c); let once = true; await type(p, 'Typed in the tunnel.'); await until(p, async () => /Offline/.test(await footer(p)));
  await c.route(API, r => once && /git\/trees/.test(r.request().url()) && r.request().method() === 'GET' ? (once = false, answer(r)) : r.fallback()); await c.route(API, r => r.fallback()); net.back(); await p.waitForTimeout(100);
  t.check(`the signal is back, and the first answer is ${first}: the note is saved all the same`, await until(p, () => /tunnel/.test(gh.files['A.md']), 12000), JSON.stringify([once, gh.files, await said(p), await footer(p)])); await c.close();
}
{ // No signal just when the sign-in has to be renewed.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', '.obsidian/daily-notes.json': '{"folder":"Daily"}' }); await go(p, 'A.md'); await H.settle(p, 200); const net = await noSignal(c); await p.evaluate(() => { cfg.expires = Date.now() - 1000; }); gh.expireAll(); await type(p, 'Typed in the tunnel.');
  t.check('no signal, and the sign-in due for renewal: that is no signal too', await until(p, async () => await footer(p) === 'Offline: kept on this device'), JSON.stringify([await footer(p), await said(p)])); net.back(); t.check('and it is saved when it is back', await until(p, () => /tunnel/.test(gh.files['A.md']), 9000), JSON.stringify([gh.files, await said(p)])); await c.close();
}
for (const how of ['another note opened', 'its tab closed', 'the last tab closed']) { // The note was left before the signal came back.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n\n' }); if (!how.startsWith('the last')) await go(p, 'B.md'); await go(p, 'A.md'); await H.settle(p, 200); const net = await noSignal(c); await type(p, 'Typed in the tunnel.');
  if (how.startsWith('another')) { await go(p, 'B.md'); await type(p, 'And here too.'); } else await p.evaluate(() => { closeNoteTab('A.md'); }); await p.waitForTimeout(900); net.back();
  t.check(`typed without a signal, then ${how}: sent when it is back, without the note being opened again`, await until(p, () => gh.files['A.md'] === '# A\n\nTyped in the tunnel.' && (!how.startsWith('another') || gh.files['B.md'] === '# B\n\nAnd here too.'), 9000), JSON.stringify([gh.files, await said(p), await drafts(p)])); await saved(p);
  t.check(`and once (${how})`, gh.commits.filter(x => x.path === 'A.md').length === 1 && none(await drafts(p)) && !/unsaved/.test(await tabs(p)), JSON.stringify([gh.commits, await drafts(p), await tabs(p)])); await c.close();
}
{ // Its words wait for the next try, and somebody drags the note to a folder.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'F/B.md': '# B\n' }); await real(p); await go(p, 'F/B.md'); await go(p, 'A.md'); await H.settle(p, 200); let bad = true; await c.route(API, r => bad && putting(r.request()) ? r.fulfill({ status: 502, headers: CORS, body: 'Bad gateway' }) : r.fallback()); await type(p, 'My words.'); await go(p, 'F/B.md'); await p.waitForFunction(() => saveAgain.size && !saving);
  await p.evaluate(() => { moveNote('A.md', 'F/A.md'); }); await H.settle(p, 300); t.check('a note whose words wait to be saved is not moved without them', await said(p) === 'Not moved: a change to it is still being saved. Try again in a moment.' && 'A.md' in gh.files && !('F/A.md' in gh.files), JSON.stringify([await said(p), gh.files])); bad = false;
  await p.evaluate(() => { saveWaiting(true); }); await until(p, () => /My words/.test(gh.files['A.md'])); await saved(p); await p.evaluate(() => { moveNote('A.md', 'F/A.md'); }); t.check('and then it is, with them', await until(p, () => gh.files['F/A.md'] === '# A\n\nMy words.' && !('A.md' in gh.files)), JSON.stringify([gh.files, await said(p)])); await c.close();
}
{ // Opened again before the signal is back: the words are in the editor, and are saved from there once somebody goes on.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n\n' }); await go(p, 'B.md'); await go(p, 'A.md'); await H.settle(p, 200); const net = await noSignal(c); await type(p, 'Typed in the tunnel.'); await go(p, 'B.md'); await p.waitForTimeout(500); const began = Date.now(); await go(p, 'A.md');
  t.check('a note that waits for the signal opens at once', Date.now() - began < 1500 && /Typed in the tunnel\./.test(await text(p)), JSON.stringify([Date.now() - began, await text(p)])); net.back(); await p.waitForTimeout(1500); await type(p, ' More.'); t.check('and goes on from its words', await until(p, () => gh.files['A.md'] === '# A\n\nTyped in the tunnel. More.', 9000) && gh.files['B.md'] === '# B\n\n', JSON.stringify([gh.files, await said(p)])); await c.close();
}
for (const how of ['no signal', 'a 502', 'signed out']) { // The save meets a change of the agent\u2019s, and then GitHub\u2019s version cannot be had.
  const { gh, c, p } = await device({ 'A.md': '# A\n\nfirst line\n\nlast line\n' }); await go(p, 'A.md'); await H.settle(p, 200); gh.files['A.md'] = gh.files['A.md'].replace('first line', 'first line, says the agent'); gh.touch('agent', agent); let bad = 0; await c.route(API, r => { if (!reading('A.md')(r.request()) || bad++) return r.fallback(); if (how === 'signed out') { gh.expireAll(); gh.refresh.clear(); return r.fallback(); } return how === 'a 502' ? r.fulfill({ status: 502, headers: CORS, body: 'Bad gateway' }) : r.abort(); });
  const heard = []; await p.exposeFunction('heard', x => { heard.push(x); }); await p.evaluate(() => { new MutationObserver(() => { heard($('status').textContent + ' | ' + $('crumb').textContent); }).observe(document.body, { subtree: true, childList: true, characterData: true }); }); await type(p, 'my own words'); await until(p, () => bad > 0); await H.settle(p, 300);
  if (how === 'signed out') { await until(p, async () => !await p.evaluate(() => signedIn())); t.check('signed out while two versions are put together: that is no conflict, and the words are kept', !/onflict/.test(heard.join()) && /my own words/.test((await drafts(p))['A.md']) && !/my own words/.test(gh.files['A.md']), JSON.stringify([heard.filter(x => /onflict/.test(x)), await drafts(p), await said(p)])); }
  else t.check(`GitHub\u2019s version cannot be had just then (${how}): that is no conflict, and is tried again`, await until(p, () => gh.files['A.md'] === '# A\n\nfirst line, says the agent\n\nlast line\nmy own words', 9000) && !/onflict/.test(heard.join()), JSON.stringify([gh.files, heard.filter(x => /onflict/.test(x)), await said(p)])); await c.close();
}
{ // An answer that says no is not asked for again and again.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n' }); await go(p, 'A.md'); await H.settle(p, 200); let puts = 0; await c.route(API, r => putting(r.request()) ? (puts++, r.fulfill({ status: 403, headers: CORS, json: { message: 'Resource not accessible by integration' } })) : r.fallback()); await type(p, 'x'); await until(p, () => puts === 1); await p.waitForTimeout(2500); t.check('a refusal is not tried again by itself', puts === 1, String(puts)); await c.close();
}
{ // Nor is a note that has grown too large on GitHub, or a repository that can no longer be reached.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n' }); await go(p, 'A.md'); await H.settle(p, 200); let asked = 0; c.on('request', r => { if (reading('A.md')(r)) asked++; }); gh.files['A.md'] = 'x'.repeat(1100000); gh.touch('agent', agent); await type(p, 'My words.'); await until(p, async () => !/^(Saving|Opening|$)/.test(await said(p))); await p.waitForTimeout(500);
  const first = asked, tells = await said(p); await p.waitForTimeout(3000); t.check('a note too large to read by now is not asked for again and again', asked === first && first < 5 && /My words/.test((await text(p)) || ''), JSON.stringify([first, asked, tells])); await c.close();
}
{
  const { gh, c, p } = await device({ 'A.md': '# A\n' }); let lists = 0; c.on('request', r => { if (/git\/trees/.test(r.url())) lists++; }); gh.gone = true; await p.click('#btn-refresh'); await p.waitForFunction(() => treeState === 'failed'); const first = lists; await p.waitForTimeout(2500); t.check('nor is the list of a repository that can no longer be reached', lists === first, JSON.stringify([first, lists])); await c.close();
}

/* ===== a new note without a signal ===== */
{
  const { gh, c, p } = await device({ 'A.md': '# A\n', 'C.md': '# C\n' }); await go(p, 'C.md'); await go(p, 'A.md'); await H.settle(p, 200); const net = await noSignal(c); await H.newNote(p, 'Train idea'); await at(p, 'Train idea.md'); await type(p, 'The whole plan.'); await until(p, async () => /Offline/.test(await footer(p))); await go(p, 'A.md');
  await p.click('#note-tabs button[title="Train idea.md"]'); t.check('a new note written without a signal opens again without one', await at(p, 'Train idea.md') && /The whole plan\./.test(await text(p)), JSON.stringify([await path(p), await said(p)]));
  await p.close(); const q = await H.page(c); q.setDefaultTimeout(8000); t.check('also when the page is opened again', await at(q, 'Train idea.md') && /The whole plan\./.test(await text(q)), JSON.stringify([await path(q), await said(q)])); net.back(); await q.evaluate(() => { dispatchEvent(new Event('online')); }); await q.waitForFunction(() => treeState === 'ok' && !accessPending); await q.click('#btn-save');
  t.check('and is saved like any other', await until(q, () => /The whole plan\./.test(gh.files['Train idea.md'])), JSON.stringify([gh.files, await said(q)])); await c.close();
}

/* ===== GitHub a few seconds behind ===== */
{
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n' }); await go(p, 'B.md'); await go(p, 'A.md'); await H.settle(p, 200); const was = gh.files['A.md'], sha = gh.sha('A.md'); let behind = true;
  await c.route(API, async r => { const url = decodeURIComponent(r.request().url()); if (!behind || r.request().method() !== 'GET') return r.fallback(); if (url.includes('/contents/A.md')) return r.fulfill({ headers: CORS, json: { type: 'file', name: 'A.md', path: 'A.md', sha, size: was.length, encoding: 'base64', content: Buffer.from(was).toString('base64') } });
    if (/git\/trees/.test(url)) { const list = await p.evaluate(() => files.map(f => ({ path: f.path, type: f.type, mode: f.mode, sha: f.sha, size: f.size }))); return r.fulfill({ headers: CORS, json: { sha: 'x', truncated: false, tree: list.map(f => f.path === 'A.md' ? { ...f, sha } : f) } }); } return r.fallback(); });
  const done = () => p.waitForFunction(() => !dirty() && !saving); await type(p, 'First sentence.'); await done(); await type(p, ' Second sentence.'); await done(); await p.evaluate(() => { listedAt = 0; return refreshTree(true); }); await H.settle(p, 400);
  t.check('two saves, and GitHub still shows the version before both: the note does not go back to it', /First sentence\. Second sentence\./.test(await text(p)), JSON.stringify([await text(p), await said(p)])); await go(p, 'B.md'); await go(p, 'A.md'); await H.settle(p, 300); t.check('nor when it is opened again', /First sentence\. Second sentence\./.test(await text(p)), JSON.stringify([await text(p), await said(p)]));
  const put = await hold(c, putting); await type(p, ' Third.'); await p.evaluate(() => { openFile('B.md'); }); await at(p, 'B.md'); await until(p, () => put.n === 1); await p.evaluate(() => { openFile('A.md'); }); put.free(); await at(p, 'A.md'); await H.settle(p, 300); t.check('opened again while its last words were being saved: they are there', /Second sentence\. Third\./.test(await text(p)), JSON.stringify([await text(p), gh.files['A.md']]));
  behind = false; await type(p, ' Fourth.'); t.check('and writing goes on from there', await until(p, () => gh.files['A.md'] === '# A\n\nFirst sentence. Second sentence. Third. Fourth.'), JSON.stringify([gh.files, await said(p)])); await c.close();
}

/* ===== a save that arrived, and whose answer did not ===== */
for (const [name, base] of [['a new note', null], ['a note', '# Idea\nfirst line']]) for (const how of ['lost', 'refused the second time']) {
  const { gh, c, p } = await device({ ...(base ? { 'Idea.md': base } : {}), 'B.md': '# B\n' }); let armed = false;
  await c.route(API, r => { if (!armed || !putting(r.request())) return r.fallback(); armed = false; const b = r.request().postDataJSON(); gh.files['Idea.md'] = Buffer.from(b.content, 'base64').toString('utf8'); gh.touch(b.message, gh.self()); gh.commits.push({ path: 'Idea.md', message: b.message }); return how === 'lost' ? r.abort() : r.fulfill({ status: 409, headers: CORS, json: { message: 'Idea.md does not match', status: '409' } }); });
  if (base) await go(p, 'Idea.md'); else { await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'x'); await p.waitForFunction(() => current.sha && !saving && !dirty()); await H.setEditor(p, '# Idea\n\n'); await p.waitForFunction(() => !saving && !dirty()); } await H.settle(p, 300);
  const before = gh.commits.length; armed = true; await type(p, 'My words.'); await until(p, async () => !armed && await footer(p) === 'Saved', 9000); await saved(p);
  t.check(`${name} whose save arrived, its answer ${how}: saved once, and no conflict`, gh.commits.length - before === 1 && await footer(p) === 'Saved' && /My words\./.test(gh.files['Idea.md']) && none(await drafts(p)) && !/onflict/.test(await said(p)), JSON.stringify([gh.commits.length - before, await footer(p), await said(p), gh.files['Idea.md']])); await c.close();
}

/* ===== a new note begun while another is still being opened ===== */
for (const how of ['a new note', 'Today']) {
  const { c, p } = await device({ 'A.md': '# A\n', 'B.md': '# B\n\nwords of b\n' }); await go(p, 'A.md'); await H.settle(p, 200); await p.evaluate(async () => { localStorage.setItem('notes.nocopy', '1'); await dropCopy(); noteReadCache.clear(); }); const late = await hold(c, reading('B.md')); await p.evaluate(() => { openFile('B.md'); }); await until(p, () => late.n > 0);
  if (how === 'Today') await p.evaluate(() => { todayNote(); }); else await p.evaluate(() => { startNote('New.md'); }); await p.waitForFunction(() => current && !['A.md', 'B.md'].includes(current.path)); late.free(); await H.settle(p, 400);
  t.check(`${how} begun while another note was being opened: nothing waits for that one any more`, await p.evaluate(() => openingPath === null) && !['A.md', 'B.md'].includes(await path(p)), JSON.stringify([await p.evaluate(() => openingPath), await path(p)])); await H.noteAction(p, '#btn-rename'); t.check(`and it can be renamed (${how})`, await p.evaluate(() => $('new-note').open), await said(p)); await c.close();
}
await H.stop(); t.finish();
