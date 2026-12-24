/* N60: your place in a note is kept. Pressing Edit opened the source at the very start, before the properties: what was typed there
   went in front of the "---", and on saving the note lost its pin and tags (UX review, 2026-12-23). Preview and Edit now show the same
   part of the note, and each open note comes back where it was left. Real CodeMirror: places are measured on the screen. */
import * as H from './harness.mjs';
import { readFileSync } from 'node:fs';
const t = H.suite('place'); await H.start();
const PNG = readFileSync(new URL('../icon-180.png', import.meta.url)).toString('latin1');
const FRONT = '---\npinned: true\ntags: [garden]\n---\n';
const LONG = FRONT + '# Field guide\n\n' + Array.from({ length: 45 }, (_, i) => `## Part ${i + 1}\n\n${`Plants in part ${i + 1} settle best when the ground is worked in autumn. `.repeat(4 + i % 5)}\n\n- item ${i + 1} a\n- item ${i + 1} b\n\n\`\`\`\ncode ${i + 1}\n\`\`\`\n`).join('\n') + '\n## The end\n\nLast words.\n';
const LIST = '# Jobs\n\n' + Array.from({ length: 160 }, (_, i) => `- [ ] job number ${i + 1}`).join('\n') + '\n';
const SHORT = FRONT + '# Short\n\nA few words.\n';
const FILES = { 'Long.md': LONG, 'List.md': LIST, 'Short.md': SHORT, 'Other.md': '# Other\n\n' + 'Words to scroll past.\n\n'.repeat(90) };

// Where a piece of text is in the view that shows, in px below its top; null when it is not on screen.
const at = (p, text) => p.evaluate(text => {
  const preview = document.body.classList.contains('preview-view'), box = preview ? document.getElementById('preview') : document.querySelector('.CodeMirror-scroll'), root = preview ? document.getElementById('pin-list') : document.querySelector('.CodeMirror-code');
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; const b = box.getBoundingClientRect();
  while ((n = w.nextNode())) if ((n.parentElement.closest('h1,h2,p,li,pre,.CodeMirror-line')?.textContent || '').replace(/^#+ |^- (\[.\] )?/, '').startsWith(text)) { const r = document.createRange(); r.selectNodeContents(n); const y = r.getClientRects()[0].top - b.top; return y > -30 && y < b.height - 5 ? Math.round(y) : null; }
  return null;
}, text);
const scrollTo = async (p, text, y = 60) => { await p.evaluate(([text, y]) => { const box = document.getElementById('preview'), h = [...document.querySelectorAll('#pin-list h1, #pin-list h2, #pin-list li')].find(e => e.textContent.trim().startsWith(text)); box.scrollTop += h.getBoundingClientRect().top - box.getBoundingClientRect().top - y; }, [text, y]); await p.waitForTimeout(60); };
const toggle = async p => { await p.click('#btn-preview'); await H.still(p); await p.waitForTimeout(80); };
const caret = p => p.evaluate(() => { const c = editor.getCursor(), l = editor.getLine(c.line); return { line: c.line, ch: c.ch, len: l.length, text: l, end: editor.indexFromPos(c) === editor.getValue().length, shown: (() => { const r = editor.cursorCoords(c, 'window'), b = document.querySelector('.CodeMirror-scroll').getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; })() }; });
const near = (a, b, by) => a !== null && b !== null && Math.abs(a - b) <= by;

for (const [name, opts] of [['computer', {}], ['phone', { viewport: { width: 390, height: 811 }, touch: true }]]) {   // 811: 760 for the note as before, and the bar (N66)
  const gh = H.fakeGitHub({ files: { ...FILES } }), c = await H.context(gh, opts), modes = await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(6000);
  await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);

  // The bug that started this: a short, pinned note, Edit, type, save.
  await H.preview(p, 'Short.md'); await toggle(p); let c1 = await caret(p);
  t.check(`${name}: Edit on a short note puts the cursor at its end`, c1.end && c1.shown, JSON.stringify(c1));
  await p.keyboard.type('Added.'); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty());
  t.check(`${name}: what is typed goes there, and the note keeps its pin and tags`, gh.files['Short.md'] === SHORT + 'Added.', JSON.stringify(gh.files['Short.md']));

  // A long note: Edit shows what Preview showed.
  await H.preview(p, 'Long.md'); await toggle(p); c1 = await caret(p);
  t.check(`${name}: at the top of a long note the cursor is in the note, not in its properties`, c1.line >= 4 && c1.shown, JSON.stringify(c1));
  await toggle(p); await scrollTo(p, 'Part 20'); const y0 = await at(p, 'Part 20'); await toggle(p);
  let y1 = await at(p, 'Part 20'); c1 = await caret(p);
  // On a phone a paragraph can end below the screen: the view moves on by a few rows, to show the cursor at its end.
  t.check(`${name}: Edit opens where you were reading`, near(y0, y1, name === 'phone' ? 100 : 45), `${y0} then ${y1}`);
  t.check(`${name}: with the cursor on screen, at the end of a line of that part`, c1.shown && c1.ch === c1.len && /Part 20|part 20|item 20/.test(c1.text), JSON.stringify(c1));
  await toggle(p);
  t.check(`${name}: Preview, with nothing moved, is as it was`, near(await at(p, 'Part 20'), y0, 45), `${y0} then ${await at(p, 'Part 20')}`);

  // Writing in the middle, then a look at Preview and back.
  await p.evaluate(() => { const n = editor.getValue().split('\n').findIndex(l => l.startsWith('Plants in part 33')); previewView(false); editor.setCursor({ line: n, ch: 10 }); editor.scrollIntoView({ line: n, ch: 0 }, 200); editor.focus(); }); await p.waitForTimeout(80);
  await p.keyboard.type('(typed) '); c1 = await caret(p); const y33 = await at(p, 'Part 33'); await toggle(p);
  t.check(`${name}: Preview shows the part you were writing in`, near(await at(p, 'Part 33'), y33, 70), `${y33} then ${await at(p, 'Part 33')}`);
  await toggle(p); let c2 = await caret(p);
  t.check(`${name}: and Edit comes back with the cursor where it was`, c2.line === c1.line && c2.ch === c1.ch && c2.shown && near(await at(p, 'Part 33'), y33, 4), JSON.stringify([c1, c2]) + ` ${y33} then ${await at(p, 'Part 33')}`);
  await toggle(p); await scrollTo(p, 'Part 8'); await toggle(p);
  t.check(`${name}: unless you scrolled Preview meanwhile`, near(await at(p, 'Part 8'), 60, 45) && (await caret(p)).shown, String(await at(p, 'Part 8')));
  await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty());

  // The end of a long note in view: write on from the end.
  await toggle(p); await p.evaluate(() => { const b = document.getElementById('preview'); b.scrollTop = b.scrollHeight; }); await p.waitForTimeout(60); await toggle(p);
  t.check(`${name}: with the end of the note in view, the cursor is at the end`, (await caret(p)).end && (await caret(p)).shown, JSON.stringify(await caret(p)));

  const bottom = () => p.evaluate(() => Math.round(document.getElementById('preview').scrollTop)), y9 = await (async () => { await toggle(p); await p.evaluate(() => { const b = document.getElementById('preview'); b.scrollTop = b.scrollHeight - b.clientHeight - 12; }); await p.waitForTimeout(60); return bottom(); })();
  await toggle(p); await toggle(p); t.check(`${name}: and Preview comes back to its end as it was`, near(await bottom(), y9, 2), `${y9} then ${await bottom()}`);

  // One very long list is a single block: the place inside it counts too.
  await H.preview(p, 'List.md'); await scrollTo(p, 'job number 90', 100); await toggle(p);
  t.check(`${name}: far down one long list, Edit shows the same items`, near(await at(p, 'job number 90'), 100, 160), String(await at(p, 'job number 90')));

  // Open notes: each comes back where it was left, by its tab, by Back and after a relaunch.
  await H.preview(p, 'Long.md'); await scrollTo(p, 'Part 25');
  await p.evaluate(() => openFile('Other.md')); await p.waitForFunction(() => current?.path === 'Other.md'); await p.evaluate(() => { document.getElementById('preview').scrollTop = 700; }); await p.waitForTimeout(60);
  await p.locator('#note-tabs span button', { hasText: 'Long' }).first().click(); await p.waitForFunction(() => current?.path === 'Long.md' && !openingPath); await p.waitForTimeout(60);
  t.check(`${name}: a tab brings a note back where it was left`, near(await at(p, 'Part 25'), 60, 6), String(await at(p, 'Part 25')));
  await p.goBack(); await p.waitForFunction(() => current?.path === 'Other.md' && !openingPath); await p.waitForTimeout(60);
  t.check(`${name}: so does Back`, near(await p.evaluate(() => document.getElementById('preview').scrollTop), 700, 6), String(await p.evaluate(() => document.getElementById('preview').scrollTop)));
  await p.goForward(); await p.waitForFunction(() => current?.path === 'Long.md' && !openingPath); await p.waitForTimeout(60);
  t.check(`${name}: notes still open in Preview`, await p.evaluate(() => document.body.classList.contains('preview-view')));
  await scrollTo(p, 'Part 12'); await p.reload(); await p.waitForFunction(() => current?.path === 'Long.md' && document.body.classList.contains('preview-view')); await p.waitForTimeout(150);
  t.check(`${name}: and so does opening the app again`, near(await at(p, 'Part 12'), 60, 6), String(await at(p, 'Part 12')));
  await p.evaluate(() => closeNoteTab('Long.md')); await p.waitForFunction(() => current?.path !== 'Long.md' && !openingPath); await p.evaluate(() => openFile('Long.md')); await p.waitForFunction(() => current?.path === 'Long.md'); await p.waitForTimeout(60);
  t.check(`${name}: a note whose tab was closed opens at the top`, await p.evaluate(() => document.getElementById('preview').scrollTop) === 0);
  t.check(`${name}: no page errors`, p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}
{
  // Ticking a box in between, and a draft that opens in Edit.
  const gh = H.fakeGitHub({ files: { ...FILES } }), c = await H.context(gh), modes = await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(6000);
  await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.preview(p, 'List.md'); await toggle(p);
  await p.evaluate(() => { editor.setCursor({ line: 80, ch: 9 }); editor.scrollIntoView(null, 200); }); await p.waitForTimeout(60); await toggle(p);
  await H.tick(p, 'job number 79'); await p.waitForFunction(() => !Object.keys(pinBusy).length && !saving); await toggle(p); const c1 = await caret(p);
  t.check('a tick made in Preview does not lose the cursor', c1.line === 80 && c1.ch === 9 && c1.shown, JSON.stringify(c1));
  t.check('and it was the right box', gh.files['List.md'] === LIST.replace('- [ ] job number 79\n', '- [x] job number 79\n'));
  await p.route('**/contents/List.md', r => r.request().method() === 'PUT' ? r.abort() : r.fallback());
  await p.evaluate(() => { editor.setCursor({ line: 120, ch: 6 }); editor.focus(); }); await p.keyboard.type('x'); const c2 = await caret(p);
  await p.evaluate(() => openFile('Short.md')); await p.waitForFunction(() => current?.path === 'Short.md' && !openingPath);
  await p.evaluate(() => openFile('List.md')); await p.waitForFunction(() => current?.path === 'List.md' && !openingPath); await p.waitForTimeout(80); const c3 = await caret(p);
  t.check('an unsaved note, which opens in Edit, has its cursor where it was', !await p.evaluate(() => document.body.classList.contains('preview-view')) && c3.line === c2.line && c3.ch === c2.ch && c3.shown, JSON.stringify([c2, c3]));
  await c.close();
}
{
  // Notes that are awkward to find a place in, on a phone.
  const WORDS = i => `Sentence ${i} of one paragraph that is longer than the screen. `, WALL = Array.from({ length: 90 }, (_, i) => WORDS(i)).join('');
  const PROPS = '---\npinned: true\ntags:\n' + Array.from({ length: 40 }, (_, i) => `  - tag${i}`).join('\n') + '\n---\n';
  const FOLD = '# Folded\n\n' + 'Before the fold.\n\n'.repeat(20) + '> [!note]- Closed\n' + '> Hidden words that take up no room.\n>\n'.repeat(60) + '\n## After\n\n' + '&amp; words \\* with things \\_ that show otherwise.\n\n'.repeat(12) + '## Further\n\n' + 'Plain words again.\n\n'.repeat(30);
  const GROWS = '# Log\n\n' + 'A line of the log.\n\n'.repeat(8);
  const GAP = n => `Plain words ${n}.\n\n`.repeat(12);
  const ALL = '---\npinned: true\ntags: [garden, spade]\naliases: Remove\n---\n# One of everything in the garden\n\nA spade.\n\n## Tasks\n\n- [ ] Remove weeds\n- [x] Edit the photos of the garden\n- [ ] Move up the pots\n\t- [ ] Remove the old ones\n- [ ] Drag Edit Remove\n\n' + GAP(1) +
    '## Escapes\n\n1\\. Not a list, \\*not\\* slanted, &lt;tag&gt; &amp; &copy;\n\n&nbsp;\n\nQ&amp;A\n\n' + GAP(2) + '## Table\n\n| Tool | Use |\n| --- | --- |\n| spade | digging |\n| rake | \\| raking |\n\n' + GAP(3) + '## Code\n\n```js\nconst spade = 1; // ## Not a heading\n```\n\n' + GAP(4) +
    '## Links\n\n[[Long|a long note]] and [words](https://example.com/a/very/long/address/that/does/not/show/anywhere/at/all) and https://example.com and ![[nothing.png]] and ![a spade](missing.png)\n\n' + GAP(5) + '## Callout\n\n> [!tip]- Folded garden\n> Hidden spade.\n>\n> - [ ] Edit a hidden task\n\n> [!note] Open\n> Shown words.\n\n' + GAP(6) +
    '## Footnotes\n\nA word[^1] and another[^spade], ==marked==.\n\n[^1]: First note about 1 thing.\n[^spade]: Second.\n\n' + GAP(7) + '## Comment\n\n<!-- ' + 'nobody sees this '.repeat(60) + '-->\n\n<div>HTML words</div>\n\n' + GAP(8) + '## Tasks\n\n`Q&A`\n\n' + GAP(9);
  const gh = H.fakeGitHub({ files: { 'All.md': ALL, 'Wall.md': '# Wall\n\nShort.\n\n' + WALL + '\n\nAfter the wall.\n\n' + 'More.\n\n'.repeat(40), 'Props.md': PROPS + '# Many properties\n\n' + 'Words.\n\n'.repeat(60), 'Fold.md': FOLD, 'Win.md': LONG.replace(/\n/g, '\r\n'), 'Grows.md': GROWS, 'Twin 1.md': SHORT, 'Twin 2.md': SHORT, 'Long.md': LONG, 'pic.png': PNG }, raw: { 'pic.png': true } });
  const c = await H.context(gh, { viewport: { width: 390, height: 760 }, touch: true }), modes = await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(6000);
  await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);
  await H.preview(p, 'Wall.md');
  // The words at a third of the way down the view.
  const reading = () => p.evaluate(() => { const b = (document.body.classList.contains('preview-view') ? document.getElementById('preview') : document.querySelector('.CodeMirror-scroll')).getBoundingClientRect(), r = document.caretRangeFromPoint(b.left + 60, b.top + b.height / 3); return +(/Sentence (\d+)/.exec(r.startContainer.textContent.slice(Math.max(0, r.startOffset - 70), r.startOffset + 70)) || [])[1]; });
  await p.evaluate(() => { const b = document.getElementById('preview'); b.scrollTop = 1300; }); await p.waitForTimeout(60); const s0 = await reading(); await toggle(p); const s1 = await reading(), w = await caret(p);
  t.check('a paragraph longer than the screen stays where you were in it', s0 > 5 && Math.abs(s0 - s1) <= 1 && w.shown, `${s0} then ${s1} ` + JSON.stringify({ ...w, text: '' }));
  await H.preview(p, 'Props.md'); await toggle(p); let k = await caret(p);
  t.check('properties longer than the screen: the cursor is still in the note', k.line > 43 && k.shown, JSON.stringify(k));
  await H.preview(p, 'Fold.md'); await scrollTo(p, 'After', 80); await toggle(p);
  t.check('a folded box above, whose text takes no room, does not move the place', near(await at(p, 'After'), 80, 60), String(await at(p, 'After')));
  await toggle(p); await scrollTo(p, 'Further', 80); await toggle(p);
  t.check('nor do words that show differently from how they are written', near(await at(p, 'Further'), 80, 60), String(await at(p, 'Further')));
  await H.preview(p, 'Win.md'); await scrollTo(p, 'Part 30'); await toggle(p);
  t.check("a note with Windows line endings keeps its place too", near(await at(p, 'Part 30'), 60, 100), String(await at(p, 'Part 30')));
  // Coming back to a cursor that still shows, and to a selection.
  await H.preview(p, 'Long.md'); await scrollTo(p, 'Part 20'); await toggle(p);
  await p.evaluate(() => { const c = editor.getCursor(); window.wasAt = { line: c.line + 3, ch: 4 }; editor.setCursor(wasAt); editor.scrollIntoView(null, 120); }); await p.waitForTimeout(60); await toggle(p);
  await p.evaluate(() => { document.getElementById('preview').scrollTop += 40; }); await p.waitForTimeout(60); await toggle(p); k = await caret(p);
  t.check('a small scroll of Preview leaves the cursor where it was, while it still shows', k.line === await p.evaluate(() => wasAt.line) && k.ch === 4 && k.shown, JSON.stringify({ ...k, text: '' }));
  await p.evaluate(() => { const n = editor.getCursor().line; editor.setSelection({ line: n - 1, ch: 0 }, { line: n, ch: 0 }); }); const sel = await p.evaluate(() => editor.getSelection()); await toggle(p); await toggle(p);
  t.check('and selected words stay selected', sel.length > 0 && await p.evaluate(() => editor.getSelection()) === sel);
  await p.evaluate(() => { editor.setCursor({ line: 6, ch: 0 }); const n = editor.getValue().split('\n').findIndex(l => l === '## Part 35'); editor.scrollTo(null, editor.charCoords({ line: n, ch: 0 }, 'local').top - 60); }); await p.waitForTimeout(60); await toggle(p);
  t.check('Preview shows what Edit had on screen, wherever its cursor was left', near(await at(p, 'Part 35'), 60, 100), String(await at(p, 'Part 35')));
  await H.preview(p, 'Twin 1.md'); await toggle(p); await p.evaluate(() => editor.setCursor({ line: 4, ch: 2 })); await toggle(p); await H.preview(p, 'Twin 2.md'); await toggle(p); k = await caret(p);
  t.check("another note of the same length does not get this one's cursor", k.end, JSON.stringify(k));
  // Added to by an agent: a note that was never scrolled still opens at its top.
  await H.preview(p, 'Grows.md');
  t.check('(the note that will grow fills most of the screen)', await p.evaluate(() => { const b = document.getElementById('preview'), h = document.getElementById('pin-list').getBoundingClientRect().height; return h < b.clientHeight && h > b.clientHeight / 2; }));
  await p.evaluate(() => openFile('Long.md')); await p.waitForFunction(() => current?.path === 'Long.md');
  gh.files['Grows.md'] = GROWS + 'A new line.\n\n'.repeat(80); await p.evaluate(() => { resetNoteReads(); return openFile('Grows.md'); }); await p.waitForFunction(() => current?.path === 'Grows.md' && editor.getValue().includes('A new line'));
  t.check('a note never scrolled opens at its top, however long it has grown', await p.evaluate(() => document.getElementById('preview').scrollTop) === 0);
  // An image added from Preview used to go in front of the properties, as the cursor had never been placed.
  await H.preview(p, 'Twin 1.md'); await p.evaluate(() => { openImage('pic.png'); }); await p.click('#iv-insert'); await p.waitForFunction(() => /pic\.png/.test(editor.getValue()));
  t.check('an image added while reading goes into the note, not in front of its properties', await p.evaluate(() => editor.getValue().startsWith('---\npinned: true\n') && /pic\.png/.test(noteBody(editor.getValue()))), (await p.evaluate(() => editor.getValue())).slice(0, 120));
  // Every heading of a note with one of everything, found to the pixel, both ways: tasks named like the buttons beside them, tags that
  // are words of the text too, and text that shows otherwise than it is written.
  await H.preview(p, 'All.md');
  const found = await p.evaluate(() => {
    const text = editor.getValue(), box = document.getElementById('preview'), top = box.getBoundingClientRect().top - box.scrollTop; let from = 0;
    return [...document.querySelectorAll('#pin-list h2')].map(h => { const at = from = text.indexOf('## ' + h.textContent, from) + 3, r = document.createRange(); r.selectNodeContents(h.firstChild); const y = r.getBoundingClientRect().top - top; return [h.textContent, Math.round(previewMap(text, at, true)[0] - y), Math.round(previewMap(text, y)[0] - at)]; });
  });
  t.check('every heading of a note with one of everything is found where it is, both ways', found.length === 9 && found.every(f => Math.abs(f[1]) <= 1 && Math.abs(f[2]) <= 1), JSON.stringify(found));
  // Reopened with no other note open, and left for a new note.
  await H.preview(p, 'Long.md'); await scrollTo(p, 'Part 25');
  await p.evaluate(() => { for (const path of tabPaths().filter(x => x !== 'Long.md')) closeNoteTab(path); closeNoteTab('Long.md'); }); await p.waitForFunction(() => !current);
  await p.evaluate(() => openFile('Long.md')); await p.waitForFunction(() => current?.path === 'Long.md');
  t.check('a note closed as the last one open opens at its top again', await p.evaluate(() => document.getElementById('preview').scrollTop) === 0);
  await scrollTo(p, 'Part 25'); await p.evaluate(() => startNote('New one.md')); await p.waitForFunction(() => current?.path === 'New one.md'); await p.evaluate(() => openFile('Long.md')); await p.waitForFunction(() => current?.path === 'Long.md');
  t.check('a note left for a new one comes back where it was too', near(await at(p, 'Part 25'), 60, 6), String(await at(p, 'Part 25')));
  t.check('awkward notes: no page errors', p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}
{
  // Two tabs of the app: one being closed keeps its place in the note, and nothing else, and nothing at all after signing out.
  const gh = H.fakeGitHub({ files: { ...FILES, 'todo.md': '# Tasks\n' } }), c = await H.context(gh), p = await H.page(c); p.setDefaultTimeout(6000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);
  const open = async (q, path) => { await q.evaluate(path => openFile(path), path); await q.waitForFunction(path => current?.path === path && !openingPath, path); };
  const kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('notes.ui.v1') || 'null'));
  const second = async () => { const q = await H.page(c); await q.waitForFunction(() => treeState === 'ok' && !pinScanning); await open(q, 'Long.md'); await scrollTo(q, 'Part 25'); return q; };
  let q = await second(); await open(p, 'List.md'); await open(p, 'Short.md'); const before = await kept(); await q.close({ runBeforeUnload: false }); await H.settle(p, 300); let after = await kept();
  t.check('a tab being closed leaves what another tab kept since alone', JSON.stringify(after.openNotes) === JSON.stringify(before.openNotes) && after.last === 'Short.md' && JSON.stringify(after.recent) === JSON.stringify(before.recent), JSON.stringify([before.openNotes, after.openNotes]));
  q = await second(); await open(p, 'Other.md'); await p.click('#btn-settings'); await H.settle(p, 200); await p.click('#f-forget'); await p.waitForFunction(() => !signedIn() && !current).catch(() => {}); await H.settle(p, 300);
  await q.goto('about:blank'); await q.close(); await H.settle(p, 300);
  t.check('and once signed out, nothing', await kept() === null, JSON.stringify(await kept()));
  await c.close();
}
{
  // Without CodeMirror (its plain text box): the same rule for what is typed.
  const gh = H.fakeGitHub({ files: { 'Short.md': SHORT, 'Long.md': LONG } }), c = await H.context(gh); await c.route('**/codemirror/**', r => r.abort()); const p = await H.page(c); p.setDefaultTimeout(6000);
  await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.preview(p, 'Short.md'); await toggle(p); await p.keyboard.type('Added.');
  t.check('the plain editor: typing goes at the end of a short note', await H.editorValue(p) === SHORT + 'Added.', JSON.stringify(await H.editorValue(p)));
  await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty()); await H.preview(p, 'Long.md'); await scrollTo(p, 'Part 20'); await toggle(p);
  const seen = await p.evaluate(() => { const ta = document.querySelector('.fallback-editor'); return ta.value.slice(0, ta.selectionStart).split('\n').pop() + '|' + (ta.scrollTop > 500); });
  t.check('and in a long one, at the part you were reading', /(Part|item|part) ?20.*\|true/.test(seen), seen);
  await c.close();
}
{
  // From the fresh review: the note changes while Preview shows it. The cursor stays in the words it was in.
  const JOBS = '# Jobs\n\n- [x] send the invoice to Anna\n- [x] book the train tickets\n- [ ] buy milk\n- [ ] call the plumber about the tap\n- [x] water the plants 😀😀😀\n- [ ] return the library books\n\n' + 'Some more words that follow the list here.\n\n'.repeat(40);
  const LOG = FRONT + '# Log\n\n## Today\n\n' + Array.from({ length: 12 }, (_, i) => `- thing number ${i + 1} that was done today`).join('\n') + '\n\n## Older\n\n' + 'Some more words that follow the list here.\n\n'.repeat(40);
  const saved = p => p.waitForFunction(() => !saving && !dirty() && !Object.keys(pinBusy).length);
  const start = async (files, opts, path, plain) => { const gh = H.fakeGitHub({ files }), c = await H.context(gh, opts || {}), modes = plain ? null : await H.realEditor(c); if (plain) await c.route('**/codemirror/**', r => r.abort()); const p = await H.page(c); p.setDefaultTimeout(6000); await H.signIn(p); if (modes) await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.preview(p, path); return { gh, c, p }; };
  const goTo = (p, line) => p.evaluate(line => { const v = editor.getValue(), i = v.indexOf(line); editor.focus(); window.caret(i + line.length); }, line);
  const PHONE = { viewport: { width: 390, height: 760 }, touch: true };
  for (const [what, act, after] of [
    ['the star', p => p.click('#btn-pin')], ['Clear done, above and below', p => p.click('.clear-done')], ['a task above removed', p => H.taskAction(p, 'Remove task: book the train tickets')],
    ['a task above reworded', async p => { await p.click('#pin-list .task-text >> nth=0'); await p.fill('.task-edit', 'send the invoice to Anna and her accountant'); await p.press('.task-edit', 'Enter'); }],
    ['the same task ticked', p => H.tick(p, 'buy milk')], ['its own task removed', p => H.taskAction(p, 'Remove task: buy milk'), 'book the train tickets']]) for (const plain of [false, true]) {
    if (plain && what !== 'Clear done, above and below') continue;
    // "Clear done" is at the end of the note: in a long one, the click itself would scroll away from the list.
    const { gh, c, p } = await start({ 'Jobs.md': what.startsWith('Clear') ? JOBS.slice(0, 300) : JOBS }, PHONE, 'Jobs.md', plain); await toggle(p); await goTo(p, '- [ ] buy milk'); await toggle(p); await act(p); await H.settle(p, 150); await saved(p); await toggle(p);
    await p.keyboard.type(' and eggs'); await p.click('#btn-save'); await saved(p); const line = gh.files['Jobs.md'].split('\n').find(l => l.includes('and eggs')) || '';
    t.check(`${plain ? 'plain editor: ' : ''}${what} in Preview: what is typed next goes where the cursor was`, line.endsWith((after || 'buy milk') + ' and eggs'), JSON.stringify(line)); await c.close();
  }
  { // An agent's lines arrive above and below while you type.
    const { gh, c, p } = await start({ 'Log.md': LOG }, {}, 'Log.md'); await toggle(p); await goTo(p, '- thing number 5 that was done today'); await p.keyboard.type(' (typed');
    gh.files['Log.md'] = LOG.replace('## Today\n\n', '## Today\n\n- an agent added this line\n').replace('## Older\n\n', '## Older\n\nAnd this one.\n\n'); gh.touch('agent');
    await toggle(p); await p.waitForFunction(() => /agent added/.test(editor.getValue())); await saved(p); await toggle(p); await p.keyboard.type(', more words)'); await p.click('#btn-save'); await saved(p);
    t.check('lines an agent added above and below: the words go on where they were', gh.files['Log.md'].includes('- thing number 5 that was done today (typed, more words)\n') && gh.files['Log.md'].includes('And this one.'), JSON.stringify(gh.files['Log.md'].split('\n').filter(l => /typed|more words\)/.test(l))));
    await c.close();
  }
  { // The same while Edit shows, far down: the page does not jump either. And a tag added, and a version restored from History.
    const words = '- thing number 5 that was done today', { gh, c, p } = await start({ 'Log.md': LOG.replace('## Today\n\n', '## Today\n\n' + 'Words before the list.\n\n'.repeat(60)) }, {}, 'Log.md'); await toggle(p); await goTo(p, words);
    const view = () => p.evaluate(() => Math.round(editor.cursorCoords(null, 'window').top - document.querySelector('.CodeMirror-scroll').getBoundingClientRect().top)); await p.evaluate(() => editor.scrollTo(null, editor.charCoords(editor.getCursor(), 'local').top - 150)); await p.keyboard.type(' (typed)'); await p.waitForTimeout(80); let y = await view();
    gh.files['Log.md'] = gh.files['Log.md'].replace('# Log\n\n', '# Log\n\n' + 'An agent wrote this at the top.\n\n'.repeat(12)); gh.touch('agent'); await p.click('#btn-save'); await p.waitForFunction(() => /An agent wrote/.test(editor.getValue())); await saved(p); let k = await caret(p), y2 = await view();
    t.check('lines added above while you write: the page stays under the cursor', k.text === words + ' (typed)' && k.ch === k.len && near(y, y2, 3), JSON.stringify([y, y2, k]));
    await p.evaluate(() => { document.getElementById('tag-input').value = 'spring'; editTag('spring', false); }); k = await caret(p); t.check('a tag added leaves the cursor in its line', k.text === words + ' (typed)' && k.ch === k.len && k.shown && await p.evaluate(() => /tags:.*spring/.test(editor.getValue())), JSON.stringify(k)); await p.click('#btn-save'); await saved(p);
    await p.evaluate(() => { document.getElementById('btn-history').click(); }); await p.locator('#history summary').last().click(); await p.locator('#history .restore').first().click(); await p.waitForFunction(() => !/spring|An agent/.test(editor.getValue())); await saved(p); k = await caret(p);
    t.check('an older version restored: the cursor is still in its line', k.text.startsWith(words) && k.ch === k.len, JSON.stringify(k));
    await p.evaluate(() => { editor.focus(); editor.undo(); }); t.check('and Undo takes the restored version back', await p.evaluate(() => /spring/.test(editor.getValue()) && /An agent/.test(editor.getValue()))); await c.close();
  }
  { // Where a place in one text is in another: ¦ marks it in both.
    const { c, p } = await start({ 'Log.md': LOG }, {}, 'Log.md'), bad = [];
    for (const [old, now] of [
      ['a\nb¦b\nc', 'x\na\nb¦b\ny\nc\nz'], ['a\nbb¦\nc', 'a\nbb¦\nc'], ['a\n¦bb\nc', '\na\n¦bb\nc'], ['¦a\nb', 'x\n¦a\nb'], ['a\nb¦', 'x\na\ny\nb¦'],   // the line is still there
      ['a\n- [ ] milk¦\nc', 'a\n- [x] milk¦\nc'], ['a\n- [ ] mi¦lk\nc', 'x\na\n- [x] mi¦lk\nc'], ['a\n¦- [ ] milk\nc', 'a\n¦- [x] milk\nc'],   // or changed elsewhere in it
      ['a\nb¦b\nc', 'a¦\nc'], ['a\n¦b\nc\nd', 'a¦\nd'], ['b¦\na', '¦a'], ['a\nb¦', 'a¦'], ['a¦', '¦'], ['¦', '¦a\nb'],   // gone: the end of the line above
      ['a\nold w¦ords\nc', 'a\nnew text¦\nc'], ['ab¦😀', 'cd¦\u{1FA00}'], ['x¦y😀z', '¦\u{1FA00}z'], ['one 😀¦ two', 'one 😁¦ two'], ['one ¦😀 two', 'one ¦😁 two']]) {
      const got = await p.evaluate(([old, now]) => { const at = old.indexOf('¦'), text = now.replace('¦', ''), to = moved(at, old.replace('¦', ''), text), half = moved(at + .5, old.replace('¦', ''), text); return half - to === .5 ? text.slice(0, to) + '¦' + text.slice(to) : 'half: ' + half; }, [old, now]);
      if (got !== now) bad.push([old, now, got]);
    }
    t.check('a place in a changed text is found in its own line, never inside an emoji', !bad.length, JSON.stringify(bad)); await c.close();
  }
  { // A tick that fails, as the list has changed on GitHub: it is read again, and the cursor stays in its line.
    const { gh, c, p } = await start({ 'Jobs.md': JOBS }, {}, 'Jobs.md'); await toggle(p); await goTo(p, '- [ ] buy milk'); await toggle(p);
    gh.files['Jobs.md'] = JOBS.replace('- [ ] buy milk', '- [ ] feed the cat\n- [ ] buy milk'); gh.touch('agent'); await H.tick(p, 'call the plumber about the tap'); await p.waitForFunction(() => /feed the cat/.test(editor.getValue())); await H.settle(p, 200); await toggle(p); const k = await caret(p);
    t.check('a tick refused, and the note read again: the cursor is still in its line', k.text === '- [ ] buy milk' && k.ch === k.len, JSON.stringify(k)); await c.close();
  }
  // Nothing touched in Preview: the cursor is where it was, also when the phone's keyboard goes away meanwhile.
  for (const style of ['iPhone', 'Android']) {
    const files = {}; for (const n of [2, 4, 5, 7]) files[`G${n}.md`] = '# Garden\n\n' + Array.from({ length: n }, (_, i) => `Paragraph ${i + 1} says a little about the garden.\n\n`).join('');
    const gh = H.fakeGitHub({ files }), c = await H.context(gh, { viewport: { width: 390, height: 664 }, touch: true }), modes = await H.realEditor(c);
    // An iPhone shrinks only the visual viewport. https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport
    if (style === 'iPhone') await c.addInitScript(() => { const vv = new EventTarget(); Object.assign(vv, { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 }); Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); });
    const p = await H.page(c); p.setDefaultTimeout(6000); await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); const bad = [];
    const keyboard = async up => { if (style === 'iPhone') await p.evaluate(h => { visualViewport.height = h || innerHeight; visualViewport.dispatchEvent(new Event('resize')); }, up ? 360 : 0); else await p.setViewportSize({ width: 390, height: up ? 360 : 664 }); await p.waitForTimeout(120); };
    for (const path of Object.keys(files)) {
      await H.preview(p, path); await p.click('#btn-preview'); await keyboard(true); await goTo(p, 'Paragraph 1 says a little about the garden.'); await p.keyboard.type(' One'); const a = await caret(p);
      await p.click('#btn-preview'); await p.waitForTimeout(40); await keyboard(false); await p.click('#btn-preview'); await p.waitForTimeout(60); const b = await caret(p); if (a.line !== b.line || a.ch !== b.ch) bad.push([path, a.line, b.line]); await p.click('#btn-save'); await saved(p);
    }
    t.check(`${style}: a look at Preview, with the keyboard gone, leaves the cursor where it was`, !bad.length, JSON.stringify(bad)); await c.close();
  }
  for (const [name, opts] of [['computer', {}], ['phone', PHONE]]) {
    const LINES = '# T\n\n' + Array.from({ length: 80 }, (_, i) => `Line ${i} with some words in it, long enough to wrap on a phone but not on a computer.\n\n`).join(''), WORDS = 'Some words about the garden and what grows there in spring, summer and autumn.\n\n'.repeat(40);
    const { c, p } = await start({ 'L.md': LINES, 'Title.md': FRONT + '# Garden plan\n\n' + WORDS, 'Part.md': '# Garden plan\n\n' + WORDS + '## This spring\n\n' + WORDS, 'Tall.md': '# Tall\n\n' + 'One long paragraph with many words in it. '.repeat(260) + 'and here are the very last words.\n\n' + WORDS }, opts, 'L.md'); await toggle(p); const bad = [], hidden = [];
    await p.evaluate(() => { editor.setCursor({ line: 80, ch: 5 }); editor.scrollIntoView(null, 100); editor.focus(); });
    for (let i = 0; i < 34; i++) { await p.keyboard.press('ArrowUp'); if (i < 24) continue; await p.waitForTimeout(20); const a = await caret(p); await toggle(p); const y = a.text ? await at(p, a.text.slice(0, 12)) : 1; if (y === null || y < 0) hidden.push([a.line, y]); await toggle(p); const b = await caret(p); if (a.line !== b.line || a.ch !== b.ch) bad.push([a.line, b.line]); await p.evaluate(a => { editor.setCursor({ line: a.line, ch: a.ch }); editor.focus(); }, a); }
    t.check(`${name}: nothing touched: a cursor on the top line of the view stays there`, !bad.length, JSON.stringify(bad));
    t.check(`${name}: and Preview shows that line`, !hidden.length, JSON.stringify(hidden));
    // The end of a paragraph longer than the screen, at the top of Edit: Preview shows that end, not the paragraph's start.
    await H.preview(p, 'Tall.md'); await toggle(p); await goTo(p, 'the very last words.'); await p.evaluate(() => editor.scrollTo(null, editor.charCoords(editor.getCursor(), 'local').top - 40)); await p.waitForTimeout(40); await toggle(p);
    const end = await p.evaluate(() => { const n = [...document.querySelectorAll('#pin-list p')].find(e => /the very last words/.test(e.textContent)).firstChild, r = document.createRange(), i = n.data.indexOf('the very last words'); r.setStart(n, i); r.setEnd(n, i + 19); const b = document.getElementById('preview').getBoundingClientRect(), q = r.getBoundingClientRect(); return [Math.round(q.top - b.top), Math.round(b.height)]; });
    t.check(`${name}: the end of a very long paragraph shows, when that is where you were`, end[0] >= 0 && end[0] < end[1] - 20, JSON.stringify(end));
    // The middle of a long paragraph, whose start is above the screen, comes back to the pixel.
    await p.evaluate(() => { document.getElementById('preview').scrollTop = 333; }); await p.waitForTimeout(60); await p.evaluate(() => openFile('L.md')); await p.waitForFunction(() => current?.path === 'L.md' && !openingPath); await p.evaluate(() => openFile('Tall.md')); await p.waitForFunction(() => current?.path === 'Tall.md' && !openingPath); await p.waitForTimeout(60);
    const back = await p.evaluate(() => document.getElementById('preview').scrollTop); t.check(`${name}: the middle of one comes back as it was`, near(back, 333, 6), String(back));
    await p.click('#btn-preview'); await p.evaluate(() => { document.getElementById('preview').scrollTop += 6; }); await toggle(p); await toggle(p);
    // What was just written shows in Preview, also at the very top.
    const shows = text => p.evaluate(text => { const b = document.getElementById('preview').getBoundingClientRect(), r = [...document.querySelectorAll('#pin-list h1,#pin-list h2')].find(e => e.textContent.startsWith(text)).getBoundingClientRect(); return Math.round(r.top - b.top); }, text);
    await H.preview(p, 'Title.md'); await toggle(p); await goTo(p, '# Garden plan'); await p.keyboard.type(' x'); await toggle(p); let y = await shows('Garden plan'); t.check(`${name}: a title just changed shows in Preview`, y >= 0, String(y));
    await H.preview(p, 'Part.md'); await toggle(p); await p.evaluate(() => { const n = editor.getValue().split('\n').indexOf('## This spring'); editor.setCursor({ line: n, ch: 14 }); editor.scrollTo(null, editor.charCoords({ line: n, ch: 0 }, 'local').top - 2); editor.focus(); }); await p.keyboard.type(' x'); await toggle(p); y = await shows('This spring'); t.check(`${name}: so does a heading at the top of the view, far down`, y >= 0 && y < 300, String(y));
    await c.close();
  }
  { // Tasks above the place cleared: the note comes back as it was then, not as it was before.
    const { c, p } = await start({ 'Jobs.md': '# Jobs\n\n' + Array.from({ length: 90 }, (_, i) => i < 30 ? `- [x] job number ${i + 1}, done long ago but written down at some length` : `- [ ] job number ${i + 1}`).join('\n') + '\n\n' + 'Words.\n\n'.repeat(60), 'Other.md': '# Other\n' }, {}, 'Jobs.md'); await p.addStyleTag({ content: '#preview,#preview *{overflow-anchor:none !important}' }); await scrollTo(p, 'job number 50', 100);   // as in Safari
    const visit = async () => { await p.evaluate(() => openFile('Other.md')); await p.waitForFunction(() => current?.path === 'Other.md' && !openingPath); await p.evaluate(() => openFile('Jobs.md')); await p.waitForFunction(() => current?.path === 'Jobs.md' && !openingPath); await p.waitForTimeout(60); };
    await visit(); await p.evaluate(() => { document.querySelector('.clear-done').click(); }); await saved(p); await p.waitForTimeout(60); const top = await p.evaluate(() => { const b = document.getElementById('preview').getBoundingClientRect().top; return [...document.querySelectorAll('#pin-list li')].find(l => l.getBoundingClientRect().top > b).querySelector('input').getAttribute('aria-label'); }), y = await at(p, top); await visit();
    t.check('after tasks above were cleared, the note comes back as it was left', near(await at(p, top), y, 6), JSON.stringify([top, y, await at(p, top)])); await c.close();
  }
  for (const asleep of [false, true]) { // Signed out and in again as someone else in one tab: another tab, still open, writes none of the first person's names back.
    const gh = H.fakeGitHub({ files: { 'Private diary.md': '# Diary\n\n' + 'Words.\n\n'.repeat(80), 'Other.md': '# Other\n' } }), c = await H.context(gh), p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);
    if (asleep) await c.addInitScript(() => { addEventListener('storage', e => { e.stopImmediatePropagation(); }, true); });   // a phone tells a tab in the background nothing
    const q = await H.page(c); q.setDefaultTimeout(8000); await q.waitForFunction(() => treeState === 'ok' && !pinScanning); await q.evaluate(() => openFile('Private diary.md')); await q.waitForFunction(() => current?.path === 'Private diary.md' && !openingPath);
    await p.click('#btn-settings'); await H.settle(p, 200); await p.click('#f-forget'); await H.settle(p, 600); await p.waitForFunction(() => typeof signedIn === 'function' && !signedIn()); await p.click('#f-signin'); await p.waitForFunction(() => typeof signedIn === 'function' && signedIn(), null, { timeout: 10000 }); await H.settle(p, 400);
    await q.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await H.settle(p, 200); await q.close({ runBeforeUnload: false }); await H.settle(p, 200);
    const kept = await p.evaluate(() => JSON.stringify(Object.entries(localStorage))); t.check(`after another sign-in, a tab left open${asleep ? ', and asleep meanwhile,' : ''} writes none of the first person’s names back`, !/Private diary/.test(kept), kept.slice(0, 300)); await c.close();
  }
  { // Big notes whose words show otherwise than they are written: the place is still found at once.
    const fill = f => { let s = ''; for (let i = 0; s.length < 150 * 1024; i++) s += f(i); return s; }, big = { 'Second.md': '# M\n\n' + fill(i => `- item ${i}\n  more\n`), 'Quotes.md': '# C\n\n' + fill(i => `> **Anna** 10:${i % 60}\n> Yes ${i}\n> See you\n\n`), 'Signs.md': '# E\n\n' + fill(i => `Q&amp;A ${i} &lt;b&gt; &amp; more\n\n`), 'Slashes.md': '# X\n\n' + fill(i => `\\* note ${i} \\_ here\n\n`), 'Coded.md': '# Z\n\n' + fill(i => `item ${i} &#120;\n\n`), 'Comment.md': '# Y\n\nBefore.\n\n<!-- ' + 'hidden words '.repeat(3000) + '-->\n\n' + Array.from({ length: 60 }, (_, i) => `## Part ${i}\n\nWords of part ${i}.\n\n`).join('') };
    const { c, p } = await start({ ...big, 'Other.md': '# Other\n' }, {}, 'Other.md'); const slow = [], lost = [];
    for (const path of Object.keys(big)) { await p.evaluate(path => openFile(path), path); await p.waitForFunction(path => current?.path === path && !openingPath, path, { timeout: 20000 }); const ms = await p.evaluate(() => { const text = editor.getValue(), at = performance.now(); previewMap(text, text.length / 2, true); return Math.round(performance.now() - at); }); if (ms > 250) slow.push([path, ms]);
      const find = { 'Second.md': ['- item 900\n', 'item 900'], 'Quotes.md': ['> Yes 900\n', 'Yes 900'], 'Signs.md': ['Q&amp;A 900 ', 'Q&A 900 '], 'Slashes.md': ['\\* note 900 ', '* note 900 '] }[path];
      if (find) { const off = await p.evaluate(([src, shown]) => { const text = editor.getValue(), w = document.createTreeWalker(document.getElementById('pin-list'), NodeFilter.SHOW_TEXT), box = document.getElementById('preview'); let n; while ((n = w.nextNode()) && !n.data.includes(shown)); const r = document.createRange(); r.selectNodeContents(n); return Math.round(previewMap(text, text.indexOf(src) + 2, true)[0] - (r.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop)); }, find); if (Math.abs(off) > 40) lost.push([path, off]); } }
    t.check('big notes: finding the place takes no time to speak of', !slow.length, JSON.stringify(slow));
    t.check('and it is found where words show otherwise than they are written', !lost.length, JSON.stringify(lost));
    const off = await p.evaluate(() => { const text = editor.getValue(), h = [...document.querySelectorAll('#pin-list h2')].find(h => h.textContent === 'Part 50'), box = document.getElementById('preview'); return Math.round(previewMap(text, text.indexOf('## Part 50\n') + 3, true)[0] - (h.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop)); });
    t.check('and a long comment, which shows nowhere, does not lose it', Math.abs(off) < 12, String(off)); await c.close();
  }
  for (const anchor of ['auto', 'none']) { // Photos above the place arrive after it was found. Safari does not hold the page still as they do. https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-anchor
    const DAYS = '# Trip\n\n' + Array.from({ length: 16 }, (_, i) => `## Day ${i + 1}\n\n![Photo ${i + 1}](pic.png)\n\n${`On day ${i + 1} we walked along the river. `.repeat(6)}\n`).join('\n');
    const gh = H.fakeGitHub({ files: { 'Trip.md': DAYS, 'Other.md': '# Other\n', 'pic.png': PNG }, raw: { 'pic.png': true } }), c = await H.context(gh, PHONE), modes = await H.realEditor(c); await c.route('**/contents/pic.png**', async r => { await new Promise(d => setTimeout(d, 400)); return r.fallback(); });
    const p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await p.addStyleTag({ content: `#preview,#preview *{overflow-anchor:${anchor} !important}` });
    const photos = () => p.waitForFunction(() => document.querySelectorAll('#pin-list img').length === 16 && [...document.querySelectorAll('#pin-list img')].every(i => i.complete && i.naturalWidth)).then(() => p.waitForTimeout(80));
    await H.preview(p, 'Trip.md'); await photos(); await scrollTo(p, 'Day 10'); const seen = [];
    for (let i = 0; i < 2; i++) { await p.evaluate(() => openFile('Other.md')); await p.waitForFunction(() => current?.path === 'Other.md' && !openingPath); await p.evaluate(() => openFile('Trip.md')); await p.waitForFunction(() => current?.path === 'Trip.md' && !openingPath); await photos(); seen.push(await at(p, 'Day 10')); }
    t.check(`photos that load late do not move the place (${anchor === 'none' ? 'as in Safari' : 'as in Chrome'})`, seen.every(y => near(y, 60, 8)), JSON.stringify(seen));
    await p.evaluate(() => { previewView(false); const n = editor.getValue().split('\n').findIndex(l => l.startsWith('On day 12')); editor.setCursor({ line: n, ch: 999 }); editor.scrollIntoView(null, 200); editor.focus(); }); await p.waitForTimeout(60);
    const a = await caret(p); await p.click('#btn-preview'); await photos(); await p.click('#btn-preview'); await p.waitForTimeout(80); const b = await caret(p);
    t.check(`nor the cursor (${anchor})`, a.line === b.line && a.ch === b.ch && b.shown, JSON.stringify([a.line, a.ch, b.line, b.ch, b.shown]));
    // Scrolled by hand while they load: nobody pulls the page back.
    await p.evaluate(() => { previewView(true); document.getElementById('preview').scrollTop = 200; }); await photos(); const free = await p.evaluate(() => document.getElementById('preview').scrollTop);
    if (anchor === 'none') t.check('and a page scrolled meanwhile is left alone', free === 200, String(free));
    await c.close();
  }
  { // A box ticked below photos: they are drawn again, not loaded again, and the page stays where it was.
    const TRIP = '# Trip\n\n' + Array.from({ length: 12 }, (_, i) => `![Photo ${i + 1}](pic${i % 3}.png)\n\nOn day ${i + 1} we walked.\n`).join('\n') + '\n## Jobs\n\n' + Array.from({ length: 40 }, (_, i) => `- [ ] job number ${i + 1}`).join('\n') + '\n';
    const gh = H.fakeGitHub({ files: { 'Trip.md': TRIP, 'pic0.png': PNG, 'pic1.png': PNG, 'pic2.png': PNG }, raw: { 'pic0.png': true, 'pic1.png': true, 'pic2.png': true } }), c = await H.context(gh, PHONE); let reads = 0; await c.route('**/contents/pic*', async r => { reads++; await new Promise(d => setTimeout(d, 150)); return r.fallback(); });
    const p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await p.addStyleTag({ content: '#preview,#preview *{overflow-anchor:none !important}' });
    const photos = () => p.waitForFunction(() => document.querySelectorAll('#pin-list img').length === 12 && [...document.querySelectorAll('#pin-list img')].every(i => i.complete && i.naturalWidth)).then(() => p.waitForTimeout(80)), box = p.getByRole('checkbox', { name: 'job number 20', exact: true }), top = () => box.evaluate(b => Math.round(b.getBoundingClientRect().top - document.getElementById('preview').getBoundingClientRect().top));   // the line above the note can grow by a row ("Last saved…")
    await H.preview(p, 'Trip.md'); await photos(); await box.evaluate(b => { document.getElementById('preview').scrollTop += b.getBoundingClientRect().top - 300; }); await p.waitForTimeout(60);
    const seen = [await top()]; await box.click(); seen.push(await top()); await p.waitForTimeout(60); seen.push(await top()); await saved(p); await photos(); seen.push(await top());
    t.check('a box ticked below photos: the page does not move', seen.every(y => near(y, seen[0], 2)), JSON.stringify(seen));
    await p.click('#btn-preview'); await p.waitForTimeout(100); await p.click('#btn-preview'); await photos(); t.check('nor does a look at Edit, and no photo is loaded twice', near(await top(), seen[0], 4) && reads === 3, JSON.stringify([await top(), reads]));
    gh.files['pic1.png'] = PNG + ' '; gh.touch('agent'); await p.evaluate(() => refreshTree()); await p.waitForFunction(old => files.find(f => f.path === 'pic1.png').sha !== old, await p.evaluate(() => null)); await H.settle(p, 300); await p.evaluate(() => openFile('Trip.md')); await p.waitForFunction(() => !openingPath); await photos();
    t.check('a photo that has changed is', reads === 4, String(reads)); await c.close();
  }
  { // The open note opened again on a slow network, and a box ticked before the answer.
    let wait = 0; const gh = H.fakeGitHub({ files: { 'Jobs.md': '# Jobs\n\n- [ ] buy milk\n- [ ] call Ana\n', 'Long.md': LONG, 'Other.md': '# Other\n' } }), c = await H.context(gh);
    await c.route(/\/contents\/Jobs\.md/, async r => { if (r.request().method() !== 'GET' || !wait) return r.fallback(); const ms = wait, body = gh.files['Jobs.md']; wait = 0; await new Promise(d => setTimeout(d, ms)); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ type: 'file', encoding: 'base64', path: 'Jobs.md', name: 'Jobs.md', size: body.length, sha: old, content: Buffer.from(body).toString('base64') }) }); });
    const p = await H.page(c); p.setDefaultTimeout(6000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.preview(p, 'Jobs.md'); const old = await p.evaluate(() => current.sha); wait = 900;
    await p.evaluate(() => { openFile('Jobs.md'); }); await p.waitForTimeout(100); await H.tick(p, 'buy milk'); await p.waitForTimeout(1300); await p.waitForFunction(() => !openingPath);
    const ticked = await p.locator('#pin-list input[type=checkbox]').first().isChecked(); await H.tick(p, 'call Ana'); await H.settle(p, 200); await saved(p);
    t.check('a box ticked while the note is read again stays ticked, and so does the next', ticked && gh.files['Jobs.md'] === '# Jobs\n\n- [x] buy milk\n- [x] call Ana\n' && !/onflict/.test(await H.status(p)), JSON.stringify([ticked, gh.files['Jobs.md'], await H.status(p)]));
    await H.preview(p, 'Long.md'); await scrollTo(p, 'Part 25'); await p.evaluate(() => startNote('Other.md')); await p.waitForFunction(() => current?.path === 'Other.md' && !openingPath); await p.evaluate(() => openFile('Long.md')); await p.waitForFunction(() => current?.path === 'Long.md' && !openingPath); await p.waitForTimeout(60);
    t.check('a new note given the name of one that exists: the note left keeps its place', near(await at(p, 'Part 25'), 60, 6), String(await at(p, 'Part 25'))); await c.close();
  }
}
/* The cursor out of sight. The library draws only the lines around what shows; when the one with the cursor goes, the browser puts its own
   cursor at the start of the first line still drawn, and the next words land there: in front of the "---", say (review of N61, 2026-12-24). */
{
  const log = FRONT + '# Log\n\n' + Array.from({ length: 70 }, (_, i) => `- thing number ${i + 1} that was done`).join('\n') + '\n';
  const huge = FRONT + '# Huge\n\n' + Array.from({ length: 260 }, (_, i) => `## Part ${i + 1}\n\n${`Words of part ${i + 1}, to read and to scroll past. `.repeat(5)}\n\n`).join('');
  for (const [name, opts] of [['computer', {}], ['phone', { viewport: { width: 390, height: 760 }, touch: true }]]) {
    const gh = H.fakeGitHub({ files: { 'Log.md': log, 'Long.md': LONG, 'Huge.md': huge } }), c = await H.context(gh, opts), modes = await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(6000);
    await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);
    const cursorAt = (words, by = 0) => p.evaluate(([words, by]) => { const i = editor.getValue().indexOf(words) + words.length + by; editor.focus(); caret(i); editor.scrollIntoView(null); }, [words, by]), saved = () => p.waitForFunction(() => !saving && !dirty(), null, { timeout: 8000 });

    await H.preview(p, 'Log.md'); await toggle(p); await cursorAt('thing number 70 that was done'); await p.keyboard.type(', by Ana'); await p.click('#btn-save'); await saved();
    await p.evaluate(() => { editor.scrollTo(null, 0); }); await H.settle(p, 300); await toggle(p); await toggle(p); await H.settle(p, 300);
    const where = await caret(p); await p.keyboard.type(' Buy milk.'); await H.settle(p, 300); await p.click('#btn-save'); await saved();
    t.check(`${name}: written at the end, scrolled to the top, a look at Preview and back: what is typed next lands on screen, after the properties`, gh.files['Log.md'].startsWith(FRONT) && gh.files['Log.md'].includes(', by Ana\n') && gh.files['Log.md'].includes(' Buy milk.') && where.shown, JSON.stringify([where, gh.files['Log.md'].slice(0, 90)]));

    if (name === 'computer') {
      await H.preview(p, 'Long.md'); await toggle(p); await cursorAt('## Part 30'); await p.keyboard.type(' (mine)'); await p.mouse.move(700, 400);
      for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, -500); await p.waitForTimeout(30); } await p.waitForTimeout(500);
      await p.keyboard.type(' and more'); await H.settle(p, 300);
      t.check(`${name}: wheeled away from the cursor, then typed: the words go on where they were`, (await p.evaluate(() => editor.getValue())).includes('## Part 30 (mine) and more\n'), (await p.evaluate(() => editor.getValue())).slice(0, 80));
      await p.click('#btn-save'); await saved();
      // Too long to draw whole: the editor lets go of the keys, and the next one brings the cursor back.
      // (changeGeneration(true) ends the undo step: words typed within 1.25 s would join it. https://codemirror.net/5/doc/manual.html#changeGeneration)
      await H.preview(p, 'Huge.md'); await toggle(p); await cursorAt('## Part 200'); await p.keyboard.type(' (mine)'); await p.click('#btn-save'); await saved(); await p.evaluate(() => { editor.changeGeneration(true); }); await cursorAt('## Part 200 (mine)'); await p.mouse.move(700, 400); await p.waitForTimeout(150);
      const before = await p.evaluate(() => editor.getValue()); for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, -900); await p.waitForTimeout(30); } await p.waitForTimeout(500);
      t.check(`${name}: (the cursor is out of sight, and not drawn)`, await p.evaluate(() => editor.getViewport().to < editor.getCursor().line), await p.evaluate(() => JSON.stringify([editor.getViewport(), editor.getCursor().line])));
      const shown = () => p.evaluate(() => { const r = editor.cursorCoords(null, 'window'), b = editor.getWrapperElement().getBoundingClientRect(); return editor.hasFocus() && r.top >= b.top && r.bottom <= b.bottom; }), wheel = async by => { await p.mouse.move(700, 400); for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, by); await p.waitForTimeout(30); } await p.waitForTimeout(400); };
      await p.keyboard.type(' and more'); await H.settle(p, 300); const after = await p.evaluate(() => editor.getValue());
      t.check(`${name}: in a very long note too the words go on where they were, and nowhere else`, after === before.replace('## Part 200 (mine)', '## Part 200 (mine) and more') && await shown(), after === before ? 'nowhere' : after.slice(0, 60));
      await wheel(-900); await p.keyboard.press('Backspace'); await H.settle(p, 200); await wheel(-900); await p.keyboard.press('Enter'); await H.settle(p, 200); t.check(`${name}: Backspace and Enter act there too`, (await p.evaluate(() => editor.getValue())) === after.replace('(mine) and more', '(mine) and mor\n') && await shown(), (await p.evaluate(() => editor.getValue())).slice(0, 60));
      await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await H.settle(p, 100); await wheel(-900); await p.keyboard.press('Control+z'); await H.settle(p, 200); t.check(`${name}: Undo after scrolling away works`, (await p.evaluate(() => editor.getValue())) === before && await shown(), (await p.evaluate(() => editor.getValue())).slice(0, 60));
      await p.keyboard.press('Control+a'); await wheel(-900); await c.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {}); await p.evaluate(() => { addEventListener('copy', e => { window.put = e.clipboardData.getData('text/plain'); }, { once: true }); }); await p.keyboard.press('Control+c'); await H.settle(p, 200); const copied = await p.evaluate(own => own ? navigator.clipboard.readText() : window.put, H.engine() === 'chromium').catch(e => String(e));   /* Safari's engine lets no page read the clipboard: there, what the editor puts on it */ t.check(`${name}: all of it selected, scrolled, copied: all of it is copied`, copied.replace(/\r\n/g, '\n') === before, copied.length + ' of ' + before.length);
      await p.click('#btn-save').catch(() => {}); await p.waitForFunction(() => !saving && !dirty()); await cursorAt('## Part 200 (mine)'); await p.waitForTimeout(100); await wheel(-900); await p.evaluate(() => openFile('Log.md')); await p.waitForFunction(() => current?.path === 'Log.md' && !openingPath); await toggle(p).catch(() => {}); await p.evaluate(() => { document.activeElement?.blur(); getSelection().removeAllRanges(); /* as a tap elsewhere does: Safari's engine types where the selection is */ }); const other = await p.evaluate(() => editor.getValue());
      await p.keyboard.type('stray'); await H.settle(p, 200); t.check(`${name}: another note opened meanwhile: nothing is typed into that one`, (await p.evaluate(() => editor.getValue())) === other);
      await p.evaluate(() => openFile('Huge.md')); await p.waitForFunction(() => current?.path === 'Huge.md' && !openingPath); await toggle(p); await cursorAt('## Part 200 (mine)'); await p.waitForTimeout(100); await wheel(-900); await p.focus('#filter'); await p.keyboard.type('log'); t.check(`${name}: and what is typed in a field stays there`, await p.inputValue('#filter') === 'log' && (await p.evaluate(() => editor.getValue())) === before); await p.fill('#filter', ''); await p.evaluate(() => { editor.focus(); }); await cursorAt('## Part 200 (mine)'); await p.waitForTimeout(100); await wheel(-900); await toggle(p); await p.evaluate(() => { document.activeElement.blur(); }); await p.keyboard.press('Backspace'); await p.keyboard.press('Enter'); await H.settle(p, 100); t.check(`${name}: nor does a key pressed in Preview change the note`, await p.evaluate(() => inPreview() && document.activeElement === document.body) && (await p.evaluate(() => editor.getValue())) === before); await toggle(p);
    }
    t.check(`${name}: no page errors`, p.errors.length === 0, p.errors.join(' | ')); await c.close();
  }
}

/* Preview drawn again with another text: what is being read stays where it is on the screen (review of N61, 2026-12-24). In Safari too, which
   does not hold a page still by itself (overflow-anchor). https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-anchor */
for (const [name, opts] of [['computer', {}], ['phone', { viewport: { width: 390, height: 760 }, touch: true }]]) {
  const JOBS = '# Jobs\n\n' + Array.from({ length: 12 }, (_, i) => `Some words of part ${i + 1}, long enough to fill a line or two on a phone, and then a little more.\n`).join('\n') + '\n' + Array.from({ length: 50 }, (_, i) => `- [${i < 18 ? 'x' : ' '}] job number ${i + 1}`).join('\n') + '\n\nThe end.\n';
  const gh = H.fakeGitHub({ files: { 'Jobs.md': JOBS, 'Fold.md': '# Fold\n\n> [!todo]- To do\n> - [ ] task a\n> - [ ] task b\n\nwords\n', 'Other.md': '# Other\n' } }), c = await H.context(gh, opts), modes = await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(6000);
  await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await p.addStyleTag({ content: '#preview,#preview *{overflow-anchor:none !important}' });
  const agent = change => { gh.files['Jobs.md'] = change(gh.files['Jobs.md']); gh.touch('agent'); }, top3 = s => s.replace('# Jobs\n', '# Jobs\n\nThree new.\n\nParagraphs at.\n\nThe top of it.\n'), done = () => p.waitForFunction(() => !saving && !Object.keys(pinBusy).length && !Object.keys(pinReloading).length && !openingPath);
  const fresh = async () => { gh.files['Jobs.md'] = JOBS; gh.touch('agent'); await p.evaluate(() => { written = pathMap(); return refreshTree(); }); /* half a minute later: a version just replaced here is no news (N326) */ await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await p.evaluate(() => openFile('Other.md')); await p.waitForFunction(() => current?.path === 'Other.md'); await p.evaluate(() => { ui.spots = {}; }); await H.preview(p, 'Jobs.md'); await H.settle(p, 200); };
  const stays = async (what, words, act) => { await fresh(); await scrollTo(p, words, 250); const was = await at(p, words); await act(); await done(); await H.settle(p, 300); const now = await at(p, words); t.check(`${name}: ${what}: the words stay where they are`, was !== null && near(was, now, 1), `${was} then ${now}`); };
  await stays('the star', 'job number 25', () => p.click('#btn-pin'));
  await stays('a tag added', 'job number 25', () => p.evaluate(() => { editTag('garden'); saveCurrent(); }));
  await stays('a save merged with new lines at the top', 'job number 25', async () => { agent(top3); await p.click('#btn-pin'); });
  await stays('a tick merged with new lines at the top', 'job number 25', async () => { agent(top3); await H.tick(p, 'job number 24'); });
  await stays('a tick that is refused', 'job number 25', async () => { agent(s => top3(s).replace('job number 23', 'job number 23, changed')); await H.tick(p, 'job number 23'); });
  await stays('a newer version', 'job number 25', async () => { agent(top3); await p.evaluate(() => refreshTree()); await p.waitForFunction(() => current.saved.includes('Three new')); });
  await stays('many done tasks above cleared away', 'job number 27', () => p.evaluate(() => document.querySelector('.clear-done').click()));
  await stays('a task above it removed', 'job number 25', () => p.evaluate(() => document.querySelector('[aria-label="Remove task: job number 3"]').click()));
  { const [bar, pane] = await p.evaluate(() => ['pin-undo', 'preview'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.top, r.bottom]; })); t.check(`${name}: and Undo is at the foot of what shows`, bar[0] > pane[1] - 80 && bar[1] <= pane[1] + 1, JSON.stringify([bar, pane])); }
  await stays('an old version put back', 'job number 25', async () => { agent(top3); await p.evaluate(() => refreshTree()); await p.waitForFunction(() => current.saved.includes('Three new')); await scrollTo(p, 'job number 25', 250); await H.noteAction(p, '#btn-history'); await p.waitForSelector('#history details'); await p.locator('#history details').nth(1).locator('summary').click(); await p.locator('#history').getByRole('button', { name: /Restore/ }).first().click(); await p.waitForTimeout(200); });
  // At the very top, too: the next tap must not land on another box.
  await fresh(); { const was = await at(p, 'Some words of part 2'); agent(top3); await p.evaluate(() => refreshTree()); await p.waitForFunction(() => current.saved.includes('Three new')); await H.settle(p, 200); const now = await at(p, 'Some words of part 2'); t.check(`${name}: at the top of the note as well`, near(was, now, 1), `${was} then ${now}`); }
  // The words read are gone themselves: the ones beside them stay.
  await fresh(); await scrollTo(p, 'job number 25', 250); { const was = await at(p, 'job number 24'); agent(s => top3(s).replace('- [ ] job number 25\n', '')); await p.evaluate(() => refreshTree()); await p.waitForFunction(() => current.saved.includes('Three new')); await H.settle(p, 200); const now = await at(p, 'job number 24'); t.check(`${name}: when the very words are gone, the ones before them stay`, near(was, now, 1), `${was} then ${now}`); }
  // A callout someone folded open stays open.
  await H.preview(p, 'Fold.md'); await p.click('#preview summary'); await H.tick(p, 'task a'); await done(); await H.settle(p, 200);
  t.check(`${name}: a callout folded open stays open when a box in it is ticked`, await p.evaluate(() => document.querySelector('#preview details').open) && /- \[x\] task a/.test(gh.files['Fold.md'])); await p.click('#preview summary'); await p.evaluate(() => togglePin()); await done(); t.check(`${name}: and a closed one closed`, !await p.evaluate(() => document.querySelector('#preview details').open));
  // In Edit, far from the cursor.
  await fresh(); await H.edit(p); await p.evaluate(() => { editor.focus(); editor.setCursor({ line: 2, ch: 0 }); const n = editor.getValue().split('\n').findIndex(l => l.includes('job number 40')); editor.scrollTo(null, editor.charCoords({ line: n, ch: 0 }, 'local').top - 200); }); await H.settle(p, 200);
  { const was = await at(p, 'job number 40'); await p.evaluate(() => editTag('garden')); await H.settle(p, 300); const now = await at(p, 'job number 40'); t.check(`${name}: a tag added in Edit far from the cursor: the page stays`, was !== null && near(was, now, 2), `${was} then ${now}`); }
  t.check(`${name}: no page errors`, p.errors.filter(e => !/409/.test(e)).length === 0, p.errors.join(' | ')); await c.close();
}
{ // Photos that arrive while the note is read.
  const TRIP = '# Trip\n\n' + Array.from({ length: 14 }, (_, i) => `![Photo ${i + 1}](pic${i}.png)\n\nOn day ${i + 1} we walked along the river, and back again before the rain came in from the sea.\n\nThen day ${i + 1} was over.\n`).join('\n') + '\n> [!note]- Costs\n> - bus and boat\n\nLast words.\n';
  const pics = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`pic${i}.png`, PNG + ' '.repeat(i)])), gh = H.fakeGitHub({ files: { 'Trip.md': TRIP, 'Other.md': '# Other\n', ...pics }, raw: Object.fromEntries(Object.keys(pics).map(k => [k, true])) });
  for (const [name, opts] of [['computer', {}], ['phone', { viewport: { width: 390, height: 760 }, touch: true }]]) {
    const c = await H.context(gh, opts), gates = {}; await c.route(/\/contents\/pic\d+\.png/, async r => { const n = +/pic(\d+)/.exec(r.request().url())[1]; await new Promise(d => { gates[n] = d; }); return r.fallback(); });
    const p = await H.page(c); p.setDefaultTimeout(6000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.preview(p, 'Trip.md'); await H.settle(p, 200); const seen = [], put = [];
    const arrive = async n => { for (let i = 0; i < 40 && !gates[n]; i++) await p.waitForTimeout(25); gates[n]?.(); await p.waitForFunction(n => [...document.querySelectorAll('#pin-list img')].some(i => i.alt === 'Photo ' + (n + 1) && i.naturalWidth), n); await H.settle(p, 60); };
    await scrollTo(p, 'On day 9', 200).catch(() => {}); await p.evaluate(() => { const box = document.getElementById('preview'), el = [...document.querySelectorAll('#pin-list p')].find(x => x.textContent.startsWith('On day 9')); box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 200; }); await H.settle(p, 60);
    seen.push(await at(p, 'On day 9')); for (const n of [0, 2, 1, 3, 4]) { await arrive(n); seen.push(await at(p, 'On day 9')); }
    t.check(`${name}: photos that arrive above what is being read do not move it`, seen.every(y => near(y, seen[0], 1)), JSON.stringify(seen)); await p.evaluate(() => { document.getElementById('preview').scrollTop = 0; }); await c.close();
  }
  // The end of the note put back in place, its photos still on their way, and a callout folded open there.
  const c = await H.context(gh, { viewport: { width: 390, height: 760 }, touch: true }), gates = {}; let open = true; await c.route(/\/contents\/pic\d+\.png/, async r => { const n = +/pic(\d+)/.exec(r.request().url())[1]; if (!open) await new Promise(d => { gates[n] = d; }); return r.fallback(); });
  const p = await H.page(c); p.setDefaultTimeout(6000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await p.evaluate(() => { ui.spots = { [draftKey('Trip.md')]: 1e6 }; ui.tabs = ui.tabs; }); open = false;
  await p.evaluate(() => openFile('Other.md')); await p.waitForFunction(() => current?.path === 'Other.md'); await H.preview(p, 'Trip.md'); await p.evaluate(() => { const t = editor.getValue(); showSpot({ at: t.length + .5, y: 500, text: t }); }); await H.settle(p, 100);   // 500 of the 544 there are above the bar (N66)
  await p.click('#preview summary'); await H.settle(p, 100); const was = await at(p, 'bus and boat'); for (let i = 0; i < 40 && !gates[0]; i++) await p.waitForTimeout(25); gates[0]?.(); await p.waitForFunction(() => document.querySelectorAll('#pin-list img').length > 0); await H.settle(p, 200); const now = await at(p, 'bus and boat');
  t.check('a callout folded open while photos load stays under the finger', was !== null && near(was, now, 2), `${was} then ${now}`); await c.close();
}

await H.stop(); t.finish();
