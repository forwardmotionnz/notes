/* What the second fresh review of signing in found, 2026-12-24: a tab with "Forget me" beside one that is remembered, a browser that
   keeps nothing, coming back from GitHub's page, and iOS 15. */
import * as H from './harness.mjs';
import { tab, device, hold, noSignal, API, BROKER, PHONE, said, text, path, footer, until, at, go, drafts, type, quick, saved, putting } from './saving.mjs';
const t = H.suite('signin-review'), J = JSON.stringify; await H.start();
const signedIn = p => p.evaluate(() => signedIn()), again = p => until(p, async () => !await p.isDisabled('#f-signin'), 5000), why = p => p.textContent('#signin-error');

/* ===== a tab signed in with "Forget me", and one beside it that is remembered ===== */
const both = async () => { const d = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n' }, { sign: { remember: false } }), a = await H.page(d.c); a.setDefaultTimeout(8000); await H.signIn(a); await a.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.settle(a, 200); await quick(a); await go(a, 'A.md'); await H.settle(a, 200); await a.evaluate(() => { window.before = true; }); return { ...d, a, b: d.p }; };
for (const what of ['stars a note', 'renews its sign-in']) {
  const { gh, c, a, b } = await both(); await go(b, 'B.md'); await H.settle(b, 200); if (what === 'stars a note') { await b.click('#btn-pin'); await until(b, () => /pinned: true/.test(gh.files['B.md'])); } else await b.evaluate(() => { cfg.expires = Date.now() - 1000; listedAt = 0; return refreshTree(true); }); await saved(b); await a.waitForTimeout(500);
  t.check(`a tab with "Forget me" ${what}: the remembered one beside it stays signed in`, await signedIn(a) && await a.evaluate(() => window.before === true && !!JSON.parse(localStorage.getItem('notes.config.v2') || '{}').token), JSON.stringify(await a.evaluate(() => [Object.keys(localStorage), window.before])));
  await type(a, 'words'); t.check('and goes on saving', await until(a, () => /words/.test(gh.files['A.md'])), JSON.stringify([gh.files, await said(a)])); await c.close();
}
{ // It runs out there: the remembered one has nothing to do with that. Nor does that tab become somebody else's: what was typed in it would be gone from the screen.
  const { gh, c, a, b } = await both(); await go(b, 'B.md'); await H.settle(b, 200); gh.refresh.get(await b.evaluate(() => cfg.refresh)).used = true; await b.evaluate(() => { AUTOSAVE_MS = 9e5; }); await type(b, 'half a thought'); await b.evaluate(() => { cfg.expires = Date.now() - 1000; saveNow(true); }); await b.waitForSelector('#view-signin:not([hidden])'); await a.waitForTimeout(700);
  t.check('a tab with "Forget me" runs out: the remembered one beside it stays signed in', await signedIn(a) && await a.evaluate(() => window.before === true && !!JSON.parse(localStorage.getItem('notes.config.v2') || '{}').token), J(await a.evaluate(() => [Object.keys(localStorage), window.before, signedIn()])));
  await type(a, 'words'); await until(a, () => /words/.test(gh.files['A.md'])); await saved(a); await a.evaluate(() => { cfg.expires = Date.now() - 1000; listedAt = 0; return refreshTree(true); }); await b.waitForTimeout(600); await b.evaluate(() => { dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); }); await b.waitForTimeout(400);
  t.check('and the tab that ran out waits at the sign-in, with what was typed in it', !await signedIn(b) && await path(b) === 'B.md' && /half a thought/.test(await text(b)) && await b.isVisible('#view-signin') && await b.isChecked('#f-session-in'), J(await b.evaluate(() => [signedIn(), current?.path, current && edited(), Object.keys(sessionStorage)]))); await c.close();
}
{ // Sign out there names what it takes away here.
  const { c, a, b } = await both(); await c.route(API, r => putting(r.request()) ? r.abort() : r.fallback()); await type(a, 'words not saved'); await until(a, async () => /not saved/.test(Object.values(await drafts(a)).join())); const asked = []; b.on('dialog', d => asked.push(d.message())); await b.click('#btn-settings'); await Promise.all([b.waitForNavigation(), b.click('#f-forget')]);
  t.check('Sign out in the tab with "Forget me" names the words not yet saved in the other one', /Unsaved changes to 1 file will be deleted: A\.md\./.test(asked.join()), JSON.stringify(asked)); await c.close();
}
{ // One person, one tab: moving from one choice to the other still leaves nothing behind.
  const { c, p } = await device({ 'A.md': '# A\n' }); await go(p, 'A.md'); await p.evaluate(() => { tabOnly = true; saveCfg(); }); t.check('a remembered sign-in turned into "Forget me" is taken out of the browser\'s lasting storage', await p.evaluate(() => !localStorage.getItem('notes.config.v2') && !!sessionStorage.getItem('notes.config.v2')), JSON.stringify(await p.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)]))); await c.close();
}

{ // A tab that slept while another repository was chosen in the other one, and wakes up with its sign-in to be renewed.
  const repo = name => ({ owner: { login: 'roldaof' }, name, full_name: 'roldaof/' + name, default_branch: 'main', private: true }), { c, p } = await device({ 'A.md': '# A\n' }, { gh: { repos: [repo('obsidian-vault'), repo('team-notes')] }, before: c => c.addInitScript(() => { addEventListener('storage', e => { if (window.asleep) e.stopImmediatePropagation(); }, true); }) });
  const choose = async name => { if (!await H.dialogOpen(p)) await p.click('#btn-settings'); await p.waitForSelector('#f-save:not([disabled])'); await p.selectOption('#f-repo', { label: 'roldaof/' + name }); await p.click('#f-save'); await p.waitForFunction(name => cfg.repo === name && !document.getElementById('settings').open && treeState === 'ok', name); };
  await choose('obsidian-vault'); const q = await tab(c); await q.evaluate(() => { window.asleep = true; }); await choose('team-notes'); await saved(p); await q.evaluate(() => { cfg.expires = Date.now() - 1000; listedAt = 0; return refreshTree(true); }).catch(() => {}); await saved(q); await p.waitForTimeout(500);
  t.check('a tab that slept renews its sign-in: the repository chosen meanwhile in the other tab stays', await p.evaluate(() => [cfg.repo, JSON.parse(localStorage.getItem('notes.config.v2')).repo].join()) === 'team-notes,team-notes', JSON.stringify(await Promise.all([p, q].map(x => x.evaluate(() => cfg.repo))))); await c.close();
}

/* ===== the Sign in button ===== */
const AUTHORIZE = 'https://github.com/login/oauth/authorize**';
{ // Back from GitHub's page, as the browser's memory gives the page back: nothing in it has changed since the button was pressed.
  const gh = H.fakeGitHub(), c = await H.context(gh, PHONE), p = await H.page(c); await p.waitForSelector('#f-signin:not([disabled])'); await c.route(AUTHORIZE, r => r.fulfill({ status: 204 })); await p.tap('#f-signin'); await p.waitForTimeout(300);
  t.check('Sign in cannot be pressed twice at once', await p.isDisabled('#f-signin')); t.check('it can be pressed again after Back from GitHub\'s page', await again(p), await why(p)); await c.close();
}
{ // Cancel at the browser's own question whether to leave.
  const { gh, c, p } = await device({ 'A.md': '# A\n' }); await go(p, 'A.md'); for (const v of gh.refresh.values()) v.used = true; gh.expireAll(); p.removeAllListeners('dialog'); p.on('dialog', d => d.dismiss().catch(() => {})); await type(p, 'words'); await p.waitForSelector('#view-signin:not([hidden])'); await p.click('#f-signin'); await p.waitForTimeout(400);
  t.check('nor does it stay grey after Cancel at "Leave site?"', await again(p), await why(p)); await c.close();
}
{ // A browser set to keep nothing for this site.
  const gh = H.fakeGitHub(), c = await H.context(gh); await c.addInitScript(() => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); }); const p = await H.page(c); await p.waitForSelector('#f-signin:not([disabled])'); await p.click('#f-signin');
  t.check('a browser that keeps nothing for the page: Sign in says why it does not work, and what to do', await until(p, async () => await why(p) === 'This browser keeps nothing for this page, and signing in needs that. Allow cookies and site data for it, then try again.'), await why(p)); t.check('it does not go to GitHub for nothing', !/github\.com/.test(p.url()) && !p.errors.length, JSON.stringify([p.url(), p.errors])); await c.close();
}

/* ===== a sign-in that runs out (review of 05eb95a, 2026-12-25) ===== */
{ // "Forget me" is asked for again by nobody: the choice was made, and this may be a shared computer.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n' }, { sign: { remember: false } }), box = () => p.isChecked('#f-session-in'); await go(p, 'A.md'); for (const v of gh.refresh.values()) v.used = true; await p.evaluate(() => { AUTOSAVE_MS = 9e5; }); await type(p, 'half a thought'); gh.expireAll(); await p.evaluate(() => { saveNow(true); }); await p.waitForSelector('#view-signin:not([hidden])'); const at = await box(); p.on('dialog', d => d.accept().catch(() => {})); await p.reload(); await p.waitForSelector('#f-signin:not([disabled])');
  t.check('a sign-in with "Forget me" runs out, and the tab is loaded again: the box is still ticked', at && await box(), J([at, await box()])); await Promise.all([p.waitForURL(u => !u.search.includes('code=') && u.toString().startsWith(H.APP()), { timeout: 8000 }), p.click('#f-signin')]); await p.waitForFunction(() => window.treeState === 'ok' || typeof treeState !== 'undefined' && treeState === 'ok'); await H.settle(p, 300);
  t.check('and nothing of it is left in the browser\u2019s lasting storage; the words are there', await p.evaluate(() => tabOnly && !Object.keys(localStorage).some(k => /draft|config/.test(k))) && /half a thought/.test(J(await drafts(p)) + await p.evaluate(() => JSON.stringify(sessionStorage))), J(await p.evaluate(() => [tabOnly, Object.keys(localStorage), Object.keys(sessionStorage)])));
  await p.click('#btn-settings'); await Promise.all([p.waitForNavigation(), p.click('#f-forget')]); await p.waitForSelector('#f-signin:not([disabled])'); t.check('after Sign out the next person starts with the box as it always was', !await box() && await p.evaluate(() => !Object.keys(sessionStorage).some(k => /config/.test(k))), J(await p.evaluate(() => Object.keys(sessionStorage)))); await c.close();
}
{ // The reason stays while somebody is on GitHub's page to make a new token, and comes back.
  const PAT = 'github_pat_11ONE0123456789_abcdefghijklmnopqrstuvwxyz', gh = H.fakeGitHub({ files: { 'A.md': '# A\n\n' } }), one = { repos: ['roldaof/obsidian-vault'], write: true }; gh.pats = new Map([[PAT, one]]); const c = await H.context(gh), p = await H.page(c); p.setDefaultTimeout(8000); await p.waitForSelector('#f-signin:not([disabled])'); await p.evaluate(() => { document.getElementById('pat').open = true; }); await p.fill('#f-pat', PAT); await Promise.all([p.waitForNavigation(), p.click('#f-pat-go')]);
  await p.waitForFunction(() => treeState === 'ok' && files.length); await quick(p); await go(p, 'A.md'); await p.evaluate(() => { AUTOSAVE_MS = 9e5; }); await type(p, 'half a thought'); one.revoked = true; await p.evaluate(() => { saveNow(true); }); await p.waitForSelector('#view-signin:not([hidden])'); await until(p, async () => /expired or been revoked/.test(await why(p))); const first = await why(p); await p.waitForTimeout(400);
  for (const v of ['hidden', 'visible']) { await p.evaluate(v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v); await p.waitForTimeout(200); }
  t.check('a token has run out: the dialog still says so when somebody comes back from making a new one', /expired or been revoked/.test(first) && await why(p) === first && await p.isVisible('#signin-error'), J([first, await why(p)])); await c.close();
}

for (const how of ['in the note', 'in the search field']) { // The dialog comes by itself, in the middle of a sentence. The next space is not meant for its button, which leads away from the page.
  const { gh, c, p } = await device({ 'A.md': '# A\n\n' }), asked = gh.log.authorize.length, on = () => p.evaluate(() => document.activeElement.id || document.activeElement.tagName); for (const v of gh.refresh.values()) v.used = true;
  if (how === 'in the note') { await go(p, 'A.md'); gh.expireAll(); await type(p, 'half'); } else { await p.fill('#filter', 'half'); await p.focus('#filter'); await p.evaluate(() => { cfg.expires = Date.now() - 1000; listedAt = 0; refreshTree(true); }); }
  await p.waitForSelector('#view-signin:not([hidden])'); const at = await on(); for (const key of [' ', 'a', 'Enter']) await p.keyboard.press(key); await p.waitForTimeout(400);
  t.check(`a sign-in runs out while somebody types ${how}: the next keys do not press "Sign in"`, gh.log.authorize.length === asked && p.url().startsWith(H.APP()) && await p.isVisible('#view-signin'), J([at, p.url(), gh.log.authorize.length - asked]));
  await p.evaluate(() => { document.getElementById('pat').open = true; }); await p.focus('#f-pat'); await p.evaluate(() => { showSignIn(); }); t.check('and a token can be typed there, whatever else fails meanwhile for want of a sign-in', await on() === 'f-pat', await on());
  await p.evaluate(() => { document.querySelector('#view-signin h2').focus(); }); for (let i = 0; i < 6 && await on() !== 'f-signin'; i++) await p.keyboard.press('Tab'); const tabbed = await on(); await p.keyboard.press('Enter');
  t.check('Tab leads to the button, and Enter signs in again', tabbed === 'f-signin' && await until(p, async () => gh.log.authorize.length === asked + 1 && await signedIn(p).catch(() => false)), J([tabbed, gh.log.authorize.length - asked])); await c.close();
}

/* ===== iOS 15, which has no AbortSignal.timeout (Safari has it from 16 on: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static) ===== */
{ const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n' }, { before: c => c.addInitScript(() => { delete AbortSignal.timeout; }) }), q = await tab(c); await go(p, 'A.md'); await H.settle(p, 200); await go(q, 'B.md'); const renewing = await hold(c, () => true, BROKER); for (const x of [p, q]) await x.evaluate(() => { cfg.expires = Date.now() - 1000; });
  q.evaluate(() => { listedAt = 0; refreshTree(true); }); await until(q, () => renewing.n > 0); await type(p, 'my words'); await p.waitForTimeout(700); const then = await said(p); renewing.free();
  t.check('two tabs renew their sign-in at the same moment on iOS 15: no message in the browser\'s own words', !/function|undefined|AbortSignal/.test(then + await said(p)), then); t.check('and what was typed is saved', await until(p, () => /my words/.test(gh.files['A.md'])), JSON.stringify([gh.files, await said(p)])); await c.close();
}

await H.stop(); t.finish();
