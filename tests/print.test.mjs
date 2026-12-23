/* Printing (and Save as PDF): the whole note over as many pages as it needs, without the app's
   bars, dark on white in either theme. Found in the UX review of 2026-12-23: a long note came
   out as one page, cut off, with the header, tabs and status line on it. */
import * as H from './harness.mjs';
const t = H.suite('print'); await H.start();

const long = '---\ntags: [guide]\n---\n# Field guide\n\n' + Array.from({ length: 40 }, (_, i) =>
  `## Part ${i + 1}\n\n${'Plants settle best when the ground is worked in autumn. '.repeat(6)}\n\n- [ ] task ${i + 1}\n`).join('\n') + '\n## The very end\n\nLast words.\n';
const gh = H.fakeGitHub({ files: { 'Guide.md': long, 'plain.txt': long } });
const shown = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].some(e => e.getClientRects().length), sel);
// Pages in a printed PDF (Chromium only prints to a file).
const pages = async p => H.engine() === 'chromium' ? ((await p.pdf({ format: 'A4' })).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length : null;
const luminance = c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

for (const [name, opts] of [['computer', {}], ['phone', { viewport: { width: 390, height: 844 }, touch: true }]]) {
  const c = await H.context(gh, opts), p = await H.page(c); p.setDefaultTimeout(5000);
  await H.signIn(p); await p.waitForFunction(() => treeState === 'ok');
  await H.preview(p, 'Guide.md'); await H.settle(p, 300);
  await p.emulateMedia({ media: 'print' });
  const end = await p.evaluate(() => {
    const h = [...document.querySelectorAll('#pin-list h2')].pop(), r = h.getBoundingClientRect(), d = document.documentElement;
    return { text: h.textContent, bottom: r.bottom + scrollY, page: d.scrollHeight, wide: d.scrollWidth <= innerWidth + 1 };
  });
  t.check(`${name}: the last heading is on the printed page, not cut off`, end.text === 'The very end' && end.page >= end.bottom && end.page > 3000, JSON.stringify(end));
  t.check(`${name}: nothing runs off the side`, end.wide);
  t.check(`${name}: the app's own bars are not printed`, !await shown(p, 'header, #sidebar, #note-tabs, #format-toolbar, #backlinks, #note-summary, .task-tools, .clear-done, #scrim'));
  t.check(`${name}: the note's text and its tick boxes are`, await shown(p, '#pin-list h1') && await shown(p, '#pin-list input[type=checkbox]'));
  await p.emulateMedia({ media: null });
  t.check(`${name}: on screen the bars are back`, await shown(p, 'header') && await shown(p, '#note-summary'));
  if (H.engine() === 'chromium') { const n = await pages(p); t.check(`${name}: a long note prints over several pages`, n >= 4, String(n)); }

  // Dark theme, chosen in the app or in the device: still dark words on white paper.
  for (const how of ['app', 'device']) {
    await p.evaluate(how => { if (how === 'app') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme; }, how);
    await p.emulateMedia({ colorScheme: how === 'device' ? 'dark' : 'light' });
    const dark = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    t.check(`${name}: setup: the ${how}'s dark theme is on`, luminance(dark) < 0.3, dark);
    await p.emulateMedia({ media: 'print' });
    const ink = await p.evaluate(() => [getComputedStyle(document.querySelector('#pin-list p')).color, getComputedStyle(document.body).backgroundColor]);
    t.check(`${name}: dark theme (${how}) prints dark on white`, luminance(ink[0]) < 0.3 && luminance(ink[1]) > 0.9, ink.join(' on '));
    await p.emulateMedia({ media: null });
  }
  await p.evaluate(() => { delete document.documentElement.dataset.theme; }); await p.emulateMedia({ colorScheme: 'light' });

  // From Edit (or a file with no Preview): the whole text, not only the lines on screen.
  await p.evaluate(() => previewView(false)); await H.setEditor(p, long + 'typed, not saved yet\n');
  await p.evaluate(() => dispatchEvent(new Event('beforeprint'))); await p.emulateMedia({ media: 'print' });
  const edit = await p.evaluate(() => {
    const el = document.getElementById('print-text'), r = el && el.getBoundingClientRect();
    return el && { all: el.textContent, page: document.documentElement.scrollHeight, bottom: r.bottom + scrollY, title: document.title };
  });
  t.check(`${name}: from Edit the whole text is printed, unsaved words too`, !!edit && edit.all === long + 'typed, not saved yet\n' && edit.page >= edit.bottom && edit.page > 3000, JSON.stringify(edit && { ...edit, all: edit.all.length }));
  t.check(`${name}: and not the editor beside it`, !await shown(p, '#editor-pane'));
  t.check(`${name}: the PDF is named after the note`, edit?.title === 'Guide', edit?.title);
  await p.emulateMedia({ media: null }); await p.evaluate(() => dispatchEvent(new Event('afterprint')));
  t.check(`${name}: afterwards the title is back and the copy does not show`, await p.evaluate(() => document.title === 'Padgit') && !await shown(p, '#print-text'));
  t.check(`${name}: printing changed nothing in the note`, await H.editorValue(p) === long + 'typed, not saved yet\n' && gh.commits.length === 0);
  await c.close();
}
{
  // Fresh review of N58: a folded callout was missing on paper without a word; and a copy left from an earlier print (a browser that
  // never says it has finished, or says so before it has drawn the page, as some versions of iOS do) must reach the right print only.
  const gh = H.fakeGitHub({ files: { 'Trip.md': '# Trip\n\n> [!note]- Booking\n> Reference 12345\n\n> [!tip]+ Open\n> Shown.\n\n==The blue tent==\n', 'Private.md': 'Private words\n', 'Shop.md': '# Shop\n\nMilk\n' } }), c = await H.context(gh), p = await H.page(c); p.setDefaultTimeout(5000);
  await H.signIn(p); await p.waitForFunction(() => treeState === 'ok'); await H.preview(p, 'Trip.md');
  const say = name => p.evaluate(name => dispatchEvent(new Event(name)), name), folds = () => p.$$eval('#pin-list details', d => d.map(x => x.open).join());
  t.check('setup: one callout is folded and one is open', await folds() === 'false,true', await folds());
  await say('beforeprint'); await p.emulateMedia({ media: 'print' });
  t.check('what a folded callout holds is printed too', await folds() === 'true,true' && await p.evaluate(() => [...document.querySelectorAll('#pin-list .callout-body')].every(b => b.getBoundingClientRect().height > 10)), await folds());
  t.check('a highlight keeps its colour on paper', await p.evaluate(() => { const s = getComputedStyle(document.querySelector('#pin-list mark')); return (s.printColorAdjust || s.webkitPrintColorAdjust) === 'exact'; }));
  await p.emulateMedia({ media: null }); await say('afterprint');
  t.check('and it is folded again on screen', await folds() === 'false,true', await folds());
  await p.evaluate(() => openFile('Private.md')); await p.waitForFunction(() => current?.path === 'Private.md'); await H.edit(p); await say('beforeprint'); await say('afterprint'); await p.emulateMedia({ media: 'print' });
  t.check('a print drawn after the browser said it had finished still has the text', await p.textContent('#print-text') === 'Private words\n' && await shown(p, '#print-text'));
  await p.emulateMedia({ media: null }); await say('beforeprint'); await H.preview(p, 'Shop.md'); await say('beforeprint'); await p.emulateMedia({ media: 'print' });
  t.check('the next note printed has none of the one before, nor its name', await p.textContent('#print-text') === '' && await p.title() === 'Shop', await p.title());
  await p.emulateMedia({ media: null }); await p.evaluate(() => { tabPaths().forEach(closeNoteTab); }); await p.waitForFunction(() => !current); await say('beforeprint');
  t.check('with no note open, the page is named after the app', await p.title() === 'Padgit', await p.title());
  t.check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}
await H.stop(); t.finish();
