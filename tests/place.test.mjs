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

for (const [name, opts] of [['computer', {}], ['phone', { viewport: { width: 390, height: 760 }, touch: true }]]) {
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
    return [...document.querySelectorAll('#pin-list h2')].map(h => { const at = from = text.indexOf('## ' + h.textContent, from) + 3, r = document.createRange(); r.selectNodeContents(h.firstChild); const y = r.getBoundingClientRect().top - top; return [h.textContent, Math.round(previewMap(text, at, true) - y), Math.round(previewMap(text, y) - at)]; });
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
await H.stop(); t.finish();
