/* What the fresh review of N62 (a copy of your notes on the device) found, 2026-12-24. The copy must never pass for what GitHub holds
   when it is known not to be, never outlive Sign out, and never take the requests a save needs. */
import * as H from './harness.mjs';
import { createHash } from 'crypto';
const t = H.suite('device-review'); await H.start();
const NAME = 'padgit-notes', API = 'https://api.github.com/**', PHONE = { viewport: { width: 390, height: 760 }, touch: true };
const kept = p => p.evaluate(async name => {
  if (!(await caches.keys()).includes(name)) return null;
  const box = await caches.open(name), out = {}; for (const k of await box.keys()) out[k.url.split('/').pop()] = await (await box.match(k)).json(); return out;
}, NAME);
const texts = async p => { const k = await kept(p); return k && Object.keys(k).filter(n => n !== 'list').map(n => k[n]); };
const filled = p => p.waitForFunction(() => treeState === 'ok' && !pinScanning, null, { timeout: 20000 });
const open = (p, path, ms = 4000) => p.waitForFunction(path => current?.path === path, path, { timeout: ms }).then(() => true, () => false), go = async (p, path) => { await p.evaluate(path => { openFile(path); }, path); return open(p, path); };
const said = p => p.textContent('#status'), text = p => p.evaluate(() => editor?.getValue()), until = async (p, act, ms = 5000) => { for (let i = 0; i < ms / 50; i++) { if (await act()) return true; await p.waitForTimeout(50); } return false; };
const reading = path => r => r.method() === 'GET' && decodeURIComponent(r.url()).includes('/contents/' + path), KEPT = /These are the notes kept on this device\.$/;
async function hold(c, match = () => true) { // GitHub's answers wait until free()
  let through = false; const waiting = []; await c.route(API, async r => { if (!through && match(r.request())) await new Promise(go => waiting.push(go)); return r.fallback().catch(() => {}); });
  return { get n() { return waiting.length; }, free() { through = true; waiting.splice(0).forEach(go => go()); } };
}
async function noSignal(c) { let off = true; await c.route(API, r => off ? r.abort() : r.fallback()); return { back() { off = false; }, lost() { off = true; } }; }
async function device(files, opts = {}) { const gh = H.fakeGitHub({ files: { ...files } }), c = await H.context(gh, opts), p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p, opts.sign); await filled(p); return { gh, c, p }; }
// The page is put away, or looked at again (more than 20 seconds later, so that the list is asked for).
const show = (p, on) => p.evaluate(on => { if (on) listedAt = Math.min(listedAt, Date.now() - 3e4); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => on ? 'visible' : 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }, on);
const away = async p => { await show(p, false); await p.waitForTimeout(80); await show(p, true); };
const soon = p => p.evaluate(() => { const later = setTimeout; window.setTimeout = (f, ms, ...x) => later(f, ms === 1e4 ? 700 : ms, ...x); }); // the wait between two tries made short
const save = async (p, words) => { await H.setEditor(p, words); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty()); };
const sha = s => 'sha' + createHash('sha1').update(s).digest('hex').slice(0, 12), b64 = s => Buffer.from(s, 'utf-8').toString('base64');

/* ===== old text is not left standing as the current one ===== */
for (const [put, get] of [[900, 150], [150, 400]]) { // GitHub answers for one note while another is being saved
  const { gh, c, p } = await device({ 'Shopping.md': '# Shopping\n\n- milk\n', 'Meeting.md': '# Meeting\n\nTuesday 10:00, room 4\n' }, PHONE); await go(p, 'Shopping.md'); await H.settle(p, 300); await H.edit(p);
  gh.files['Meeting.md'] = '# Meeting\n\nWednesday 9:00, room 7\n'; gh.touch('elsewhere'); await c.route(API, async r => { await new Promise(d => setTimeout(d, r.request().method() === 'PUT' ? put : get)); return r.fallback().catch(() => {}); });
  await H.setEditor(p, '# Shopping\n\n- milk\n- bread\n'); await go(p, 'Meeting.md'); await p.waitForTimeout(put + get + 500);
  t.check(`a newer version shows though another note was being saved (save ${put} ms, answer ${get} ms)`, (await text(p)).includes('Wednesday') && gh.files['Shopping.md'].includes('bread'), JSON.stringify([await text(p), await said(p)])); await c.close();
}
{ // The same when it is a new list that tells of it.
  const { gh, c, p } = await device({ 'Shopping.md': '# Shopping\n\n- milk\n', 'Meeting.md': '# Meeting\n\nTuesday 10:00, room 4\n' }); await go(p, 'Shopping.md'); await H.settle(p, 300); await H.edit(p); const put = await hold(c, r => r.method() === 'PUT'); await H.setEditor(p, '# Shopping\n\n- milk\n- bread\n'); await go(p, 'Meeting.md'); await until(p, () => put.n === 1); await H.settle(p, 300);
  gh.files['Meeting.md'] = '# Meeting\n\nWednesday 9:00, room 7\n'; gh.touch('elsewhere'); await away(p); t.check('a new list while another note is being saved: the newer version shows', await until(p, async () => (await text(p)).includes('Wednesday'), 3000), await text(p)); put.free(); await until(p, () => gh.files['Shopping.md'].includes('bread')); await c.close();
}
{ // The first request for the list fails; it is asked for again.
  const { gh, c, p } = await device({ 'Diary.md': '# Diary\n\nold words\n', 'b.md': '# b\n' }); await go(p, 'Diary.md'); await H.settle(p, 300); await p.close();
  gh.files['New idea.md'] = '# New idea\n\nzebra crossing\n'; gh.files['Diary.md'] = '# Diary\n\nnew words, walrus\n'; gh.touch('elsewhere'); let bad = 1; await c.route(API, r => bad && /git\/trees/.test(r.request().url()) ? r.fulfill({ status: 502, contentType: 'text/plain', body: 'Bad gateway' }) : r.fallback());
  const q = await H.page(c); q.setDefaultTimeout(8000); await open(q, 'Diary.md'); await q.waitForFunction(() => treeState === 'failed'); bad = 0; await q.fill('#filter', 'zebra'); await q.press('#filter', 'Enter'); await q.waitForFunction(() => !searching);
  t.check('the list failed at launch: a search asks for it again', (await H.rows(q)).join().includes('New idea.md'), JSON.stringify([await H.rows(q), await q.textContent('#search-status')])); await c.close();
}
{
  const { gh, c, p } = await device({ 'Diary.md': '# Diary\n\nold words\n' }); await go(p, 'Diary.md'); await H.settle(p, 300); await p.close(); gh.files['Diary.md'] = '# Diary\n\nnew words, walrus\n'; gh.touch('elsewhere');
  const net = await noSignal(c), q = await H.page(c); q.setDefaultTimeout(8000); await open(q, 'Diary.md'); await q.waitForFunction(() => treeState === 'failed'); net.back(); await away(q); t.check('and so does coming back to the page', await until(q, async () => (await text(q)).includes('walrus')), await text(q)); await c.close();
}
{ // Slow: a search waits for the list that is on its way (two seconds at most).
  const { gh, c, p } = await device({ 'b.md': '# b\n' }); await p.close(); gh.files['New idea.md'] = '# New idea\n\nzebra crossing\n'; gh.touch('elsewhere'); await c.route(API, async r => { if (/git\/trees/.test(r.request().url())) await new Promise(d => setTimeout(d, 1200)); return r.fallback(); });
  const q = await H.page(c); q.setDefaultTimeout(8000); await q.waitForFunction(() => files.length > 0); await q.fill('#filter', 'zebra'); await q.press('#filter', 'Enter'); await q.waitForFunction(() => !searching); t.check('the list still on its way at launch: a search waits for it', (await H.rows(q)).join().includes('New idea.md'), JSON.stringify(await H.rows(q))); await c.close();
}
{ // An answer for one note that comes just after another was saved is kept.
  const { gh, c, p } = await device({ 'Shopping.md': '# Shopping\n\n- milk\n', 'Meeting.md': '# Meeting\n\nTuesday 10:00, room 4\n' }); await go(p, 'Shopping.md'); await H.settle(p, 300); await H.edit(p); gh.files['Meeting.md'] = '# Meeting\n\nWednesday 9:00, room 7\n'; gh.touch('elsewhere');
  let slow = true; await c.route(API, async r => { if (slow) await new Promise(d => setTimeout(d, r.request().method() === 'PUT' ? 250 : 500)); return r.fallback().catch(() => {}); }); await H.setEditor(p, '# Shopping\n\n- milk\n- bread\n'); await go(p, 'Meeting.md'); await until(p, async () => (await text(p)).includes('Wednesday')); slow = false; await H.settle(p, 300);
  await noSignal(c); await go(p, 'Shopping.md'); await go(p, 'Meeting.md'); t.check('read just after another note was saved, a newer version is kept on the device', (await text(p)).includes('Wednesday'), await text(p)); await c.close();
}
{ // Two tabs, each saving a note of its own: the list on the device has both.
  const { gh, c, p } = await device({ 'X.md': '# X\n\nfirst words\n', 'Y.md': '# Y\n' }), q = await H.page(c); await filled(q); await go(p, 'X.md'); await H.settle(p, 300); await save(p, '# X\n\nsecond words, saved in the first tab\n'); await H.settle(p, 200); await go(q, 'Y.md'); await H.settle(q, 300); await save(q, '# Y\n\nsaved in the second tab\n'); await H.settle(q, 300);
  const list = (await kept(p)).list.files; t.check('two tabs saving in turn: the list on the device has both new versions', ['X.md', 'Y.md'].every(n => list.find(f => f.path === n).sha === gh.sha(n)), JSON.stringify(list)); await c.close();
}
{ // The device is full: the version from before a save does not stay behind as the current one.
  const { gh, c, p } = await device({ 'Trip.md': '# Trip\n\nTrain at 9:00\n', 'b.md': '# b\n' }); await go(p, 'Trip.md'); await H.settle(p, 300); await p.evaluate(() => { Cache.prototype.put = () => Promise.reject(new DOMException('refused', 'QuotaExceededError')); }); await H.edit(p); await save(p, '# Trip\n\nTrain at 7:30, platform 4\n'); await H.settle(p, 500); await p.close();
  const slow = await hold(c, r => r.method() === 'GET'), q = await H.page(c); await q.waitForTimeout(1200); const early = await text(q); t.check('a device that is full does not show the version before a save as the note', !String(early).includes('9:00'), JSON.stringify(early)); slow.free(); t.check('GitHub\'s shows', await until(q, async () => (await text(q) || '').includes('7:30')), await text(q)); await c.close();
}

{ // GitHub a moment behind after a save: what this device has just replaced is no news.
  const { gh, c, p } = await device({ 'Trip.md': '# Trip\n\nTrain at 9:00\n', 'b.md': '# b\n' }); await go(p, 'Trip.md'); await H.settle(p, 300); await H.edit(p); let old = null; await c.route(API, r => old && reading('Trip.md')(r.request()) ? r.fulfill({ json: old }) : r.fallback());
  const tree = await p.evaluate(() => ({ sha: 'before', truncated: false, tree: files.map(f => ({ path: f.path, type: 'blob', mode: '100644', sha: f.sha, size: f.size })) })); await c.route(API, r => old && /git\/trees/.test(r.request().url()) ? r.fulfill({ json: tree }) : r.fallback());
  await save(p, '# Trip\n\nTrain at 7:30\n'); old = { path: 'Trip.md', sha: sha('# Trip\n\nTrain at 9:00\n'), size: 22, encoding: 'base64', content: b64('# Trip\n\nTrain at 9:00\n') }; old.sha = await p.evaluate(() => written['Trip.md'].was[0]); await go(p, 'b.md'); await go(p, 'Trip.md'); await H.settle(p, 700);
  t.check('GitHub a moment behind after a save: the words just saved stay', (await text(p)).includes('7:30') && !/changed on GitHub/.test(await said(p)), JSON.stringify([await text(p), await said(p)])); await go(p, 'b.md'); await go(p, 'Trip.md'); t.check('and show at once the next time too', (await text(p)).includes('7:30'), await text(p));
  await away(p); await p.waitForFunction(() => Date.now() - listedAt < 2e4 && treeState === 'ok'); await H.settle(p, 300); await go(p, 'b.md'); await go(p, 'Trip.md'); t.check('after a list from before the save as well', (await text(p)).includes('7:30'), await text(p)); await p.evaluate(() => { written['Trip.md'].at -= 6e4; }); await go(p, 'b.md'); await go(p, 'Trip.md');
  t.check('(but not for ever: somebody may have put them back)', await until(p, async () => (await text(p)).includes('9:00')), await text(p)); await c.close();
}

{ // Storage that breaks off under the page, as iOS does with pages it has put to sleep.
  const { c, p } = await device({ 'Trip.md': '# Trip\n\nTrain at 9:00\n', 'b.md': '# b\n' }); await go(p, 'Trip.md'); await H.settle(p, 300); await p.evaluate(async () => { const box = await copyBox; for (const m of ['put', 'match', 'keys', 'delete']) box[m] = () => Promise.reject(new DOMException('gone', 'UnknownError')); }); await H.edit(p); await save(p, '# Trip\n\nTrain at 7:30, platform 4\n'); await H.settle(p, 500); await p.close();
  await hold(c, r => r.method() === 'GET'); const q = await H.page(c); await q.waitForTimeout(1200); t.check('nor does one whose storage broke off under the page', !String(await text(q)).includes('9:00'), await text(q)); await c.close();
}

/* ===== words being written are not taken away ===== */
for (const how of ['the list is fetched again', 'the page was put away and looked at again']) for (const what of ['deleted', 'moved']) {
  const LIST = '# Jobs\n\n- [ ] ring the shop\n- [ ] buy paint\n', { gh, c, p } = await device({ 'Jobs.md': LIST, 'Other.md': '# Other\n' }, PHONE); await H.preview(p, 'Jobs.md'); await H.settle(p, 300); await p.locator('.task-text', { hasText: 'buy paint' }).click(); await p.locator('.task-edit').fill('buy paint, two litres of white');
  if (what === 'moved') gh.files['House/Jobs.md'] = LIST; delete gh.files['Jobs.md']; gh.touch('elsewhere'); const field = p.locator('.task-edit');
  if (how.startsWith('the list')) { await p.evaluate(() => { listedAt = 0; return refreshTree(true); }); await p.waitForTimeout(600); t.check(`the note is ${what} elsewhere while a task is being written: the words stay in the field`, await field.count() === 1 && await field.inputValue() === 'buy paint, two litres of white', await said(p)); }
  else { await away(p); await p.waitForTimeout(900); t.check(`the page put away with a task half written, and the note ${what} elsewhere: the words are ${what === 'moved' ? 'saved where it is now' : 'in the note, which stays open'}`, what === 'moved' ? gh.files['House/Jobs.md'] === LIST.replace('paint', 'paint, two litres of white') : /two litres of white/.test(await text(p)) && /still here/.test(await said(p)) && !('Jobs.md' in gh.files), JSON.stringify([gh.files, await said(p)])); }
  if (await field.count()) { await field.press('Enter'); await H.settle(p, 800); } const left = await p.evaluate(() => [editor.getValue(), ...Object.keys(localStorage).filter(k => k.startsWith('notes.draft')).map(k => localStorage.getItem(k))].join('\n')); t.check('and after Enter they are not lost', left.includes('two litres of white') || Object.values(gh.files).join().includes('two litres of white'), JSON.stringify([left, await said(p)])); await c.close();
}
{ // An agent tidies up: the note goes on where it is now.
  const { gh, c, p } = await device({ 'Trip to Rome.md': '# Trip to Rome\n\nflight at 7\n', 'b.md': '# b\n' }, PHONE); await go(p, 'Trip to Rome.md'); await H.settle(p, 300); gh.files['Travel/Rome.md'] = gh.files['Trip to Rome.md']; delete gh.files['Trip to Rome.md']; gh.touch('moved by the agent'); await away(p);
  t.check('the open note was moved on GitHub: it stays open under its new name', await open(p, 'Travel/Rome.md') && (await text(p)).includes('flight at 7') && /Travel\/Rome\.md/.test(await said(p)), JSON.stringify([await p.evaluate(() => current?.path), await said(p)])); await H.settle(p, 200); await H.edit(p); await save(p, '# Trip to Rome\n\nflight at 8\n'); t.check('and is saved there', gh.files['Travel/Rome.md'].includes('at 8') && !('Trip to Rome.md' in gh.files)); await c.close();
}
{ // Not to a twin that was there before.
  const { gh, c, p } = await device({ 'Plan.md': '# Plan\n', 'Copy of Plan.md': '# Plan\n' }); await go(p, 'Plan.md'); await H.settle(p, 300); delete gh.files['Plan.md']; gh.touch('elsewhere'); await away(p); t.check('the open note was deleted, and another has the same words: it is not taken for the same note', await until(p, () => p.evaluate(() => !current)) && /deleted or moved/.test(await said(p)), JSON.stringify([await p.evaluate(() => current?.path), await said(p)])); await c.close();
}
{ // Moved in one tab while another tab has not heard of its newest version.
  const { gh, c, p } = await device({ 'Trip.md': '# Trip\n\nTrain at 9:00\n', 'b.md': '# b\n' }), q = await H.page(c); await filled(q); gh.files['Trip.md'] = '# Trip\n\nTrain at 7:30\n'; gh.touch('elsewhere'); await go(p, 'Trip.md'); await until(p, async () => (await text(p)).includes('7:30')); await H.settle(p, 200); await H.moveNote(p, 'Trips/Trip.md'); await open(p, 'Trips/Trip.md'); await H.settle(p, 400); await filled(p);
  await go(p, 'b.md'); await H.settle(p, 200); await hold(c, r => r.method() === 'GET'); await go(p, 'Trips/Trip.md'); t.check('moved here while another tab knew an older version of it: the newest is kept', (await text(p)).includes('7:30'), await text(p)); await c.close();
}
{ // Written without a signal; another device changed another part meanwhile.
  const T = '# Trip\n\n## Packing\n\n- socks\n\n## Money\n\n- cash\n', { gh, c, p } = await device({ 'Trip.md': T, 'b.md': '# b\n' }, PHONE); await go(p, 'Trip.md'); await H.settle(p, 300); await H.edit(p); const net = await noSignal(c); await H.setEditor(p, T.replace('- socks', '- socks\n- boots')); await p.evaluate(() => { saveNow(true); }); await p.waitForFunction(() => !saving && current.saveError === 'offline');
  gh.files['Trip.md'] = T.replace('- cash', '- cash\n- card'); gh.touch('elsewhere'); net.back(); await p.evaluate(() => { dispatchEvent(new Event('online')); }); t.check('both go together once the signal is back', await until(p, () => gh.files['Trip.md'] === T.replace('- socks', '- socks\n- boots').replace('- cash', '- cash\n- card')) && !await p.evaluate(() => current.conflict), JSON.stringify([gh.files['Trip.md'], await said(p)])); await c.close();
}
{ // The signal comes back while the page is away, and the browser says nothing of it.
  const { gh, c, p } = await device({ 'Trip.md': '# Trip\n\nfirst\n', 'b.md': '# b\n' }); await go(p, 'Trip.md'); await H.edit(p); await H.settle(p, 200); const net = await noSignal(c); await H.setEditor(p, '# Trip\n\nfirst\nwritten on the train\n'); await show(p, false); await p.waitForFunction(() => !saving); net.back(); await show(p, true); t.check('words written without a signal are saved on coming back to the page', await until(p, () => gh.files['Trip.md'].includes('on the train')), await p.textContent('#note-save-status'));
  // Another note with words that did not get through: its tab says so, until they do.
  net.lost(); await H.setEditor(p, '# Trip\n\nfirst\nwritten on the train\nand at the station\n'); await go(p, 'b.md'); await p.waitForFunction(() => !saving); const tab = p.locator('#note-tabs button', { hasText: 'Trip' }).first(); await H.settle(p, 200);
  t.check('a note left with words that did not get through: its tab says so', /unsaved/.test(await tab.textContent()), await tab.textContent()); net.back(); await go(p, 'Trip.md'); await H.settle(p, 300); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty()); await go(p, 'b.md'); await H.settle(p, 200); t.check('and no longer once they are saved', !/unsaved/.test(await tab.textContent()) && gh.files['Trip.md'].includes('station'), await tab.textContent()); await c.close();
}
for (const [get, put, at] of [[600, 100, 100], [150, 400, 200]]) { // A box ticked in the copy, before GitHub has told of a newer version.
  const now = '# Shop\n\n- [ ] eggs\n- [ ] milk\n- [ ] bread\n', { gh, c, p } = await device({ 'Shop.md': '# Shop\n\n- [ ] milk\n- [ ] bread\n', 'b.md': '# b\n' }); await go(p, 'b.md'); await H.settle(p, 200); gh.files['Shop.md'] = now; gh.touch('elsewhere'); await c.route(API, async r => { await new Promise(d => setTimeout(d, r.request().method() === 'PUT' ? put : get)); return r.fallback().catch(() => {}); });
  await go(p, 'Shop.md'); if (!await p.evaluate(() => inPreview())) await p.click('#btn-preview'); await p.waitForTimeout(at); await H.tick(p, 'milk'); await p.waitForTimeout(2 * get + put + 700);
  t.check(`a box ticked in the copy goes into the newer version (${get}/${put}/${at} ms)`, gh.files['Shop.md'] === now.replace('- [ ] milk', '- [x] milk') && await p.getByRole('checkbox', { name: 'milk', exact: true }).isChecked() && await p.getByRole('checkbox', { name: 'eggs', exact: true }).count() === 1, JSON.stringify([gh.files['Shop.md'], await said(p)])); await c.close();
}

{ // The main branch is renamed while words are not saved yet.
  const { gh, c, p } = await device({ 'Diary.md': '# Diary\n\nline\n', 'b.md': '# b\n' }); await go(p, 'b.md'); await H.edit(p); const net = await noSignal(c); await H.setEditor(p, '# b\n\nwritten in b\n'); await go(p, 'Diary.md'); await p.waitForFunction(() => !saving); await H.setEditor(p, '# Diary\n\nline\nwords typed just now\n'); gh.branch = 'trunk'; gh.touch('renamed'); await show(p, false); await p.waitForFunction(() => !saving); net.back(); await show(p, true);
  t.check('the main branch renamed: the open note comes along with its words', await until(p, () => p.evaluate(() => cfg.branch === 'trunk' && current?.path === 'Diary.md' && editor.getValue().includes('typed just now'))), JSON.stringify([await p.evaluate(() => [describe(), current?.path]), await said(p)])); await H.settle(p, 300);
  if (await p.evaluate(() => dirty())) { await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty()); } await go(p, 'b.md'); t.check('and so do the words of another note', gh.files['Diary.md'].includes('typed just now') && (await text(p)).includes('written in b'), JSON.stringify([gh.files['Diary.md'], await text(p)])); await c.close();
}
{ // What one tab tells the others is said once: an answer to it would go round for ever.
  const { c, p } = await device({ 'Trip.md': '# Trip\n', 'b.md': '# b\n' }), q = await H.page(c); await filled(q); for (const x of [p, q]) await x.evaluate(() => { window.told = []; const post = moveChannel.postMessage.bind(moveChannel); moveChannel.postMessage = m => { told.push(m.kind); post(m); }; });
  await go(p, 'Trip.md'); await H.settle(p, 300); await save(p, '# Trip\n\nTrain at 9:00\n'); await H.settle(p, 500); await H.moveNote(p, 'Trips/Trip.md'); await open(p, 'Trips/Trip.md'); await H.settle(p, 500); const told = await Promise.all([p, q].map(x => x.evaluate(() => told.join())));
  t.check('a save and a move are each told to the other tabs once, and not answered', told[0] === 'saved,moved' && told[1] === '', JSON.stringify(told)); await c.close();
}
{ // The requests allowed for this minute are spent, and which notes are pinned is not known: what is on the device is looked at all the same.
  const { c, p } = await device({ 'Plan.md': '---\npinned: true\n---\n# Plan\n', 'b.md': '# b\n' }); await p.evaluate(() => { delete ui.pinShas; persist(UI_KEY, ui); localStorage.setItem('notes.pace', JSON.stringify({ at: Date.now(), n: 400 })); }); await p.close();
  const q = await H.page(c); q.setDefaultTimeout(8000); t.check('notes on the device need no request, so no waiting for one', await until(q, () => q.evaluate(() => pinFound['Plan.md'] === true && JSON.parse(localStorage.getItem('notes.pace')).n === 400)), await q.evaluate(() => JSON.stringify([pinFound, pinScanning, localStorage.getItem('notes.pace')]))); await c.close();
}
{ // Two tabs, both filling the copy.
  const { c, p } = await device(Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`n${i}.md`, `# n${i}\n`]))); await p.evaluate(async name => { delete ui.pinShas; persist(UI_KEY, ui); await caches.delete(name); }, NAME); await p.close(); const reads = [];
  await c.route(API, async r => { if (reading('')(r.request())) { reads.push(r.request().url()); await new Promise(d => setTimeout(d, 40)); } return r.fallback().catch(() => {}); }); const both = await Promise.all([H.page(c), H.page(c)]); await Promise.all(both.map(filled));
  t.check('two tabs filling the copy help each other: few notes are asked for twice', new Set(reads).size === 60 && reads.length < 95, reads.length + ' reads for ' + new Set(reads).size + ' notes'); await c.close();
}
{ // One note in two tabs: one of them met a conflict, the other wrote its own words over the draft.
  const { gh, c, p } = await device({ 'A.md': '# A\n\nfirst line\n\nlast line\n', 'B.md': '# B\n' }), q = await H.page(c); await filled(q); for (const x of [p, q]) { await go(x, 'A.md'); await H.settle(x, 300); await H.edit(x); }
  gh.files['A.md'] = '# A\n\nfirst line, changed on the phone\n\nlast line\n'; gh.touch('elsewhere'); await H.setEditor(q, '# A\n\nfirst line, and words of the second tab\n\nlast line\n'); await q.click('#btn-save'); await until(q, async () => /^Conflict/.test(await said(q))); await H.setEditor(p, '# A\n\nfirst line\n\nlast line, words of the first tab\n'); await p.waitForTimeout(200); await go(q, 'B.md');
  t.check('two tabs on one note, one with a conflict: leaving it there keeps its words', /of the second tab/.test(await q.evaluate(() => readDraft('A.md')?.text)), await q.evaluate(() => readDraft('A.md')?.text)); t.check('and the other still has its own', (await text(p)).includes('of the first tab')); await c.close();
}

/* ===== it says so when GitHub was not asked, or has not answered ===== */
{
  const { gh, c, p } = await device({ 'Meeting.md': '# Meeting\n\nTuesday 10:00, room 4\n', 'b.md': '# b\n\n[[Meeting]]\n' }, PHONE); await go(p, 'Meeting.md'); await H.settle(p, 300); const net = await noSignal(c); await away(p);
  t.check('back at the page without a signal: it says that these are the notes kept here', await until(p, async () => KEPT.test(await said(p))), await said(p)); net.back(); await away(p); t.check('and stops saying it once GitHub has answered', await until(p, async () => !KEPT.test(await said(p))), await said(p));
  net.lost(); await p.evaluate(() => { listedAt = 0; }); await p.evaluate(() => { document.getElementById('filter').value = 'Tuesday'; return searchContents(); }); await p.waitForFunction(() => !searching); t.check('a search without a signal says so too', KEPT.test(await said(p)), await said(p)); await c.close();
}
{ // Not over what tells you what to do.
  const { gh, c, p } = await device({ 'Plan.md': '# Plan\n\nTuesday\n', 'b.md': '# b\n' }); await go(p, 'Plan.md'); await H.settle(p, 300); await H.edit(p); gh.files['Plan.md'] = '# Plan\n\nWednesday\n'; gh.touch('elsewhere'); await H.setEditor(p, '# Plan\n\nThursday\n'); await p.click('#btn-save'); await until(p, async () => /^Conflict/.test(await said(p)));
  await noSignal(c); await away(p); await H.settle(p, 500); t.check('no signal during a conflict: what to do about it stays to be read', /^Conflict/.test(await said(p)), await said(p)); await c.close();
}
{ // Connected, but nothing comes back.
  const { gh, c, p } = await device({ 'Meeting.md': '# Meeting\n\nTuesday 10:00, room 4\n', 'b.md': '# b\n' }, PHONE); await go(p, 'b.md'); await H.settle(p, 300); const stuck = await hold(c); await go(p, 'Meeting.md'); await p.waitForTimeout(500); const early = await said(p);
  t.check('GitHub slow to answer: after a few seconds it says that this is the copy', !KEPT.test(early) && await until(p, async () => KEPT.test(await said(p)), 6000), JSON.stringify([early, await said(p)])); stuck.free(); t.check('until it does', await until(p, async () => !KEPT.test(await said(p))), await said(p)); await c.close();
}
{ // The signal is back, and the browser does not say so.
  const { gh, c, p } = await device({ 'Meeting.md': '# Meeting\n\nTuesday 10:00, room 4\n', 'b.md': '# b\n' }, PHONE); await go(p, 'Meeting.md'); await H.settle(p, 300); await H.edit(p); await soon(p); const net = await noSignal(c); await H.setEditor(p, '# Meeting\n\nTuesday 10:00, room 4\n\nbring the plans\n'); await away(p); await p.waitForFunction(() => !saving); gh.files['b.md'] = '# b\n\nnewer\n'; gh.touch('elsewhere'); net.back(); const early = gh.files['Meeting.md'].includes('plans');
  t.check('the signal back without a word from the browser: it is tried again, and what was written is saved', !early && await until(p, () => gh.files['Meeting.md'].includes('plans'), 5000) && await until(p, async () => !/Could not/.test(await said(p))), JSON.stringify([gh.files['Meeting.md'], await said(p)]));
  net.lost(); await go(p, 'b.md'); await until(p, async () => KEPT.test(await said(p))); net.back(); t.check('the same for a note opened from the copy', await until(p, async () => (await text(p)).includes('newer') && !KEPT.test(await said(p)), 5000), JSON.stringify([await text(p), await said(p)])); await c.close();
}
{ // However often one looks at the page meanwhile, it is one try at a time.
  const { c, p } = await device({ 'a.md': '# a\n' }); await H.settle(p, 200); await soon(p); await noSignal(c); let asked = 0; p.on('request', r => { if (/git\/trees/.test(r.url())) asked++; }); for (let i = 0; i < 5; i++) { await away(p); await p.waitForTimeout(60); } await p.waitForTimeout(200); const before = asked; await p.waitForTimeout(3000);
  t.check('no signal, and the page looked at five times: tried again one at a time', asked - before >= 2 && asked - before <= 5, `${before}, then ${asked - before} in 3 s`); await c.close();
}
{ // Forget me: there is no copy, so it is not spoken of.
  const { c, p } = await device({ 'a.md': '# a\n', 'b.md': '# b\n' }, { sign: { remember: false } }); await go(p, 'a.md'); await H.settle(p, 300); await go(p, 'b.md'); await H.settle(p, 300); await noSignal(c); await go(p, 'a.md'); await until(p, async () => /Could not|connection/i.test(await said(p)), 3000);
  t.check('with Forget me nothing is said of notes kept on this device', await kept(p) === null && !/kept on this device/.test(await said(p)), await said(p)); await c.close();
}

/* ===== requests: a save never has to wait for the copy ===== */
{
  const F = Object.fromEntries(Array.from({ length: 900 }, (_, i) => [`n/${i}.md`, `# Note ${i}\n`])), gh = H.fakeGitHub({ files: F }), c = await H.context(gh), p = await H.page(c); p.setDefaultTimeout(20000); let asked = 0; const which = new Set(); await c.route(API, r => { if (reading('')(r.request())) { asked++; which.add(r.request().url()); } return r.fallback(); });
  await H.signIn(p); await p.waitForFunction(() => treeState === 'ok'); await until(p, () => asked > 150, 15000); gh.files['new.md'] = '---\npinned: true\n---\n# New\n'; gh.touch('elsewhere'); await p.evaluate(() => { refreshTree(true); }); await until(p, () => asked > 300, 15000);
  const q = await H.page(c); await q.waitForFunction(() => files.length > 0); let last = -1; await until(p, async () => { const same = asked === last; last = asked; if (!same) await p.waitForTimeout(1500); return same; }, 40000);
  t.check('two tabs, a new list and hundreds of notes to fetch: about 400 of them in a minute, so that saving never waits', asked >= 300 && asked <= 480, // (tabs that count at the same moment count one for two)
    String(asked)); t.check('and they help each other instead of fetching the same ones', which.size > asked * .75, `${which.size} notes in ${asked} requests`); await go(p, 'n/7.md'); await H.settle(p, 300); await save(p, '# Note 7\n\nwritten now\n'); t.check('and saving works meanwhile', gh.files['n/7.md'].includes('written now')); await c.close();
}
{ // Nothing changed: Files is not drawn again.
  const { gh, c, p } = await device({ 'a.md': '# a\n', 'b.md': '# b\n' }); await H.settle(p, 200); await p.evaluate(() => { window.drawn = 0; new MutationObserver(() => { drawn++; }).observe(document.getElementById('tree'), { childList: true }); }); const was = await p.evaluate(() => listedAt); await away(p); await p.waitForFunction(was => listedAt > was, was); await H.settle(p, 200);
  t.check('back at the page and nothing changed: Files is left as it is', await p.evaluate(() => drawn) === 0, String(await p.evaluate(() => drawn))); gh.files['c.md'] = '# c\n'; gh.touch('elsewhere'); await away(p); t.check('and drawn when something has', await until(p, async () => (await H.rows(p)).join().includes('c.md')), JSON.stringify(await H.rows(p))); await c.close();
}

/* ===== another repository ===== */
const repos = ['obsidian-vault', 'other'].map(name => ({ owner: { login: 'roldaof' }, name, full_name: 'roldaof/' + name, default_branch: 'main', private: true }));
async function second(c, files) { // the other repository, answered before the harness sees the request
  await c.route('https://api.github.com/repos/roldaof/other**', r => {
    const rest = decodeURIComponent(new URL(r.request().url()).pathname).slice('/repos/roldaof/other'.length), how = r.request().method(), json = (b, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {}), f = /^\/contents\/(.*)$/.exec(rest)?.[1];
    if (rest === '') return json({ full_name: 'roldaof/other', default_branch: 'main', archived: false, permissions: { push: true, pull: true } });
    if (rest.startsWith('/git/trees/')) return json({ truncated: false, tree: Object.keys(files).map(k => ({ path: k, mode: '100644', type: 'blob', sha: sha(files[k]), size: Buffer.byteLength(files[k]) })) });
    if (f && how === 'GET') return f in files ? json({ path: f, sha: sha(files[f]), size: Buffer.byteLength(files[f]), encoding: 'base64', content: b64(files[f]) }) : json({ message: 'Not Found' }, 404);
    if (f && how === 'PUT') { files[f] = Buffer.from(JSON.parse(r.request().postData()).content, 'base64').toString('utf-8'); return json({ content: { path: f, sha: sha(files[f]) } }); }
    return json(rest.startsWith('/commits') ? [] : { message: 'no route' }, rest.startsWith('/commits') ? 200 : 404);
  });
}
const choose = async (p, name) => { if (!await H.dialogOpen(p)) await p.click('#btn-settings'); await p.waitForFunction(() => document.querySelectorAll('#f-repo option').length === 2); await p.waitForSelector('#f-save:not([disabled])'); await p.selectOption('#f-repo', { label: 'roldaof/' + name }); await p.click('#f-save'); await p.waitForFunction(name => cfg.repo === name, name); };
async function both(A, B) { const gh = H.fakeGitHub({ files: { ...A }, repos }), c = await H.context(gh), p = await H.page(c); p.setDefaultTimeout(8000); await second(c, B); await H.signIn(p); await choose(p, 'obsidian-vault'); await filled(p); await H.settle(p, 300); return { gh, c, p }; }
for (const how of ['a save', 'a tick']) {
  const A = { 'jobs.md': '---\npinned: true\n---\n# Private list of A\n\n- [ ] secret of A\n' }, B = { 'jobs.md': '# Shared list of B\n\n- [ ] thing of B\n', 'b.md': '# B only\n' }, { gh, c, p } = await both(A, B); await H.preview(p, 'jobs.md'); await H.settle(p, 200);
  const put = await hold(c, r => r.method() === 'PUT'); if (how === 'a tick') await H.tick(p, 'secret of A'); else await H.setEditor(p, A['jobs.md'] + '- [ ] typed just before changing\n');
  await choose(p, 'other'); await filled(p); await until(p, () => put.n === 1); put.free(); await H.settle(p, 600); await filled(p); const list = await kept(p), there = await texts(p);
  t.check(`another repository chosen while ${how} is on its way: nothing of the first is kept with the second`, list.list.files.find(f => f.path === 'jobs.md').sha === sha(B['jobs.md']) && !there.join().includes('of A') && await p.evaluate(() => files.find(f => f.path === 'jobs.md').sha) === sha(B['jobs.md']) && !await p.evaluate(() => isPinned('jobs.md')), JSON.stringify(there));
  t.check('and it lands where it was made', gh.files['jobs.md'] !== A['jobs.md'] && B['jobs.md'].startsWith('# Shared'), JSON.stringify(gh.files['jobs.md'])); const slow = await hold(c, r => /other\/contents\/jobs/.test(r.url())); await go(p, 'jobs.md'); t.check('the second\'s note of that name opens as its own', (await text(p)).startsWith('# Shared list of B'), await text(p)); slow.free(); await c.close();
}
{ // A tab told of it late leaves the new repository's copy alone.
  const { c, p } = await both({ 'Diary.md': '# Diary\n\nprivate words of A\n' }, { 'Work.md': '# Work\n\nfirst words\n', 'b.md': '# B only\n' }), q = await c.newPage(); q.on('dialog', d => d.accept());
  await q.addInitScript(() => { const later = []; let frozen = false; addEventListener('storage', e => { if (frozen && e.isTrusted) { e.stopImmediatePropagation(); later.push({ key: e.key, newValue: e.newValue, oldValue: e.oldValue, url: e.url }); } }, true); window.freeze = () => { frozen = true; }; window.thaw = () => { frozen = false; later.splice(0).forEach(e => dispatchEvent(new StorageEvent('storage', e))); }; });
  await q.goto(H.APP()); await filled(q); await q.evaluate(() => freeze()); await p.bringToFront(); await choose(p, 'other'); await filled(p); await H.settle(p, 300); await hold(c, r => r.method() === 'GET'); await q.evaluate(() => thaw()); await q.waitForFunction(() => cfg.repo === 'other'); await q.waitForTimeout(500);
  t.check('a tab told late of the change of repository does not clear the new one\'s copy', (await texts(p))?.length === 2, JSON.stringify(await kept(p))); await c.close();
}

/* ===== Sign out ===== */
for (const due of [true, false]) { // a tab that slept through it, and is looked at
  const { c, p } = await device({ 'Diary.md': '# Diary\n\nprivate words\n' }), q = await c.newPage(); q.on('dialog', d => d.accept()); await q.addInitScript(() => addEventListener('storage', e => e.stopImmediatePropagation(), true)); await q.goto(H.APP()); await filled(q); await show(q, false); if (due) await q.evaluate(() => { cfg.expires = Date.now() + 1000; });
  await p.evaluate(() => { forget(); }).catch(() => {}); await p.waitForSelector('#view-signin', { state: 'visible' }); await p.waitForTimeout(300); await show(q, true); await q.waitForTimeout(1200); const left = await p.evaluate(async () => [Object.keys(localStorage).filter(k => /config|ui\.|draft/.test(k)), await caches.keys()]);
  t.check(`a tab that slept through Sign out${due ? ', its sign-in due for renewal,' : ''} brings neither the sign-in nor the notes back when it is looked at`, JSON.stringify(left) === '[[],[]]' && await q.isVisible('#view-signin'), JSON.stringify(left)); await c.close();
}
{ // Nothing at all is left, nor put there by a tab in the middle of filling the copy that hears nothing of it.
  const { c, p } = await device({ 'Diary.md': '# Diary\n\nprivate words\n' }), q = await c.newPage(); q.on('dialog', d => d.accept()); await q.addInitScript(() => addEventListener('storage', e => e.stopImmediatePropagation(), true)); await q.goto(H.APP()); await filled(q); await p.evaluate(async () => { localStorage.setItem('notes.pinhint.v1', '{"seen":true}'); await pace(() => true); }); t.check('(there is something to take away)', await p.evaluate(() => !!localStorage.getItem('notes.pace')));
  await p.evaluate(() => { forget(); }).catch(() => {}); await p.waitForSelector('#view-signin', { state: 'visible' }); const left = () => p.evaluate(() => Object.keys(localStorage)); t.check('Sign out leaves nothing', (await left()).length === 0, (await left()).join()); await q.evaluate(() => pace(() => true)); t.check('and a tab in the middle of filling the copy puts nothing back', (await left()).length === 0, (await left()).join()); await c.close();
}
{ // GitHub's answer whether the repository can be changed comes after Sign out, the page slow to go.
  const { c, p } = await device({ 'Diary/Divorce plans.md': '# private\n' }); await go(p, 'Diary/Divorce plans.md'); await H.settle(p, 300); const look = await c.newPage(); await look.goto(H.APP() + 'icon.svg'); const wait = await hold(c, r => /\/repos\/[^/]+\/[^/]+$/.test(r.url())); await p.evaluate(() => { refreshTree(); const to = redirectUri(); redirectUri = () => to + '#leaving'; }); await until(p, () => wait.n > 0); await p.click('#btn-settings'); await p.click('#f-forget'); await p.waitForTimeout(200); wait.free(); await p.waitForTimeout(500);
  t.check('an answer that comes after Sign out writes no names', await look.evaluate(() => !localStorage.getItem('notes.ui.v1')), await look.evaluate(() => localStorage.getItem('notes.ui.v1'))); await c.close();
}
{ // Two tabs: the second waits for a newer version of the note it shows when the first signs out.
  const { gh, c, p } = await device({ 'Diary.md': '# Diary\n\nprivate words\n', 'b.md': '# b\n' }), q = await H.page(c); await filled(q); gh.files['Diary.md'] = '# Diary\n\nnewer private words\n'; gh.touch('elsewhere'); const wait = await hold(c, reading('Diary.md')); await go(q, 'Diary.md'); await until(q, () => wait.n > 0); await p.evaluate(() => { forget(); }).catch(() => {}); await p.waitForSelector('#view-signin', { state: 'visible' }); wait.free(); await q.waitForTimeout(600);
  t.check('a newer version that arrives after Sign out writes nothing', JSON.stringify(await p.evaluate(async () => [Object.keys(localStorage).filter(k => /config|ui\.|draft/.test(k)), await caches.keys()])) === '[[],[]]'); await c.close();
}

{ // Settings says how it stands.
  const { c, p } = await device({ 'a.md': '# a\n', 'b.md': '# b\n' }), q = await H.page(c); await filled(q); const says = async x => { await x.click('#btn-settings'); await x.waitForSelector('#f-save:not([disabled])'); const w = await x.textContent('#copy-count'); await x.click('#settings .close, #f-cancel').catch(() => x.keyboard.press('Escape')); return w; };
  t.check('(how many notes are here)', /^2 of 2/.test(await says(p)), await says(p)); await q.evaluate(() => { localStorage.setItem('notes.nocopy', '1'); return dropCopy(); }); t.check('the copy turned off in another tab: nothing is said of notes that are not here', await says(p) === '', await says(p)); await q.evaluate(() => { localStorage.removeItem('notes.nocopy'); }); await q.close();   // what the other tab keeps would be here too
  await p.evaluate(() => { listedAt = 0; return refreshTree(true); }); let again = ''; for (let i = 0; i < 40 && !/^2 of 2/.test(again); i++) { await p.waitForTimeout(100); again = await says(p); } t.check('(turned on again)', /^2 of 2/.test(again), again);
  await p.evaluate(() => { Cache.prototype.put = () => Promise.reject(new DOMException('refused', 'QuotaExceededError')); return keepList(); }); t.check('no room on the device: it says so', /no room/.test(await says(p)), await says(p)); await c.close();
}
{ // Forget me taken back: what was counted meanwhile lies in the store of that choice.
  const { gh, c, p } = await device({ 'a.md': '# a\n', 'b.md': '# b\n' }, { sign: { remember: false } }); t.check('(counted in the store of the choice)', await p.evaluate(() => !!sessionStorage.getItem('notes.pace') && !localStorage.getItem('notes.pace'))); await p.click('#btn-settings'); await p.waitForSelector('#f-save:not([disabled])'); await p.uncheck('#f-session'); await p.click('#f-save'); await filled(p); await H.settle(p, 200);
  gh.files['c.md'] = '# c\n'; gh.touch('elsewhere'); await away(p); await until(p, async () => (await H.rows(p)).join().includes('c.md')); await filled(p); await H.settle(p, 300);
  t.check('Forget me taken back stays taken back while notes are read', await p.evaluate(() => !tabOnly && !!JSON.parse(localStorage.getItem('notes.config.v2') || '{}').token && !sessionStorage.getItem('notes.config.v2')), await p.evaluate(() => JSON.stringify([tabOnly, Object.keys(localStorage), Object.keys(sessionStorage)]))); await c.close();
}

{ // Words typed on an older version, opened over the device's copy of the newer one: GitHub's answer is no leave to write over it.
  const { gh, c, p } = await device({ 'a.md': 'one\n\ntwo\n\nthree\n', 'b.md': '# b\n' }), sig = await noSignal(c); sig.back(); await go(p, 'a.md'); await H.settle(p, 200); sig.lost();
  await H.setEditor(p, 'one, mine\n\ntwo\n\nthree\n'); await go(p, 'b.md'); await H.settle(p, 300); await p.evaluate(() => { saveAgain.clear(); }); /* as if typed in an earlier visit: they wait for the note to be opened (N185) */ gh.files['a.md'] = 'one\n\ntwo\n\nthree, theirs\n'; gh.touch('elsewhere'); sig.back(); await away(p); await until(p, async () => (await texts(p)).join().includes('theirs')); await filled(p);
  await go(p, 'a.md'); await H.settle(p, 500); const told = await said(p); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty()); await H.settle(p, 200);
  t.check('words typed on an older version and saved over the copy of the newer one: both are kept', /has also changed on GitHub/.test(told) && gh.files['a.md'] === 'one, mine\n\ntwo\n\nthree, theirs\n', JSON.stringify([told, gh.files['a.md'], await said(p)])); await c.close();
}

for (const how of ['the page looked at again', 'the page left open']) { // The signal is back and the browser does not say so.
  const { gh, c, p } = await device({ 'a.md': 'one\n', 'b.md': '# b\n' }); await go(p, 'a.md'); await H.settle(p, 300); await H.edit(p); const sig = await noSignal(c); if (how === 'the page left open') await soon(p); await H.setEditor(p, 'one, and two\n');
  if (how === 'the page looked at again') { await show(p, false); await until(p, () => p.evaluate(() => current.saveError === 'offline')); await p.evaluate(() => { clearTimeout(trying); listedAt = Date.now(); }); sig.back(); await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }); }
  else { await p.click('#btn-save'); await until(p, () => p.evaluate(() => current.saveError === 'offline')); sig.back(); }
  t.check(`the signal is back without a word from the browser, ${how}: what was written meanwhile is saved`, await until(p, () => gh.files['a.md'] === 'one, and two\n', 4000), JSON.stringify([gh.files['a.md'], await said(p)])); await c.close();
}

/* ===== what is no longer there goes from the device ===== */
{
  const { gh, c, p } = await device({ 'a.md': '# a\n', 'secret.md': '# secret\n\nold words\n', 'odd.md': '# odd\n' }); gh.truncate = ['odd.md']; gh.touch('elsewhere'); await p.click('#btn-refresh'); await H.settle(p, 500); await filled(p); const status = await said(p); t.check('(a list GitHub cut short says so)', /large/.test(status) && (await texts(p)).join().includes('old words'), status);
  await go(p, 'a.md'); await H.settle(p, 300); await p.evaluate(() => { flash('Conflict: do this or that.', true); }); delete gh.files['secret.md']; gh.touch('elsewhere'); await away(p); await H.settle(p, 700); await filled(p); await H.settle(p, 300);
  t.check('a note that is gone goes from the device too when the list is cut short', !(await texts(p)).join().includes('old words'), JSON.stringify(await texts(p))); t.check('and a look at the page does not say it again over something that matters', /^Conflict/.test(await said(p)), await said(p)); await c.close();
}
{
  const { gh, c, p } = await device({ 'a.md': '# a\n', 'secret.md': '# secret\n\nold words\n' }); gh.files['stuck.md'] = '# stuck\n'; delete gh.files['secret.md']; gh.touch('elsewhere'); await c.route(API, r => reading('stuck.md')(r.request()) ? r.fulfill({ status: 502, contentType: 'text/plain', body: 'Bad gateway' }) : r.fallback()); await away(p); await H.settle(p, 700); await filled(p); await H.settle(p, 300);
  t.check('and when another note cannot be read just now', !(await texts(p)).join().includes('old words'), JSON.stringify(await texts(p))); await c.close();
}

/* ===== a browser whose storage stops answering ===== */
for (const what of ['match', 'keys']) {
  const { gh, c, p } = await device({ 'Diary.md': '# Diary\n\nold words\n', 'b.md': '# b\n' }); await go(p, 'Diary.md'); await H.settle(p, 300); await p.close(); gh.files['New.md'] = '---\npinned: true\n---\n# New\n\nzebra\n'; gh.touch('elsewhere');
  const q = await c.newPage(); q.setDefaultTimeout(15000); q.on('dialog', d => d.accept()); await q.addInitScript(what => { Cache.prototype[what] = () => new Promise(() => {}); }, what); await q.goto(H.APP());
  t.check(`storage that never answers (${what}): the note opens`, await open(q, 'Diary.md', 9000), await said(q)); t.check('a new pinned note is found', await until(q, () => q.evaluate(() => isPinned('New.md')), 15000)); await q.fill('#filter', 'zebra'); await q.press('#filter', 'Enter'); t.check('and a search ends', await q.waitForFunction(() => !searching, null, { timeout: 15000 }).then(() => true, () => false) && (await H.rows(q)).join().includes('New.md'), await q.textContent('#search-status')); await c.close();
}
await H.stop(); t.finish();
