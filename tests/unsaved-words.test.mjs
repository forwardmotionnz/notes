/* Words that are not saved yet: where somebody finds them again, that they go on by themselves after a tick, and that the next person on a
   shared computer neither sees nor sends them (the last fresh review of saving and signing in, 2026-12-24). */
import * as H from './harness.mjs';
import { tab, device, hold, noSignal, API, PHONE, said, text, path, footer, until, at, go, drafts, none, type, saved, putting, reading, fails, killed, signal, scenes, FILES } from './saving.mjs';
const t = H.suite('unsaved-words'); await H.start();
const J = JSON.stringify, scene = scenes(t), repo = (who, name) => ({ owner: { login: who }, name, full_name: who + '/' + name, default_branch: 'main', private: true });

/* ===== they are always in Recent and on Home ===== */
const listed = async (p, name) => { await p.evaluate(() => { goHome(); document.getElementById('recent-notes').open = true; }); const has = id => p.evaluate(([id, name]) => [...document.querySelectorAll('#' + id + ' button')].some(b => b.value === name && /\(unsaved\)/.test(b.textContent)), [id, name]); return await until(p, () => has('home-list'), 4000) && await until(p, () => has('recent-list'), 2000); };
const twoTabs = async (files = {}) => {   // two tabs with one note and no signal, words in both; the second one's are saved, the first one's are kept beside it
  const { gh, c, p: a } = await device({ 'Plan.md': '# Plan\n\n', 'B.md': '# B\n', ...files }); await go(a, 'Plan.md'); await H.settle(a, 200); const b = await tab(c); await go(b, 'Plan.md'); await H.settle(b, 200); const cut = await noSignal(c);
  await type(a, 'FIRST paragraph.'); await type(b, 'SECOND paragraph.'); await b.waitForTimeout(300); await killed(a); cut.back(); await signal(b); await until(b, () => /SECOND/.test(gh.files['Plan.md'])); await saved(b); return { gh, c, b, aside: Object.keys(await drafts(b)).find(k => /unsaved copy/.test(k)) };
};
await scene('The tab of the other words closed', async () => {
  const { c, b, aside } = await twoTabs(); await b.locator('#note-tabs [aria-label="Close ' + aside + '"]').click(); await H.settle(b, 300);
  t.check('words of another tab are kept beside the note; its tab is closed: Home and Recent still name them', !!aside && await listed(b, aside), J([aside, await drafts(b)])); await b.locator('#home-list button', { hasText: 'unsaved copy' }).first().click(); t.check('and they open from there', await at(b, aside) && /FIRST/.test(await text(b)), J([await path(b), await text(b)])); await c.close();
});
await scene('Twelve notes later', async () => {
  const files = {}; for (let i = 0; i < 14; i++) files['N' + i + '.md'] = '# N' + i + '\n'; const { c, b, aside } = await twoTabs(files); for (let i = 0; i < 12; i++) await go(b, 'N' + i + '.md');
  t.check('and so they are twelve notes later', !!aside && await listed(b, aside), J([aside, await drafts(b)])); await c.close();
});
await scene('Words in both, and one saves', async () => {   // the first one's save is on its way while the second one's words stand in the draft
  const { gh, c, p: a } = await device({ 'Plan.md': '# Plan\n\n', 'B.md': '# B\n' }); await go(a, 'Plan.md'); await H.settle(a, 200); const b = await tab(c); await go(b, 'Plan.md'); await H.settle(b, 200); for (const p of [a, b]) await p.evaluate(() => { AUTOSAVE_MS = 1e6; });
  await type(a, 'FIRST paragraph.'); await a.waitForTimeout(300); await type(b, 'SECOND paragraph.'); await b.waitForTimeout(300); const was = await drafts(a), put = await hold(c, putting); await a.evaluate(() => { saveNow(); }); await until(a, () => put.n > 0); await a.waitForTimeout(300); const then = await drafts(a), told = await said(a); put.free(); await saved(a);
  t.check('two tabs with words in the same note, and one of them saves: the words of the other stay where they are, and nothing is set aside for it once more', /SECOND/.test(was['Plan.md']) && Object.keys(was).length === 2 && J(then) === J(was) && !/kept as/.test(told) && /FIRST/.test(gh.files['Plan.md']), J([was, then, told, gh.files['Plan.md']])); await c.close();
});
await scene('The other tab\u2019s words, and the place of the copy', async () => {   // review of 05eb95a, 2026-12-25
  const { gh, c, p: a } = await device({ 'Plan.md': '# Plan\n\n', 'B.md': '# B\n' }), cut = await noSignal(c); cut.back(); await go(a, 'Plan.md'); const b = await tab(c); await go(b, 'Plan.md'); await H.settle(b, 200); cut.lost(); await type(a, 'FIRST'); await a.waitForTimeout(300); await go(a, 'B.md'); await type(b, 'second'); await b.waitForTimeout(300); const aside = J(await drafts(b));
  cut.back(); await signal(b); await until(b, () => /second/.test(gh.files['Plan.md'])); await saved(b); await go(a, 'Plan.md'); await until(a, async () => /second/.test(await text(a))); cut.lost(); await type(b, '\nthird'); await b.waitForTimeout(300); await type(a, '\nfourth'); await a.waitForTimeout(400); const kept = J(await drafts(a));
  t.check('words kept beside the note are not written over by the next ones, once their tab has opened the note anew', /FIRST/.test(aside) && ['FIRST', 'third', 'fourth'].every(w => kept.includes(w)), J([aside, kept])); await c.close();
});
await scene('Another repository and back', async () => {
  const { gh, c, p } = await device({ 'B.md': '# B\n' }, { gh: { repos: [repo('roldaof', 'obsidian-vault'), repo('roldaof', 'team-notes')] }, before: (c, gh) => { gh.history[0].files = {}; } }), choose = async name => { if (!await H.dialogOpen(p)) await p.click('#btn-settings'); await p.waitForSelector('#f-save:not([disabled])'); await p.selectOption('#f-repo', { label: 'roldaof/' + name }); await p.click('#f-save'); await p.waitForFunction(name => cfg.repo === name && !document.getElementById('settings').open && treeState === 'ok', name); };
  await choose('obsidian-vault'); await saved(p); const cut = await noSignal(c); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'my idea'); await p.waitForTimeout(400); cut.back(); const bad = await fails(c, putting); bad.next(1e6); await go(p, 'B.md'); await type(p, 'more for B'); await p.waitForTimeout(300); await choose('team-notes'); await H.settle(p, 300); const there = await listed(p, 'Idea.md'), rows = await p.evaluate(() => [...document.querySelectorAll('#home-list button, #recent-list button')].map(b => b.value)); await choose('obsidian-vault'); await H.settle(p, 300);
  t.check('and a note with words in it here is not in the list of the other one, though that one has a note of the same name', !rows.includes('B.md') && await p.evaluate(() => !!fileAt('B.md')) && await listed(p, 'B.md'), J([rows, await drafts(p)]));
  t.check('a new note that could not be saved, another repository and back: Home and Recent name it, but not in the other one', await listed(p, 'Idea.md') && !there && !('Idea.md' in gh.files), J([there, await drafts(p)])); await c.close();
});

/* ===== after a tick that is still on its way ===== */
const JOBS = '# Jobs\n\n- [ ] ring the shop\n- [ ] buy paint\n\nNotes\n';
await scene('A tick, a word, and on to another note', async () => {   // the tick is at GitHub, its answer is slow; GitHub refuses the save of the word at once
  const { gh, c, p } = await device({ 'Jobs.md': JOBS, 'B.md': '# B\n' }, PHONE); await go(p, 'Jobs.md'); await H.preview(p); await H.settle(p, 300); let n = 0, free, told = ''; const wait = new Promise(r => { free = r; });
  await c.route(API, async r => { if (!putting(r.request()) || n++) return r.fallback(); let a; await c.answers['api.github.com']({ request: () => r.request(), fulfill: async x => { a = x; } }); await wait; return r.fulfill(a).catch(() => {}); });
  await H.tick(p, 'ring the shop'); await until(p, () => n > 0); await type(p, 'my words'); await go(p, 'B.md'); await until(p, () => n > 1); await p.waitForTimeout(500); told += await said(p); free();
  t.check('a tick on its way, a word, and on to another note: the word is saved after the tick', await until(p, async () => gh.files['Jobs.md'] === JOBS.replace('[ ] ring', '[x] ring') + 'my words' && none(await drafts(p))), J([gh.files['Jobs.md'], await drafts(p)])); t.check('and nobody is told of a conflict', !/onflict|changed on GitHub/.test(told + await said(p)), told + ' / ' + await said(p)); await c.close();
});
for (const how of ['still typing', 'Enter pressed']) await scene('Edit waits for a tick: ' + how, async () => {
  const { gh, c, p } = await device({ 'Jobs.md': JOBS }, PHONE); await go(p, 'Jobs.md'); await H.preview(p); await H.settle(p, 300); const put = await hold(c, putting); await H.tick(p, 'buy paint'); await until(p, () => put.n > 0); await p.tap('#btn-preview'); await p.waitForTimeout(200); const waits = await p.evaluate(() => inPreview());
  await p.locator('#pin-list .task-text').first().tap(); await p.waitForSelector('.task-edit'); await p.keyboard.press('End'); await p.keyboard.type(' and ask'); if (how !== 'still typing') await p.keyboard.press('Enter'); await p.waitForTimeout(100); put.free(); await p.waitForFunction(() => !inPreview());
  const want = JOBS.replace('[ ] buy', '[x] buy').replace('ring the shop', 'ring the shop and ask'); t.check(`Edit pressed while a tick is on its way, then words written into a task (${how}): they are in the note when Edit comes, and saved`, waits && await until(p, async () => gh.files['Jobs.md'] === want && await text(p) === want), J([waits, gh.files['Jobs.md'], await text(p), await drafts(p)])); await c.close();
});

/* ===== the next person on a shared computer signs in over the page of the one before ===== */
const ANN = 'github_pat_11ANNANNANN0123456789_abcdefghijklmnopqrstuvwxyz', MIA = 'github_pat_11MIAMIAMIA0123456789_abcdefghijklmnopqrstuvwxyz';
for (const how of ['her sign-in runs out', 'her token is taken back']) for (const late of how === 'her sign-in runs out' ? [false, true] : [false]) await scene('The next person: ' + how + (late ? ', a slow list' : ''), async () => {
  const pat = how !== 'her sign-in runs out', gh = H.fakeGitHub({ files: { 'Diary.md': '# Diary\n\n', 'B.md': '# B\n' } }); gh.user = { ...gh.user, login: 'ann' }; gh.repos = [repo('ann', 'notes')]; gh.pats = new Map([[ANN, { repos: ['ann/notes'], write: true }]]);
  const c = await H.context(gh), p = await H.page(c), sent = []; p.setDefaultTimeout(8000); c.on('request', r => { if ((r.headers().authorization || '').includes(MIA)) sent.push(r.method() + ' ' + new URL(r.url()).pathname); });
  const use = async token => { await p.waitForSelector('#f-signin:not([disabled])'); if (!await p.evaluate(() => document.getElementById('pat').open)) await p.click('#pat summary'); await p.fill('#f-pat', token); await p.click('#f-pat-go'); };
  if (pat) await use(ANN); else await H.signIn(p); await until(p, () => p.evaluate(() => cfg.login === 'ann' && treeState === 'ok' && !pinScanning && !checking).catch(() => false)); await H.settle(p, 300); await p.evaluate(() => { cfg.pins = ['Diary.md']; saveCfg(); }); await go(p, 'Diary.md'); await H.settle(p, 200); const bad = await fails(c, putting, 502); bad.next(1e6); await type(p, 'my secret'); await p.waitForTimeout(300);
  if (pat) gh.pats.get(ANN).revoked = true; else { for (const v of gh.refresh.values()) v.used = true; gh.expireAll(); } await p.evaluate(() => { listedAt = 0; refreshTree(true); }); await p.waitForSelector('#view-signin:not([hidden])');
  gh.user = { ...gh.user, login: 'mia' }; gh.repos = [repo('mia', 'notes')]; gh.pats.set(MIA, { repos: ['mia/notes'], write: true }); for (const f in gh.files) delete gh.files[f]; gh.files['Mine.md'] = '# Mine\n'; gh.touch(); bad.next(0); const list = late && await hold(c, r => /\/user\/repos/.test(r.url())); await p.evaluate(() => { const was = setUser; window.setUser = u => { was(u); if (cfg.login === 'mia') saveNow(true); }; });   // as when the page goes for the new one: it is put away, and that saves
  await use(MIA); if (late) { await until(p, () => list.n > 0); await signal(p); await p.waitForTimeout(500); list.free(); }
  const inside = await until(p, () => p.evaluate(() => cfg.login === 'mia' && cfg.owner === 'mia' && treeState === 'ok').catch(() => false)), what = `${how}${late ? ', and the signal comes and goes' : ''}, and the next one signs in with a token`; await H.settle(p, 400); const shows = await p.evaluate(() => JSON.stringify([document.body.innerText, editor?.getValue(), cfg.pins, location.hash]));
  t.check(`${what}: that one starts with their own repository and the usual pinned note`, inside && await p.evaluate(() => cfg.owner + '/' + cfg.repo + ' ' + cfg.pins) === 'mia/notes todo.md', J(await p.evaluate(() => [cfg.login, cfg.owner, cfg.repo, cfg.pins])));
  t.check('and sees none of her words and notes', !/secret|Diary/.test(shows), shows.slice(0, 400)); t.check('nothing of hers is asked for or written with that token', sent.length > 0 && !sent.some(x => /ann\//.test(x) || !/^(GET|OPTIONS)/.test(x)), J(sent)); t.check('her words are still kept on this computer for her', Object.values(await drafts(p)).some(x => /my secret/.test(x)), J(await drafts(p))); await c.close();
});
for (const who of ['the same person', 'somebody else']) await scene('A task half typed when the sign-in runs out, then: ' + who, async () => {
  const gh = H.fakeGitHub({ files: { 'Diary.md': '# Diary\n\n- [ ] call\n', 'B.md': '# B\n' } }); gh.user = { ...gh.user, login: 'ann' }; gh.repos = [repo('ann', 'notes')];
  const c = await H.context(gh), p = await H.page(c), sent = []; p.setDefaultTimeout(8000); c.on('request', r => { if ((r.headers().authorization || '').includes(MIA)) sent.push(r.method() + ' ' + new URL(r.url()).pathname); }); const there = () => until(p, () => p.evaluate(() => treeState === 'ok' && !!files.length && !pinScanning && !checking).catch(() => false));
  await H.signIn(p); await there(); await go(p, 'Diary.md'); await H.settle(p, 300); await H.taskAction(p, 'Edit task: call'); await p.locator('.task-edit').fill('call the doctor');
  for (const v of gh.refresh.values()) v.used = true; gh.expireAll(); await p.evaluate(() => { listedAt = 0; refreshTree(true); }); await p.waitForSelector('#view-signin:not([hidden])'); await H.settle(p, 200);
  if (who === 'the same person') { await H.signIn(p); await there(); if (!await p.evaluate(() => current?.path === 'Diary.md')) await go(p, 'Diary.md'); await H.settle(p, 300); const now = [await text(p), await drafts(p)]; t.check('a task half typed when the sign-in ran out: the words are there after signing in again', now[0] === '# Diary\n\n- [ ] call the doctor\n', J(now)); return c.close(); }
  gh.user = { ...gh.user, login: 'mia' }; gh.repos = [repo('mia', 'notes')]; gh.pats = new Map([[MIA, { repos: ['mia/notes'], write: true }]]); for (const f in gh.files) delete gh.files[f]; gh.files['Mine.md'] = '# Mine\n'; gh.touch();
  await p.evaluate(() => { const was = setUser; window.setUser = u => { was(u); if (cfg.login === 'mia') { finishTask(); saveNow(true); } }; }); await p.click('#pat summary'); await p.fill('#f-pat', MIA); await p.click('#f-pat-go'); await until(p, () => p.evaluate(() => cfg.owner === 'mia' && treeState === 'ok').catch(() => false)); await H.settle(p, 400);
  const kept = await p.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('notes.draft')).map(([k, v]) => [k, JSON.parse(v).text]))); t.check('and if somebody else signs in there: kept for the one who typed them, and under no other name', J(kept) === J({ 'notes.draft.v1:ann/notes@main:Diary.md': '# Diary\n\n- [ ] call the doctor\n' }), J(kept)); t.check('nor sent with the new token', sent.length > 0 && sent.every(x => /^(GET|OPTIONS)/.test(x)), J(sent)); await c.close();
});
/* ===== words of the visit before, taken out in one stroke (review of 05eb95a, 2026-12-25) ===== */
await scene('Restored words, taken out in one stroke', async () => {
  const { c, p } = await device(FILES, PHONE), cut = await noSignal(c); await go(p, 'A.md'); await type(p, 'a silly remark'); await until(p, async () => /remark/.test((await drafts(p))['A.md'] || '')); await killed(p); cut.back(); const q = await tab(c); await go(q, 'A.md'); const back = await text(q); await H.setEditor(q, FILES['A.md']); await q.waitForTimeout(300); const left = await drafts(q); await go(q, 'B.md'); await go(q, 'A.md');
  t.check('restored words that are taken out in one stroke do not come back', /remark/.test(back) && none(left) && await text(q) === FILES['A.md'] && !/Restored/.test(await said(q)), J([back, left, await text(q), await said(q)])); await c.close();
});
await scene('Restored words, taken out in one tab and gone on with in another', async () => {
  const { c, p } = await device(FILES), cut = await noSignal(c); await go(p, 'A.md'); await type(p, 'one'); await until(p, async () => /one/.test((await drafts(p))['A.md'] || '')); await killed(p); cut.back(); const a = await tab(c), b = await tab(c); await go(a, 'A.md'); await go(b, 'A.md'); cut.lost(); await type(a, ' and two'); await until(a, async () => /two/.test((await drafts(a))['A.md'] || '')); await H.setEditor(b, FILES['A.md']); await b.waitForTimeout(300);
  t.check('but not if another tab has written on in them since: those are kept', Object.values(await drafts(a)).some(x => x.endsWith('one and two')), J([await drafts(a), await said(b)])); await c.close();
});

await H.stop(); t.finish();
