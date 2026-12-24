/* Obsidian's ==highlights== and [^1] footnotes in Preview (they showed as raw symbols). The note's
   text is never changed by them, and nothing in them becomes markup the sanitiser would refuse. */
import * as H from './harness.mjs';
const t = H.suite('marks'); await H.start();
const NOTE = `# Marks

A ==plain highlight== and ==one with **bold** and [[Other]]== here.

Not marks: a == b == c, 1 == 1, ==== and \`==code==\`, or if x==1 and y==2.

A ==highlight over
two lines== is one.

Said so[^1], and again[^long-name]. No such footnote[^missing].

- [ ] buy ==ripe== feijoas[^1]
- [x] done

\`\`\`
==kept as typed==[^1]
\`\`\`

==<img src=x onerror="window.pwned=1">== and [^"onmouseover="window.pwned=1]

${'Filler to make the note long enough to scroll.\n\n'.repeat(40)}
[^1]: From *chapter two*, with [[Other|a link]].
[^long-name]: https://example.org/a
carried on to a second line

[^"onmouseover="window.pwned=1]: a footnote whose name could break out of an attribute
`;
const gh = H.fakeGitHub({ files: { 'Marks.md': NOTE, 'Other.md': '# Other\n' } }), c = await H.context(gh), p = await H.page(c);
p.setDefaultTimeout(5000); await H.signIn(p); await p.waitForFunction(() => treeState === 'ok'); await H.preview(p, 'Marks.md');
const text = await p.textContent('#pin-list'), marks = await p.$$eval('#pin-list mark', m => m.map(x => x.innerHTML));

t.check('a highlight shows as one', marks[0] === 'plain highlight', JSON.stringify(marks));
t.check('bold and links work inside it', /<strong>bold<\/strong>/.test(marks[1] || '') && /<a [^>]*>Other<\/a>/.test(marks[1] || ''), marks[1]);
t.check('in a task too', marks.includes('ripe'), JSON.stringify(marks));
t.check('== that is not a highlight stays as typed', text.includes('a == b == c, 1 == 1, ==== and ==code==, or if x==1 and y==2.'), text.slice(0, 260));
t.check('a highlight can run over a line end, as bold can', marks.includes('highlight over\ntwo lines'), JSON.stringify(marks));
t.check('code blocks stay as typed', (await p.textContent('#pin-list pre')).includes('==kept as typed==[^1]'));
t.check('a footnote reference is a small number, not brackets', (await p.$$eval('#pin-list sup', s => s.map(x => x.textContent))).slice(0, 2).join() === '1,long-name' && /Said so1, and againlong-name\./.test(text), text.slice(200, 420));
t.check('one with no footnote stays as typed', text.includes('No such footnote[^missing].'));
t.check('the footnotes are readable at the end, links included', /1\s*From chapter two, with a link\./.test(text) && /long-name\s*https:\/\/example\.org\/a\s+carried on to a second line/.test(text), text.slice(-220));
t.check('a name that could hold markup is left as typed', text.includes('and [^"onmouseover="window.pwned=1]') && text.includes('[^"onmouseover="window.pwned=1]: a footnote'), text.slice(-200));
t.check('nothing hostile runs or stays', await p.evaluate(() => !window.pwned && !document.querySelector('#pin-list img, #pin-list [onerror], #pin-list [onmouseover]')));

const place = sel => p.evaluate(sel => { const e = [...document.querySelectorAll('#pin-list sup')].filter(s => s.textContent === '1')[sel < 0 ? document.querySelectorAll('#pin-list sup').length && [...document.querySelectorAll('#pin-list sup')].filter(s => s.textContent === '1').length - 1 : sel].getBoundingClientRect(), b = document.getElementById('preview').getBoundingClientRect(); return e.top >= b.top && e.bottom <= b.bottom; }, sel);
t.check('setup: the footnote itself is off screen', !await place(-1));
await p.locator('#pin-list sup a').first().click(); await H.still(p); await p.waitForTimeout(100);
t.check('choosing the number goes to the footnote', await place(-1) && !await place(0));
await p.locator('#pin-list sup a', { hasText: /^1$/ }).last().click(); await H.still(p); await p.waitForTimeout(100);
t.check('and its number goes back to the text', await place(0));
t.check('the address is not touched (a note\u2019s address stays)', await p.evaluate(() => location.hash.startsWith('#note=')), await p.evaluate(() => location.hash));

await H.tick(p, 'buy ==ripe== feijoas[^1]'); await p.waitForFunction(() => !Object.keys(pinBusy).length);
t.check('ticking a task with both changes only its box', gh.files['Marks.md'] === NOTE.replace('- [ ] buy', '- [x] buy'));
t.check('no page errors', p.errors.length === 0, p.errors.join(' | '));
await c.close();

{
  // Everything that reads a note's structure reads footnotes the same way (review of this change, 2026-12-23): tasks straight
  // under a footnote had been read as part of it, so they lost their tick boxes.
  const files = {
    'under.md': '- [ ] first\n\nsee[^1]\n\n[^1]: a note\n- [ ] straight under it\n- [ ] after that\n',
    'joined.md': 'words\n[^1]: right under the words\n[^2]: and right under that\n# A heading\n\nsee[^1] and[^2]\n\n- [ ] job\n',
    'quote.md': '> see[^1]\n> - [ ] quoted job\n\n[^1]: a note\n===\n\n# Real heading\n',
    'linked.md': 'see[^1]\n\n[^1]: [[Target]]\n', 'Target.md': '# Target\n',
    'nested.md': '- [ ] Above\n- [ ] Parent[^1]\n[^1]: a note\n  - [ ] child\n\nWords.\n',
    'shop.md': '- [ ] Buy milk[^1]\n- [x] Call Ann\n\tabout the trip\n[^1]: the blue one\n[^2]: another\n\nWords after.\n',
  };
  const gh = H.fakeGitHub({ files: { ...files } }), c = await H.context(gh), p = await H.page(c); p.setDefaultTimeout(5000);
  await H.signIn(p); await p.waitForFunction(() => treeState === 'ok');
  await H.preview(p, 'under.md');
  t.check('tasks straight under a footnote keep their tick boxes', await p.locator('#pin-list input[type=checkbox]:enabled').count() === 3, await p.innerHTML('#pin-list'));
  await H.tick(p, 'straight under it'); await p.waitForFunction(() => !Object.keys(pinBusy).length);
  t.check('and a tick lands on its own line', gh.files['under.md'] === files['under.md'].replace('- [ ] straight', '- [x] straight'), JSON.stringify(gh.files['under.md']));
  await H.preview(p, 'joined.md');
  t.check('footnotes with no blank line before them are footnotes', await p.locator('#pin-list p sup').count() === 4 && /words/.test(await p.textContent('#pin-list p >> nth=0')) && !/right under/.test(await p.textContent('#pin-list p >> nth=0')), await p.innerHTML('#pin-list'));
  await H.tick(p, 'job'); await p.waitForFunction(() => !Object.keys(pinBusy).length);
  t.check('the note is otherwise untouched', gh.files['joined.md'] === files['joined.md'].replace('- [ ] job', '- [x] job'));
  await H.preview(p, 'quote.md');
  t.check('a task in a quote beside a reference can be ticked', await p.locator('#pin-list blockquote input:enabled').count() === 1);
  const same = await p.evaluate(() => [noteHeadings(editor.getValue()).length, document.querySelectorAll('#pin-list :is(h1,h2,h3,h4,h5,h6)').length]);
  t.check('the outline and Preview count the same headings', same[0] === same[1] && same[1] === 1, same.join(' and '));
  t.check('a note linked only from a footnote counts as linked', await p.evaluate(text => linkedNotes(text, 'linked.md').has('Target.md'), files['linked.md']));

  // Fresh review of N58: a footnote straight under the last task went when that task was removed.
  await H.preview(p, 'shop.md'); await H.taskAction(p, 'Remove task: ' + await p.evaluate(() => document.querySelectorAll('#pin-list .task input')[1].getAttribute('aria-label'))); await p.waitForFunction(() => !Object.keys(pinBusy).length);
  t.check('removing a task leaves the footnotes under it', gh.files['shop.md'] === '- [ ] Buy milk[^1]\n[^1]: the blue one\n[^2]: another\n\nWords after.\n', JSON.stringify(gh.files['shop.md']));

  await H.preview(p, 'nested.md'); await H.taskAction(p, 'Remove task: ' + await p.evaluate(() => document.querySelectorAll('#pin-list .task input')[1].getAttribute('aria-label'))); await p.waitForFunction(() => !Object.keys(pinBusy).length);
  t.check('but its sub-tasks after a footnote go with it, not to the task above', gh.files['nested.md'] === '- [ ] Above\n\nWords.\n', JSON.stringify(gh.files['nested.md']));

  // A long note must not become slow to draw: the first version read the whole rest of the note at every paragraph.
  const took = await p.evaluate(() => {
    const out = {};
    for (const [name, text] of Object.entries({ paragraphs: 'Words about a **garden** and more words.\n\n'.repeat(25000), lines: '# h\nwords here\n'.repeat(80000), openers: '==a '.repeat(60000), code: 'assert a==b c==d status==200 ok\n'.repeat(32000) })) {
      const from = performance.now(); parserFor(text + '\nend[^1]\n\n[^1]: note\n').lexer(text + '\nend[^1]\n\n[^1]: note\n'); out[name] = Math.round(performance.now() - from);
    }
    return out;
  });
  t.check('a note over 1 MB is still read quickly', Object.values(took).every(ms => ms < 4000), JSON.stringify(took));
  t.check('no page errors here either', p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}
await H.stop(); t.finish();
