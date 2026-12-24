/* What the second fresh review of signing in found, 2026-12-24: a tab with "Forget me" beside one that is remembered, a browser that
   keeps nothing, coming back from GitHub's page, and iOS 15. */
import * as H from './harness.mjs';
import { tab, device, hold, noSignal, API, BROKER, PHONE, said, text, footer, until, at, go, drafts, type, quick, saved, putting } from './saving.mjs';
const t = H.suite('signin-review'); await H.start();
const signedIn = p => p.evaluate(() => signedIn()), again = p => until(p, async () => !await p.isDisabled('#f-signin'), 5000), why = p => p.textContent('#signin-error');

/* ===== a tab signed in with "Forget me", and one beside it that is remembered ===== */
const both = async () => { const d = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n' }, { sign: { remember: false } }), a = await H.page(d.c); a.setDefaultTimeout(8000); await H.signIn(a); await a.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.settle(a, 200); await quick(a); await go(a, 'A.md'); await H.settle(a, 200); await a.evaluate(() => { window.before = true; }); return { ...d, a, b: d.p }; };
for (const what of ['stars a note', 'renews its sign-in']) {
  const { gh, c, a, b } = await both(); await go(b, 'B.md'); await H.settle(b, 200); if (what === 'stars a note') { await b.click('#btn-pin'); await until(b, () => /pinned: true/.test(gh.files['B.md'])); } else await b.evaluate(() => { cfg.expires = Date.now() - 1000; listedAt = 0; return refreshTree(true); }); await saved(b); await a.waitForTimeout(500);
  t.check(`a tab with "Forget me" ${what}: the remembered one beside it stays signed in`, await signedIn(a) && await a.evaluate(() => window.before === true && !!JSON.parse(localStorage.getItem('notes.config.v2') || '{}').token), JSON.stringify(await a.evaluate(() => [Object.keys(localStorage), window.before])));
  await type(a, 'words'); t.check('and goes on saving', await until(a, () => /words/.test(gh.files['A.md'])), JSON.stringify([gh.files, await said(a)])); await c.close();
}
{ // Sign out there names what it takes away here.
  const { c, a, b } = await both(); await c.route(API, r => putting(r.request()) ? r.abort() : r.fallback()); await type(a, 'words not saved'); await until(a, async () => /not saved/.test(Object.values(await drafts(a)).join())); const asked = []; b.on('dialog', d => asked.push(d.message())); await b.click('#btn-settings'); await Promise.all([b.waitForNavigation(), b.click('#f-forget')]);
  t.check('Sign out in the tab with "Forget me" names the words not yet saved in the other one', /Unsaved changes to 1 file will be deleted: A\.md\./.test(asked.join()), JSON.stringify(asked)); await c.close();
}
{ // One person, one tab: moving from one choice to the other still leaves nothing behind.
  const { c, p } = await device({ 'A.md': '# A\n' }); await go(p, 'A.md'); await p.evaluate(() => { sessionOnly = true; saveCfg(); }); t.check('a remembered sign-in turned into "Forget me" is taken out of the browser\'s lasting storage', await p.evaluate(() => !localStorage.getItem('notes.config.v2') && !!sessionStorage.getItem('notes.config.v2')), JSON.stringify(await p.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)]))); await c.close();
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

/* ===== iOS 15, which has no AbortSignal.timeout (Safari has it from 16 on: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static) ===== */
{ const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n' }, { before: c => c.addInitScript(() => { delete AbortSignal.timeout; }) }), q = await tab(c); await go(p, 'A.md'); await H.settle(p, 200); await go(q, 'B.md'); const renewing = await hold(c, () => true, BROKER); for (const x of [p, q]) await x.evaluate(() => { cfg.expires = Date.now() - 1000; });
  q.evaluate(() => { listedAt = 0; refreshTree(true); }); await until(q, () => renewing.n > 0); await type(p, 'my words'); await p.waitForTimeout(700); const then = await said(p); renewing.free();
  t.check('two tabs renew their sign-in at the same moment on iOS 15: no message in the browser\'s own words', !/function|undefined|AbortSignal/.test(then + await said(p)), then); t.check('and what was typed is saved', await until(p, () => /my words/.test(gh.files['A.md'])), JSON.stringify([gh.files, await said(p)])); await c.close();
}

await H.stop(); t.finish();
