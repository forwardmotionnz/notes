/* What the fresh review of N63 and N64 (links, and renames that update them) found, 2026-12-24. A move changes the moved note's own
   text now, so nothing may tell a move by unchanged words; and a link must lead to the note it says, before a move and after. */
import * as H from './harness.mjs';
const t = H.suite('links-review'); await H.start();
const API = 'https://api.github.com/**', PHONE = { viewport: { width: 390, height: 760 }, touch: true };
const said = p => H.status(p), text = p => p.evaluate(() => editor?.getValue()), path = p => p.evaluate(() => current?.path), until = async (p, act, ms = 6000) => { for (let i = 0; i < ms / 50; i++) { if (await act()) return true; await p.waitForTimeout(50); } return false; };
const at = (p, path) => p.waitForFunction(x => current?.path === x && !openingPath, path, { timeout: 4000 }).then(() => true, () => false), go = async (p, path) => { await p.evaluate(x => { openFile(x); }, path); return at(p, path); };
async function device(gh, opts = {}) { const c = await H.context(gh, opts), p = await H.page(c); p.setDefaultTimeout(8000); let on = true; await c.route(API, r => on ? r.fallback() : r.abort()); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); return { c, p, off() { on = false; }, on() { on = true; } }; }
const again = async p => { await p.evaluate(() => { listedAt = 0; return refreshTree(true); }); await H.settle(p, 500); };   // as when the page is looked at again
const move = async (p, from, to) => { await go(p, from); await H.settle(p, 200); await H.moveNote(p, to); await p.waitForFunction(to => !moving && current?.path === to, to); await H.settle(p, 300); };
const typed = async (p, words) => { if (await p.evaluate(() => inPreview())) await H.edit(p); await H.setEditor(p, words); };

/* ===== a note moved on one device while it is open on another ===== */
const DAY = '# Day\n\n![](img/a.png)\n\nWords.\n', MOVED = DAY.replace('img/', '../../Trips/img/'), TRIP = { 'Trips/Day.md': DAY, 'Trips/img/a.png': 'x', 'b.md': '# b\n' };
{ // Only being read.
  const gh = H.fakeGitHub({ files: { ...TRIP } }), phone = await device(gh, PHONE), laptop = await device(gh), p = phone.p; await go(p, 'Trips/Day.md'); await H.settle(p, 300); await move(laptop.p, 'Trips/Day.md', 'Archive/2026/Day.md');
  t.check('(the note\u2019s own link has changed with the move)', gh.files['Archive/2026/Day.md'] === MOVED && !('Trips/Day.md' in gh.files), JSON.stringify(gh.files)); await again(p);
  t.check('being read on another device: it stays open under its new name, and as it is there', await at(p, 'Archive/2026/Day.md') && await until(p, async () => await text(p) === MOVED), JSON.stringify([await path(p), await text(p), await said(p)])); t.check('and says so', /^Day\.md was moved on GitHub: it is now Archive\/2026\/Day\.md\.$/.test(await said(p)), await said(p)); await phone.c.close(); await laptop.c.close();
}
{ // With words that are not saved yet: written without a signal, and written just before the move is heard of.
  for (const how of ['without a signal', 'just now']) {
    const gh = H.fakeGitHub({ files: { ...TRIP } }), phone = await device(gh, PHONE), laptop = await device(gh), p = phone.p; await go(p, 'Trips/Day.md'); await H.settle(p, 300); await H.edit(p);
    if (how === 'without a signal') { phone.off(); await typed(p, DAY + 'Words from the phone.\n'); await p.evaluate(() => { saveCurrent(true); }); await p.waitForFunction(() => !saving); }
    await move(laptop.p, 'Trips/Day.md', 'Archive/2026/Day.md');
    if (how === 'just now') { await typed(p, DAY + 'Words from the phone.\n'); await p.evaluate(() => { saveCurrent(true); }); await p.waitForFunction(() => !saving); } else phone.on();
    await again(p); await until(p, () => gh.files['Archive/2026/Day.md'].includes('from the phone'), 4000);
    t.check(`words written ${how} go into the note where it is now`, gh.files['Archive/2026/Day.md'] === MOVED + 'Words from the phone.\n' && !('Trips/Day.md' in gh.files) && await path(p) === 'Archive/2026/Day.md', JSON.stringify([gh.files, await path(p), await said(p)])); await phone.c.close(); await laptop.c.close();
  }
}
{ // Moved twice before the other device looks; and moved and rewritten by somebody else, in one commit.
  const gh = H.fakeGitHub({ files: { ...TRIP, 'Plan.md': '# Plan\n\none\ntwo\nthree\nfour\n' } }), phone = await device(gh, PHONE), laptop = await device(gh), p = phone.p; await go(p, 'Trips/Day.md'); await H.settle(p, 300); await move(laptop.p, 'Trips/Day.md', 'Archive/2026/Day.md'); await move(laptop.p, 'Archive/2026/Day.md', 'Days/One/Two/First.md'); await again(p);
  t.check('moved twice: found where it is', await at(p, 'Days/One/Two/First.md'), JSON.stringify([await path(p), await said(p)]));
  await go(p, 'Plan.md'); await H.settle(p, 300); gh.files['Work/Plan.md'] = '# Plan\n\none\ntwo\nthree\nfour\nand five\n'; delete gh.files['Plan.md']; gh.touch('tidied up', { name: 'an agent' }); await again(p); t.check('moved and changed by an agent, in a commit of its own words: found too', await at(p, 'Work/Plan.md') && await until(p, async () => (await text(p)).includes('and five')), JSON.stringify([await path(p), await said(p)])); await phone.c.close(); await laptop.c.close();
}
{ // GitHub cannot say where it went: nothing is taken for deleted.
  const gh = H.fakeGitHub({ files: { ...TRIP } }), phone = await device(gh, PHONE), laptop = await device(gh), p = phone.p; await go(p, 'Trips/Day.md'); await H.settle(p, 300); await move(laptop.p, 'Trips/Day.md', 'Archive/2026/Day.md'); let broken = true; await phone.c.route(/\/commits/, r => broken ? r.fulfill({ status: 502, body: '{}' }) : r.fallback()); await again(p);
  t.check('where it went cannot be asked just now: the note stays as it is', await path(p) === 'Trips/Day.md' && await text(p) === DAY, JSON.stringify([await path(p), await said(p)])); broken = false; await again(p); t.check('and the next look finds it', await at(p, 'Archive/2026/Day.md'), JSON.stringify([await path(p), await said(p)]));
  await p.evaluate(() => { for (const k in written) written[k].at -= 6e4; }); delete gh.files['Archive/2026/Day.md']; gh.touch('gone'); await again(p); t.check('one that was deleted is still said to be', await until(p, async () => await path(p) === undefined) && /deleted/.test(await said(p)), JSON.stringify([await path(p), await said(p)])); await phone.c.close(); await laptop.c.close();
}
{ // Not the open note: one behind another tab, one with words that are not saved yet, one asked for by its old address.
  const NEAR = '# Near\n\n![](img/a.png)\n', gh = H.fakeGitHub({ files: { ...TRIP, 'Trips/Near.md': NEAR, 'Trips/Far.md': NEAR.replace('Near', 'Far') } }), phone = await device(gh, PHONE), laptop = await device(gh), p = phone.p; for (const n of ['Trips/Day.md', 'Trips/Near.md']) { await go(p, n); await H.settle(p, 200); }
  await H.edit(p); phone.off(); await typed(p, NEAR + 'Not saved yet.\n'); await go(p, 'b.md').catch(() => {}); await p.waitForFunction(() => !saving); for (const n of ['Day', 'Near', 'Far']) await move(laptop.p, `Trips/${n}.md`, `Archive/${n}.md`); phone.on(); await again(p);
  await p.locator('#note-tabs button', { hasText: 'Day' }).first().click(); t.check('the tab of a note that was moved leads to it', await at(p, 'Archive/Day.md') && (await text(p)).includes('../Trips/img/a.png') && await p.locator('#note-tabs button', { hasText: 'Day' }).count() <= 2, JSON.stringify([await path(p), await said(p)]));
  await p.locator('#note-tabs button', { hasText: 'Near' }).first().click(); await at(p, 'Archive/Near.md'); if (await p.evaluate(() => !!current && dirty())) { await p.click('#btn-save'); await p.waitForFunction(() => !saving); } await H.settle(p, 300);
  t.check('words not saved yet, of a note moved meanwhile, go into it', gh.files['Archive/Near.md'] === NEAR.replace('img/', '../Trips/img/') + 'Not saved yet.\n' && !('Trips/Near.md' in gh.files), JSON.stringify([gh.files, await path(p), await said(p)]));
  const q = await phone.c.newPage(); await q.goto(H.APP() + '#note=' + encodeURIComponent(JSON.stringify(['roldaof', 'obsidian-vault', 'main', 'Trips/Far.md']))); t.check('an old address leads to the note where it is now, and is put right', await at(q, 'Archive/Far.md') && decodeURIComponent(q.url()).includes('Archive/Far.md'), JSON.stringify([await path(q), decodeURIComponent(q.url()), await said(q)]));
  await phone.c.close(); await laptop.c.close();
}
{ // On one device: the move lands, but the answer is lost, and the signal with it.
  const gh = H.fakeGitHub({ files: { ...TRIP } }), one = await device(gh), p = one.p; await go(p, 'Trips/Day.md'); await H.settle(p, 300); await one.c.route(/\/git\/refs\/heads\//, async r => { if (r.request().method() !== 'PATCH') return r.fallback(); one.off(); const b = JSON.parse(r.request().postData()), c = gh.pending[b.sha], next = gh.staged[c.tree].files; for (const k of Object.keys(gh.files)) if (!(k in next)) delete gh.files[k]; Object.assign(gh.files, next); gh.touch(c.message, gh.self()); return r.abort(); });
  await H.moveNote(p, 'Archive/2026/Day.md'); await until(p, async () => /Not renamed/.test(await said(p))); t.check('(the move is on GitHub, and the app could not know)', 'Archive/2026/Day.md' in gh.files && !('Trips/Day.md' in gh.files) && await path(p) === 'Trips/Day.md', JSON.stringify([Object.keys(gh.files), await said(p)]));
  one.on(); await again(p); t.check('once the signal is back the note is found where it is', await at(p, 'Archive/2026/Day.md'), JSON.stringify([await path(p), await said(p)])); await one.c.close();
}
{ // Recently deleted: a note that was only moved is not in it, however little of it stayed the same.
  const gh = H.fakeGitHub({ files: { 'Trips/Photo.md': '![](a.png)\n', 'Trips/a.png': 'x', 'Old.md': '# Old\n', 'b.md': '# b\n' } }), one = await device(gh), p = one.p; await move(p, 'Trips/Photo.md', 'Archive/2026/Photo.md'); delete gh.files['Old.md']; gh.touch('gone');
  await p.evaluate(() => refreshTree()); await p.waitForFunction(() => treeState === 'ok'); await p.evaluate(() => { document.getElementById('deleted-notes').open = true; }); await p.waitForFunction(() => /deleted in the last/.test(document.getElementById('deleted-status').textContent)); const listed = await p.$$eval('#deleted-list small', l => l.map(x => x.textContent.split(' \u00b7 ')[0]));
  t.check('Recently deleted has the note that was deleted, not the one that was moved', listed.join() === 'Old.md', listed.join()); await one.c.close();
}

/* ===== a link leads to the note it says ===== */
const drag = async (p, from, to) => { await p.evaluate(([from, to]) => { moveNote(from, to); }, [from, to]); await p.waitForFunction(() => !moving && !Object.keys(notesMoving).length && treeState === 'ok' && !/^(Moving|Renaming|Loading)/.test(document.getElementById('status').textContent)); await H.settle(p, 300); };
const press = async (p, words) => { await p.locator('#pin-list').getByRole('link', { name: words, exact: true }).first().click(); await p.waitForFunction(() => !openingPath); await H.settle(p, 100); return path(p); };
for (const [what, files, from, to, links] of [ // two notes of one name, in folders as deep and as long as each other
  ['one of them moves away', { 'Home/Plan.md': '# Home\n', 'Life/Plan.md': '# Life\n', 'log.md': '[[Plan]]\n' }, 'Home/Plan.md', 'Work/Plan.md', { Plan: 'Work/Plan.md' }],
  ['another note gets their name', { '2023/Ideas.md': '# Ideas\n', '2024/Plan.md': '# 2024\n', 'log.md': '[[Ideas|ideas]]\n' }, '2023/Ideas.md', '2025/Plan.md', { ideas: '2025/Plan.md' }],
  ['another note gets their name, and would come first', { '2025/Ideas.md': '# Ideas\n', '2024/Plan.md': '# 2024\n', 'log.md': '[[Plan|plan]] [[Ideas|ideas]]\n' }, '2025/Ideas.md', '2023/Plan.md', { plan: '2024/Plan.md', ideas: '2023/Plan.md' }]]) {
  const gh = H.fakeGitHub({ files: { ...files, 'todo.md': 'x\n' } }), { c, p } = await device(gh), led = async () => { const out = {}; for (const words of Object.keys(links)) { await go(p, 'log.md'); await H.settle(p, 100); const name = await p.locator('#pin-list a').allTextContents(); out[words] = await press(p, name.find(n => n === words) || name[0]); } return out; }, was = await led();
  await go(p, 'todo.md'); await drag(p, from, to); const now = await led(); t.check(`two notes of one name, ${what}: each link leads where it led`, Object.keys(links).every(w => now[w] === links[w] && (was[w] === now[w] || was[w] === from)), JSON.stringify([was, now, gh.files['log.md']])); await c.close();
}
{ // A link's words can come from anybody: they never make an address outside this repository.
  const LINK = 'x/../../../public-site/contents/Meeting notes', gh = H.fakeGitHub({ files: { 'A/B/shared.md': `[[${LINK}|the notes]] [[x/..|up]]\n`, 'todo.md': 'x\n' } }), { c, p } = await device(gh), asked = []; c.on('request', r => { if (r.url().startsWith('https://api.github.com/repos/')) asked.push(decodeURIComponent(r.url())); });
  await go(p, 'A/B/shared.md'); await H.settle(p, 200); await p.locator('#pin-list a', { hasText: 'the notes' }).click(); await H.settle(p, 200); if (await p.evaluate(() => current?.path !== 'A/B/shared.md')) { await H.setEditor(p, 'Words of mine.\n'); await p.click('#btn-save'); await p.waitForFunction(() => !saving); await H.settle(p, 200); }
  t.check('a link that climbs out and into another repository: what is written stays in this one', asked.length > 0 && asked.every(u => u.startsWith('https://api.github.com/repos/roldaof/obsidian-vault')) && gh.files['public-site/contents/Meeting notes.md'] === 'Words of mine.\n', JSON.stringify([asked.filter(u => !u.includes('/obsidian-vault')), Object.keys(gh.files), await path(p)]));
  t.check('and no path with dots in it is ever asked for', await p.evaluate(() => ['../x.md', 'a/../../x.md', 'a/./b.md', '..'].every(x => { try { contents(x); return false; } catch { return true; } }) && contents('a/..b/c...md') === repoPath() + '/contents/a/..b/c...md')); await c.close();
}

/* ===== what a move does to the note itself ===== */
{ // Ctrl or Cmd and Z after a move.
  const gh = H.fakeGitHub({ files: { ...TRIP } }), c = await H.context(gh), modes = await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await go(p, 'Trips/Day.md'); await H.edit(p); await p.evaluate(() => { caret(editor.getValue().length); editor.focus(); }); await p.waitForTimeout(80); await p.keyboard.type('Extra'); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty());
  await H.moveNote(p, 'Archive/2026/Day.md'); await p.waitForFunction(() => !moving && current?.path === 'Archive/2026/Day.md'); await H.settle(p, 300); if (await p.evaluate(() => inPreview())) await H.edit(p); await p.evaluate(() => editor.focus()); await p.waitForTimeout(80); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z');
  t.check('Undo after a move does not put the old links back', (await text(p)).includes('](../../Trips/img/a.png)'), await text(p)); await c.close();
}
{ // A new note that is moved before it is first saved.
  const gh = H.fakeGitHub({ files: { 'A/Plan.md': '# A\n', 'B/Plan.md': '# B\n', 'todo.md': 'x\n' } }), one = await device(gh), p = one.p; await H.newNote(p, 'A/Idea.md'); await at(p, 'A/Idea.md'); one.off(); await p.evaluate(() => { AUTOSAVE_MS = 1e6; }); await H.setEditor(p, '# Idea\n\n[plan](Plan.md) and [[Idea]]\n'); await H.moveNote(p, 'B/Idea.md'); await at(p, 'B/Idea.md');
  t.check('a new note moved before it was ever saved: its links lead where they led', (await text(p)).includes('[plan](../A/Plan.md) and [[Idea]]'), await text(p)); one.on(); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty()); t.check('and it is saved there', gh.files['B/Idea.md']?.includes('../A/Plan.md') && !('A/Idea.md' in gh.files), JSON.stringify(gh.files)); await one.c.close();
}

/* ===== the open note, when it is another that moves ===== */
{ // In Preview, and with words on the very line of the link.
  const gh = H.fakeGitHub({ files: { 'Trips/Day.md': '# Day\n', 'log.md': '# Log\n\n- [ ] read [[Trips/Day]]\n', 'todo.md': 'x\n' } }), { c, p } = await device(gh); await go(p, 'log.md'); await p.waitForFunction(() => inPreview()); await H.settle(p, 300); await drag(p, 'Trips/Day.md', 'Archive/2026/Day.md');
  t.check('Preview shows the note as it is now', await p.locator('#pin-list a').textContent() === 'Archive/2026/Day' && await p.locator('#pin-list a.missing').count() === 0, await p.textContent('#pin-list')); await p.locator('#pin-list input[type=checkbox]').click(); await until(p, () => /\[x\]/.test(gh.files['log.md']), 3000);
  t.check('and a box beside the link can be ticked', gh.files['log.md'] === '# Log\n\n- [x] read [[Archive/2026/Day]]\n', JSON.stringify([gh.files['log.md'], await said(p)]));
  await H.edit(p); await p.evaluate(() => { AUTOSAVE_MS = 6e5; }); await H.setEditor(p, (await text(p)).replace('read [[', 'read soon [[')); await drag(p, 'Archive/2026/Day.md', 'Day one.md'); t.check('words not saved yet on the line of the link stay, and the link is right', /read soon \[\[Day one\]\]/.test(await text(p)), await text(p));
  await p.click('#btn-save'); await p.waitForFunction(() => !saving); await H.settle(p, 300); t.check('and are saved, without a clash the app made itself', gh.files['log.md'] === '# Log\n\n- [x] read soon [[Day one]]\n' && !await p.evaluate(() => current.conflict), JSON.stringify([gh.files['log.md'], await said(p)])); await c.close();
}
for (const how of ['deleted here', 'deleted elsewhere', 'closed for Home']) { // The plain editor: CodeMirror could not be had.
  const gh = H.fakeGitHub({ files: { 'Old.md': '# Old\n\n[near](Near.md) [[Near]]\n', 'Near.md': '# Near\n', 'todo.md': 'x\n' } }), c = await H.context(gh); await c.route('**/codemirror/**', r => r.abort()); const p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await go(p, 'Old.md'); await p.waitForFunction(() => inPreview() && document.querySelector('#pin-list a'));
  if (how === 'deleted here') await p.evaluate(() => { deleteCurrent(); }); else if (how === 'closed for Home') await p.evaluate(() => { goHome(); }); else { delete gh.files['Old.md']; gh.touch('agent'); await p.evaluate(() => { refreshTree(); }); } await until(p, async () => await path(p) === undefined); await H.settle(p, 600); gh.files['Another.md'] = 'new\n'; gh.touch('agent'); await p.evaluate(() => { refreshTree(); }); await H.settle(p, 700);
  t.check(`the plain editor, the note in Preview ${how}: Files goes on`, await p.evaluate(() => treeState) === 'ok' && (await H.rows(p)).some(r => /Another/.test(r)) && (await H.rows(p)).some(r => /^Old/.test(r)) === (how === 'closed for Home') && !/Cannot read/.test(await said(p)) && p.errors.every(e => /codemirror|ERR_FAILED/i.test(e)), JSON.stringify([await H.rows(p), await said(p), p.errors])); await c.close();
}

/* ===== links that work in Preview are the links a move changes ===== */
{
  const CASES = [ // [what it is, the note's text, after the move, the note's name if not Old.md, its new place if not Sub/New.md]
    ['a percent sign written twice', 'It is 100%% sure.\n\nSee [[Old]] and [x](Old.md).', 'It is 100%% sure.\n\nSee [[New]] and [x](Sub/New.md).'],
    ['between two comments', '%%one%% [[Old]] %%two [[Old]]%% and [[Old]]', '%%one%% [[New]] %%two [[Old]]%% and [[New]]'],
    ['in a block of HTML', '<details>\n<summary>More [[Old]]</summary>\nSee [[Old]].<!-- [[Old]] --> <code>[[Old]]</code>\n</details>', '<details>\n<summary>More [[New]]</summary>\nSee [[New]].<!-- [[Old]] --> <code>[[Old]]</code>\n</details>'],
    ['not in code written as HTML', 'Type <code>[[Old]]</code> for [[Old]].', 'Type <code>[[Old]]</code> for [[New]].'],
    ['a number between brackets', 'As shown [[1]](Old.md) here, [[2]](Old.md#x).', 'As shown [[1]](Sub/New.md) here, [[2]](Sub/New.md#x).'],
    ['between brackets of its own', 'See [[[Old]]] and ([[Old]]).', 'See [[[New]]] and ([[New]]).'],
    ['an address on a line of a list', '- [the plan][r]\n- [r]: Old.md\n\n[r]', '- [the plan][r]\n- [r]: Sub/New.md\n\n[r]'],
    ['a name with &', '[x](R&amp;D.md) [y](R&D.md) [[R&D]]', '[x](Sub/New.md) [y](Sub/New.md) [[New]]', 'R&D.md'],
    ['a name with %', '[x](<50% plan.md>) [y](50%25%20plan.md) [[50% plan]]', '[x](<Sub/New.md>) [y](Sub/New.md) [[New]]', '50% plan.md'],
    ['what is written for a picture', '![see [[Old]]](a.png) and [[Old]]', '![see [[Old]]](a.png) and [[New]]'],
    ['a new place that looks like an address', '[x](Old.md) <!-- --> [[Old]]', '[x](./Re:%20trip/New.md) <!-- --> [[New]]', 'Old.md', 'Re: trip/New.md'],
    ['accents written the other way', '[[Cafe\u0301]] [x](Cafe\u0301.md)', '[[New]] [x](Sub/New.md)', 'Caf\u00e9.md'],
  ];
  const gh = H.fakeGitHub({ files: { 'todo.md': 'x\n' } }), { c, p } = await device(gh); await go(p, 'todo.md');
  const got = await p.evaluate(cases => { const LIST = ps => ps.map(q => ({ path: q, type: 'blob', mode: '100644', sha: 's' + q, size: 9 })); refreshTree = scheduleAutosave = syncDraft = () => {};
    const shown = (text, paths) => { files = LIST(paths); current = { path: 'Home.md', sha: 's', saved: null }; pinCache = pathMap(); editor.setValue(text); current.saved = editor.getValue(); previewView(true, true); return [...document.querySelectorAll('#pin-list a')].filter(a => a.leads).map(a => a.textContent + (a.leads() ? '' : ' (missing)')); };
    return cases.map(([, text, , name = 'Old.md', goal = 'Sub/New.md']) => { const list = LIST(['Home.md', name]), next = LIST(['Home.md', goal]), told = { stuck: 0 }, was = shown(text, ['Home.md', name]), now = relinked(text, 'Home.md', name, goal, list, next, told); return { now, stuck: told.stuck, was, is: shown(now, ['Home.md', goal]) }; }); }, CASES);
  CASES.forEach(([what, , after], i) => { t.check(`${what}: changed where Preview shows a link, and only there`, got[i].now === after && !got[i].stuck, JSON.stringify(got[i])); if (!/comments/.test(what)) t.check(`${what}: every link works, before and after`, got[i].was.length > 0 && got[i].was.length === got[i].is.length && ![...got[i].was, ...got[i].is].some(w => /missing/.test(w)), JSON.stringify([got[i].was, got[i].is])); });
  await c.close();
}
{ // Many notes to read, on a slow network: the message stays until it is done.
  const gh = H.fakeGitHub({ files: { 'Old.md': '# Old\n', ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`n${i}.md`, `[[Old]] ${i}\n`])) } }), { c, p } = await device(gh); await go(p, 'Old.md'); await p.evaluate(() => { noteReadCache.clear(); Cache.prototype.match = () => Promise.resolve(); const later = setTimeout; window.setTimeout = (f, ms, ...x) => later(f, ms >= 1000 && ms < 1e6 ? ms / 20 : ms, ...x); }); await c.route(/\/contents\/n\d/, async r => { await new Promise(d => setTimeout(d, 500)); return r.fallback().catch(() => {}); });
  await H.moveNote(p, 'New.md'); await p.waitForTimeout(1000); t.check('while a long move goes on, it says so', /^Renaming/.test(await said(p)) && await p.evaluate(() => moving), await said(p)); await p.waitForFunction(() => !moving); t.check('(and it is done)', Object.values(gh.files).filter(x => /\[\[New\]\]/.test(x)).length === 12); await c.close();
}

/* ===== what nothing noticed when it was taken out, one safeguard after the other ===== */
{ // Links in the note itself, and to a heading that has a link in it.
  const LONG = '# Long\n\n' + Array.from({ length: 70 }, (_, i) => `Paragraph ${i}.\n`).join('\n') + '\n## See [the plan](Plan.md) first\n\nWords.\n\n' + Array.from({ length: 70 }, (_, i) => `Line ${i}.\n`).join('\n') + '\n[[Long|itself]] [up](#) [there](#see-the-plan-first)\n';
  const gh = H.fakeGitHub({ files: { 'Long.md': LONG, 'Plan.md': '# Plan\n', 'todo.md': 'x\n' } }), one = await device(gh), { c, p } = one, top = () => p.evaluate(() => Math.round(document.getElementById('preview').scrollTop)), end = async () => { await p.evaluate(() => { const b = document.getElementById('preview'); b.scrollTop = b.scrollHeight; }); await H.settle(p, 100); return top(); };
  await go(p, 'Long.md'); await H.settle(p, 200);
  for (const [name, what] of [['itself', 'a link to the note it stands in'], ['up', '[text](#)']]) { const low = await end(); await press(p, name); t.check(`${what} leads to the top of it`, low > 1000 && await until(p, async () => await top() < 40, 2000) && !/no heading/.test(await said(p)), JSON.stringify([low, await top(), await said(p)])); }
  await end(); await press(p, 'there'); t.check('a heading with a link in it is found by its words', await p.evaluate(() => /^See the plan/.test(document.activeElement.textContent)) && !/no heading/.test(await said(p)), await said(p));
  one.off(); await H.edit(p); await H.preview(p); await p.evaluate(async () => { noteReadCache.clear(); copied.clear(); Cache.prototype.match = () => Promise.resolve(); }); const low = await end(); await p.evaluate(() => { openLink('Plan.md#No such heading'); }); await until(p, async () => /Could not reach/.test(await said(p))); await H.settle(p, 200);
  t.check('a link to a heading in a note that cannot be had: it says so, and nothing is looked for in this one', /Could not reach GitHub/.test(await said(p)) && await path(p) === 'Long.md' && Math.abs(await top() - low) < 40, JSON.stringify([await said(p), await path(p), low, await top()])); await c.close();
}
const asked = (c, r, other, edit = b => b) => c.answers['api.github.com']({ request: () => ({ url: () => other(r.request().url()), method: () => 'GET', headers: () => r.request().headers(), postData: () => null }), fulfill: x => r.fulfill({ ...x, body: JSON.stringify(edit(JSON.parse(x.body))) }) });   // the answer to another question
{ // A move: what is read for it, and what is not.
  const files = { 'Ideas/Trip.md': '# Trip\n\n[near](Near.md)\n', 'Ideas/Near.md': '# Near\n', 'Work/Plan.md': '# Plan\n', 'log.md': '[[Trip]]\n', 'only.md': 'See [[Plan]].\n', '.trash/old.md': '[trip](../Ideas/Trip.md)\n', 'alias.md': 'log.md', 'late.md': 'Nothing here.\n' }, gh = H.fakeGitHub({ files: { ...files } }); gh.modes = { 'alias.md': '120000' };
  const { c, p } = await device(gh); await go(p, 'Ideas/Trip.md'); await H.settle(p, 300); await p.evaluate(() => { noteReadCache.clear(); copied.clear(); Cache.prototype.match = () => Promise.resolve(); }); let lost = true;
  // "If the content is a symlink and the symlink's target is a normal file in the repository, then the API responds with the content of the file" (https://docs.github.com/en/rest/repos/contents#get-repository-content).
  await c.route(/\/contents\/alias\.md/, r => asked(c, r, url => url.replace('alias.md', 'log.md'), b => ({ ...b, path: 'alias.md', name: 'alias.md', sha: gh.sha('alias.md') })));
  await c.route(/\/contents\/late\.md\?ref=c/, r => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, json: { message: 'No commit found for the ref', status: '404' } })); // GitHub has not heard of its own last commit everywhere yet
  // The move is done, and only the answer to its last step is lost.
  await c.route(/\/git\/refs\/heads\//, r => lost && r.request().method() === 'PATCH' ? (lost = false, c.answers['api.github.com']({ request: () => r.request(), fulfill: () => r.abort() })) : r.fallback());
  await H.moveNote(p, 'Plan.md'); await until(p, async () => /^(Renamed|Not renamed)/.test(await said(p))); const words = await said(p);
  t.check('a move whose last answer was lost is seen to be done, also when the note\'s own links have changed with it', !lost && gh.files['Plan.md'] === '# Trip\n\n[near](Ideas/Near.md)\n' && !('Ideas/Trip.md' in gh.files) && await at(p, 'Plan.md') && /^Renamed to Plan\.md\./.test(words), JSON.stringify([gh.files, await path(p), words]));
  t.check('a note that never named the moved one, but whose link would lead to it now, keeps its link', gh.files['only.md'] === 'See [[Work/Plan]].\n' && gh.files['log.md'] === '[[Plan]]\n', JSON.stringify(gh.files));
  t.check('what is in a folder that Files do not show stays as it is, and so does a file that only points to another', gh.files['.trash/old.md'] === files['.trash/old.md'] && gh.files['alias.md'] === 'log.md', JSON.stringify(gh.files));
  t.check('the message counts the notes changed, and says how many could not be looked at', / Links updated in 3 notes\. 1 note could not be checked for links\.$/.test(words), words); await c.close();
}
{ // A name that cannot stand between [[ and ]]: what comes after | there is only what is shown.
  const gh = H.fakeGitHub({ files: { 'Old.md': '# Old\n', 'log.md': '[x](Old.md) [[Old]]\n' } }), { c, p } = await device(gh); await go(p, 'Old.md'); await H.moveNote(p, 'A|B.md'); await until(p, async () => /^(Renamed|Not renamed)/.test(await said(p)));
  t.check('a new name with | in it: no [[link]] is made that would lead to another note, and the message counts it', gh.files['log.md'] === '[x](A%7cB.md) [[Old]]\n' && await said(p) === 'Renamed to A|B.md. Links updated in 1 note. 1 link could not be updated.', JSON.stringify([gh.files, await said(p)])); await c.close();
}
{ // GitHub's history is a few seconds behind its list of files.
  const gh = H.fakeGitHub({ files: { ...TRIP } }), phone = await device(gh, PHONE), laptop = await device(gh), p = phone.p; await go(p, 'Trips/Day.md'); await H.settle(p, 300); gh.files['b.md'] = '# b\n\nmore\n'; gh.touch('more'); gh.files['Trips/Day.md'] = DAY; const before = gh.head(); await move(laptop.p, 'Trips/Day.md', 'Archive/2026/Day.md'); let behind = true;
  await phone.c.route(/\/commits\?/, r => !behind ? r.fallback() : asked(phone.c, r, url => url.replace(/sha=[^&]+/, 'sha=' + before))); await again(p); await H.settle(p, 300);
  t.check('the history does not have the move yet: the note is not called deleted', await path(p) === 'Trips/Day.md' && await text(p) === DAY && !/deleted/.test(await said(p)), JSON.stringify([await path(p), await said(p)])); behind = false; await again(p); t.check('and is found when it has', await at(p, 'Archive/2026/Day.md'), JSON.stringify([await path(p), await said(p)])); await phone.c.close(); await laptop.c.close();
}
await H.stop(); t.finish();
