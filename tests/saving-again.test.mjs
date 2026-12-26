/* What the second fresh review of saving found, 2026-12-24. Words that cannot be saved at once are kept and tried again, whatever becomes
   of the note meanwhile: those in a task's open field too. And what is on GitHub already is not taken for somebody else's. */
import * as H from './harness.mjs';
import { tab, device, hold, gates, noSignal, fails, lose, API, BROKER, PHONE, CORS, said, text, path, footer, until, at, go, drafts, tabs, none, type, quick, saved, real, forget, agent, moves, edits, reading, putting, asking, listing } from './saving.mjs';
const t = H.suite('saving-again'); await H.start();
const signal = p => p.evaluate(() => { dispatchEvent(new Event('online')); });
const commits = gh => gh.commits.filter(m => !/^(Agent|Tidy)/.test(m));

/* ===== words in a task's open field that cannot be written as they stand ===== */
const JOBS = '# Jobs\n\n- [ ] ring the shop\n- [ ] buy paint\n- [ ] book the van\n', PAINT = 'buy paint, two litres';
const field = async (p, words = PAINT) => { await p.locator('.task-text', { hasText: 'buy paint' }).click(); if (words) await p.locator('.task-edit').fill(words); };
const written = p => p.evaluate(() => [...document.querySelectorAll('#pin-list .task-edit')].map(x => x.value).join());
const jobs = async (file = 'Jobs.md', opts) => { const d = await device({ [file]: JOBS, 'B.md': '# B\n' }, opts); await go(d.p, 'B.md'); await go(d.p, file); await H.preview(d.p); await H.settle(d.p, 200); return d; };
{ // The star has just been pressed, and its save is on its way.
  const { gh, c, p } = await jobs(); await field(p); const put = await hold(c, putting); await p.click('#btn-pin'); await until(p, () => put.n > 0); await go(p, 'B.md'); put.free();
  t.check('the star pressed while a task is being reworded, then another note opened: both are saved', await until(p, () => /pinned: true/.test(gh.files['Jobs.md']) && gh.files['Jobs.md'].includes(PAINT)), JSON.stringify([gh.files, await drafts(p)])); await saved(p); t.check('nothing is left over', none(await drafts(p)) && (await tabs(p)).join() === 'B,Jobs', JSON.stringify([await drafts(p), await tabs(p)])); await c.close();
}
for (const way of ['another note opened', 'Edit pressed']) { // An agent has changed that very task.
  const { gh, c, p } = await jobs(); await field(p); edits(gh, 'Jobs.md', x => x.replace('buy paint', 'buy paint (blue)')); const theirs = gh.files['Jobs.md']; await p.click('#btn-refresh'); await saved(p);
  if (way === 'Edit pressed') { await p.locator('.task-edit').press('Enter'); t.check('Save of a task that an agent has changed: it says that it was not saved, and the words stay', /Not saved: the task you are writing has changed on GitHub/.test(await said(p)) && await written(p) === PAINT, await said(p)); await p.click('#btn-preview'); await p.waitForTimeout(300); t.check('Edit then shows the agent\'s version, and says where your words are', await text(p) === theirs && await said(p) === 'Other unsaved words for it are kept as Jobs (unsaved copy).md.', JSON.stringify([await text(p), await said(p)])); }
  else await go(p, 'B.md');
  await saved(p); t.check(`the agent has changed the very task that is being reworded (${way}): the words are kept as a note beside it`, gh.files['Jobs.md'] === theirs && (await drafts(p))['Jobs (unsaved copy).md'] === JOBS.replace('buy paint', PAINT) && (await tabs(p)).some(x => /unsaved copy/.test(x)), JSON.stringify([gh.files, await drafts(p), await tabs(p)])); await c.close();
}
{ // On their way, and the page may be closed at any moment.
  const { gh, c, p } = await jobs(), put = await hold(c, putting); await field(p); await go(p, 'B.md'); await until(p, () => put.n > 0); t.check('a task is reworded and the note left: the words are kept here until GitHub has them', Object.values(await drafts(p)).join().includes(PAINT), JSON.stringify(await drafts(p))); put.free(); await saved(p); t.check('and no longer', gh.files['Jobs.md'].includes(PAINT) && none(await drafts(p)), JSON.stringify([gh.files, await drafts(p)])); await c.close();
}
{ // Another tab renames the note.
  const { gh, c, p } = await jobs(), q = await tab(c); await go(q, 'Jobs.md'); await H.settle(q, 200); await field(p); await H.moveNote(q, 'Work/Jobs.md'); await at(p, 'Work/Jobs.md'); await H.settle(p, 300);
  t.check('another tab renames the note while a task is being reworded: the field stays open, with its words', await written(p) === PAINT, JSON.stringify([await path(p), await written(p)])); await p.locator('.task-edit').press('Enter').catch(() => {});
  t.check('and they are saved at its new place', await until(p, () => gh.files['Work/Jobs.md']?.includes(PAINT)) && !('Jobs.md' in gh.files), JSON.stringify(gh.files)); await c.close();
}
{ // A tick finds that an agent has moved the note.
  const { gh, c, p } = await jobs('inbox/Jobs.md'); await field(p); moves(gh, 'inbox/Jobs.md', 'work/Jobs.md'); await H.tick(p, 'ring the shop'); await until(p, () => /\[x\] ring/.test(gh.files['work/Jobs.md'])); await saved(p);
  t.check('a tick finds that the note has been moved while another task is being reworded: the field stays open', await path(p) === 'work/Jobs.md' && await written(p) === PAINT, JSON.stringify([await path(p), await written(p)])); await go(p, 'B.md');
  t.check('and its words are saved there when the note is left', await until(p, () => gh.files['work/Jobs.md'] === JOBS.replace('[ ] ring', '[x] ring').replace('buy paint', PAINT)), JSON.stringify(gh.files)); await c.close();
}
for (const words of [PAINT, '']) { // Another tab deletes the note.
  const { gh, c, p } = await jobs(), q = await tab(c); await go(q, 'Jobs.md'); await H.settle(q, 200); await field(p, words); await H.noteAction(q, '#btn-delete'); await until(q, () => !('Jobs.md' in gh.files));
  if (words) { await until(p, async () => (await text(p)).includes(PAINT) && /was deleted in another tab/.test(await said(p))); t.check('another tab deletes the note while a task is being reworded: the words are in the note, and it says so', await text(p) === JOBS.replace('buy paint', PAINT) && /Jobs\.md was deleted in another tab\. Your unsaved words are still here; Save brings the note back/.test(await said(p)), JSON.stringify([await text(p), await said(p)])); await p.waitForTimeout(700); t.check('it does not come back by itself', !('Jobs.md' in gh.files), JSON.stringify(gh.files)); }
  else t.check('with nothing written in the field, the note is closed as always', await until(p, async () => await path(p) === null) && none(await drafts(p)), JSON.stringify([await path(p), await drafts(p)]));
  await c.close();
}
for (const way of ['the note left', 'Enter, then the note left']) { // A tick has failed, and the checklist is being read again.
  const { gh, c, p } = await jobs('Jobs.md', PHONE), bad = await fails(c, putting), read = await hold(c, reading('Jobs.md')); bad.next(1); await H.tick(p, 'ring the shop'); await until(p, () => bad.n > 0 && read.n > 0); await field(p); if (way !== 'the note left') await p.locator('.task-edit').press('Enter'); await go(p, 'B.md'); read.free();
  t.check(`a task is reworded while a tick that failed is taken back (${way}): the words are saved`, await until(p, () => gh.files['Jobs.md'] === JOBS.replace('buy paint', PAINT)), JSON.stringify([gh.files, await drafts(p), await said(p)])); await saved(p); t.check('and nothing is left over', none(await drafts(p)), JSON.stringify(await drafts(p))); await c.close();
}
{ // Nothing can be kept, and there is no signal: the note is not left.
  const { gh, c, p } = await jobs(); await p.evaluate(() => { for (let x = 'x'.repeat(1 << 20), i = 0; x; ) try { localStorage.setItem('filler' + i++, x); } catch { x = x.slice(0, x.length >> 1); } }); const cut = await noSignal(c); await field(p); const why = await p.evaluate(() => { openFile('B.md'); return document.getElementById('status').textContent; }); await p.waitForTimeout(500);
  t.check('the storage is full and there is no signal: a note with words in a task\'s field is not left', await path(p) === 'Jobs.md' && (await text(p)).includes(PAINT) && why === 'Save this note first: its local draft could not be kept.', JSON.stringify([await path(p), await text(p), why])); cut.back(); await signal(p); t.check('and they are saved when the signal is back', await until(p, () => gh.files['Jobs.md'].includes(PAINT)), JSON.stringify([gh.files, await said(p)])); await c.close();
}

/* ===== two tasks reworded, the second tapped before the first one was saved (review of 05eb95a, 2026-12-25) ===== */
const J = JSON.stringify, VAN = 'book the van for Friday', BOTH = JOBS.replace('buy paint', PAINT).replace('book the van', VAN), next = p => p.locator('.task-text', { hasText: 'book the van' }).click();
const one = p => p.evaluate(() => [[...document.querySelectorAll('#pin-list .task-edit')].map(x => x.value).join('|'), document.activeElement?.className === 'task-edit', [...document.querySelectorAll('#pin-list .task-text')].map(x => x.textContent.trim()).join('|')].join(' / '));
const fill = (p, words) => p.locator('.task-edit:focus').fill(words, { timeout: 3000 }).catch(() => {});
for (const way of ['a third one is ticked', 'an agent writes in the note', 'Home is pressed', 'the answer to the first save is lost, and another note opened']) {
  const { gh, c, p } = await jobs('Jobs.md', PHONE), lost = await lose(c, putting); if (/lost/.test(way)) lost.next(1); await field(p); await next(p); const then = await one(p); await fill(p, VAN); let want = BOTH;
  if (/ticked/.test(way)) { await H.tick(p, 'ring the shop'); want = want.replace('[ ] ring', '[x] ring'); }
  if (/agent/.test(way)) { await until(p, () => gh.files['Jobs.md'].includes(PAINT)); await saved(p); edits(gh, 'Jobs.md', x => x + '- [ ] call Ana\n'); want += '- [ ] call Ana\n'; await p.evaluate(async () => { listedAt = 0; await refreshTree(true); }); await until(p, () => p.evaluate(() => /call Ana/.test(document.getElementById('pin-list').textContent))); }
  if (/Home/.test(way)) await p.evaluate(() => { goHome(); }); if (/another/.test(way)) await go(p, 'B.md'); if (/ticked|agent/.test(way)) await p.locator('.task-edit').last().press('Enter');
  t.check(`the words of a second task are tapped while the first one is still being reworded (${way}): the first is saved, and only the second is open`, then === `book the van / true / ring the shop|${PAINT}`, then);
  t.check('and the words of both are on GitHub', await until(p, () => gh.files['Jobs.md'] === want), J([gh.files['Jobs.md'], await drafts(p), await said(p)])); await saved(p); t.check('nothing is left over', none(await drafts(p)), J(await drafts(p))); await c.close();
}
for (const words of ['buy paint', '']) { // Tapped, and nothing written, or all of it taken out: as Cancel does.
  const { gh, c, p } = await jobs(); await field(p); await fill(p, words); await next(p); await H.settle(p, 200); t.check(`the first one was left ${words ? 'as it was' : 'empty'}: it is closed, and nothing is saved`, await one(p) === 'book the van / true / ring the shop|buy paint' && gh.files['Jobs.md'] === JOBS && !commits(gh).length, J([await one(p), gh.files['Jobs.md'], commits(gh)])); await c.close();
}
{ // It cannot be saved: an agent has changed that very task.
  const { gh, c, p } = await jobs(); await field(p); edits(gh, 'Jobs.md', x => x.replace('buy paint', 'buy paint (blue)')); await p.click('#btn-refresh'); await saved(p); await next(p);
  t.check('the first one cannot be saved: it stays open, says why, and the second is not opened', await one(p) === `${PAINT} / true / ring the shop|book the van` && /Not saved: the task you are writing has changed on GitHub/.test(await said(p)), J([await one(p), await said(p)])); await c.close();
}

/* ===== tried again, whatever becomes of the note meanwhile ===== */
const two = async (files = {}, opts) => { const d = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n', ...files }, opts); await go(d.p, 'B.md'); await go(d.p, 'A.md'); await H.settle(d.p, 200); return d; };
{ // The note is left with its second save still to come, and that one fails.
  const { gh, c, p } = await two(), bad = await fails(c, putting), put = await hold(c, putting); await type(p, 'first'); await until(p, () => put.n > 0); await type(p, ' and second'); await go(p, 'B.md'); bad.next(0); put.free(); await until(p, () => /first/.test(gh.files['A.md'])); bad.next(1);
  t.check('a note that was left while it was being saved, and the save of its last words fails once: it is tried again', await until(p, () => /first and second/.test(gh.files['A.md'])), JSON.stringify([gh.files, await drafts(p), await said(p)])); await saved(p); t.check('and its draft is gone', none(await drafts(p)) && (await tabs(p)).join() === 'B,A', JSON.stringify([await drafts(p), await tabs(p)])); await c.close();
}
{ // The signal comes back for a moment, and goes again in the middle of the save.
  const { gh, c, p } = await two(); let once = 0; await c.route(API, r => once && putting(r.request()) ? (once = 0, cut.lost(), r.abort()) : r.fallback()); const cut = await noSignal(c); await type(p, 'words from the train'); await p.waitForTimeout(400); await go(p, 'B.md'); await p.waitForTimeout(300); once = 1; cut.back(); await until(p, () => !once); await p.waitForTimeout(400); cut.back(); await signal(p);
  t.check('the signal comes back only for a moment: the words of a note that was left go when it is back for good', await until(p, () => /words from the train/.test(gh.files['A.md'])), JSON.stringify([gh.files, await drafts(p), await said(p)])); await c.close();
}
{ // Written in a task's field, without a signal.
  const { gh, c, p } = await jobs(), cut = await noSignal(c); await field(p); await go(p, 'B.md'); await p.waitForTimeout(500); t.check('a task reworded without a signal, and the note left: the words are kept', Object.values(await drafts(p)).join().includes(PAINT), JSON.stringify(await drafts(p))); cut.back(); await signal(p);
  t.check('and saved when the signal is back', await until(p, () => gh.files['Jobs.md'] === JOBS.replace('buy paint', PAINT)), JSON.stringify([gh.files, await said(p)])); await c.close();
}
for (const way of ['without a signal', 'while GitHub fails', 'without a signal, and tried again there in vain']) { // To another note and back before the save got through.
  const { gh, c, p } = await two(), bad = await fails(c, putting), shut = [], cut = await noSignal(c); await c.route(API, async r => { if (putting(r.request())) shut.push(await p.evaluate(() => !!pinBusy['A.md'])); return r.fallback(); }); if (way.startsWith('without')) { await type(p, 'my words'); await p.waitForTimeout(400); await go(p, 'B.md'); await p.waitForTimeout(200); await go(p, 'A.md'); if (/in vain/.test(way)) await until(p, () => p.evaluate(() => [...saveAgain.keys()].includes(current))); } else { cut.back(); bad.next(2); await type(p, 'my words'); await until(p, () => bad.n > 0); await go(p, 'B.md'); await until(p, () => bad.n > 1); await go(p, 'A.md'); }
  await p.waitForTimeout(200); cut.back(); await signal(p); t.check(`a note left and opened again ${way}: it saves itself all the same`, await until(p, () => /my words/.test(gh.files['A.md'])) && await until(p, async () => await footer(p) === 'Saved'), JSON.stringify([gh.files, await footer(p), await said(p)])); t.check('and can be written in meanwhile', shut.at(-1) === false, JSON.stringify(shut)); t.check('once', commits(gh).length === 1, JSON.stringify(gh.commits)); await c.close();
}
for (const way of ['looked at', 'opened twice', 'written in']) { // Words of an earlier visit still wait for the person.
  const { gh, c, p } = await two(), cut = await noSignal(c); await type(p, 'my words'); await p.waitForTimeout(400); await p.close(); cut.back(); const q = await tab(c); await go(q, 'A.md'); await H.settle(q, 200); if (way === 'opened twice') { await H.clickRow(q, 'A.md'); await H.settle(q, 200); await go(q, 'B.md'); await go(q, 'A.md'); await H.settle(q, 200); } if (way === 'written in') await type(q, '!'); await go(q, 'B.md'); await saved(q); await q.waitForTimeout(700); const now = gh.files['A.md'], left = (await drafts(q))['A.md'];
  t.check(way === 'written in' ? 'words of an earlier visit are saved once somebody writes on in them' : `words of an earlier visit are not saved just because the note was ${way}`, way === 'written in' ? now === '# A\n\nmy words!' && !left : now === '# A\n\n' && left === '# A\n\nmy words', JSON.stringify([gh.files, await drafts(q)])); await c.close();
}
{ // Nor does a note that an agent deleted.
  const { gh, c, p } = await two(); await H.setEditor(p, '# A\n\nmy words'); delete gh.files['A.md']; gh.touch('Tidy up', agent); await until(p, async () => /was deleted or moved/.test(await said(p))); for (const x of ['B.md', 'A.md', 'B.md', 'A.md', 'B.md']) { await go(p, x); await H.settle(p, 150); } await p.waitForTimeout(700);
  t.check('a note that an agent deleted does not come back because its unsaved words were looked at again', !('A.md' in gh.files) && (await drafts(p))['A.md'] === '# A\n\nmy words', JSON.stringify([gh.files, await drafts(p)])); await go(p, 'A.md'); await type(p, '!'); t.check('it does once somebody writes on in them', await until(p, () => gh.files['A.md'] === '# A\n\nmy words!'), JSON.stringify([gh.files, await said(p)])); await c.close();
}
for (const left of [false, true]) { // Refresh, and the answer about access comes after the list.
  const { gh, c, p } = await two(), bad = await fails(c, putting); bad.next(left ? 2 : 1); await type(p, 'my words'); await until(p, () => bad.n > 0); if (left) { await go(p, 'B.md'); await until(p, () => bad.n > 1); } const access = await hold(c, asking), list = await hold(c, listing); await p.click('#btn-refresh'); await until(p, () => access.n > 0 && list.n > 0); await p.waitForTimeout(800); list.free(); await p.waitForTimeout(300); access.free();
  t.check(`Refresh pressed after a failed save${left ? ', the note left' : ''}, and whether it may be saved is answered last: it is saved`, await until(p, () => /my words/.test(gh.files['A.md'])), JSON.stringify([gh.files, await said(p), await footer(p)])); await c.close();
}
for (const way of ['GitHub fails once', 'there is no signal']) { // Save pressed on words of an earlier visit, nothing typed in this one.
  const { gh, c, p } = await two(), bad = await fails(c, putting), cut = await noSignal(c); await type(p, 'my words'); await p.waitForTimeout(400); await p.close(); if (way === 'GitHub fails once') cut.back(); const q = way === 'GitHub fails once' ? await tab(c) : await H.page(c); if (way !== 'GitHub fails once') { await q.waitForFunction(() => current?.path === 'A.md' && editor); await quick(q); } await go(q, 'A.md'); await H.settle(q, 200); bad.next(1); await q.click('#btn-save'); await q.waitForTimeout(500); cut.back(); await signal(q);
  t.check(`Save pressed on restored words, and ${way}: it is tried again`, await until(q, () => /my words/.test(gh.files['A.md'])), JSON.stringify([gh.files, await said(q), await footer(q)])); await c.close();
}
{ // And when the note is left before it got through.
  const { gh, c, p } = await two(), cut = await noSignal(c); await type(p, 'my words'); await p.waitForTimeout(400); await p.close(); const q = await H.page(c); await q.waitForFunction(() => current?.path === 'A.md' && editor); await quick(q); await H.settle(q, 200); await q.click('#btn-save'); await q.waitForTimeout(300); await go(q, 'B.md'); await q.waitForTimeout(200); cut.back(); await signal(q);
  t.check('Save pressed on restored words without a signal, and the note left: they are saved when it is back', await until(q, () => /my words/.test(gh.files['A.md'])), JSON.stringify([gh.files, await drafts(q), await said(q)])); await c.close();
}
for (const way of ['open', 'left']) { // A new note with nothing in it yet but its title, and Save pressed.
  const { gh, c, p } = await two(), cut = await noSignal(c); await H.newNote(p, 'Meeting'); await at(p, 'Meeting.md'); await p.click('#btn-save'); await p.waitForTimeout(300); if (way === 'left') { await go(p, 'B.md'); await H.settle(p, 200); t.check('Save pressed on a new note without a signal, and the note left: it is still there', (await tabs(p)).includes('Meeting (unsaved)') && (await drafts(p))['Meeting.md'] === '# Meeting\n\n', JSON.stringify([await tabs(p), await drafts(p)])); } cut.back(); await signal(p);
  t.check(`Save pressed on a new note with only its title, without a signal (${way}): it is made when the signal is back`, await until(p, () => gh.files['Meeting.md'] === '# Meeting\n\n'), JSON.stringify([gh.files, await tabs(p), await drafts(p), await said(p)])); await c.close();
}
{ // The same on a day that has nothing in it yet.
  const { gh, c, p } = await two(), cut = await noSignal(c); await p.click('#btn-today'); await until(p, async () => /^\d{4}-/.test(await path(p) || '') && !await p.evaluate(() => opening)); const day = await path(p); await p.click('#btn-save'); await p.waitForTimeout(300); cut.back(); await signal(p);
  t.check('Save pressed on a day nothing is written in, without a signal: it is made when the signal is back', !!day && await until(p, () => day in gh.files), JSON.stringify([day, gh.files, await said(p)])); await c.close();
}
{ // GitHub has trouble: a save fails, then the question whether this repository can be written, and the list of files with it.
  const { gh, c, p } = await two(), bad = await fails(c, putting), sick = await fails(c, r => asking(r) || listing(r)), wait = await hold(c, asking); bad.next(1); await real(p); await type(p, 'my words'); await p.click('#btn-save'); await until(p, () => bad.n > 0); await p.waitForFunction(() => !saving); sick.next(9); await p.click('#btn-refresh'); await until(p, () => wait.n > 0); await p.click('#btn-save'); const asked = await said(p); wait.free();
  t.check('Save pressed while it is being asked whether the repository can be changed, and GitHub does not say: it is sent all the same', asked === 'Checking whether this repository can be changed...' && await until(p, () => /my words/.test(gh.files['A.md'])) && sick.n > 1, JSON.stringify([asked, sick.n, gh.files, await said(p)])); await c.close();
}
{ // An agent deletes the note while its last words wait for the signal.
  const { gh, c, p } = await two(), cut = await noSignal(c); await type(p, 'my words'); await p.waitForTimeout(400); await go(p, 'B.md'); await p.waitForTimeout(200); delete gh.files['A.md']; gh.touch('Tidy up', agent); cut.back(); await signal(p); await saved(p); for (const x of ['A.md', 'B.md', 'A.md', 'B.md']) { await go(p, x); await H.settle(p, 200); } await p.waitForTimeout(700);
  t.check('a note deleted while its words waited does not come back because it was looked at', !('A.md' in gh.files) && /my words/.test(Object.values(await drafts(p)).join()), JSON.stringify([gh.files, await drafts(p), await said(p)])); await c.close();
}
{ // The same for an old version brought back.
  const { gh, c, p } = await two({ 'A.md': '# A\n\nold words\n' }); edits(gh, 'A.md', () => '# A\n\nnew words\n'); await p.click('#btn-refresh'); await saved(p); const bad = await fails(c, putting); await H.noteAction(p, '#btn-history'); await p.waitForFunction(() => document.querySelectorAll('#history details').length > 1); await p.locator('#history details').nth(1).locator('summary').click(); const back = p.locator('#history button', { hasText: /Restore/ }).first(); await back.waitFor(); bad.next(1); await back.click();
  t.check('Restore this version, and GitHub fails once: it is tried again', await until(p, () => bad.n > 0) && await until(p, () => /old words/.test(gh.files['A.md'])), JSON.stringify([gh.files, await said(p)])); await c.close();
}
{ // Eight notes written on a train.
  const names = Array.from({ length: 8 }, (_, i) => `Note ${i + 1}.md`), { gh, c, p } = await device({ ...Object.fromEntries(names.map(x => [x, `# ${x}\n\n`])), 'Z.md': '# Z\n' }); let puts = 0, refused = 0;
  // GitHub takes a moment for each, and refuses one that finds the branch moved since (409, https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents).
  await c.route(API, async r => { if (!putting(r.request())) return r.fallback(); puts++; const head = gh.head(); await new Promise(go => setTimeout(go, 150)); if (gh.head() === head) return r.fallback().catch(() => {}); refused++; return r.fulfill({ status: 409, headers: CORS, json: { message: 'is at ' + gh.head() + ' but expected ' + head, status: '409' } }).catch(() => {}); });
  for (const x of names) await go(p, x); await go(p, 'Z.md'); await H.settle(p, 300); const cut = await noSignal(c); for (const x of names) { await go(p, x); await type(p, 'words for ' + x); await p.waitForTimeout(60); } await go(p, 'Z.md'); await p.waitForTimeout(300); cut.back(); await signal(p);
  t.check('eight notes written without a signal are all saved when it is back', await until(p, () => names.every(x => gh.files[x] === `# ${x}\n\nwords for ${x}`), 12000), JSON.stringify([gh.files, await said(p)])); await saved(p); t.check('one after another, so that GitHub refuses none', refused === 0 && puts === 8, JSON.stringify({ puts, refused })); await c.close();
}
{ // A new note that GitHub keeps failing: no storm of requests.
  const { gh, c, p } = await two(); let puts = 0, all = 0; await c.route(API, r => { all++; return putting(r.request()) ? (puts++, r.fulfill({ status: 502, headers: CORS, body: 'Bad gateway' })) : r.fallback(); }); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'my idea'); await until(p, () => puts > 0); await go(p, 'B.md'); await until(p, () => puts > 1); puts = all = 0; await p.waitForTimeout(3000);
  t.check('while GitHub keeps failing, a note that was left is tried again now and then, not all the time', puts > 0 && puts < 8 && all < 60, JSON.stringify({ puts, all })); t.check('and its words are kept', /my idea/.test((await drafts(p))['Idea.md']), JSON.stringify(await drafts(p))); await c.close();
}

/* ===== what is on GitHub already ===== */
for (const way of ['left', 'left and opened again']) { // The answer to the save is lost, and more is typed in the same line.
  const { gh, c, p } = await two(), lost = await lose(c, putting), cut = await noSignal(c); cut.back(); lost.next(1); await type(p, 'My first words'); await until(p, () => lost.n > 0); cut.lost(); await type(p, ', and my second words.'); await p.waitForTimeout(400); await go(p, 'B.md'); await p.waitForTimeout(200); if (way !== 'left') { await go(p, 'A.md'); await type(p, ' And a third.'); } cut.back(); await signal(p); const want = '# A\n\nMy first words, and my second words.' + (way === 'left' ? '' : ' And a third.');
  t.check(`the answer to a save was lost, more was typed and the note ${way}: no conflict with one's own words`, await until(p, () => gh.files['A.md'] === want) && !/Conflict|same place/.test(await said(p)), JSON.stringify([gh.files, await drafts(p), await said(p)])); await saved(p); t.check('and nothing is left over', none(await drafts(p)) && await until(p, async () => await footer(p) === 'Saved'), JSON.stringify([await drafts(p), await footer(p)])); await c.close();
}
{ // The answer is lost, nothing more is typed.
  const { gh, c, p } = await two(), lost = await lose(c, putting), cut = await noSignal(c); cut.back(); lost.next(1); await type(p, 'my words'); await until(p, () => lost.n > 0); cut.lost(); await go(p, 'B.md'); await p.waitForTimeout(400); cut.back(); await signal(p); await until(p, async () => none(await drafts(p))); await saved(p);
  t.check('the answer to a save was lost and the note left: no second commit with nothing in it', gh.files['A.md'] === '# A\n\nmy words' && none(await drafts(p)) && commits(gh).length === 1, JSON.stringify([gh.commits, await drafts(p)])); await go(p, 'A.md'); await H.settle(p, 200); t.check('opened again, it is simply saved', await footer(p) === 'Saved', await footer(p)); await c.close();
}
{ // The note is opened again before it was asked whether the save got there.
  const { gh, c, p } = await two(), lost = await lose(c, putting); lost.next(1); await real(p); await type(p, 'my words'); await p.evaluate(() => { saveNow(); }); await until(p, () => lost.n > 0); await p.evaluate(() => { const later = window.setTimeout; window.setTimeout = (f, ms, ...x) => ms >= 1e4 && ms < 3e4 ? 0 : later(f, ms, ...x); saveAgain.clear(); }); await go(p, 'B.md'); await p.evaluate(() => { saveAgain.clear(); }); await go(p, 'A.md'); await H.settle(p, 300);
  t.check('a save whose answer was lost, and the note opened again: it is there, and says Saved', gh.files['A.md'] === '# A\n\nmy words' && await footer(p) === 'Saved' && none(await drafts(p)), JSON.stringify([gh.files, await footer(p), await drafts(p)])); await c.close();
}
{ // A save is done, its answer lost; more is typed, and the note opened again as GitHub has it now. No copy of it on this device.
  const { gh, c, p } = await two(), lost = await lose(c, putting), cut = await noSignal(c); cut.back(); await real(p); lost.next(1); await type(p, 'My first words'); await p.evaluate(() => { saveNow(); }); await until(p, () => lost.n > 0); cut.lost(); await type(p, ', and my second words.'); await go(p, 'B.md'); await p.waitForTimeout(200); await forget(p); cut.back(); const open = await go(p, 'A.md'), words = await said(p);
  t.check('the answer to a save was lost, and the note opened again with more words in it: nobody else is said to have changed it', open && await text(p) === '# A\n\nMy first words, and my second words.' && !/changed on GitHub/.test(words), JSON.stringify([open, await text(p), words])); await type(p, ' And a third.'); await p.evaluate(() => { saveNow(); });
  t.check('and they are saved', await until(p, () => gh.files['A.md'] === '# A\n\nMy first words, and my second words. And a third.') && await until(p, async () => await footer(p) === 'Saved'), JSON.stringify([gh.files, await said(p), await footer(p)])); await c.close();
}
{ // GitHub is asked whether the lost first save of a new note got there: it did not. The next one is refused, by a rule of the repository.
  const { gh, c, p } = await two(), bad = await fails(c, putting), no = await fails(c, putting, 422); bad.next(1); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'my idea'); await until(p, () => bad.n > 0); no.next(1); await until(p, () => no.n > 0); await p.waitForFunction(() => !saving); await H.moveNote(p, 'Plan.md');
  t.check('a new note that is not on GitHub for certain, as its save was refused: it can be renamed', await at(p, 'Plan.md') && await until(p, () => /my idea/.test(gh.files['Plan.md'])) && !('Idea.md' in gh.files), JSON.stringify([gh.files, await path(p), await said(p)])); await c.close();
}
{ // The save of a note that has been left is done, but the signal goes before the answer is here. Somebody writes on in the note.
  const { gh, c, p } = await two(), cut = await noSignal(c); cut.back(); let last = false; await c.route(API, r => last && putting(r.request()) ? (last = false, c.answers['api.github.com']({ request: () => r.request(), fulfill: () => { cut.lost(); return r.abort(); } })) : r.fallback()); const puts = await gates(c, putting);
  await type(p, 'My first words'); await until(p, () => puts.length > 0); await type(p, ', and my second words'); await go(p, 'B.md'); puts[0](); await until(p, () => puts.length > 1); last = true; puts[1](); puts.push = go => { go(); }; await until(p, async () => /Could not reach/.test(await said(p))); await p.waitForTimeout(200);
  const before = [last, gh.files['A.md'], await go(p, 'A.md')].join(); await type(p, ', and a third.'); await p.waitForTimeout(500); cut.back(); await signal(p);
  t.check('the save of a note that was left got no answer, and more is written in the same line: no conflict with one\'s own words', before === 'false,# A\n\nMy first words, and my second words,true' && await until(p, () => gh.files['A.md'] === '# A\n\nMy first words, and my second words, and a third.') && await until(p, async () => await footer(p) === 'Saved') && !/Conflict|same place|also changed/i.test(await said(p)), JSON.stringify([before, gh.files, await drafts(p), await said(p), await footer(p)])); await c.close();
}
{ // The same box ticked on two devices.
  const { gh, c, p } = await jobs(); edits(gh, 'Jobs.md', x => x.replace('[ ] ring', '[x] ring')); await H.tick(p, 'ring the shop'); await saved(p); await p.waitForTimeout(300); t.check('a box ticked on two devices makes no empty commit', !commits(gh).length && gh.files['Jobs.md'] === JOBS.replace('[ ] ring', '[x] ring') && await footer(p) === 'Saved', JSON.stringify([gh.commits, await said(p)]));
  await H.tick(p, 'book the van'); t.check('and the next tick is saved as always', await until(p, () => gh.files['Jobs.md'] === JOBS.replace('[ ] ring', '[x] ring').replace('[ ] book', '[x] book')) && commits(gh).length === 1, JSON.stringify([gh.files, gh.commits])); await c.close();
}
{ // The save of a note that was left fails, and it is read once more. That answer comes late, when everything is saved long since.
  const { gh, c, p } = await two(), bad = await fails(c, putting), put = await gates(c, putting); let first = true; await type(p, 'one'); await until(p, () => put.length > 0); await type(p, ' two'); await go(p, 'B.md'); put[0](); await until(p, () => put.length > 1);
  const read = await gates(c, r => first && (reading('A.md')(r) || /\/git\/blobs\//.test(r.url())) && !(first = false)); bad.next(1); put[1](); await until(p, () => read.length > 0); const before = JSON.stringify([bad.n, gh.files['A.md']]); await p.evaluate(() => { openFile('A.md'); }); await at(p, 'A.md'); await type(p, ' three');
  const all = await until(p, async () => { put.slice(2).forEach(go => go()); return gh.files['A.md'] === '# A\n\none two three' && none(await drafts(p)) && await footer(p) === 'Saved'; }); read[0](); await p.waitForTimeout(500);
  t.check('words saved long since do not come back as an unsaved draft', before === '[1,"# A\\n\\none"]' && all && none(await drafts(p)) && await text(p) === '# A\n\none two three' && gh.files['A.md'] === '# A\n\none two three', JSON.stringify([before, all, await drafts(p), await text(p), gh.files, await said(p)])); await c.close();
}
for (const landed of [false, true]) { // The answer is lost, and the words are taken out again.
  const { gh, c, p } = await two(), bad = await (landed ? lose : fails)(c, putting); bad.next(1); await type(p, 'a secret'); await until(p, () => bad.n > 0); await H.setEditor(p, '# A\n\n');
  t.check(`the answer to a save was lost${landed ? ', though it was done' : ''}, and the words are deleted again: GitHub has none of them, and it says Saved`, await until(p, async () => gh.files['A.md'] === '# A\n\n' && await footer(p) === 'Saved') && await text(p) === '# A\n\n', JSON.stringify([gh.files, await footer(p), await text(p)])); await c.close();
}

/* ===== two names, two tabs, two taps ===== */
const LONG = '# A\n\nWhat this is about, in one.\nAnd what comes of it, in two.\n';
{ // A tick on its way under the new name while the tab of the old one is pressed.
  const { gh, c, p } = await jobs(); await H.tick(p, 'ring the shop'); await until(p, () => /\[x\] ring/.test(gh.files['Jobs.md'])); await saved(p); await go(p, 'B.md'); moves(gh, 'Jobs.md', 'work/Jobs.md'); await p.evaluate(() => { listedAt = 0; return refreshTree(); }); await go(p, 'work/Jobs.md'); await H.preview(p); await H.settle(p, 300); const put = await hold(c, putting); edits(gh, 'work/Jobs.md', x => x.replace('# Jobs\n', '# Jobs\n\nfrom the agent\n')); await H.tick(p, 'buy paint'); await until(p, () => put.n > 0); await p.evaluate(() => { openFile('Jobs.md'); }); await p.waitForTimeout(500); put.free(); await saved(p);
  t.check('a tick on its way, and the note opened by its old name: the tick is saved, with the agent\'s line', await until(p, () => /\[x\] ring/.test(gh.files['work/Jobs.md']) && /\[x\] buy/.test(gh.files['work/Jobs.md']) && /from the agent/.test(gh.files['work/Jobs.md'])), JSON.stringify([gh.files, await said(p)])); await c.close();
}
for (const [when, held] of [['its save is on its way', putting], ['a refused save is put together with the agent\'s line', reading('A.md')]]) { // Another tab renames the note.
  const { gh, c, p } = await two({ 'A.md': '# A\n\none\n' }), q = await tab(c); await go(q, 'A.md'); await H.settle(q, 200); const wait = await hold(c, r => r.frame().page() === p && (held(r) || held !== putting && /\/git\/blobs\//.test(r.url()))); if (held !== putting) { edits(gh, 'A.md', x => x.replace('one', 'one, says the agent')); await q.evaluate(() => { listedAt = 0; return refreshTree(true); }); await saved(q); await go(q, 'A.md'); await H.settle(q, 200); }
  await type(p, 'mine'); await until(p, () => wait.n > 0); const why = await H.moveNote(q, 'work/A2.md'); await at(p, 'work/A2.md'); wait.free(); const want = gh.files['work/A2.md'] + 'mine';
  t.check(`another tab renames the note while ${when}: the words go to its new place`, await until(p, () => gh.files['work/A2.md'] === want) && !('A.md' in gh.files) && !/Conflict/.test(await said(p)) && await until(p, async () => await footer(p) === 'Saved'), JSON.stringify([why, gh.files, await said(p), await footer(p)])); await c.close();
}
{ // The answer to a save is lost, an agent moves the note with those words in it, and more is typed in the same line.
  const { gh, c, p } = await two({ 'A.md': LONG }), lost = await lose(c, putting), cut = await noSignal(c); cut.back(); lost.next(1); await type(p, 'My first words'); await until(p, () => lost.n > 0); cut.lost(); moves(gh, 'A.md', 'work/A.md'); await type(p, ', and my second words.'); await p.waitForTimeout(300); cut.back(); await signal(p);
  t.check('the answer to a save was lost, an agent moved the note, and more was typed: no conflict with one\'s own words', await until(p, () => gh.files['work/A.md'] === LONG + 'My first words, and my second words.') && !('A.md' in gh.files) && await until(p, async () => await footer(p) === 'Saved') && !/Conflict|same place/.test(await said(p)), JSON.stringify([gh.files, await path(p), await drafts(p), await said(p), await footer(p)])); await c.close();
}
{ // A new note whose first save got no answer is not given another name yet.
  const { gh, c, p } = await device({ 'B.md': '# B\n' }), lost = await lose(c, putting), cut = await noSignal(c); cut.back(); lost.next(1); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'my idea'); await until(p, () => lost.n > 0); cut.lost(); await p.waitForTimeout(200); await H.moveNote(p, 'Plan.md'); t.check('a new note whose first save got no answer: it is asked to wait before it is renamed', await said(p) === 'Not moved: wait for its first save to finish.' && await path(p) === 'Idea.md', JSON.stringify([await said(p), await path(p)])); cut.back(); await signal(p); await until(p, async () => await footer(p) === 'Saved'); await saved(p); await H.moveNote(p, 'Plan.md'); await until(p, () => 'Plan.md' in gh.files);
  t.check('and then there is one note, not two', Object.keys(gh.files).filter(f => /my idea/.test(gh.files[f])).join() === 'Plan.md', JSON.stringify(gh.files)); await c.close();
}
{ // An agent moves the note while it is written in, and the list of files is asked for twice: by the save that found nothing there, and by somebody coming back to the page. The first answer comes last.
  const { gh, c, p } = await two({ 'A.md': LONG }), lists = await gates(c, listing), puts = await gates(c, putting); await real(p); moves(gh, 'A.md', 'work/A.md', x => x.replace('one.', 'one!')); await type(p, 'mine'); await until(p, () => puts.length > 0); puts[0](); await until(p, () => lists.length > 0);
  await p.evaluate(() => { listedAt = 0; refreshTree(true); }); await until(p, () => lists.length > 1); lists[1](); await until(p, () => puts.length > 1); lists[0](); await p.waitForTimeout(300); puts[1](); lists.push = puts.push = go => { go(); };
  t.check('a note is moved by an agent while it is written in, and an old list of files comes late: the words are saved at once all the same', await until(p, () => gh.files['work/A.md'] === LONG.replace('one.', 'one!') + 'mine') && await until(p, async () => await footer(p) === 'Saved'), JSON.stringify([puts.length, lists.length, gh.files, await path(p), await said(p), await footer(p)])); await c.close();
}
const clash = async (opts) => { const d = await two({ 'A.md': '# A\n\nold line\n' }, opts); edits(d.gh, 'A.md', () => '# A\n\ntheir line\n'); await H.setEditor(d.p, '# A\n\nmy line\n'); await until(d.p, () => d.p.evaluate(() => !!current.conflict)); return d; };
{ // In conflict, and no signal just as Save is pressed.
  const { gh, c, p } = await clash(), cut = await noSignal(c); await p.click('#btn-save'); await until(p, async () => /Could not reach/.test(await said(p))); gh.files['A.md'] = '# A\n\nold line\n'; gh.touch('Undo that', agent); cut.back(); await signal(p);
  t.check('Save pressed in a conflict without a signal: it is tried again when the signal is back', await until(p, () => gh.files['A.md'] === '# A\n\nmy line\n') && await until(p, async () => await footer(p) === 'Saved'), JSON.stringify([gh.files, await said(p), await footer(p)])); await c.close();
}
{ // Another note is opened while the copy is on its way.
  const { gh, c, p } = await clash(), put = await hold(c, putting); await p.click('#btn-copy'); await until(p, () => put.n > 0); await go(p, 'B.md'); put.free(); await until(p, () => 'A (my copy).md' in gh.files); await saved(p); await type(p, 'typed in B'); t.check('a note opened while Save as copy is on its way can be written in', await until(p, () => /typed in B/.test(gh.files['B.md'])), JSON.stringify([gh.files, await text(p)])); await c.close();
}
{ // Tapped twice, with a slow answer.
  const { gh, c, p } = await clash(PHONE); await c.route(API, async r => { await new Promise(go => setTimeout(go, 300)); return r.fallback().catch(() => {}); }); const heard = new Set(); await p.locator('#btn-copy').dblclick(); await until(p, async () => { heard.add(await said(p)); return false; }, 2500);
  t.check('Save as copy tapped twice: one copy, and nothing says that it failed', Object.keys(gh.files).filter(f => /copy/.test(f)).join() === 'A (my copy).md' && !/exists already/.test([...heard].join()), JSON.stringify([Object.keys(gh.files), [...heard]])); await c.close();
}
{ // GitHub's list does not have a new note yet (it lags behind for a few seconds now and then).
  const { gh, c, p } = await two(); let old = 'Idea.md'; await c.route(API, r => old && listing(r.request()) ? c.answers['api.github.com']({ request: () => r.request(), fulfill: x => { const b = JSON.parse(x.body); b.tree = b.tree.filter(f => f.path !== old); return r.fulfill({ ...x, body: JSON.stringify(b) }); } }) : r.fallback()); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'my idea'); await until(p, () => /my idea/.test(gh.files['Idea.md'])); await saved(p);
  t.check('a new note is in Files, although GitHub\'s list does not have it yet', (await H.rows(p)).filter(r => /Idea/.test(r)).length === 1, JSON.stringify(await H.rows(p))); await go(p, 'B.md'); await p.evaluate(() => { openFile('Idea.md'); }); t.check('and can be opened', await at(p, 'Idea.md'), await said(p)); old = ''; await p.evaluate(() => { listedAt = 0; return refreshTree(true); }); await saved(p); t.check('once the list has it, it is there once', (await H.rows(p)).filter(r => /Idea/.test(r)).length === 1, JSON.stringify(await H.rows(p))); await c.close();
}
for (const what of ['moved', 'deleted']) { // An agent sees to a new note within seconds.
  const { gh, c, p } = await device({ 'B.md': '# B\n' }); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'my idea'); await until(p, () => 'Idea.md' in gh.files); await saved(p); await go(p, 'B.md'); if (what === 'moved') moves(gh, 'Idea.md', 'Ideas/Idea.md'); else { delete gh.files['Idea.md']; gh.touch('Tidy up', agent); } await p.evaluate(() => refreshTree(true)); await saved(p);
  if (what === 'moved') t.check('a new note that an agent has moved at once: Files show it where it is now, and only there', !(await H.rows(p)).some(r => /Idea\.md/.test(r)) && (await H.rows(p)).some(r => /^Ideas/.test(r)), JSON.stringify(await H.rows(p))); await p.evaluate(() => { openFile('Idea.md'); }); await p.waitForFunction(() => /Idea\.md$/.test(current?.path) && !opening); await type(p, ' goes on');
  if (what === 'moved') t.check('opened by its old name and written in, the words go to its new place', await until(p, () => gh.files['Ideas/Idea.md'] === '# Idea\n\nmy idea goes on') && !('Idea.md' in gh.files), JSON.stringify([gh.files, await said(p)])); else { t.check('a new note that an agent has deleted at once, written in here: it says so', await until(p, async () => /^Idea\.md was deleted or moved on GitHub\. Your unsaved words are still here/.test(await said(p))), await said(p)); t.check('and the words are kept, without bringing the note back', !('Idea.md' in gh.files) && (await drafts(p))['Idea.md'] === '# Idea\n\nmy idea goes on', JSON.stringify([gh.files, await drafts(p)])); } await c.close();
}
{ // A new note is moved here within seconds, and deleted. The link in it is changed with the move, so its text is not the one that was saved.
  const { gh, c, p } = await device({ 'B.md': '# B\n' }), files = () => p.evaluate(() => window.eval('files').filter(f => f.type === 'blob').map(f => f.path).join()); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'see [b](B.md)'); await until(p, () => /B\.md/.test(gh.files['Idea.md'])); await saved(p); await H.moveNote(p, 'Ideas/Idea.md'); await until(p, () => 'Ideas/Idea.md' in gh.files); await p.evaluate(() => refreshTree(true)); await saved(p);
  t.check('a new note moved at once: its old name is not in Files any more', await files() === 'B.md,Ideas/Idea.md' && /\.\.\/B\.md/.test(gh.files['Ideas/Idea.md']), JSON.stringify([await files(), gh.files])); await type(p, ' and more'); await until(p, () => /and more/.test(gh.files['Ideas/Idea.md'])); await saved(p); await H.noteAction(p, '#btn-delete'); await until(p, () => !('Ideas/Idea.md' in gh.files)); await p.evaluate(() => refreshTree(true)); await saved(p);
  t.check('and deleted just after a save, it is gone from there', await files() === 'B.md', JSON.stringify([await files(), Object.keys(gh.files)])); await c.close();
}
{ // The signal is back for a moment: long enough for the list of files, which has an agent's new version, not for the note.
  const { gh, c, p } = await two({ 'A.md': '# A\n\nold line\n' }), cut = await noSignal(c); await type(p, 'my words'); await p.waitForTimeout(400); await go(p, 'B.md'); edits(gh, 'A.md', x => x.replace('old line', 'old line, says the agent')); let half = true;
  await c.route(API, r => !half ? r.fallback() : listing(r.request()) || asking(r.request()) ? c.answers['api.github.com'](r) : r.abort()); await p.evaluate(() => { listedAt = 0; return refreshTree(true); }); await H.settle(p, 300);
  t.check('a note with unsaved words opens without a signal, although the list has a newer version of it', await go(p, 'A.md') && await text(p) === '# A\n\nold line\nmy words' && await footer(p) === 'Unsaved changes', JSON.stringify([await path(p), await text(p), await said(p), await footer(p)])); half = false; cut.back(); await signal(p);
  t.check('and both are there when the signal is back', await until(p, () => gh.files['A.md'] === '# A\n\nold line, says the agent\nmy words') && await until(p, async () => none(await drafts(p)) && await text(p) === gh.files['A.md']), JSON.stringify([gh.files, await text(p), await said(p), await footer(p)])); await c.close();
}
{ // Another repository is chosen just after a new note was saved.
  const repo = name => ({ owner: { login: 'roldaof' }, name, full_name: 'roldaof/' + name, default_branch: 'main', private: true }), { gh, c, p } = await device({ 'B.md': '# B\n' }, { gh: { repos: [repo('obsidian-vault'), repo('team-notes')] } });
  const choose = async name => { if (!await H.dialogOpen(p)) await p.click('#btn-settings'); await p.waitForSelector('#f-save:not([disabled])'); await p.selectOption('#f-repo', { label: 'roldaof/' + name }); await p.click('#f-save'); await p.waitForFunction(name => cfg.repo === name && !document.getElementById('settings').open && treeState === 'ok', name); };
  await choose('obsidian-vault'); await saved(p); await H.newNote(p, 'Idea'); await at(p, 'Idea.md'); await type(p, 'my idea'); await until(p, () => 'Idea.md' in gh.files); await saved(p); const before = await H.rows(p); delete gh.files['Idea.md']; await choose('team-notes'); await saved(p);
  t.check('another repository chosen just after a new note was saved: the note is not in its Files', before.some(r => /Idea/.test(r)) && !(await H.rows(p)).some(r => /Idea/.test(r)), JSON.stringify([before, await H.rows(p)])); await c.close();
}
{ // The list asked for by Refresh is still on its way when a save finds the note gone, and the next list fails.
  const { gh, c, p } = await two(); let lists = 0, first; const wait = new Promise(go => { first = go; }); await c.route(API, async r => { if (!listing(r.request())) return r.fallback(); const n = ++lists; if (n === 1) await wait; return n === 2 ? r.fulfill({ status: 502, headers: CORS, body: 'Bad gateway' }) : r.fallback(); }); await p.click('#btn-refresh'); await until(p, () => lists === 1); delete gh.files['A.md']; gh.touch('gone', agent); await type(p, 'words'); await until(p, () => lists > 1); first();
  t.check('Refresh and a save that finds the note gone at the same time: Files do not go on loading for ever', await until(p, () => p.evaluate(() => treeState === 'ok' && !document.querySelector('#tree')?.textContent.includes('Loading'))), JSON.stringify([lists, await p.evaluate(() => treeState), await said(p)])); await c.close();
}
{ // Deleted while its words were waiting.
  const { gh, c, p } = await two(), cut = await noSignal(c); await type(p, 'my words'); await p.waitForTimeout(400); await go(p, 'B.md'); await p.waitForTimeout(200); await p.close(); delete gh.files['A.md']; gh.touch('Tidy up', agent); cut.back(); const q = await tab(c); await go(q, 'A.md'); await H.settle(q, 300);
  t.check('a note deleted since, opened with its unsaved words: it says that it was deleted, not that it changed', /^A\.md was deleted or moved on GitHub\. Your unsaved words are still here; Save brings the note back/.test(await said(q)) && await text(q) === '# A\n\nmy words', JSON.stringify([await said(q), await text(q)])); await q.waitForTimeout(500); t.check('it does not come back by itself', !('A.md' in gh.files), JSON.stringify(gh.files)); await q.click('#btn-save'); t.check('and Save brings it back at once', await until(q, () => gh.files['A.md'] === '# A\n\nmy words'), JSON.stringify([gh.files, await said(q)])); await c.close();
}
{ // A note of 800 KB on a slow line: 30 s are made 1 s here, and the way there takes 1.5 s.
  const { gh, c, p } = await two({ 'Log.md': '# Log\n\n' + 'a line of the log, as long as most lines are\n'.repeat(18000) }); await go(p, 'Log.md'); await H.settle(p, 300); await p.evaluate(() => { const later = window.setTimeout0; window.setTimeout = (f, ms, ...x) => later(f, ms >= 3e4 && /abort/.test(String(f)) ? ms / 30 : ms === 1e4 || ms === 3e4 ? 600 : ms, ...x); }); let puts = 0; const off = new Set(); p.on('requestfailed', q => off.add(q)); await c.route(API, async r => { if (!putting(r.request())) return r.fallback(); puts++; await new Promise(go => setTimeout(go, 1500)); if (!off.has(r.request())) return r.fallback().catch(() => {}); }); await type(p, 'one more line');
  t.check('a large note on a slow line is saved: it is given the time to get there', await until(p, () => /one more line/.test(gh.files['Log.md']), 9000) && puts === 1, JSON.stringify({ puts, said: await said(p) })); await c.close();
}

await H.stop(); t.finish();
