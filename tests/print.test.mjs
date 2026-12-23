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
  t.check(`${name}: afterwards the copy is gone from the page and the title is back`, await p.evaluate(() => !document.getElementById('print-text').textContent && document.title === 'Padgit'));
  t.check(`${name}: printing changed nothing in the note`, await H.editorValue(p) === long + 'typed, not saved yet\n' && gh.commits.length === 0);
  await c.close();
}
await H.stop(); t.finish();
