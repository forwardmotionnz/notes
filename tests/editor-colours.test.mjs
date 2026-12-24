/* N59: the editor's colours, with the real CodeMirror and its Markdown mode. The library's own colours are made for a white page:
   on the dark one a list's text had a contrast of 1.8 to 4 against the 4.5 that small text needs (WCAG 1.4.3). */
import * as H from './harness.mjs';
const t = H.suite('editor-colours'); await H.start();
const NOTE = `---
pinned: true

tags: [garden, "to do"]
---
# Heading one
Text with **bold**, *italic*, ~~struck~~, \`code\`, [a link](https://example.org/a "its title"), <https://example.org/b> and https://example.org/c

Setext heading
---
## Two ##

- level one with *italic* and \`code\` and [a link](https://example.org/a)
  - level two **bold**
    - level three
      - level four
- [ ] a task to do
- [x] a task done
1. numbered

> a quote with **bold** and [a link](https://example.org)
>> a deeper quote

> [!todo] A callout
> - [ ] quoted task
> 1. [x] quoted and done

![a picture](pic.png) and [[A wikilink|shown so]] and [ref][id] and a footnote[^1]

***

<div class="box" data-x='1'>html &amp; more</div>

<div>half written</div oops>

\`\`\`html
<p id="x">fenced</p>
\`\`\`

    indented code

[id]: https://example.org/d "title"
[^1]: note
`;
const gh = H.fakeGitHub({ files: { 'All.md': NOTE, 'Rule.md': '---\nJust a line above.\n\nMore words.\n', 'Plain.md': '# Plain\n\n- item\n' } });
// Each piece of text in the editor with its colour, the background behind it, and the classes on it.
const pieces = p => p.evaluate(() => {
  const out = [], w = document.createTreeWalker(document.querySelector('.CodeMirror-code'), NodeFilter.SHOW_TEXT); let n;
  const rgb = c => { const s = document.createElement('canvas').getContext('2d'); s.fillStyle = c; s.fillRect(0, 0, 1, 1); return [...s.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const bg = lum(rgb(getComputedStyle(document.querySelector('.CodeMirror')).backgroundColor));
  while ((n = w.nextNode())) { if (!n.textContent.trim() || /^\u200b*$/.test(n.textContent)) continue;
    const c = getComputedStyle(n.parentElement), f = lum(rgb(c.color)), line = n.parentElement.closest('.CodeMirror-line');
    out.push({ text: n.textContent, line: line?.textContent, cls: n.parentElement.className, ratio: +((Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05)).toFixed(2), color: c.color, deco: c.textDecorationLine, weight: +c.fontWeight }); }
  return out;
});
for (const theme of ['light', 'dark']) {
  const c = await H.context(gh, { viewport: { width: 1280, height: 1600 } }), modes = await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(5000);
  await modes(p); await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok');
  await p.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
  await p.evaluate(() => openFile('All.md')); await H.edit(p); await p.waitForFunction(() => editor.getValue().includes('Heading one')); await H.settle(p, 300);
  const all = await pieces(p), low = all.filter(x => x.ratio < 4.5), at = text => all.filter(x => x.line?.includes(text)), body = await p.evaluate(() => getComputedStyle(document.querySelector('.CodeMirror')).color);
  t.check(`${theme}: setup: the real Markdown mode is on`, all.some(x => /cm-header/.test(x.cls)) && all.some(x => /cm-variable-2/.test(x.cls)) && all.some(x => /cm-tag/.test(x.cls)) && all.some(x => /cm-error/.test(x.cls)), String(all.length));
  t.check(`${theme}: every piece of text has a contrast of at least 4.5`, all.length > 40 && !low.length, JSON.stringify(low.slice(0, 6).map(x => [x.text, x.cls, x.ratio])));
  t.check(`${theme}: the text of a list is the note's text colour, at every depth`, ['level one with', 'level two', 'level three', 'level four', 'numbered'].every(s => all.some(x => x.text.includes(s) && x.color === body)), body);
  t.check(`${theme}: properties are not drawn as a heading`, ['pinned: true', 'tags: [garden'].every(s => at(s).length && at(s).every(x => !/cm-header/.test(x.cls) && x.weight < 600)), JSON.stringify(at('tags: [garden')));
  t.check(`${theme}: real headings still are, underlined ones too`, ['Heading one', 'Setext heading', 'Two'].every(s => at(s).some(x => /cm-header/.test(x.cls) && x.weight >= 600)));
  t.check(`${theme}: a tick box is not drawn as a link`, ['a task to do', 'a task done'].every(s => at(s).length > 1 && at(s).every(x => !/cm-link/.test(x.cls) && x.deco === 'none')), JSON.stringify(at('a task to do')));
  t.check(`${theme}: nor one in a quote or a callout`, await p.evaluate(() => { const lines = [...document.querySelectorAll('.CodeMirror-line')].filter(l => /^>.*\[[ x]\]/.test(l.textContent)); return lines.length > 1 && lines.every(l => [...l.querySelectorAll('.cm-link')].every(e => !/[\[\]]/.test(e.textContent))); }), JSON.stringify(at('quoted task')));
  // Selected words: the library marks them for a white page only.
  const marked = await p.evaluate(() => { const rgb = s => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); }, lum = c => c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0), ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const line = document.querySelector('.CodeMirror-line'), on = lum(rgb(getComputedStyle(line, '::selection').backgroundColor)), page = lum(rgb(getComputedStyle(document.body).backgroundColor)), words = [...document.querySelectorAll('.CodeMirror-line, .CodeMirror-line span')].map(e => ratio(lum(rgb(getComputedStyle(e).color)), on)); return [Math.min(...words), ratio(on, page)].map(x => Math.round(x * 100) / 100); });
  t.check(`${theme}: selected words can be read, and seen to be selected`, marked[0] >= 4.5 && marked[1] >= 1.25, JSON.stringify(marked));
  t.check(`${theme}: struck text is struck`, at('struck').some(x => x.text.includes('struck') && x.deco === 'line-through'));

  // "---" at the top with no closing line is a rule, not properties; it becomes properties once closed, and stops when it is not.
  await p.evaluate(() => openFile('Rule.md')); await H.edit(p); await p.waitForFunction(() => editor.getValue().startsWith('---\nJust')); await H.settle(p, 200);
  const cls = async s => (await pieces(p)).filter(x => x.line?.includes(s)).map(x => x.cls).join('|');
  t.check(`${theme}: a rule at the top does not grey the note`, !/cm-meta/.test(await cls('Just a line')) && !/cm-meta/.test(await cls('More words')), await cls('Just a line'));
  // The editor repaints lines above a change after a pause of 0.4 s.
  const repaint = meta => p.waitForFunction(meta => /cm-meta/.test([...document.querySelectorAll('.CodeMirror-line')].find(l => l.textContent.startsWith('Just a line')).innerHTML) === meta, meta).catch(() => {});
  await p.evaluate(() => editor.replaceRange('---\n', { line: 2, ch: 0 })); await repaint(true);
  t.check(`${theme}: closing it makes the lines above properties, not a heading`, /cm-meta/.test(await cls('Just a line')) && !/cm-header/.test(await cls('Just a line')) && !/cm-meta/.test(await cls('More words')), await cls('Just a line') + ' / ' + await cls('More words'));
  await p.evaluate(() => editor.replaceRange('', { line: 2, ch: 0 }, { line: 3, ch: 0 })); await repaint(false);
  t.check(`${theme}: and opening it again undoes that`, !/cm-meta/.test(await cls('Just a line')), await cls('Just a line'));
  t.check(`${theme}: no page errors`, p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}
{
  // cdnjs gave the editor but not its Markdown mode: the note still opens and can be typed in.
  const c = await H.context(gh); await H.realEditor(c); const p = await H.page(c); p.setDefaultTimeout(5000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok');
  await p.evaluate(() => openFile('Plain.md')); await H.edit(p); await p.evaluate(() => { editor.focus(); editor.setCursor({ line: 2, ch: 6 }); }); await p.keyboard.type(' typed');
  t.check('without the Markdown mode the editor still works', await p.evaluate(() => editor.getValue()) === '# Plain\n\n- item typed\n' && p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}
await H.stop(); t.finish();
