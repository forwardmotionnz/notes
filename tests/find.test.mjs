/* N65: a search finds the words in any order, with or without their accents, shows the line they stand in, and takes you there.
   https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize */
import * as H from './harness.mjs';
const t = H.suite('find'); await H.start();
const LONG = '# Minutes\n\n' + Array.from({ length: 60 }, (_, i) => `## Item ${i + 1}\n\nWhat was said about item ${i + 1}, and by whom, at some length.\n\n`).join('') + '## Relaunch\n\n- [ ] Mārama writes the relaunch copy **by Friday**\n- [ ] Someone else reads it\n\n' + 'More words.\n\n'.repeat(30);
const FILES = {
  'Minutes.md': LONG, 'Relaunch.md': '# Relaunch\n\nWho does what.\n\nAsk Marama first.\n', 'People/Marama.md': '# Marama\n\nMet at the relaunch.\n', 'Only one.md': '# Marama\n\nNothing about the other word.\n', 'Other.md': '# Other\n\nThe relaunch party is in May.\n', 'A diary.md': '# Diary\n\nWe met.\n\nThen the other relaunch.\n',
  'Trips/Plan for May.md': '# May\n\nPack the tent.\n', 'Names.md': "# Names\n\nIt's Zoë’s café.\n", 'Trap.md': '# Trap\n\nwalrus <img src=x onerror="window.owned=1"> <b>bold</b>\n', 'list.txt': 'one\ntwo\nthree\n'.repeat(80) + 'a walrus in plain text\n' + 'four\n'.repeat(80),
};
async function vault(files = FILES, opts = {}) {
  const gh = H.fakeGitHub({ files: { ...files } }), c = await H.context(gh, opts), modes = opts.real && await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(6000); await H.signIn(p); if (modes) await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning && !accessPending); return { gh, c, p };
}
const search = async (p, words) => { await p.fill('#filter', words); await p.press('#filter', 'Enter'); await p.waitForFunction(() => !searchRunning); };
const hits = p => p.$$eval('#tree .row', rows => rows.map(r => [r.textContent.trim(), r.nextElementSibling?.matches('.hit') ? r.nextElementSibling.textContent : '', r.nextElementSibling?.matches('.hit') ? [...r.nextElementSibling.querySelectorAll('mark')].map(m => m.textContent).join('|') : '']));
const names = async p => (await hits(p)).map(h => h[0]), said = p => p.textContent('#search-status');
const opened = (p, path) => p.waitForFunction(path => current?.path === path && !openingPath, path), pick = (p, name) => p.locator('#tree .row', { hasText: name }).first().locator('xpath=following-sibling::*[1]').click();
// Where the page stands: the words in the middle of what shows, and what has the focus.
const there = p => p.evaluate(() => { const box = document.getElementById('preview').getBoundingClientRect(), el = document.activeElement, r = el.getBoundingClientRect(); return { words: el.textContent.trim().slice(0, 60), tag: el.tagName, shown: r.top >= box.top - 1 && r.bottom <= box.bottom + 1 && r.height > 0 }; });

for (const [name, opts] of [['computer', {}], ['phone', { viewport: { width: 390, height: 760 }, touch: true }]]) {
  const { gh, c, p } = await vault(FILES, opts); if (name === 'phone') { await p.click('#btn-tree'); await H.still(p); }
  const above = () => p.locator('#side-sections').isVisible(); t.check(`${name}: (pinned notes, Recent and Tags stand above the list)`, await above());
  await search(p, 'marama relaunch'); let got = await hits(p);
  t.check(`${name}: while something is typed they make room for what is found`, !(await above())); t.check(`${name}: ${name === 'phone' ? 'the keyboard on the screen goes' : 'the cursor stays in the find box'}`, await p.evaluate(() => document.activeElement.id === 'filter') === (name !== 'phone'));
  t.check(`${name}: words in any order, in the name or the text`, got.map(h => h[0]).sort().join() === 'Minutes.md,People/Marama.md,Relaunch.md', JSON.stringify(got));
  t.check(`${name}: each with its line, the words marked, accents and all`, got.find(h => h[0] === 'Minutes.md')[1] === 'Mārama writes the relaunch copy **by Friday**' && got.find(h => h[0] === 'Minutes.md')[2] === 'Mārama|relaunch' && got.find(h => h[0] === 'Relaunch.md')[2] === 'Relaunch', JSON.stringify(got));
  t.check(`${name}: and how many`, /^3 matches/.test(await said(p)), await said(p));
  const fits = await p.$$eval('#tree .hit', els => els.every(e => { const r = e.getBoundingClientRect(), s = document.getElementById('sidebar').getBoundingClientRect(); return r.left >= s.left && r.right <= s.right + .5 && r.height >= 24 && e.scrollWidth <= e.clientWidth + 1; })); t.check(`${name}: the lines fit`, fits);
  await pick(p, 'Minutes.md'); await opened(p, 'Minutes.md'); await H.settle(p, 300); const at = await there(p);
  t.check(`${name}: choosing the line opens the note there`, at.tag === 'LI' && at.words.startsWith('Mārama writes the relaunch') && at.shown, JSON.stringify(at));
  t.check(`${name}: the results stay to choose from`, (await names(p)).length === 3); if (name === 'phone') { t.check('phone: and the sheet has made way', !(await p.evaluate(() => document.body.classList.contains('tree-open')))); await p.click('#btn-tree'); await H.still(p); }
  await p.fill('#filter', ''); t.check(`${name}: with the find box empty they are back`, await above());
  t.check(`${name}: nothing is written, no page errors`, gh.commits.length === 0 && p.errors.length === 0, p.errors.join(' | ')); await c.close();
}
{
  const { gh, c, p } = await vault(FILES, { real: true });
  await search(p, 'Mārama'); t.check('typed with the accent, the word without it is found too', (await names(p)).join() === 'People/Marama.md,Minutes.md,Only one.md,Relaunch.md', JSON.stringify(await names(p)));
  await search(p, '"relaunch copy"'); t.check('words between quotes stay together', (await names(p)).join() === 'Minutes.md', JSON.stringify(await names(p)));
  await search(p, '“the relaunch copy”'); t.check('so they do between the quotes a phone types', (await names(p)).join() === 'Minutes.md' && /^1 match\b(?!es)/.test(await said(p)), JSON.stringify([await names(p), await said(p)]));
  await search(p, "zoe's cafe"); t.check('an apostrophe is one however it is written', (await names(p)).join() === 'Names.md' && (await hits(p))[0][2] === 'Zoë’s|café', JSON.stringify(await hits(p)));
  await search(p, 'relaunch'); t.check('the best first: a note called that, then the others by name', (await names(p)).join() === 'Relaunch.md,A diary.md,Minutes.md,Other.md,People/Marama.md', JSON.stringify(await names(p)));
  await search(p, 'met relaunch the'); t.check('the words together in one line before words here and there', (await names(p)).join() === 'People/Marama.md,A diary.md' && (await hits(p))[0][1] === 'Met at the relaunch.' && (await hits(p))[1][1] === 'Then the other relaunch.', JSON.stringify(await hits(p)));
  await search(p, 'may'); const may = await hits(p); t.check('a heading shows without its marks', may.find(h => h[0] === 'Trips/Plan for May.md')[1] === 'May', JSON.stringify(may));
  await search(p, 'trips'); t.check('found by its name alone: no line is made up', JSON.stringify(await hits(p)) === '[["Trips/Plan for May.md","",""]]', JSON.stringify(await hits(p))); await p.locator('#tree .row').click(); await opened(p, 'Trips/Plan for May.md'); t.check('and it opens', p.errors.length === 0, p.errors.join(' | '));
  await search(p, 'walrus'); const trap = (await hits(p)).find(h => h[0] === 'Trap.md'); t.check('what a note holds is text in the list, never markup', trap[1].includes('<img src=x onerror=') && trap[2] === 'walrus' && !(await p.evaluate(() => window.owned)) && await p.locator('#tree img, #tree b').count() === 0, JSON.stringify(trap));
  await pick(p, 'list.txt'); await opened(p, 'list.txt'); await H.settle(p, 300);
  const cur = await p.evaluate(() => { const r = editor.cursorCoords(null, 'window'), b = editor.getWrapperElement().getBoundingClientRect(); return [editor.getLine(editor.getCursor().line), r.top > b.top && r.bottom < b.bottom, editor.hasFocus()]; });
  t.check('a file that opens in Edit: the cursor stands in the line', cur[0] === 'a walrus in plain text' && cur[1] && cur[2], JSON.stringify(cur));
  // What is typed and not saved yet is searched, and choosing the note that is open does not load it anew.
  await H.preview(p, 'Other.md'); await H.edit(p); await p.evaluate(() => { AUTOSAVE_MS = 60000; }); await p.evaluate(text => { editor.replaceRange(text, { line: 0, ch: 0 }, { line: editor.lastLine() + 1, ch: 0 }, '+input'); }, '# Other\n\n' + 'Line.\n\n'.repeat(80) + 'A platypus, not saved yet.\n'); await search(p, 'platypus'); t.check('words not saved yet are found', (await hits(p))[0]?.[1] === 'A platypus, not saved yet.', JSON.stringify(await hits(p)));
  const loads = gh.reads?.length; await pick(p, 'Other.md'); await H.settle(p, 300); const mine = await p.evaluate(() => [editor.getLine(editor.getCursor().line), dirty(), inPreview()]); t.check('and the open note goes to its line, its words still there', mine[0] === 'A platypus, not saved yet.' && mine[1] && !mine[2], JSON.stringify([mine, loads]));
  await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty());
  // The note has changed since the search.
  await search(p, 'copy relaunch'); gh.files['Minutes.md'] = '# Minutes\n\n' + 'Put in front.\n\n'.repeat(40) + LONG.slice(11); gh.touch('elsewhere'); await p.evaluate(() => { resetNoteReads(); }); await pick(p, 'Minutes.md'); await opened(p, 'Minutes.md'); await H.settle(p, 500); const now = await there(p);
  t.check('a note changed since the search: its line is looked for again', now.words.startsWith('Mārama writes the relaunch') && now.shown, JSON.stringify(now)); t.check('no page errors', p.errors.length === 0, p.errors.join(' | ')); await c.close();
}
{ // Words in the properties, signs, a name and a text together, a note too large to be read, and more than can be shown.
  const { c, p } = await vault({ 'Birds.md': '---\naliases: [kiwi]\nsource: kakapo\n---\n# Birds\n\nA kiwi walks.\n', 'Signs.md': '# Signs\n\nNot axb nor c+, but c++ (v2) and a.b [x] here.\n', 'Trips/Plan for May.md': '# May\n\nPack the tent.\n', 'Large weka.md': 'x'.repeat(1100000), ...Object.fromEntries(Array.from({ length: 320 }, (_, i) => [`Log/${1000 + i}.md`, `# ${i}\n\nA tui sang.\n`])) });
  await search(p, 'kiwi'); t.check('a line of the note itself before one of its properties', (await hits(p))[0]?.[1] === 'A kiwi walks.', JSON.stringify(await hits(p))); await search(p, 'kakapo'); t.check('which shows when nothing else has the word', (await hits(p))[0]?.[1] === 'source: kakapo', JSON.stringify(await hits(p)));
  await search(p, 'a.b c++ [x] (v2)'); t.check('signs are taken as they are', JSON.stringify(await hits(p)) === '[["Signs.md","Not axb nor c+, but c++ (v2) and a.b [x] here.","c++|(v2)|a.b|[x]"]]' && p.errors.length === 0, JSON.stringify([await hits(p), p.errors]));
  await search(p, 'tent trips'); t.check('one word in the name, the other in the text', JSON.stringify(await hits(p)) === '[["Trips/Plan for May.md","Pack the tent.","tent"]]', JSON.stringify(await hits(p)));
  await search(p, 'weka'); t.check('a note too large to be read is found by its name', JSON.stringify(await hits(p)) === '[["Large weka.md","",""]]' && /1 skipped/.test(await said(p)), JSON.stringify([await hits(p), await said(p)]));
  await search(p, 'tui'); t.check('at most 300 are shown, and it says so', (await names(p)).length === 300 && /^320 matches \(first 300 shown\)/.test(await said(p)), JSON.stringify([(await names(p)).length, await said(p)])); await c.close();
}
{ // One result chosen, and another before the first is there.
  const { c, p } = await vault(); await search(p, 'marama relaunch'); await p.evaluate(() => { noteReadCache.clear(); Cache.prototype.match = () => Promise.resolve(); }); let go; const gate = new Promise(r => { go = r; }); await c.route(/\/contents\/People|\/git\/blobs\//, async r => { await gate; return r.fallback().catch(() => {}); });
  await pick(p, 'People/Marama.md'); await pick(p, 'Minutes.md'); await opened(p, 'Minutes.md'); await H.settle(p, 200); await p.evaluate(() => { document.getElementById('preview').scrollTop = 0; }); await H.settle(p, 100); go(); await H.settle(p, 500);
  t.check('the first, when it comes after all, does not move the page', await p.evaluate(() => current.path === 'Minutes.md' && document.getElementById('preview').scrollTop === 0), JSON.stringify(await p.evaluate(() => [current?.path, document.getElementById('preview').scrollTop]))); await c.close();
}
{ // A long paragraph: the list shows the part with the word, and so does the page.
  const far = 'Words before it that go on for a while. '.repeat(120), { c, p } = await vault({ 'Essay.md': '# Essay\n\n' + far + 'Here a capybara swims. ' + 'And words after it. '.repeat(120) + '\n' }); await search(p, 'capybara'); const [hit] = await hits(p);
  t.check('a word far into a long paragraph: the list shows that part of it', /^…/.test(hit[1]) && hit[1].includes('Here a capybara swims') && hit[1].length < 260, hit[1]); await pick(p, 'Essay.md'); await opened(p, 'Essay.md'); await H.settle(p, 300);
  const seen = await p.evaluate(() => { const box = document.getElementById('preview').getBoundingClientRect(), w = document.createTreeWalker(document.getElementById('pin-list'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const i = n.data.indexOf('capybara'); if (i < 0) continue; const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 8); const b = r.getBoundingClientRect(); return b.top > box.top && b.bottom < box.bottom; } });
  t.check('and the page opens at it', seen === true); await c.close();
}
{ // File names, as they are typed: any order, any accents.
  const { c, p } = await vault({ ...FILES, 'Whānau/Kai.md': '# Kai\n' }); await p.fill('#filter', 'plan trips'); t.check('names: words in any order', (await names(p)).join() === 'Trips/Plan for May.md', JSON.stringify(await names(p)));
  await p.fill('#filter', 'whanau'); t.check('names: with or without accents', (await names(p)).join() === 'Whānau/Kai.md', JSON.stringify(await names(p))); await p.evaluate(() => quickOpen()); await p.fill('#quick-query', 'kai whanau'); t.check('in the switcher too', (await p.locator('#quick-results [role=option]').first().textContent()) === 'Whānau/Kai.md'); await c.close();
}
{ // Ctrl/Cmd+K finds names; its last line looks into the notes.
  const { c, p } = await vault(); await p.click('#btn-tree'); await H.settle(p, 100); t.check('(Files are hidden)', await p.evaluate(() => document.body.classList.contains('side-hidden')));
  await p.keyboard.press('Control+k'); t.check('nothing typed: nothing to look for', !(await p.locator('#quick-results').textContent()).includes('Search contents')); await p.fill('#quick-query', 'relaunch'); const last = () => p.locator('#quick-results [role=option]').last().textContent();
  t.check('the switcher ends with a search of the text', await last() === 'Search contents for “relaunch”' && await p.locator('#quick-results [role=option]').count() === 2, await last());
  await p.fill('#quick-query', 'writes copy'); t.check('no name matches: that is what Enter does', await p.locator('#quick-results [aria-selected=true]').textContent() === 'Search contents for “writes copy”'); await p.keyboard.press('Enter'); await p.waitForFunction(() => !searchRunning && document.querySelector('#tree .hit'));
  t.check('the results show in Files, brought back for them', (await names(p)).join() === 'Minutes.md' && !(await p.evaluate(() => document.body.classList.contains('side-hidden') || document.getElementById('quick-switcher').open)) && await p.inputValue('#filter') === 'writes copy', JSON.stringify(await names(p)));
  t.check('the find box has the focus', await p.evaluate(() => document.activeElement.id === 'filter')); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); t.check('arrow keys go to the results', await p.evaluate(() => document.activeElement.matches('.hit')), await p.evaluate(() => document.activeElement.outerHTML.slice(0, 120)));
  await p.keyboard.press('Enter'); await opened(p, 'Minutes.md'); await H.settle(p, 300); const at = await there(p); t.check('and Enter opens the note there', at.words.startsWith('Mārama writes') && at.shown, JSON.stringify(at));
  await p.locator('#tree .row').first().focus(); await p.keyboard.press('ArrowUp'); t.check('up from the first one leads back to the find box', await p.evaluate(() => document.activeElement.id === 'filter')); await p.fill('#filter', '');
  const on = () => p.evaluate(() => document.activeElement.textContent.trim()), key = k => p.keyboard.press(k); await key('ArrowDown'); await key('ArrowDown'); const folder = await on(); await key('Enter'); await key('ArrowDown'); const inside = await on(); await key('Enter'); await opened(p, 'Trips/Plan for May.md').catch(() => {});
  t.check('folders and notes are reached the same way, and Enter opens them', folder === 'Trips' && inside === 'Plan for May.md' && await p.evaluate(() => current?.path) === 'Trips/Plan for May.md', JSON.stringify([folder, inside, await p.evaluate(() => current?.path)]));
  const recent = p.locator('#side-tabs button').first(); await recent.focus(); await key('ArrowDown'); t.check('elsewhere in the bar the arrow keys do as ever', await recent.evaluate(b => b === document.activeElement));
  // Accents and Japanese are composed: the arrow keys and Enter choose among what the keyboard offers. https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/isComposing
  await p.fill('#filter', 'kiwi'); const taken = await p.evaluate(() => ['ArrowDown', 'Enter'].map(key => { const e = new KeyboardEvent('keydown', { key, isComposing: true, bubbles: true, cancelable: true }); document.getElementById('filter').dispatchEvent(e); return e.defaultPrevented; })); t.check('a word being composed keeps its keys', !taken.some(Boolean) && await p.evaluate(() => document.activeElement.id === 'filter' && !searchRunning && !searchResult), JSON.stringify(taken)); t.check('no page errors', p.errors.length === 0, p.errors.join(' | ')); await c.close();
}
{ // One note links here: said as one.
  const { c, p } = await vault({ 'a.md': '# a\n', 'b.md': '[[a]]\n' }); await H.preview(p, 'a.md'); await p.click('#backlinks summary'); await p.waitForFunction(() => /\d/.test(document.getElementById('backlinks-status').textContent)); t.check('one linking note is one', /^1 linking note\./.test(await p.textContent('#backlinks-status')), await p.textContent('#backlinks-status')); await c.close();
}
{ // What was found keeps up with a rename and a deletion: the old name would open an empty page, and what is typed there would be a new note.
  const { gh, c, p } = await vault(); await search(p, 'relaunch'); await pick(p, 'Other.md'); await opened(p, 'Other.md'); await H.settle(p, 200);
  await H.moveNote(p, 'Autumn.md'); await p.waitForFunction(() => current?.path === 'Autumn.md' && treeState === 'ok'); await H.settle(p, 400); const after = await names(p);
  t.check('a note renamed since is found under its new name', after.includes('Autumn.md') && !after.includes('Other.md'), JSON.stringify(after)); await p.evaluate(() => openFile('Relaunch.md')); await opened(p, 'Relaunch.md');
  if (after.includes('Autumn.md')) { await pick(p, 'Autumn.md'); await opened(p, 'Autumn.md'); await H.settle(p, 300); } t.check('and opens there', (await there(p)).words === 'The relaunch party is in May.', JSON.stringify(await there(p)));
  p.on('dialog', d => d.accept().catch(() => {})); await H.noteAction(p, '#btn-delete'); await p.waitForFunction(() => !current && treeState === 'ok'); await H.settle(p, 400); t.check('one deleted since is not offered', !(await names(p)).includes('Autumn.md') && (await names(p)).length === 4, JSON.stringify(await names(p)));
  delete gh.files['A diary.md']; gh.touch('agent'); await p.evaluate(() => refreshTree()); await p.waitForFunction(() => treeState === 'ok'); await H.settle(p, 300); t.check('nor one deleted on GitHub', !(await names(p)).includes('A diary.md') && (await names(p)).length === 3, JSON.stringify(await names(p)));
  await H.newNote(p, 'Found.md'); await opened(p, 'Found.md'); await H.setEditor(p, 'A relaunch nobody saved.\n'); await p.evaluate(() => { AUTOSAVE_MS = 1e7; clearTimeout(autosaveTimer); }); await search(p, 'relaunch nobody'); await p.evaluate(() => renderTree()); t.check('a note that is only here stays in what was found', (await names(p)).join() === 'Found.md', JSON.stringify(await names(p)));
  await c.route(/\/contents\/Found/, r => r.request().method() === 'PUT' ? r.abort() : r.fallback()); await p.evaluate(() => openFile('Minutes.md')); await opened(p, 'Minutes.md'); await p.evaluate(() => renderTree()); t.check('also once another is open: its words are kept as a draft', (await names(p)).join() === 'Found.md' && await p.evaluate(() => !!readDraft('Found.md') && !fileAt('Found.md')), JSON.stringify(await names(p))); await c.close();
}
{ // The words of a result are gone by the time it is chosen.
  const { gh, c, p } = await vault(); await search(p, 'marama relaunch'); gh.files['Relaunch.md'] = '# Autumn\n\nNothing of the kind.\n'; gh.touch('elsewhere'); await p.evaluate(() => { resetNoteReads(); }); await pick(p, 'Relaunch.md'); await opened(p, 'Relaunch.md'); await H.settle(p, 400);
  t.check('a line that is gone since: the note opens as it is', (await p.textContent('#pin-list')).includes('Nothing of the kind.') && p.errors.length === 0, p.errors.join(' | ')); await c.close();
}
{ // No list of files yet: a search of the text could only say so.
  const gh = H.fakeGitHub({ files: { 'a.md': 'a kiwi\n' } }), c = await H.context(gh), p = await H.page(c); let broken = true; await c.route(/\/git\/trees\//, r => broken ? r.fulfill({ status: 500, body: '{}' }) : r.fallback()); await H.signIn(p); await p.waitForFunction(() => treeState === 'failed');
  const offered = async () => { await p.evaluate(() => quickOpen()); await p.fill('#quick-query', 'kiwi'); const said = await p.textContent('#quick-results'); await p.keyboard.press('Escape'); await p.fill('#filter', 'kiwi'); return [said.includes('Search contents'), await p.locator('#btn-search').count()].join(); }, before = await offered(); broken = false; await p.evaluate(() => refreshTree()); await p.waitForFunction(() => treeState === 'ok'); const after = await offered();
  t.check('no list of files: no search of their text is offered', before === 'false,0' && after === 'true,1', JSON.stringify([before, after])); await c.close();
}
{ // Arrow keys up a long list: the folders held at its top never stand over the row that has the focus. (WebKit scrolls to it a moment later.)
  const many = {}; for (let i = 0; i < 40; i++) many['Work/Clients/c' + String(i).padStart(2, '0') + '.md'] = '# c\n'; const { c, p } = await vault({ ...many, 'Zebra.md': '# z\n' }); for (const f of ['Work', 'Clients']) await H.expand(p, f);
  const seen = () => p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return document.activeElement.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) ? '' : document.activeElement.textContent; });
  const under = async () => { let row = await seen(); for (let n = 0; row && n < 10; n++) { await p.waitForTimeout(50); row = await seen(); } return row; };
  await p.locator('#tree .row').last().focus(); const hidden = []; for (let i = 0; i < 42; i++) { await p.keyboard.press('ArrowUp'); hidden.push(await under()); } t.check('going up with the arrow keys, the row is never under a folder', !hidden.some(Boolean) && await p.evaluate(() => document.activeElement.textContent) === 'Work', JSON.stringify([hidden.filter(Boolean), await p.evaluate(() => document.activeElement.textContent)]));
  const down = []; for (let i = 0; i < 42; i++) { await p.keyboard.press('ArrowDown'); down.push(await under()); } t.check('nor going down', !down.some(Boolean) && await p.evaluate(() => document.activeElement.textContent) === 'Zebra.md', JSON.stringify([down.filter(Boolean), await p.evaluate(() => document.activeElement.textContent)])); await c.close();
}
{ // Without a signal: what is on the device is found, and the rest is not asked for note by note.
  const many = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`Notes/${i}.md`, `# ${i}\n\nA walrus.\n`])), { c, p } = await vault(many); await p.evaluate(() => { noteReadCache.clear(); const match = Cache.prototype.match; Cache.prototype.match = function (key) { return /[02468]$/.test(files.find(f => f.sha && String(key.url || key).includes(f.sha))?.path.replace('.md', '') || '') ? match.apply(this, arguments) : Promise.resolve(); }; });
  let asked = 0; await c.route('https://api.github.com/**', r => { asked++; return r.abort(); }); await search(p, 'walrus'); t.check('without a signal: every note on the device is found, and the others are not asked for one by one', (await names(p)).length === 40 && asked <= 8 && /40 unreadable/.test(await said(p)), JSON.stringify([(await names(p)).length, asked, await said(p)])); await c.close();
}
await H.stop(); t.finish();
