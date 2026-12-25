/* N63: every kind of link works in Preview: Markdown links as well as [[wikilinks]], to a note, to a heading or a block in it, to a picture
   or another file; mail and telephone addresses; a note embedded with ![[…]] shows as a link to it. A link to a note that does not exist looks different. */
import * as H from './harness.mjs';
const t = H.suite('links'); await H.start();
const PIC = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const words = n => Array.from({ length: n }, (_, i) => `Paragraph ${i} of plain words, long enough to take a line or two on a phone.\n`).join('\n');
const Q4 = `---\ntags: [work]\n---\n# Quarter four\n\nIntro.\n\n${words(20)}\n## Week 2\n\nThe second week.\n\n### Tasks\n\n- [ ] first job\n\n${words(20)}\n## Week 3\n\n### Tasks\n\nLater jobs.\n\nA line to point at. ^block-1\n\n## Résumé & **what's** next?\n\n${words(20)}`;
const LINKS = {   // what is written: where it leads, the heading or line it goes to
  '[rel](Plans/Q4.md)': ['Area/Plans/Q4.md'], '[noext](Plans/Q4)': ['Area/Plans/Q4.md'], '[dot](./Plans/Q4.md)': ['Area/Plans/Q4.md'], '[titled](Plans/Q4.md "Quarter four")': ['Area/Plans/Q4.md'],
  '[angle](<Plans/My plan (old).md>)': ['Area/Plans/My plan (old).md'], '[escaped](Plans/My%20plan%20%28old%29.md)': ['Area/Plans/My plan (old).md'],
  '[root](/Top.md)': ['Top.md'], '[topmost](/Twin.md)': ['Twin.md'], '[dots](./Deep.md)': ['Other/Deep.md'], '[up](../Top.md)': ['Top.md'], '[byname](Deep.md)': ['Other/Deep.md'], '[percent](100%.md)': ['Area/100%.md'], '[refer][r]': ['Top.md'], '<a href="../Top.md">html</a>': ['Top.md'],
  '[[../Top|wikiup]]': ['Top.md'], '[[Q4|wiki]]': ['Area/Plans/Q4.md'], '[[./Twin|beside]]': ['Area/Twin.md'], '[[Twin|the shortest]]': ['Twin.md'], '[twin](Twin.md)': ['Area/Twin.md'],
  '[[Q4#Week 2|to week]]': ['Area/Plans/Q4.md', 'Week 2'], '[[q4#week 3#tasks|to later tasks]]': ['Area/Plans/Q4.md', 'Tasks', 1], '[slug](Plans/Q4.md#week-2)': ['Area/Plans/Q4.md', 'Week 2'],
  '[slug two](Plans/Q4.md#tasks-1)': ['Area/Plans/Q4.md', 'Tasks', 1], '[spaced](Plans/Q4.md#Week%203)': ['Area/Plans/Q4.md', 'Week 3'], '[accents](Plans/Q4.md#résumé--whats-next)': ["Area/Plans/Q4.md", "Résumé & what's next?"],
  '[[Q4#^block-1|to block]]': ['Area/Plans/Q4.md', 'A line to point at. ^block-1'], '[block too](Plans/Q4.md#^block-1)': ['Area/Plans/Q4.md', 'A line to point at. ^block-1'],
};
const label = s => (/\|([^\]]+)\]\]$/.exec(s) || /^\[([^\]]+)\]/.exec(s) || />([^<]+)</.exec(s))[1];
const HOME = '# Home\n\n' + Object.keys(LINKS).map(s => s + '\n').join('\n') + '\n[r]: ../Top.md\n';
const files = more => ({ 'Area/Home.md': HOME, 'Area/Plans/Q4.md': Q4, 'Area/Plans/My plan (old).md': '# Old\n', 'Top.md': '# Top\n', 'Other/Deep.md': '# Deep\n', 'Area/100%.md': '# All of it\n', 'Area/Twin.md': '# One\n', 'Twin.md': '# Other\n', ...more });
async function open(more, opts = {}) {
  const gh = H.fakeGitHub({ files: files(more), raw: { 'Area/pic.png': true } }), c = await H.context(gh, opts); if (opts.real) await H.realEditor(c);
  const p = await H.page(c); p.setDefaultTimeout(5000); p.asked = []; p.removeAllListeners('dialog'); p.on('dialog', d => { p.asked.push(d.message()); return p.answer ? d.accept() : d.dismiss(); });
  await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);
  const show = path => H.preview(p, path), link = name => p.locator('#pin-list').getByRole('link', { name, exact: true }), at = () => p.evaluate(() => current?.path), text = () => p.textContent('#pin-list');
  const follow = async (name, path) => { await link(name).click({ timeout: 1500 }).catch(() => {}); return p.waitForFunction(path => current?.path === path && !openingPath, path, { timeout: 1500 }).then(() => true, () => false); };
  // The words that have the focus, and how far down the page they stand.
  const place = () => p.evaluate(() => { const el = document.activeElement, r = el.getBoundingClientRect(), b = document.getElementById('preview').getBoundingClientRect(); return { words: el.id || el.textContent.trim(), top: Math.round(r.top - b.top), high: b.height, nth: [...document.querySelectorAll('#pin-list ' + el.tagName)].filter(x => x.textContent === el.textContent).indexOf(el) }; });
  return { gh, c, p, show, link, at, text, follow, place };
}

for (const phone of [false, true]) {
  const who = phone ? 'phone' : 'computer', { c, p, show, follow, place, at } = await open({}, phone ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 820 } });
  for (const [s, [path, words, nth = 0]] of Object.entries(LINKS)) {
    await show('Area/Home.md'); const there = await follow(label(s), path); await H.settle(p, 60); const now = await place();
    t.check(`${who}: ${s} opens ${path}${words ? ' at “' + words + '”' : ''}`, there && (!words || now.words === words && now.nth === nth && now.top >= 0 && now.top < now.high * .6), JSON.stringify([await at(), words && now]));
  }
  t.check(`${who}: no page errors`, p.errors.length === 0, p.errors.join(' | ')); await c.close();
}

{ // In the note itself; what a link to a heading shows; a heading that is not there.
  const { c, p, show, follow, place, text, link } = await open({ 'Area/Here.md': `# Here\n\n[[#Later on]] and [slug](#later-on) and [[Q4#Week 2]] and [[Q4#Nope|nope]] and [top](#here)\n\n${words(30)}\n> [!note]- Folded\n> Inside.\n>\n> ## Hidden\n>\n> Kept.\n\n${words(10)}\n## Later on\n\n${words(30)}\n[[#Hidden|to folded]]\n` });
  await show('Area/Here.md'); t.check('a link to a heading reads as in Obsidian', await link('Later on').count() === 1 && await link('Q4 > Week 2').count() === 1, (await text()).slice(0, 80));
  await follow('Later on', 'Area/Here.md'); let now = await place(); t.check('[[#Heading]] goes there in the same note', now.words === 'Later on' && now.top >= 0 && now.top < now.high * .6, JSON.stringify(now));
  await p.evaluate(() => { document.getElementById('preview').scrollTop = 0; }); await follow('slug', 'Area/Here.md'); now = await place(); t.check('and [text](#heading) too', now.words === 'Later on' && now.top >= 0, JSON.stringify(now));
  await follow('to folded', 'Area/Here.md'); now = await place(); t.check('a heading in a folded callout is unfolded', now.words === 'Hidden' && now.top > 0 && now.top < now.high && await p.locator('#pin-list details').evaluate(d => d.open), JSON.stringify(now));
  await p.evaluate(() => { document.getElementById('preview').scrollTop = 0; }); await follow('nope', 'Area/Plans/Q4.md'); await H.settle(p, 60);
  t.check('a heading that is not there: the note opens, and says so', /no heading.*Nope/i.test(await H.status(p)), await H.status(p));
  t.check('headings: no page errors', p.errors.length === 0, p.errors.join(' | ')); await c.close();
}

{ // Photos that arrive late, and a newer version from GitHub, leave the heading where it is.
  const { gh, c, p, show, follow, place } = await open({ 'Area/pic.png': PIC, 'Area/Plans/Q4.md': Q4.replace('Intro.', 'Intro.\n\n![[pic.png]]\n') });
  await show('Area/Plans/Q4.md'); await show('Area/Home.md'); gh.files['Area/Plans/Q4.md'] = gh.files['Area/Plans/Q4.md'].replace('Intro.', 'Intro.\n\nNews from the agent.\n\n' + words(6)); gh.touch('agent');
  let go; const gate = new Promise(r => { go = r; }); await c.route(/\/contents\/Area\/Plans\/Q4\.md/, async r => { await gate; return r.fallback(); }); await c.route(/pic\.png/, async r => { await gate; await H.settle(p, 300); return r.fallback(); });
  await follow('to week', 'Area/Plans/Q4.md'); const first = await place(); go(); await p.waitForFunction(() => document.getElementById('pin-list').textContent.includes('News from the agent')); await p.waitForFunction(() => document.querySelector('#pin-list img')?.naturalHeight); await H.settle(p, 100);
  const now = await p.evaluate(() => { const h = [...document.querySelectorAll('#pin-list h2')].find(h => h.textContent === 'Week 2'); return Math.round(h.getBoundingClientRect().top - document.getElementById('preview').getBoundingClientRect().top); });
  t.check('a heading stays where it is as the page fills in', first.words === 'Week 2' && Math.abs(now - first.top) < 4, JSON.stringify([first, now])); await c.close();
}

{ // Mail, telephone, other kinds of address, and markup that is up to no good.
  const bad = ['javascript:window.pwned=1', 'JaVaScRiPt:window.pwned=1', 'javascript&#58;window.pwned=1', 'data:text/html,<script>window.pwned=1</script>', 'vbscript:x', 'file:///etc/passwd', 'obsidian://open?vault=x', '//evil.example/x', 'java%0ascript:window.pwned=1', 'https:evil', '..\\Top.md'];
  const { c, p, show, link, at } = await open({ 'Area/Out.md': '[mail](mailto:someone@example.org?subject=Hi) [phone](tel:+6421123) [web](https://example.org/a.md#b)\n\n' + bad.map((b, i) => `[bad${i}](${b.includes(' ') || b.includes('<') ? '<' + b.replace(/[<>]/g, '') + '>' : b})\n<a href="${b.replace(/"/g, '')}">html${i}</a>\n`).join('\n') });
  await show('Area/Out.md'); const attrs = name => p.locator('#pin-list a').filter({ hasText: new RegExp('^' + name + '$') }).evaluate(a => [a.getAttribute('href'), a.target, a.rel, !!a.onclick]);
  t.check('a mail address is a link, in the same tab', JSON.stringify(await attrs('mail')) === JSON.stringify(['mailto:someone@example.org?subject=Hi', '', '', false]), JSON.stringify(await attrs('mail')));
  t.check('a telephone number too', (await attrs('phone'))[0] === 'tel:+6421123'); t.check('a web address opens its own tab, and is told nothing', JSON.stringify(await attrs('web')) === JSON.stringify(['https://example.org/a.md#b', '_blank', 'noopener noreferrer', false]));
  const live = await p.evaluate(() => [...document.querySelectorAll('#pin-list a')].filter(a => /^(bad|html)\d/.test(a.textContent) && !/^(#|$)/.test(a.getAttribute('href') || '')).map(a => a.textContent + ' ' + a.getAttribute('href')));
  t.check('no other kind of address is kept', live.length === 0, live.join(' | '));
  for (let i = 0; i < bad.length; i++) for (const n of ['bad' + i, 'html' + i]) await p.evaluate(n => { const a = [...document.querySelectorAll('#pin-list a')].find(a => a.textContent === n); if (a) a.click(); }, n);
  await H.settle(p, 200); t.check('and pressing one does nothing', !await p.evaluate(() => window.pwned) && await at() === 'Area/Out.md' && c.pages().filter(q => q !== c.holder).length === 1 && !p.asked.length, JSON.stringify([await at(), c.pages().length, p.asked])); await c.close();
}

{ // Notes that do not exist.
  const { gh, c, p, show, link, follow, at } = await open({ '.github/agents.md': '# Not shown\n', 'Area/New.md': '[[Not yet]] [[Q4]] [gone](Plans/Gone.md) [rel](Plans/Q4.md) [away](../../secret.md) [folder](Plans/) [[../../out|out]] [hidden](/.github/agents.md) [plans](Plans) [photo](Plans/none.png)\n' });
  await show('Area/New.md'); const missing = () => p.$$eval('#pin-list a.missing', l => l.map(a => a.textContent)); t.check('links to notes that do not exist look different', (await missing()).slice(0, 2).join() === 'Not yet,gone' && !(await missing()).includes('Q4') && !(await missing()).includes('rel'), String(await missing()));
  const look = await p.evaluate(() => [...document.querySelectorAll('#pin-list a')].slice(0, 2).map(a => { const s = getComputedStyle(a); return [s.color, s.textDecorationStyle, a.title]; })); t.check('to the eye and in words', look[0][0] !== look[1][0] && look[0][1] !== look[1][1] && /not in this repository/i.test(look[0][2]) && !look[1][2], JSON.stringify(look));
  await link('gone').click(); await H.settle(p, 100); t.check('pressing one asks whether to create it, says where, and no means no', p.asked.length === 1 && p.asked[0].includes('“Area/Plans/Gone.md”') && await at() === 'Area/New.md', JSON.stringify(p.asked));
  for (const n of ['away', 'folder', 'out', 'hidden']) { await link(n).click(); await H.settle(p, 60); t.check(`${n}: not a place for a note: nothing is asked`, p.asked.length === 1 && /not a place/i.test(await H.status(p)), await H.status(p)); }
  await link('photo').click(); await H.settle(p, 60); t.check('a picture that is not there: no note is offered in its place', p.asked.length === 1 && /none\.png is not in this repository/.test(await H.status(p)), JSON.stringify([p.asked, await H.status(p)]));
  await link('plans').click(); await H.settle(p, 60); t.check('the name of a folder is no note', p.asked.length === 2 && p.asked[1].includes('“Area/Plans”') && await at() === 'Area/New.md', JSON.stringify([p.asked, await at()]));
  p.answer = true; t.check('yes makes it where the link says, from the note\'s own folder', await follow('gone', 'Area/Plans/Gone.md'), await at()); await H.setEditor(p, '# Gone\n\nHere now.\n'); await p.evaluate(() => { current.touched = true; saveCurrent(); }); await p.waitForFunction(() => !saving && !dirty()); t.check('and saves there', 'Area/Plans/Gone.md' in gh.files);
  await show('Area/New.md'); t.check('the link to it is an ordinary one from then on', (await missing()).join().startsWith('Not yet') && !(await missing()).includes('gone'), String(await missing()));
  gh.files['Not yet.md'] = '# Now\n'; gh.touch('agent'); await p.evaluate(() => refreshTree()); await p.waitForFunction(() => treeState === 'ok' && !!fileAt('Not yet.md')); await H.settle(p, 100);
  t.check('also when an agent has made it meanwhile, without opening the note again', !(await missing()).includes('Not yet') && await at() === 'Area/New.md', String(await missing()));
  delete gh.files['Area/Plans/Q4.md']; gh.touch('agent'); await p.evaluate(() => refreshTree()); await p.waitForFunction(() => !fileAt('Area/Plans/Q4.md')); await H.settle(p, 100); t.check('and when one has gone', (await missing()).includes('Q4') && (await missing()).includes('rel'), String(await missing()));
  t.check('missing: no page errors', p.errors.length === 0, p.errors.join(' | ')); await c.close();
}

{ // Another note opened before the one a link leads to is there: that one's heading is not looked for in this one.
  const { c, p, show, link, at } = await open(); await show('Area/Home.md'); await p.evaluate(() => { noteReadCache.clear(); Cache.prototype.match = () => Promise.resolve(); }); let go; const gate = new Promise(r => { go = r; }); await c.route(/\/contents\/Area\/Plans\/Q4\.md/, async r => { await gate; return r.fallback().catch(() => {}); });
  await link('to week').click(); await p.evaluate(() => openFile('Top.md')); await p.waitForFunction(() => current?.path === 'Top.md' && !openingPath); go(); await H.settle(p, 500); t.check('a link followed, and another note opened before it is there: nothing is looked for in that one', await at() === 'Top.md' && !/heading/i.test(await H.status(p)) && p.errors.length === 0, JSON.stringify([await at(), await H.status(p), p.errors])); await c.close();
}

{ // Only part of the list, as GitHub gives it for a very large repository: what is not in it may be there all the same. https://docs.github.com/en/rest/git/trees
  const gh = H.fakeGitHub({ files: files({ 'Area/New.md': '[[Not yet]] [[Q4]]\n' }) }), c = await H.context(gh), p = await H.page(c); gh.truncate = ['Area/Plans/Q4.md']; await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && files.truncated); await H.preview(p, 'Area/New.md');
  t.check('with part of the list, no link is called missing', await p.locator('#pin-list a').count() === 2 && await p.locator('#pin-list a.missing').count() === 0); await c.close();
}

{ // Before the list of notes is there, nothing is called missing.
  const gh = H.fakeGitHub({ files: files() }), c = await H.context(gh); let go; const gate = new Promise(r => { go = r; }); await c.route(/\/git\/trees\//, async r => { await gate; return r.fallback(); });
  const p = await H.page(c); await H.signIn(p); await p.evaluate(() => openFile('Area/Home.md')); await p.waitForFunction(() => inPreview() && document.querySelectorAll('#pin-list a').length > 5);
  t.check('without the list, no link is called missing', await p.locator('#pin-list a.missing').count() === 0 && await p.evaluate(() => treeState !== 'ok')); go(); await p.waitForFunction(() => treeState === 'ok'); await c.close();
}

{ // Embedded notes, pictures and other files.
  const { c, p, show, link, follow, place, at } = await open({ 'Area/pic.png': PIC, 'pic.png': PIC, 'Area/files/Report.pdf': '%PDF', 'Area/Mix.md': '![[Q4]]\n\n![[Q4#Week 2]]\n\n![[Q4|as named]]\n\n![[pic.png]]\n\n![[Nowhere]]\n\n[[pic.png|see it]] [[Report.pdf|wiki file]] [file](files/Report.pdf) ![[Report.pdf]]\n' });
  await show('Area/Mix.md'); await p.locator('#pin-list img').waitFor(); t.check('a note embedded shows as a link to it', await link('Q4').count() === 1 && await link('Q4 > Week 2').count() === 1 && await link('as named').count() === 1, await p.textContent('#pin-list'));
  t.check('a picture embedded still shows', await p.locator('#pin-list img').count() === 1); t.check('one that does not exist is a missing link', await p.locator('#pin-list a.missing').allTextContents().then(l => l.join()) === 'Nowhere');
  await follow('Q4 > Week 2', 'Area/Plans/Q4.md'); await H.settle(p, 60); t.check('and leads to its heading', (await place()).words === 'Week 2'); await show('Area/Mix.md');
  await p.evaluate(() => { const was = openImage; window.openImage = path => { window.shown = path; return was(path); }; }); await link('see it').click(); await p.waitForFunction(() => document.getElementById('image-view').open); t.check('a link to a picture shows it', (await p.textContent('#iv-title')) === 'pic.png' && await at() === 'Area/Mix.md'); t.check('the one beside the note, not its namesake at the top', await p.evaluate(() => window.shown) === 'Area/pic.png', await p.evaluate(() => window.shown)); await p.evaluate(() => document.getElementById('image-view').close());
  await c.route('https://github.com/**', r => r.fulfill({ contentType: 'text/html', body: 'GitHub' })); for (const n of ['wiki file', 'file', 'Report.pdf']) { const [tab] = await Promise.all([c.waitForEvent('page', { timeout: 2000 }).catch(() => null), link(n).click()]); if (tab) await tab.waitForLoadState().catch(() => {}); t.check(`${n}: a file the app cannot show opens on GitHub, in its own tab`, !!tab && /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[^/]+\/Area\/files\/Report\.pdf$/.test(tab.url()) && await tab.evaluate(() => !window.opener) && await at() === 'Area/Mix.md', tab ? tab.url() : 'no tab'); if (tab) await tab.close(); }
  t.check('files: no page errors', p.errors.length === 0, p.errors.join(' | ')); await c.close();
}

for (const real of [true, false]) { // In Edit, Ctrl or Cmd and a click.
  const who = real ? 'main editor' : 'plain editor', { c, p, show } = await open({ 'Area/Ed.md': 'Go to [[Q4#Week 2]] now, or [[#Far]].\n\n' + words(40) + '\n## Far\n\nEnd.\n' }, { real }); if (!real) await c.route('**/codemirror/**', r => r.abort()); if (!real) { await p.reload(); await p.waitForFunction(() => treeState === 'ok'); }
  const go = async needle => { await show('Area/Ed.md'); await H.edit(p); await p.evaluate(needle => { const i = editor.getValue().indexOf(needle) + 2; caret(i); const el = editor.getWrapperElement(), xy = editor.charCoords ? editor.charCoords(editor.posFromIndex(i), 'window') : { left: 0, top: 0 }; (editor.charCoords ? document.elementFromPoint(xy.left, xy.top + 4) : el).dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true, clientX: xy.left, clientY: xy.top + 4 })); }, needle); await H.settle(p, 300); };
  await go('Q4#Week'); t.check(`${who}: a link to a heading followed from Edit goes to the heading`, await p.evaluate(() => current.path === 'Area/Plans/Q4.md' && document.activeElement.textContent === 'Week 2'), await p.evaluate(() => current.path + ' ' + document.activeElement.textContent.slice(0, 30)));
  await go('#Far'); t.check(`${who}: and in the same note, the cursor`, await p.evaluate(() => { const at = caret(), text = editor.getValue(); return current.path === 'Area/Ed.md' && !inPreview() && text.slice(at).startsWith('## Far'); }), await p.evaluate(() => editor.getValue().slice(caret(), caret() + 20)));
  // Straight after a look at Preview the cursor is left alone where it shows: a jump is not such a look.
  await p.evaluate(() => { editor.setValue('One [[#Two]] here.\n\n## Two\n\nEnd.\n'); caret(1); }); await p.click('#btn-preview'); await p.click('#btn-preview'); await H.settle(p, 60); await p.evaluate(() => goPart('Two')); t.check(`${who}: also when the cursor was on the screen already`, await p.evaluate(() => editor.getValue().slice(caret()).startsWith('## Two')), await p.evaluate(() => String(caret()))); await c.close();
}
await H.stop(); t.finish();
